import * as cdk from "aws-cdk-lib";
import { SqsEventSource } from "aws-cdk-lib/aws-lambda-event-sources";
import { Construct } from "constructs";
import { Dashboard } from "./constructs/dashboard.js";
import { Ledger } from "./constructs/ledger.js";
import { Pipes } from "./constructs/pipes.js";
import { Queues } from "./constructs/queues.js";
import { SavedQueries } from "./constructs/saved-queries.js";
import { WorkerFunction } from "./constructs/worker-function.js";
import { NAMES } from "./names.js";

const V1_ENV = { DELAY_BASE_SEC: "20", SPIKE_PROB: "0.03", SPIKE_EXTRA_SEC: "20", IDEMPOTENCY: "off", REPORT_BATCH_ITEM_FAILURES: "false" };
const ROAST_ENV = { PROCESS_DELAY_MS: "0", POISON_ENABLED: "true", IDEMPOTENCY: "off", REPORT_BATCH_ITEM_FAILURES: "true" };

export class SqsRoasteryPocStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);
    cdk.Tags.of(this).add("project", "sqs-roastery-poc");

    const ledger = new Ledger(this, "Ledger");
    const q = new Queues(this, "Queues");
    const table = ledger.table;

    const fn = (cid: string, name: string, timeoutSec: number, environment: Record<string, string>) =>
      new WorkerFunction(this, cid, { functionName: name, table, timeoutSec, environment }).fn;

    // V1: function timeout 30s <= visibility 30s so the ESM can be created; the timeout is raised to 60s afterwards (ops)
    const v1Esm = fn("V1Esm", NAMES.functions.v1Esm, 30, V1_ENV);
    const v1Pipe = fn("V1Pipe", NAMES.functions.v1Pipe, 60, V1_ENV);
    const v2Esm = fn("V2Esm", NAMES.functions.v2Esm, 30, ROAST_ENV);
    const fifoEsm = fn("FifoEsm", NAMES.functions.fifoEsm, 30, ROAST_ENV);
    const v4StdEsm = fn("V4StdEsm", NAMES.functions.v4StdEsm, 30, ROAST_ENV);
    const v4Pipe = fn("V4Pipe", NAMES.functions.v4Pipe, 30, ROAST_ENV);

    // All event source mappings are created disabled (`ops esm enable` starts one reader at a time).
    v1Esm.addEventSource(new SqsEventSource(q.v1, { enabled: false, batchSize: 1 }));
    v2Esm.addEventSource(new SqsEventSource(q.v2, { enabled: false, batchSize: 10, maxConcurrency: 5, reportBatchItemFailures: true }));
    fifoEsm.addEventSource(new SqsEventSource(q.v3, { enabled: false, batchSize: 10, reportBatchItemFailures: true }));
    fifoEsm.addEventSource(new SqsEventSource(q.v3ht, { enabled: false, batchSize: 10, reportBatchItemFailures: true }));
    v4StdEsm.addEventSource(new SqsEventSource(q.v4std, { enabled: false, batchSize: 10, reportBatchItemFailures: true }));

    const pipes = new Pipes(this, "Pipes", {
      v1Source: q.v1,
      v1Target: v1Pipe,
      v4NoDlqSource: q.v4pipeNoDlq,
      v4SrcDlqSource: q.v3,
      v4Target: v4Pipe,
    });

    const functions = [v1Esm, v1Pipe, v2Esm, fifoEsm, v4StdEsm, v4Pipe];
    new Dashboard(this, "Dash", {
      functions,
      queues: [q.v1, q.v2, q.v3, q.v3ht, q.v4std, q.v4pipeNoDlq],
      dlqs: [q.v3Dlq, q.v3htDlq, q.v4stdDlq],
    });
    new SavedQueries(this, "SavedQueries", functions.map((f) => `/aws/lambda/${f.functionName}`));

    // Names only. ARNs (which contain the account id) are deliberately not exported.
    new cdk.CfnOutput(this, "Table", { value: table.tableName });
    new cdk.CfnOutput(this, "V1PipeRoleName", { value: pipes.v1Role.roleName });
    new cdk.CfnOutput(this, "Region", { value: cdk.Aws.REGION });
  }
}
