import type { EventType, Milestone, RoasteryMessage, Transition } from "./types.js";

/** Machines: 2 factories x 6 roasters = 12 groups (placeholder naming, see requirements). */
export const MACHINES: string[] = ["F1", "F2"].flatMap((f) =>
  [1, 2, 3, 4, 5, 6].map((n) => `${f}-R${String(n).padStart(2, "0")}`),
);

export const MILESTONE_ORDER: Milestone[] = ["PREHEAT", "CHARGE", "FIRST_CRACK", "SECOND_CRACK", "DROP"];

/** milestone -> allowed next milestone (a new lot starts again at PREHEAT after DROP). */
const NEXT: Record<Milestone, Milestone> = {
  PREHEAT: "CHARGE",
  CHARGE: "FIRST_CRACK",
  FIRST_CRACK: "SECOND_CRACK",
  SECOND_CRACK: "DROP",
  DROP: "PREHEAT",
};

export function isMilestone(e: EventType): e is Milestone {
  return e !== "TEMP";
}

export interface PrevState {
  lastSeq?: number;
  lastMilestone?: Milestone;
}

/**
 * Judge an arrival against the machine state *before* it was applied.
 * regression: seq lower than the last applied seq (arrived late)
 * duplicate : same seq as the last applied seq (redelivery)
 * invalid   : seq moves forward but the milestone sequence is broken
 */
export function judgeTransition(prev: PrevState | undefined, ev: { seq: number; event_type: EventType }): Transition {
  if (prev?.lastSeq !== undefined) {
    if (ev.seq < prev.lastSeq) return "regression";
    if (ev.seq === prev.lastSeq) return "duplicate";
  }
  const last = prev?.lastMilestone;
  if (ev.event_type === "TEMP") {
    // temperature logs are only valid while roasting (after CHARGE, before DROP)
    return last === "CHARGE" || last === "FIRST_CRACK" || last === "SECOND_CRACK" ? "ok" : "invalid";
  }
  if (last === undefined) return ev.event_type === "PREHEAT" ? "ok" : "invalid";
  return NEXT[last] === ev.event_type ? "ok" : "invalid";
}

export interface LotOptions {
  runId: string;
  lotId: string;
  machineId: string;
  /** seq of the first message of this lot */
  startSeq: number;
  /** TEMP messages after CHARGE / after FIRST_CRACK / after SECOND_CRACK */
  tempsPerPhase?: [number, number, number];
}

function tempFor(ev: EventType, i: number): number {
  switch (ev) {
    case "PREHEAT": return 180;
    case "CHARGE": return 200;
    case "FIRST_CRACK": return 196;
    case "SECOND_CRACK": return 224;
    case "DROP": return 230;
    default: return 150 + Math.min(i * 3, 60);
  }
}

/** One lot in its correct order: PREHEAT, CHARGE, TEMP*, FIRST_CRACK, TEMP*, SECOND_CRACK, TEMP*, DROP. */
export function buildLot(o: LotOptions): RoasteryMessage[] {
  const [a, b, c] = o.tempsPerPhase ?? [3, 3, 3];
  const plan: EventType[] = [
    "PREHEAT", "CHARGE",
    ...Array<EventType>(a).fill("TEMP"),
    "FIRST_CRACK",
    ...Array<EventType>(b).fill("TEMP"),
    "SECOND_CRACK",
    ...Array<EventType>(c).fill("TEMP"),
    "DROP",
  ];
  return plan.map((event_type, i) => ({
    schema: 1,
    run_id: o.runId,
    kind: "roast_log",
    lot_id: o.lotId,
    machine_id: o.machineId,
    seq: o.startSeq + i,
    event_type,
    temp_c: tempFor(event_type, i),
  }));
}

export function lotId(date: string, n: number): string {
  return `LOT#${date}-${String(n).padStart(3, "0")}`;
}
