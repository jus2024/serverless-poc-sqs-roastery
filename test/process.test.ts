import { GetCommand, PutCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import { describe, expect, it } from "vitest";
import { judgeDelayMs, PoisonMessageError, processMessage } from "../src/core/process.js";
import { loadConfig } from "../src/core/config.js";
import { inspectMsg, makeDeps, rec, roastMsg } from "./helpers.js";

const ctx = { readerType: "lambda-esm" as const, envId: "req-1" };

describe("judgeDelayMs", () => {
  const cfg = loadConfig({ DELAY_BASE_SEC: "20", SPIKE_PROB: "0.03", SPIKE_EXTRA_SEC: "20" });
  it("is 20s normally and 40s on spike", () => {
    expect(judgeDelayMs(cfg, () => 0.5)).toEqual({ ms: 20000, spike: false });
    expect(judgeDelayMs(cfg, () => 0.029)).toEqual({ ms: 40000, spike: true });
  });
  it("boundary: rand == p is not a spike; p=0 never, p=1 always", () => {
    expect(judgeDelayMs(cfg, () => 0.03).spike).toBe(false);
    expect(judgeDelayMs({ ...cfg, spikeProb: 0 }, () => 0).spike).toBe(false);
    expect(judgeDelayMs({ ...cfg, spikeProb: 1 }, () => 0.999).spike).toBe(true);
  });
});

describe("processMessage V1 (inspection)", () => {
  it("sleeps and writes a record with all fields", async () => {
    const { deps, ddbMock, sleeps, logs } = makeDeps();
    ddbMock.on(PutCommand).resolves({});
    const r = await processMessage(deps, rec(inspectMsg()), ctx);
    expect(sleeps).toEqual([20000]);
    expect(r.written).toBe(true);
    expect(r.record).toMatchObject({
      pk: "r1", business_key: "LOT#2026-05-26-001", reader_type: "lambda-esm", env_id: "req-1",
      idempotency: "off", receive_count: 1, first_receive_ms: 1700000000000, sent_at_ms: 1699999999500,
      queue: "sqsrp-test",
    });
    expect(logs.map((l) => l.event)).toEqual(["process_start", "delay_decided", "process_end"]);
  });
  it("without idempotency, the same lot twice gives two distinct records", async () => {
    const { deps, ddbMock } = makeDeps();
    ddbMock.on(PutCommand).resolves({});
    const a = await processMessage(deps, rec(inspectMsg()), { ...ctx, envId: "a" });
    const b = await processMessage(deps, rec(inspectMsg()), { ...ctx, envId: "b" });
    expect(a.record.sk).not.toBe(b.record.sk);
  });
  it("with idempotency the second write is skipped and logged", async () => {
    const { deps, ddbMock, logs } = makeDeps({ idempotency: true });
    ddbMock.on(PutCommand).rejects(new ConditionalCheckFailedException({ message: "x", $metadata: {} }));
    const r = await processMessage(deps, rec(inspectMsg()), ctx);
    expect(r.written).toBe(false);
    expect(logs.some((l) => l.event === "idempotent_skip")).toBe(true);
    expect(r.record.sk).toBe("REC#LOT#2026-05-26-001");
  });
});

describe("processMessage V2-V4 (roast_log)", () => {
  it("updates state, records the transition and prev state", async () => {
    const { deps, ddbMock, sleeps } = makeDeps({ processDelayMs: 200 });
    ddbMock.on(UpdateCommand).resolves({ Attributes: { last_seq: 1, last_milestone: "PREHEAT" } });
    ddbMock.on(PutCommand).resolves({});
    const r = await processMessage(deps, rec(roastMsg({ seq: 2, event_type: "CHARGE", temp_c: 200 }), "m2"), { ...ctx, receiveOrder: 7 });
    expect(r.record).toMatchObject({ business_key: "F1-R03#000002", transition: "ok", prev_seq: 1, prev_state: "PREHEAT", receive_order: 7, machine_id: "F1-R03" });
    expect(sleeps).toEqual([200]);
  });
  it("flags a regression", async () => {
    const { deps, ddbMock, logs } = makeDeps();
    ddbMock.on(UpdateCommand).rejects(new ConditionalCheckFailedException({ message: "x", $metadata: {} }));
    ddbMock.on(GetCommand).resolves({ Item: { last_seq: 8, last_milestone: "SECOND_CRACK" } });
    ddbMock.on(PutCommand).resolves({});
    const r = await processMessage(deps, rec(roastMsg({ seq: 6, event_type: "FIRST_CRACK" })), ctx);
    expect(r.record.transition).toBe("regression");
    expect(logs.some((l) => l.event === "invalid_transition")).toBe(true);
  });
  it("poison: fails every time and does not touch the state or ledger", async () => {
    const { deps, ddbMock } = makeDeps();
    for (let i = 0; i < 3; i++) {
      await expect(processMessage(deps, rec(roastMsg({ temp_c: 9999 })), ctx)).rejects.toBeInstanceOf(PoisonMessageError);
    }
    expect(ddbMock.calls()).toHaveLength(0);
  });
  it("POISON_ENABLED=false processes the anomalous message", async () => {
    const { deps, ddbMock } = makeDeps({ poisonEnabled: false });
    ddbMock.on(UpdateCommand).resolves({});
    ddbMock.on(PutCommand).resolves({});
    const r = await processMessage(deps, rec(roastMsg({ temp_c: 9999 })), ctx);
    expect(r.written).toBe(true);
  });
  it("a normal temperature at the threshold is not poison", async () => {
    const { deps, ddbMock } = makeDeps();
    ddbMock.on(UpdateCommand).resolves({});
    ddbMock.on(PutCommand).resolves({});
    await expect(processMessage(deps, rec(roastMsg({ temp_c: 300 })), ctx)).resolves.toBeTruthy();
  });
});
