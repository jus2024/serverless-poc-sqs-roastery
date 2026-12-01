import { describe, expect, it } from "vitest";
import { analyzeOrder, analyzeParallelism, analyzeV1, analyzeV4, percentile, type Rec } from "../src/core/analysis.js";

let n = 0;
const r = (o: Partial<Rec>): Rec => ({
  pk: "r", sk: String(++n), message_id: `m${n}`, business_key: "k", start_ms: 0, end_ms: 1,
  reader_type: "lambda-esm", env_id: "e", idempotency: "off", ...o,
});

describe("analyzeV1", () => {
  it("counts duplicate records as ledger records minus sent", () => {
    const recs = [r({ business_key: "a", receive_count: 1 }), r({ business_key: "b", receive_count: 1 }), r({ business_key: "b", receive_count: 2 }), r({ business_key: "c", receive_count: 1 })];
    const a = analyzeV1(recs, 3);
    expect(a).toMatchObject({ ledgerRecords: 4, distinctKeys: 3, duplicateRecords: 1, missing: 0, keysProcessedMoreThanOnce: 1 });
    expect(a.receiveCountDistribution).toEqual({ "1": 3, "2": 1 });
  });
  it("reports missing messages", () => {
    expect(analyzeV1([r({ business_key: "a" })], 3)).toMatchObject({ missing: 2, duplicateRecords: -2 });
  });
});

describe("analyzeOrder", () => {
  const m = (seq: number, t: number, lot = "L1", machine = "M1") => r({ machine_id: machine, lot_id: lot, seq, start_ms: t, end_ms: t + 1, receive_order: t, transition: "ok" });
  it("0 for an ordered run", () => {
    const a = analyzeOrder([m(1, 1), m(2, 2), m(3, 3)], "start_ms");
    expect(a).toMatchObject({ lateMessages: 0, lotsOutOfOrder: 0, lots: 1, machinesOutOfOrder: 0 });
  });
  it("counts late messages and out-of-order lots", () => {
    const a = analyzeOrder([m(1, 1), m(3, 2), m(2, 3), m(4, 4, "L2"), m(5, 5, "L2")], "start_ms");
    expect(a).toMatchObject({ lateMessages: 1, lots: 2, lotsOutOfOrder: 1, machinesOutOfOrder: 1 });
  });
  it("sorts by the chosen key, not by input order", () => {
    const rows = [m(2, 20), m(1, 10)];
    expect(analyzeOrder(rows, "receive_order").lateMessages).toBe(0);
    expect(analyzeOrder([{ ...rows[0]!, receive_order: 1 }, { ...rows[1]!, receive_order: 2 }], "receive_order").lateMessages).toBe(1);
  });
  it("keeps machines independent and aggregates transitions", () => {
    const a = analyzeOrder([m(5, 1, "L1", "A"), m(1, 2, "L2", "B"), { ...m(2, 3, "L2", "B"), transition: "regression" }], "start_ms");
    expect(a.lateMessages).toBe(0);
    expect(a.transitions).toEqual({ ok: 2, regression: 1 });
  });
});

describe("analyzeParallelism", () => {
  const p = (machine: string, s: number, e: number) => r({ machine_id: machine, start_ms: s, end_ms: e });
  it("peak groups follows the number of overlapping groups", () => {
    const a = analyzeParallelism([p("A", 0, 10), p("B", 5, 15), p("C", 8, 12), p("A", 20, 30)]);
    expect(a.peakConcurrentGroups).toBe(3);
    expect(a.peakConcurrentProcessing).toBe(3);
  });
  it("same group processed concurrently counts once as a group", () => {
    const a = analyzeParallelism([p("A", 0, 10), p("A", 5, 15)]);
    expect(a).toMatchObject({ peakConcurrentGroups: 1, peakConcurrentProcessing: 2 });
  });
  it("back-to-back intervals do not overlap", () => {
    expect(analyzeParallelism([p("A", 0, 10), p("B", 10, 20)]).peakConcurrentProcessing).toBe(1);
  });
  it("throughput = messages / span", () => {
    expect(analyzeParallelism([p("A", 0, 1000), p("B", 1000, 2000)]).throughputPerSec).toBe(1);
  });
  it("handles empty input", () => {
    expect(analyzeParallelism([])).toMatchObject({ messages: 0, peakConcurrentGroups: 0, throughputPerSec: 0 });
  });
});

describe("analyzeV4", () => {
  const ok = (machine: string, seq: number, t: number) => r({ machine_id: machine, seq, start_ms: t, end_ms: t + 1 });
  it("measures blocked time for the poisoned machine and progress of others", () => {
    const events = [
      { ts: 1000, business_key: "F1-R03#000005", machine_id: "F1-R03", receive_count: 1 },
      { ts: 2000, business_key: "F1-R03#000005", machine_id: "F1-R03", receive_count: 2 },
      { ts: 3000, business_key: "F1-R03#000005", machine_id: "F1-R03", receive_count: 5 },
    ];
    const recs = [ok("F1-R03", 4, 500), ok("F1-R03", 6, 9000), ok("F1-R01", 1, 1500), ok("F1-R01", 2, 2500), ok("F1-R01", 3, 9500)];
    const a = analyzeV4(recs, events, 1);
    expect(a.attemptsPerKey).toEqual({ "F1-R03#000005": 3 });
    expect(a.maxReceiveCount["F1-R03#000005"]).toBe(5);
    expect(a.blockedMs["F1-R03"]).toBe(8000);
    expect(a.othersProcessedDuringPoison).toBe(2);
    expect(a.dlqDepth).toBe(1);
  });
  it("blocked stays undefined while nothing after the poison was processed", () => {
    const a = analyzeV4([ok("F1-R03", 4, 500)], [{ ts: 1000, business_key: "F1-R03#000005", machine_id: "F1-R03" }]);
    expect(a.blockedMs["F1-R03"]).toBeUndefined();
  });
});

describe("percentile", () => {
  it("nearest rank", () => {
    expect(percentile([1, 2, 3, 4], 50)).toBe(2);
    expect(percentile([1, 2, 3, 4], 95)).toBe(4);
    expect(percentile([], 50)).toBeUndefined();
  });
});
