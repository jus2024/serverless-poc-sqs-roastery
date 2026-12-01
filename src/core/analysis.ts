import type { LedgerRecord } from "./types.js";

export type Rec = LedgerRecord;

export function percentile(sorted: number[], p: number): number | undefined {
  if (sorted.length === 0) return undefined;
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
}

export interface V1Analysis {
  sent: number;
  ledgerRecords: number;
  distinctKeys: number;
  /** ledger records minus messages sent: the number of duplicate records */
  duplicateRecords: number;
  /** sent messages that never reached the ledger */
  missing: number;
  keysProcessedMoreThanOnce: number;
  receiveCountDistribution: Record<string, number>;
  /** processing durations (ms) */
  durationMs: { p50?: number; p95?: number; max?: number };
}

export function analyzeV1(recs: Rec[], sent: number): V1Analysis {
  const perKey = new Map<string, number>();
  const rc: Record<string, number> = {};
  for (const r of recs) {
    perKey.set(r.business_key, (perKey.get(r.business_key) ?? 0) + 1);
    const k = String(r.receive_count ?? "?");
    rc[k] = (rc[k] ?? 0) + 1;
  }
  const dur = recs.map((r) => r.end_ms - r.start_ms).sort((a, b) => a - b);
  return {
    sent,
    ledgerRecords: recs.length,
    distinctKeys: perKey.size,
    duplicateRecords: recs.length - sent,
    missing: Math.max(0, sent - perKey.size),
    keysProcessedMoreThanOnce: [...perKey.values()].filter((n) => n > 1).length,
    receiveCountDistribution: rc,
    durationMs: { p50: percentile(dur, 50), p95: percentile(dur, 95), max: dur.at(-1) },
  };
}

export type OrderBy = "receive_order" | "start_ms";

export interface OrderAnalysis {
  by: OrderBy;
  messages: number;
  /** messages that were processed after a higher seq of the same machine */
  lateMessages: number;
  lots: number;
  lotsOutOfOrder: number;
  machinesOutOfOrder: number;
  transitions: Record<string, number>;
}

const keyOf = (r: Rec, by: OrderBy) => (by === "receive_order" ? r.receive_order : r.start_ms) ?? 0;

/** Count seq inversions in processing order (receive_order for the single self worker, start_ms otherwise). */
export function analyzeOrder(recs: Rec[], by: OrderBy): OrderAnalysis {
  const rows = recs.filter((r) => r.machine_id !== undefined && r.seq !== undefined);
  const sorted = [...rows].sort((a, b) => keyOf(a, by) - keyOf(b, by) || a.end_ms - b.end_ms);
  const maxByMachine = new Map<string, number>();
  const maxByLot = new Map<string, number>();
  const lots = new Set<string>();
  const lotsBad = new Set<string>();
  const machinesBad = new Set<string>();
  let late = 0;
  for (const r of sorted) {
    const m = r.machine_id as string;
    const lot = `${m}|${r.lot_id}`;
    lots.add(lot);
    const seq = r.seq as number;
    if (seq < (maxByMachine.get(m) ?? -Infinity)) {
      late++;
      machinesBad.add(m);
    }
    if (seq < (maxByLot.get(lot) ?? -Infinity)) lotsBad.add(lot);
    maxByMachine.set(m, Math.max(seq, maxByMachine.get(m) ?? -Infinity));
    maxByLot.set(lot, Math.max(seq, maxByLot.get(lot) ?? -Infinity));
  }
  const transitions: Record<string, number> = {};
  for (const r of rows) transitions[r.transition ?? "?"] = (transitions[r.transition ?? "?"] ?? 0) + 1;
  return { by, messages: rows.length, lateMessages: late, lots: lots.size, lotsOutOfOrder: lotsBad.size, machinesOutOfOrder: machinesBad.size, transitions };
}

export interface ParallelismAnalysis {
  messages: number;
  peakConcurrentProcessing: number;
  peakConcurrentGroups: number;
  spanSec: number;
  throughputPerSec: number;
  endToEndMs: { p50?: number; p95?: number; max?: number };
}

/** Sweep-line over [start_ms, end_ms] intervals. */
export function analyzeParallelism(recs: Rec[]): ParallelismAnalysis {
  const ev: { t: number; d: 1 | -1; g: string }[] = [];
  for (const r of recs) {
    const g = r.machine_id ?? "-";
    ev.push({ t: r.start_ms, d: 1, g }, { t: r.end_ms, d: -1, g });
  }
  // at the same instant, ends are applied before starts (no false overlap)
  ev.sort((a, b) => a.t - b.t || a.d - b.d);
  const perGroup = new Map<string, number>();
  let cur = 0;
  let peak = 0;
  let peakG = 0;
  let activeGroups = 0;
  for (const e of ev) {
    const before = perGroup.get(e.g) ?? 0;
    const after = before + e.d;
    perGroup.set(e.g, after);
    cur += e.d;
    if (before === 0 && after > 0) activeGroups++;
    if (before > 0 && after === 0) activeGroups--;
    peak = Math.max(peak, cur);
    peakG = Math.max(peakG, activeGroups);
  }
  const starts = recs.map((r) => r.start_ms);
  const ends = recs.map((r) => r.end_ms);
  const span = recs.length ? (Math.max(...ends) - Math.min(...starts)) / 1000 : 0;
  const e2e = recs.filter((r) => r.sent_at_ms !== undefined).map((r) => r.end_ms - (r.sent_at_ms as number)).sort((a, b) => a - b);
  return {
    messages: recs.length,
    peakConcurrentProcessing: peak,
    peakConcurrentGroups: peakG,
    spanSec: Number(span.toFixed(2)),
    throughputPerSec: span > 0 ? Number((recs.length / span).toFixed(2)) : 0,
    endToEndMs: { p50: percentile(e2e, 50), p95: percentile(e2e, 95), max: e2e.at(-1) },
  };
}

export interface PoisonEvent {
  /** epoch ms of the log event */
  ts: number;
  business_key: string;
  machine_id: string;
  receive_count?: number;
}

export interface V4Analysis {
  poisonKeys: string[];
  attemptsPerKey: Record<string, number>;
  maxReceiveCount: Record<string, number | undefined>;
  firstPoisonMs?: number;
  lastPoisonMs?: number;
  /** per poisoned machine: ms from the first failure to the next successful message of the same machine (undefined = still blocked) */
  blockedMs: Record<string, number | undefined>;
  /** messages of OTHER machines processed while the poison was failing */
  othersProcessedDuringPoison: number;
  dlqDepth?: number;
}

export function analyzeV4(recs: Rec[], events: PoisonEvent[], dlqDepth?: number): V4Analysis {
  const attempts: Record<string, number> = {};
  const maxRc: Record<string, number | undefined> = {};
  const firstByMachine = new Map<string, { ts: number; seq: number }>();
  for (const e of events) {
    attempts[e.business_key] = (attempts[e.business_key] ?? 0) + 1;
    maxRc[e.business_key] = Math.max(maxRc[e.business_key] ?? 0, e.receive_count ?? 0) || undefined;
    const seq = Number(e.business_key.split("#")[1]);
    const cur = firstByMachine.get(e.machine_id);
    if (!cur || e.ts < cur.ts) firstByMachine.set(e.machine_id, { ts: e.ts, seq });
  }
  const blocked: Record<string, number | undefined> = {};
  for (const [m, f] of firstByMachine) {
    const next = recs
      .filter((r) => r.machine_id === m && (r.seq as number) > f.seq)
      .map((r) => r.start_ms)
      .sort((a, b) => a - b)[0];
    blocked[m] = next === undefined ? undefined : next - f.ts;
  }
  const ts = events.map((e) => e.ts);
  const first = ts.length ? Math.min(...ts) : undefined;
  const last = ts.length ? Math.max(...ts) : undefined;
  const poisonMachines = new Set(firstByMachine.keys());
  const others =
    first === undefined || last === undefined
      ? 0
      : recs.filter((r) => !poisonMachines.has(r.machine_id as string) && r.start_ms >= first && r.start_ms <= last).length;
  return {
    poisonKeys: Object.keys(attempts).sort(),
    attemptsPerKey: attempts,
    maxReceiveCount: maxRc,
    firstPoisonMs: first,
    lastPoisonMs: last,
    blockedMs: blocked,
    othersProcessedDuringPoison: others,
    dlqDepth,
  };
}
