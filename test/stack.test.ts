import * as cdk from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";
import { beforeAll, describe, expect, it } from "vitest";
import { REGION } from "../src/core/region.js";
import { SqsRoasteryPocStack } from "../lib/stack.js";
import { QUERIES } from "../lib/constructs/saved-queries.js";

let t: Template;
let json: string;

beforeAll(() => {
  // skip esbuild bundling: only the template shape is under test
  const app = new cdk.App({ context: { "aws:cdk:bundling-stacks": [] } });
  const stack = new SqsRoasteryPocStack(app, "T", { env: { region: REGION } });
  t = Template.fromStack(stack);
  json = JSON.stringify(t.toJSON());
});

const tagged = { Tags: Match.arrayWith([{ Key: "project", Value: "sqs-roastery-poc" }]) };

describe("common", () => {
  it("tags queues, table, functions, pipes", () => {
    t.allResourcesProperties("AWS::SQS::Queue", tagged);
    t.allResourcesProperties("AWS::DynamoDB::Table", tagged);
    t.allResourcesProperties("AWS::Lambda::Function", tagged);
  });
  it("pipes are tagged", () => {
    const pipes = t.findResources("AWS::Pipes::Pipe");
    for (const p of Object.values(pipes)) {
      const tags = (p as { Properties: { Tags?: Record<string, string> } }).Properties.Tags;
      expect(tags).toMatchObject({ project: "sqs-roastery-poc" });
    }
  });
  it("everything is destroyed with the stack", () => {
    for (const type of ["AWS::SQS::Queue", "AWS::DynamoDB::Table", "AWS::Logs::LogGroup"]) {
      for (const r of Object.values(t.findResources(type))) {
        expect((r as { DeletionPolicy: string }).DeletionPolicy).toBe("Delete");
      }
    }
  });
  it("table is on-demand", () => {
    t.hasResourceProperties("AWS::DynamoDB::Table", { BillingMode: "PAY_PER_REQUEST", TableName: "sqsrp-ledger" });
  });
  it("contains no account id or credentials", () => {
    expect(json).not.toMatch(/\b\d{12}\b/);
    expect(json).not.toMatch(/AKIA[0-9A-Z]{16}/);
  });
  it("outputs only names", () => {
    const out = t.toJSON().Outputs as Record<string, { Value: unknown }>;
    expect(Object.keys(out).sort()).toEqual(["Region", "Table", "V1PipeRoleName"]);
    expect(JSON.stringify(out)).not.toContain("Arn");
  });
});

describe("queues", () => {
  const attrs = (name: string) => t.findResources("AWS::SQS::Queue", { Properties: { QueueName: name } });
  it("creates the 9 queues", () => {
    expect(Object.keys(t.findResources("AWS::SQS::Queue"))).toHaveLength(9);
  });
  it("V1 is standard with visibility 30", () => {
    t.hasResourceProperties("AWS::SQS::Queue", { QueueName: "sqsrp-v1-inspect", VisibilityTimeout: 30 });
    expect(Object.values(attrs("sqsrp-v1-inspect"))[0]).not.toHaveProperty("Properties.FifoQueue");
  });
  it("FIFO queues use explicit dedup ids (no content based dedup)", () => {
    for (const n of ["sqsrp-v3-roast.fifo", "sqsrp-v3-roast-ht.fifo", "sqsrp-v4-pipe-nodlq.fifo"]) {
      t.hasResourceProperties("AWS::SQS::Queue", { QueueName: n, FifoQueue: true, ContentBasedDeduplication: false });
    }
  });
  it("high throughput mode only on the ht queue", () => {
    t.hasResourceProperties("AWS::SQS::Queue", { QueueName: "sqsrp-v3-roast-ht.fifo", DeduplicationScope: "messageGroup", FifoThroughputLimit: "perMessageGroupId" });
    expect(Object.values(attrs("sqsrp-v3-roast.fifo"))[0]).not.toHaveProperty("Properties.FifoThroughputLimit");
  });
  it("redrive: maxReceiveCount 5 on V3, V3-ht and V4 standard; none on the Pipe no-DLQ source", () => {
    for (const n of ["sqsrp-v3-roast.fifo", "sqsrp-v3-roast-ht.fifo", "sqsrp-v4-roast-std"]) {
      t.hasResourceProperties("AWS::SQS::Queue", { QueueName: n, RedrivePolicy: Match.objectLike({ maxReceiveCount: 5 }) });
    }
    expect(Object.values(attrs("sqsrp-v4-pipe-nodlq.fifo"))[0]).not.toHaveProperty("Properties.RedrivePolicy");
    expect(Object.values(attrs("sqsrp-v1-inspect"))[0]).not.toHaveProperty("Properties.RedrivePolicy");
  });
  it("FIFO DLQs are FIFO and the standard DLQ is standard", () => {
    t.hasResourceProperties("AWS::SQS::Queue", { QueueName: "sqsrp-v3-roast-dlq.fifo", FifoQueue: true });
    expect(Object.values(attrs("sqsrp-v4-roast-std-dlq"))[0]).not.toHaveProperty("Properties.FifoQueue");
  });
});

describe("lambda", () => {
  it("has 6 functions on Node.js 22 / arm64, V1 ESM function timeout 30", () => {
    expect(Object.keys(t.findResources("AWS::Lambda::Function"))).toHaveLength(6);
    t.allResourcesProperties("AWS::Lambda::Function", { Runtime: "nodejs22.x", Architectures: ["arm64"] });
    t.hasResourceProperties("AWS::Lambda::Function", { FunctionName: "sqsrp-v1-esm", Timeout: 30 });
    t.hasResourceProperties("AWS::Lambda::Function", { FunctionName: "sqsrp-v1-pipe", Timeout: 60 });
  });
  it("all event source mappings start disabled", () => {
    const esms = t.findResources("AWS::Lambda::EventSourceMapping");
    expect(Object.keys(esms)).toHaveLength(5);
    for (const e of Object.values(esms)) expect((e as { Properties: { Enabled: boolean } }).Properties.Enabled).toBe(false);
  });
  it("V1 ESM: batch size 1, no failure reporting; roast ESMs report batch item failures", () => {
    t.hasResourceProperties("AWS::Lambda::EventSourceMapping", { BatchSize: 1, FunctionResponseTypes: Match.absent() });
    const roast = Object.values(t.findResources("AWS::Lambda::EventSourceMapping")).filter(
      (e) => (e as { Properties: { BatchSize: number } }).Properties.BatchSize === 10,
    );
    expect(roast).toHaveLength(4);
    for (const e of roast) expect((e as { Properties: { FunctionResponseTypes: string[] } }).Properties.FunctionResponseTypes).toEqual(["ReportBatchItemFailures"]);
  });
  it("V2 ESM has MaximumConcurrency 5 (>= 2)", () => {
    t.hasResourceProperties("AWS::Lambda::EventSourceMapping", { ScalingConfig: { MaximumConcurrency: 5 } });
  });
  it("env defaults keep the worker consistent with ESM response types", () => {
    t.hasResourceProperties("AWS::Lambda::Function", { FunctionName: "sqsrp-v2-esm", Environment: { Variables: Match.objectLike({ REPORT_BATCH_ITEM_FAILURES: "true", POISON_ENABLED: "true" }) } });
    t.hasResourceProperties("AWS::Lambda::Function", { FunctionName: "sqsrp-v1-esm", Environment: { Variables: Match.objectLike({ REPORT_BATCH_ITEM_FAILURES: "false", SPIKE_PROB: "0.03" }) } });
  });
  it("no reserved concurrency and no provisioned concurrency", () => {
    expect(json).not.toContain("ReservedConcurrentExecutions");
    expect(json).not.toContain("ProvisionedConcurrency");
  });
  it("function roles use scoped actions, never wildcards on resources", () => {
    const stmts = Object.values(t.findResources("AWS::IAM::Policy")).flatMap(
      (p) => (p as { Properties: { PolicyDocument: { Statement: { Action: string | string[]; Resource: unknown }[] } } }).Properties.PolicyDocument.Statement,
    );
    expect(stmts.length).toBeGreaterThan(0);
    for (const s of stmts) expect(JSON.stringify(s.Resource)).not.toBe('"*"');
    const ddb = stmts.filter((s) => JSON.stringify(s.Action).includes("dynamodb:"));
    for (const s of ddb) expect(JSON.stringify(s.Action)).not.toContain("dynamodb:*");
  });
});

describe("pipes", () => {
  it("V4 pipes exist, are STOPPED, REQUEST_RESPONSE, and have no DLQ config (SQS sources have none)", () => {
    const pipes = t.findResources("AWS::Pipes::Pipe");
    expect(Object.keys(pipes)).toHaveLength(2);
    for (const p of Object.values(pipes)) {
      const props = (p as { Properties: Record<string, unknown> }).Properties;
      expect(props.DesiredState).toBe("STOPPED");
      expect(JSON.stringify(props)).toContain("REQUEST_RESPONSE");
      expect(JSON.stringify(props)).not.toContain("DeadLetterConfig");
    }
  });
  it("V1 pipe is not created by CDK, but its role is", () => {
    t.hasResourceProperties("AWS::IAM::Role", { RoleName: "sqsrp-v1-pipe-role" });
    const names = Object.values(t.findResources("AWS::Pipes::Pipe")).map((p) => (p as { Properties: { Name: string } }).Properties.Name);
    expect(names.sort()).toEqual(["sqsrp-v4-pipe-nodlq", "sqsrp-v4-pipe-srcdlq"]);
  });
  it("pipe role is limited to receive/delete/attributes and invoking the target", () => {
    const roles = t.findResources("AWS::IAM::Role", { Properties: { AssumeRolePolicyDocument: { Statement: [{ Principal: { Service: "pipes.amazonaws.com" } }] } } });
    expect(Object.keys(roles)).toHaveLength(2);
    const policies = Object.values(t.findResources("AWS::IAM::Policy")).filter((p) => JSON.stringify(p).includes("pipes-role") || JSON.stringify(p).includes("V1Role") || JSON.stringify(p).includes("V4Role"));
    const actions = new Set(policies.flatMap((p) => JSON.stringify(p).match(/(sqs|lambda):[A-Za-z]+/g) ?? []));
    expect([...actions].sort()).toEqual(["lambda:InvokeFunction", "sqs:DeleteMessage", "sqs:GetQueueAttributes", "sqs:ReceiveMessage"]);
  });
});

describe("observability", () => {
  it("has the dashboard and all saved queries", () => {
    t.hasResourceProperties("AWS::CloudWatch::Dashboard", { DashboardName: "sqsrp-dashboard" });
    expect(Object.keys(t.findResources("AWS::Logs::QueryDefinition"))).toHaveLength(QUERIES.length);
    expect(QUERIES.map((q) => q.name)).toEqual([
      "v1/duplicates", "v1/receive-count", "v1/idempotent-skips", "v2/transitions",
      "v3/group-order", "v3/throughput", "v4/poison-receives", "v4/throughput-by-machine",
    ]);
  });
  it("dashboard uses the Pipes namespace AWS/EventBridge/Pipes", () => {
    const body = JSON.stringify(t.findResources("AWS::CloudWatch::Dashboard"));
    expect(body).toContain("AWS/EventBridge/Pipes");
    expect(body).not.toContain("AWS/Pipes");
  });
  it("log groups retain 7 days", () => {
    t.allResourcesProperties("AWS::Logs::LogGroup", { RetentionInDays: 7 });
  });
});
