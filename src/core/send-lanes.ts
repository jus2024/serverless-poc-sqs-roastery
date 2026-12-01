import type { PlannedMessage } from "./seed-plan.js";

export interface Chunk {
  /** index (in the original plan order) of the first message: its due time is index / rate */
  firstIndex: number;
  messages: PlannedMessage[];
}

/**
 * Split the plan into lanes that are sent concurrently.
 * - Roast logs: all messages of one machine go to the same lane, in plan order, so per-machine send order
 *   (and FIFO group order) is preserved. Different machines may be sent concurrently.
 * - V1 (no machine): round-robin over `maxLanes` lanes.
 * Each lane is cut into chunks of at most `chunkSize` (<= 10, SendMessageBatch limit).
 */
export function planLanes(planned: PlannedMessage[], maxLanes: number, chunkSize: number): Chunk[][] {
  const size = Math.max(1, Math.min(10, Math.floor(chunkSize)));
  const laneOf = new Map<string, number>();
  const lanes: { idx: number; m: PlannedMessage }[][] = [];
  planned.forEach((m, idx) => {
    let lane: number;
    const machine = m.body.machine_id;
    if (machine) {
      if (!laneOf.has(machine)) laneOf.set(machine, laneOf.size);
      lane = laneOf.get(machine)!;
    } else lane = idx % Math.max(1, maxLanes);
    (lanes[lane] ??= []).push({ idx, m });
  });
  return lanes.filter(Boolean).map((l) => {
    const out: Chunk[] = [];
    for (let i = 0; i < l.length; i += size) {
      const part = l.slice(i, i + size);
      out.push({ firstIndex: part[0]!.idx, messages: part.map((x) => x.m) });
    }
    return out;
  });
}

/** Chunk size so that each lane needs about one call per second at the requested rate. */
export function chunkSizeFor(rate: number, lanes: number): number {
  if (rate <= 0) return 10;
  return Math.max(1, Math.min(10, Math.round(rate / Math.max(1, lanes))));
}
