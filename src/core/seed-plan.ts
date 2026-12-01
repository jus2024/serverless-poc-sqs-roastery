import { buildLot, lotId, MACHINES } from "./roast.js";
import type { RoasteryMessage } from "./types.js";

export interface SeedOptions {
  scenario: "v1" | "v2" | "v3" | "v4";
  runId: string;
  /** V1: number of inspection messages. */
  count: number;
  /** V2-V4: lots per machine. */
  lots: number;
  /** V2-V4: number of machines (first N of the 12). */
  groups: number;
  interleave: boolean;
  poisonMachine?: string;
  /** fraction of the poison machine's TEMP messages that get an anomalous value (0..1) */
  poisonRate: number;
  fifo: boolean;
  /** YYYY-MM-DD used in lot ids */
  date: string;
  tempsPerPhase?: [number, number, number];
}

export interface PlannedMessage {
  body: RoasteryMessage;
  groupId?: string;
  dedupId?: string;
}

export const POISON_TEMP_C = 9999;

export function planSeed(o: SeedOptions): PlannedMessage[] {
  if (o.scenario === "v1") {
    return Array.from({ length: o.count }, (_, i) => ({
      body: { schema: 1, run_id: o.runId, kind: "inspection", lot_id: lotId(o.date, i + 1) },
    }));
  }
  if (o.groups < 1 || o.groups > MACHINES.length) throw new Error(`--groups must be 1..${MACHINES.length}`);
  const machines = MACHINES.slice(0, o.groups);
  if (o.poisonMachine && !machines.includes(o.poisonMachine)) {
    throw new Error(`poison machine ${o.poisonMachine} is not among the first ${o.groups} machines`);
  }
  const every = o.poisonRate > 0 ? Math.max(1, Math.round(1 / o.poisonRate)) : 0;

  const perMachine: RoasteryMessage[][] = machines.map((m, mi) => {
    const out: RoasteryMessage[] = [];
    let seq = 1;
    let lotNo = mi * o.lots;
    let tempCount = 0;
    for (let l = 0; l < o.lots; l++) {
      lotNo++;
      const lot = buildLot({ runId: o.runId, lotId: lotId(o.date, lotNo), machineId: m, startSeq: seq, tempsPerPhase: o.tempsPerPhase });
      for (const msg of lot) {
        if (m === o.poisonMachine && every > 0 && msg.event_type === "TEMP") {
          tempCount++;
          if (tempCount % every === 0) msg.temp_c = POISON_TEMP_C;
        }
        out.push(msg);
      }
      seq += lot.length;
    }
    return out;
  });

  const ordered: RoasteryMessage[] = [];
  if (o.interleave) {
    const max = Math.max(...perMachine.map((a) => a.length));
    for (let i = 0; i < max; i++) for (const a of perMachine) if (a[i]) ordered.push(a[i]!);
  } else {
    for (const a of perMachine) ordered.push(...a);
  }
  return ordered.map((body) => ({
    body,
    ...(o.fifo ? { groupId: body.machine_id, dedupId: `${o.runId}#${body.machine_id}#${body.seq}` } : {}),
  }));
}
