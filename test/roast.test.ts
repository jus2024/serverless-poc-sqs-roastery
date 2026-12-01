import { describe, expect, it } from "vitest";
import { buildLot, judgeTransition, MACHINES } from "../src/core/roast.js";
import { businessKey, ledgerSk, queueNameFromArn } from "../src/core/keys.js";

describe("buildLot", () => {
  it("emits the correct milestone order with ascending seq", () => {
    const lot = buildLot({ runId: "r", lotId: "LOT#x", machineId: "F1-R01", startSeq: 10 });
    const ms = lot.filter((m) => m.event_type !== "TEMP").map((m) => m.event_type);
    expect(ms).toEqual(["PREHEAT", "CHARGE", "FIRST_CRACK", "SECOND_CRACK", "DROP"]);
    expect(lot.map((m) => m.seq)).toEqual(lot.map((_, i) => 10 + i));
    expect(lot[0]!.event_type).toBe("PREHEAT");
    expect(lot.at(-1)!.event_type).toBe("DROP");
  });
  it("has 12 machines", () => {
    expect(MACHINES).toHaveLength(12);
    expect(MACHINES[2]).toBe("F1-R03");
  });
});

describe("judgeTransition", () => {
  it("accepts the first PREHEAT and normal flow", () => {
    expect(judgeTransition(undefined, { seq: 1, event_type: "PREHEAT" })).toBe("ok");
    expect(judgeTransition({ lastSeq: 1, lastMilestone: "PREHEAT" }, { seq: 2, event_type: "CHARGE" })).toBe("ok");
    expect(judgeTransition({ lastSeq: 2, lastMilestone: "CHARGE" }, { seq: 3, event_type: "TEMP" })).toBe("ok");
    expect(judgeTransition({ lastSeq: 9, lastMilestone: "DROP" }, { seq: 10, event_type: "PREHEAT" })).toBe("ok");
  });
  it("detects a regression: 1st crack arriving after 2nd crack", () => {
    expect(judgeTransition({ lastSeq: 8, lastMilestone: "SECOND_CRACK" }, { seq: 6, event_type: "FIRST_CRACK" })).toBe("regression");
  });
  it("detects a duplicate (same seq)", () => {
    expect(judgeTransition({ lastSeq: 5, lastMilestone: "CHARGE" }, { seq: 5, event_type: "TEMP" })).toBe("duplicate");
  });
  it("detects an invalid jump forward", () => {
    expect(judgeTransition({ lastSeq: 2, lastMilestone: "CHARGE" }, { seq: 9, event_type: "SECOND_CRACK" })).toBe("invalid");
    expect(judgeTransition(undefined, { seq: 1, event_type: "CHARGE" })).toBe("invalid");
    expect(judgeTransition({ lastSeq: 1, lastMilestone: "PREHEAT" }, { seq: 2, event_type: "TEMP" })).toBe("invalid");
  });
});

describe("keys", () => {
  it("builds business keys", () => {
    expect(businessKey({ schema: 1, run_id: "r", kind: "inspection", lot_id: "LOT#a" })).toBe("LOT#a");
    expect(businessKey({ schema: 1, run_id: "r", kind: "roast_log", lot_id: "L", machine_id: "F1-R03", seq: 17 })).toBe("F1-R03#000017");
  });
  it("sk is stable with idempotency and unique per processing without", () => {
    const a = ledgerSk("k", true, { messageId: "m", envId: "e1", endMs: 1 });
    const b = ledgerSk("k", true, { messageId: "m", envId: "e2", endMs: 2 });
    expect(a).toBe(b);
    const c = ledgerSk("k", false, { messageId: "m", envId: "e1", endMs: 1 });
    const d = ledgerSk("k", false, { messageId: "m", envId: "e2", endMs: 2 });
    expect(c).not.toBe(d);
  });
  it("extracts queue name from ARN", () => {
    expect(queueNameFromArn("arn:aws:sqs:us-west-2:000000000000:sqsrp-x.fifo")).toBe("sqsrp-x.fifo");
  });
});
