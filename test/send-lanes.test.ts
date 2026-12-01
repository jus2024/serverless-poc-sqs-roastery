import { describe, expect, it } from "vitest";
import { chunkSizeFor, planLanes } from "../src/core/send-lanes.js";
import { planSeed, type SeedOptions } from "../src/core/seed-plan.js";

const base: SeedOptions = { scenario: "v3", runId: "r", count: 0, lots: 3, groups: 6, interleave: true, poisonRate: 0, fifo: true, date: "2026-05-26" };

describe("planLanes", () => {
  it("keeps every machine in one lane, in ascending seq order, and loses nothing", () => {
    const planned = planSeed(base);
    const lanes = planLanes(planned, 8, 4);
    expect(lanes).toHaveLength(6);
    const flat = lanes.flat().flatMap((c) => c.messages);
    expect(flat).toHaveLength(planned.length);
    for (const lane of lanes) {
      const msgs = lane.flatMap((c) => c.messages);
      expect(new Set(msgs.map((m) => m.body.machine_id)).size).toBe(1);
      const seqs = msgs.map((m) => m.body.seq as number);
      expect(seqs).toEqual([...seqs].sort((a, b) => a - b));
    }
  });
  it("chunks are at most 10 and firstIndex increases within a lane", () => {
    const lanes = planLanes(planSeed(base), 8, 50);
    for (const lane of lanes) {
      for (const c of lane) expect(c.messages.length).toBeLessThanOrEqual(10);
      const idx = lane.map((c) => c.firstIndex);
      expect(idx).toEqual([...idx].sort((a, b) => a - b));
    }
  });
  it("V1 is spread round-robin over maxLanes", () => {
    const planned = planSeed({ ...base, scenario: "v1", count: 20, fifo: false });
    const lanes = planLanes(planned, 4, 10);
    expect(lanes).toHaveLength(4);
    expect(lanes.flat().flatMap((c) => c.messages)).toHaveLength(20);
  });
});

describe("chunkSizeFor", () => {
  it("about one call per lane per second", () => {
    expect(chunkSizeFor(50, 6)).toBe(8);
    expect(chunkSizeFor(5, 6)).toBe(1);
    expect(chunkSizeFor(500, 6)).toBe(10);
    expect(chunkSizeFor(0, 6)).toBe(10);
  });
});
