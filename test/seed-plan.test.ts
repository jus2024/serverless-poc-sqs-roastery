import { describe, expect, it } from "vitest";
import { planSeed, POISON_TEMP_C, type SeedOptions } from "../src/core/seed-plan.js";

const base: SeedOptions = { scenario: "v3", runId: "r", count: 0, lots: 2, groups: 3, interleave: false, poisonRate: 0, fifo: true, date: "2026-05-26" };

describe("planSeed", () => {
  it("V1: one inspection message per lot, no group", () => {
    const p = planSeed({ ...base, scenario: "v1", count: 5, fifo: false });
    expect(p).toHaveLength(5);
    expect(new Set(p.map((x) => x.body.lot_id)).size).toBe(5);
    expect(p[0]!.groupId).toBeUndefined();
  });
  it("roast: each machine's seq is ascending 1..n with no gaps, in both interleave modes", () => {
    for (const interleave of [false, true]) {
      const p = planSeed({ ...base, interleave });
      for (const m of ["F1-R01", "F1-R02", "F1-R03"]) {
        const seqs = p.filter((x) => x.body.machine_id === m).map((x) => x.body.seq);
        expect(seqs).toEqual(seqs.map((_, i) => i + 1));
      }
    }
  });
  it("FIFO: group id is the machine and dedup id is explicit and unique", () => {
    const p = planSeed(base);
    expect(p.every((x) => x.groupId === x.body.machine_id)).toBe(true);
    expect(new Set(p.map((x) => x.dedupId)).size).toBe(p.length);
    expect(p[0]!.dedupId).toBe("r#F1-R01#1");
  });
  it("standard queue has no group/dedup", () => {
    const p = planSeed({ ...base, fifo: false });
    expect(p.every((x) => x.groupId === undefined && x.dedupId === undefined)).toBe(true);
  });
  it("interleave spreads machines; non-interleave keeps machines contiguous", () => {
    const a = planSeed({ ...base, interleave: true }).slice(0, 3).map((x) => x.body.machine_id);
    expect(a).toEqual(["F1-R01", "F1-R02", "F1-R03"]);
    const b = planSeed({ ...base, interleave: false }).slice(0, 3).map((x) => x.body.machine_id);
    expect(new Set(b).size).toBe(1);
  });
  it("every lot starts with PREHEAT and ends with DROP", () => {
    const p = planSeed({ ...base, groups: 1 });
    const ev = p.map((x) => x.body.event_type);
    expect(ev[0]).toBe("PREHEAT");
    expect(ev.at(-1)).toBe("DROP");
    expect(ev.filter((e) => e === "PREHEAT")).toHaveLength(2);
  });
  it("groups 1/6/12 produce that many distinct groups", () => {
    for (const g of [1, 6, 12]) expect(new Set(planSeed({ ...base, groups: g }).map((x) => x.groupId)).size).toBe(g);
  });
  it("poison: only the chosen machine's TEMP messages, every Nth", () => {
    const p = planSeed({ ...base, poisonMachine: "F1-R03", poisonRate: 0.25, lots: 3 });
    const poisoned = p.filter((x) => x.body.temp_c === POISON_TEMP_C);
    expect(poisoned.length).toBeGreaterThan(0);
    expect(poisoned.every((x) => x.body.machine_id === "F1-R03" && x.body.event_type === "TEMP")).toBe(true);
    const temps = p.filter((x) => x.body.machine_id === "F1-R03" && x.body.event_type === "TEMP");
    expect(poisoned.length).toBe(Math.floor(temps.length / 4));
  });
  it("rejects a poison machine outside the selected groups", () => {
    expect(() => planSeed({ ...base, groups: 2, poisonMachine: "F1-R03", poisonRate: 0.5 })).toThrow();
  });
});
