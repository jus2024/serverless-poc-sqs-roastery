import { ChangeMessageVisibilityCommand, DeleteMessageCommand, ReceiveMessageCommand, SQSClient } from "@aws-sdk/client-sqs";
import { PutCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { mockClient } from "aws-sdk-client-mock";
import { describe, expect, it } from "vitest";
import { runSelfWorker } from "../src/core/self-worker.js";
import { inspectMsg, makeDeps, roastMsg } from "./helpers.js";

const opts = { queueUrl: "http://q", queueName: "sqsrp-test", visibility: 30, heartbeatSec: 0, batch: 10, waitTimeSec: 0, idleExitSec: 0, envId: "host#1" };
const sqsMsg = (id: string, body: object) => ({ MessageId: id, ReceiptHandle: `h-${id}`, Body: JSON.stringify(body), Attributes: { ApproximateReceiveCount: "1" } });

function run(messages: ReturnType<typeof sqsMsg>[], o = opts, deps = makeDeps()) {
  const sqs = new SQSClient({ region: "us-west-2" });
  const sqsMock = mockClient(sqs);
  const signal = { stopped: false };
  sqsMock.on(ReceiveMessageCommand).callsFake(async () => {
    signal.stopped = true; // single receive then stop
    return { Messages: messages };
  });
  sqsMock.on(DeleteMessageCommand).resolves({});
  sqsMock.on(ChangeMessageVisibilityCommand).resolves({});
  deps.ddbMock.on(UpdateCommand).resolves({});
  deps.ddbMock.on(PutCommand).resolves({});
  return { ...deps, sqsMock, promise: () => runSelfWorker(sqs, deps.deps, o, signal) };
}

describe("self worker", () => {
  it("processes in received order, records receive_order and deletes on success", async () => {
    const r = run([sqsMsg("a", roastMsg({ seq: 1 })), sqsMsg("b", roastMsg({ seq: 3, event_type: "TEMP" })), sqsMsg("c", roastMsg({ seq: 2, event_type: "CHARGE" }))]);
    const stats = await r.promise();
    expect(stats).toMatchObject({ received: 3, processed: 3, failed: 0 });
    const puts = r.ddbMock.commandCalls(PutCommand).map((c) => c.args[0].input.Item!);
    expect(puts.map((p) => [p.message_id, p.receive_order, p.reader_type])).toEqual([["a", 1, "self-worker"], ["b", 2, "self-worker"], ["c", 3, "self-worker"]]);
    expect(r.sqsMock.commandCalls(DeleteMessageCommand)).toHaveLength(3);
    expect(r.sqsMock.commandCalls(ReceiveMessageCommand)[0]!.args[0].input.VisibilityTimeout).toBe(30);
  });
  it("does not delete a failed message", async () => {
    const r = run([sqsMsg("p", roastMsg({ temp_c: 9999 })), sqsMsg("ok", roastMsg({ seq: 2, event_type: "CHARGE" }))]);
    const stats = await r.promise();
    expect(stats).toMatchObject({ processed: 1, failed: 1 });
    const deleted = r.sqsMock.commandCalls(DeleteMessageCommand).map((c) => c.args[0].input.ReceiptHandle);
    expect(deleted).toEqual(["h-ok"]);
  });
  it("heartbeat extends visibility while processing and uses reader type self-worker-heartbeat", async () => {
    const deps = makeDeps({ delayBaseSec: 0.05, spikeProb: 0 }, {
      sleep: (ms) => new Promise((res) => setTimeout(res, ms)),
    });
    const r = run([sqsMsg("v", inspectMsg())], { ...opts, heartbeatSec: 0.01, visibility: 30 }, deps);
    const stats = await r.promise();
    expect(stats.heartbeats).toBeGreaterThan(0);
    const calls = r.sqsMock.commandCalls(ChangeMessageVisibilityCommand);
    expect(calls.length).toBeGreaterThan(0);
    expect(calls[0]!.args[0].input).toMatchObject({ ReceiptHandle: "h-v", VisibilityTimeout: 30 });
    expect(r.ddbMock.commandCalls(PutCommand)[0]!.args[0].input.Item!.reader_type).toBe("self-worker-heartbeat");
  });
  it("no heartbeat calls when heartbeat is off", async () => {
    const r = run([sqsMsg("v", inspectMsg())], opts, makeDeps({ delayBaseSec: 0, spikeProb: 0 }));
    await r.promise();
    expect(r.sqsMock.commandCalls(ChangeMessageVisibilityCommand)).toHaveLength(0);
  });
});
