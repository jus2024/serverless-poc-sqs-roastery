import { mockClient } from "aws-sdk-client-mock";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { createLogger } from "../src/core/logger.js";
import { loadConfig, type WorkerConfig } from "../src/core/config.js";
import type { Deps } from "../src/core/process.js";
import type { RoasteryMessage, SqsRecordLike } from "../src/core/types.js";

export function makeDeps(over: Partial<WorkerConfig> = {}, extra: Partial<Deps> = {}) {
  const logs: Record<string, unknown>[] = [];
  const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({ region: "us-west-2" }));
  const ddbMock = mockClient(ddb);
  let t = 1_000_000;
  const sleeps: number[] = [];
  const deps: Deps = {
    ddb,
    table: "t",
    cfg: { ...loadConfig({}), ...over },
    log: createLogger({}, (l) => logs.push(JSON.parse(l))),
    now: () => (t += 10),
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    rand: () => 0.5,
    ...extra,
  };
  return { deps, ddbMock, logs, sleeps };
}

export function roastMsg(over: Partial<RoasteryMessage> = {}): RoasteryMessage {
  return {
    schema: 1,
    run_id: "r1",
    kind: "roast_log",
    lot_id: "LOT#2026-05-26-001",
    machine_id: "F1-R03",
    seq: 1,
    event_type: "PREHEAT",
    temp_c: 180,
    ...over,
  };
}

export function inspectMsg(lot = "LOT#2026-05-26-001"): RoasteryMessage {
  return { schema: 1, run_id: "r1", kind: "inspection", lot_id: lot };
}

export function rec(msg: RoasteryMessage, id = "m1", over: Partial<SqsRecordLike> = {}): SqsRecordLike {
  return {
    messageId: id,
    body: JSON.stringify(msg),
    attributes: { ApproximateReceiveCount: "1", ApproximateFirstReceiveTimestamp: "1700000000000", SentTimestamp: "1699999999000" },
    messageAttributes: { sent_at_ms: { stringValue: "1699999999500", dataType: "Number" } },
    eventSourceARN: "arn:aws:sqs:us-west-2:000000000000:sqsrp-test",
    ...over,
  };
}
