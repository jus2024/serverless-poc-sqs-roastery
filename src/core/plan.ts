import { parse } from "yaml";

export type Scenario = "v1" | "v2" | "v3" | "v4";
export type ReaderKind = "lambda-esm" | "pipe" | "self-worker" | "self-worker-heartbeat";

export interface DrainSpec {
  /** "empty": wait until the queue has no visible/in-flight messages. "fixed": wait fixed_sec. */
  until: "empty" | "fixed";
  fixed_sec?: number;
  timeout_sec: number;
  settle_sec: number;
}

export interface Conditions {
  visibility?: number;
  /** function timeout to end up with (V1: raised AFTER the ESM is enabled) */
  timeout?: number;
  env?: Record<string, string>;
  batch?: number;
  max_concurrency?: number;
  report?: boolean;
  /** self worker */
  heartbeat?: number;
  parallel?: number;
  worker_visibility?: number;
  note?: string;
}

export interface Common extends Conditions {
  count?: number;
  lots?: number;
  groups?: number;
  rate?: number;
  interleave?: boolean;
  poison_machine?: string;
  poison_rate?: number;
  /** wait until at least this long has passed since the reader last finished work */
  idle_before_sec?: number;
}

export interface Plan {
  plan: string;
  purpose: string;
  scenario: Scenario;
  reader: ReaderKind;
  /** physical function name (lambda-esm / pipe) */
  fn?: string;
  /** pipe name (reader = pipe) */
  pipe?: string;
  queue: string;
  /** extra queues to empty after each trial (DLQs) */
  dlq?: string;
  common: Common;
  conditions: Record<string, Conditions>;
  order: "interleave" | "sequential";
  repeat: number;
  drain: DrainSpec;
  limits: { max_total_messages: number; max_total_minutes: number };
  calibrate: boolean;
}

/** Every worker env key is written on every trial so that a previous trial cannot leak into the next. */
export const ENV_DEFAULTS: Record<string, string> = {
  DELAY_BASE_SEC: "20",
  SPIKE_PROB: "0.03",
  SPIKE_EXTRA_SEC: "20",
  IDEMPOTENCY: "off",
  PROCESS_DELAY_MS: "0",
  POISON_ENABLED: "true",
  POISON_THRESHOLD_C: "300",
};

export function parsePlan(text: string): Plan {
  const y = parse(text) as Partial<Plan> & Record<string, unknown>;
  const need = (k: string) => {
    if (y[k] === undefined || y[k] === null) throw new Error(`plan: "${k}" is required`);
  };
  ["plan", "scenario", "reader", "queue", "conditions"].forEach(need);
  if (!["v1", "v2", "v3", "v4"].includes(String(y.scenario))) throw new Error("plan: scenario must be v1..v4");
  if (!["lambda-esm", "pipe", "self-worker", "self-worker-heartbeat"].includes(String(y.reader))) throw new Error("plan: bad reader");
  const conds = y.conditions as Record<string, Conditions>;
  if (!conds || Object.keys(conds).length === 0) throw new Error("plan: conditions must not be empty");
  if ((y.reader === "lambda-esm" || y.reader === "pipe") && !y.fn) throw new Error("plan: fn is required for lambda-esm/pipe readers");
  if (y.reader === "pipe" && !y.pipe) throw new Error("plan: pipe is required for the pipe reader");
  const calibrate = Boolean(y.calibrate);
  const name = String(y.plan);
  return {
    plan: calibrate && !name.startsWith("cal-") ? `cal-${name}` : name,
    purpose: String(y.purpose ?? ""),
    scenario: y.scenario as Scenario,
    reader: y.reader as ReaderKind,
    fn: y.fn as string | undefined,
    pipe: y.pipe as string | undefined,
    queue: String(y.queue),
    dlq: y.dlq as string | undefined,
    common: (y.common as Common) ?? {},
    conditions: conds,
    order: (y.order as Plan["order"]) ?? "interleave",
    repeat: Number(y.repeat ?? 3),
    drain: { until: "empty", timeout_sec: 900, settle_sec: 10, ...((y.drain as Partial<DrainSpec>) ?? {}) },
    limits: { max_total_messages: 2000, max_total_minutes: 240, ...((y.limits as Partial<Plan["limits"]>) ?? {}) },
    calibrate,
  };
}

export interface TrialRef {
  runId: string;
  condition: string;
  rep: number;
}

export const runIdOf = (plan: string, cond: string, rep: number) => `${plan}-${cond}-r${rep}`;

/** interleave: A B A B A B (rep-major). sequential: A A A B B B (condition-major). */
export function expandTrials(p: Plan): TrialRef[] {
  const conds = Object.keys(p.conditions);
  const out: TrialRef[] = [];
  if (p.order === "sequential") {
    for (const c of conds) for (let r = 1; r <= p.repeat; r++) out.push({ runId: runIdOf(p.plan, c, r), condition: c, rep: r });
  } else {
    for (let r = 1; r <= p.repeat; r++) for (const c of conds) out.push({ runId: runIdOf(p.plan, c, r), condition: c, rep: r });
  }
  return out;
}

/** Condition values override common values. */
export function resolveTrial(p: Plan, cond: string): Common & { env: Record<string, string> } {
  const c = p.conditions[cond];
  if (!c) throw new Error(`unknown condition: ${cond}`);
  return { ...p.common, ...c, env: { ...ENV_DEFAULTS, ...(p.common.env ?? {}), ...(c.env ?? {}) } };
}

export function messagesPerTrial(p: Plan, cond: string): number {
  const t = resolveTrial(p, cond);
  if (p.scenario === "v1") return t.count ?? 100;
  const lotLen = 2 + 9 + 3; // PREHEAT, CHARGE, 3+3+3 TEMP, 3 milestones (1st/2nd crack, DROP)
  return (t.lots ?? 3) * (t.groups ?? 6) * lotLen;
}

export interface Estimate {
  trials: number;
  totalMessages: number;
  /** upper bound: idle wait + seeding + drain timeout for every trial */
  maxMinutes: number;
  lambdaGbSec: number;
  approxCostUsd: number;
}

const ARM_GB_SEC_USD = 0.0000133334;

export function estimate(p: Plan): Estimate {
  const trials = expandTrials(p);
  let msgs = 0;
  let sec = 0;
  let gbSec = 0;
  for (const t of trials) {
    const r = resolveTrial(p, t.condition);
    const n = messagesPerTrial(p, t.condition);
    msgs += n;
    const seed = r.rate && r.rate > 0 ? n / r.rate : 0;
    sec += (r.idle_before_sec ?? 0) + seed + p.drain.timeout_sec + 120;
    if (p.scenario === "v1" && p.reader !== "self-worker" && p.reader !== "self-worker-heartbeat") {
      const base = Number(r.env.DELAY_BASE_SEC);
      const extra = Number(r.env.SPIKE_PROB) * Number(r.env.SPIKE_EXTRA_SEC);
      gbSec += n * (base + extra) * 0.25 * 1.1; // 256MB, ~10% extra for duplicates
    }
  }
  return { trials: trials.length, totalMessages: msgs, maxMinutes: Math.ceil(sec / 60), lambdaGbSec: Math.round(gbSec), approxCostUsd: Number((gbSec * ARM_GB_SEC_USD).toFixed(3)) };
}

export function checkLimits(p: Plan, e: Estimate): string[] {
  const out: string[] = [];
  if (e.totalMessages > p.limits.max_total_messages) out.push(`total messages ${e.totalMessages} > limit ${p.limits.max_total_messages}`);
  if (e.maxMinutes > p.limits.max_total_minutes) out.push(`estimated max minutes ${e.maxMinutes} > limit ${p.limits.max_total_minutes}`);
  if (p.repeat < 3 && !p.calibrate) out.push(`repeat=${p.repeat} < 3: results can only be called a trend`);
  return out;
}

/** The individual commands equivalent to the phases of one trial (for manual, step by step runs). */
export function commandsFor(p: Plan, cond: string, runId: string): string[] {
  const t = resolveTrial(p, cond);
  const sq = (s: string) => `'${s}'`;
  const cmds: string[] = ["# preflight", "npm run ops -- status"];
  const envs = Object.entries(t.env).map(([k, v]) => `${k}=${v}`).join(" ");
  cmds.push("# configure");
  if (p.reader === "lambda-esm" || p.reader === "pipe") {
    cmds.push(`npm run ops -- set-env ${p.fn} ${envs}`);
    cmds.push(`npm run ops -- set-report ${p.fn} ${t.report === false ? "off" : "on"}${p.reader === "lambda-esm" ? ` --queue ${p.queue}` : ""}`);
  }
  if (t.visibility !== undefined) cmds.push(`npm run ops -- set-visibility ${p.queue} ${t.visibility}`);
  if (p.reader === "lambda-esm") {
    if (t.timeout !== undefined && t.visibility !== undefined && t.timeout > t.visibility) cmds.push(`npm run ops -- set-timeout ${p.fn} ${t.visibility}   # ESM validation: timeout <= visibility when enabling`);
    cmds.push(`npm run ops -- esm enable ${p.fn} --queue ${p.queue}`);
    if (t.timeout !== undefined) cmds.push(`npm run ops -- set-timeout ${p.fn} ${t.timeout}`);
  }
  if (p.reader === "pipe") cmds.push(`npm run ops -- pipe start ${p.pipe}`);
  if (t.idle_before_sec) cmds.push(`# idle: wait until >= ${t.idle_before_sec}s since the reader last finished (seed prints the idle time)`);
  const seed = [`npm run seed -- --scenario ${p.scenario} --queue ${p.queue} --run-id ${runId} --reader ${p.reader}`];
  if (p.scenario === "v1") seed.push(`--count ${t.count ?? 100}`);
  else seed.push(`--lots ${t.lots ?? 3} --groups ${t.groups ?? 6}`);
  seed.push(`--rate ${t.rate ?? 10}`);
  if (t.interleave) seed.push("--interleave");
  if (t.poison_machine) seed.push(`--poison-machine ${t.poison_machine} --poison-rate ${t.poison_rate ?? 0.1}`);
  seed.push(`--note ${sq(`${p.plan}/${cond}`)}`);
  cmds.push("# seed", seed.join(" "));
  if (p.reader.startsWith("self")) {
    cmds.push(`# self worker (reader)`, `${envs} npm run worker -- --queue ${p.queue} --visibility ${t.worker_visibility ?? t.visibility ?? 30} --heartbeat ${t.heartbeat ?? 0} --batch ${t.batch ?? 1} --idempotency ${t.env.IDEMPOTENCY}`);
  }
  cmds.push("# drain: wait until the queue is empty", "npm run ops -- status", "# collect", `npm run analyze -- --run-id ${runId} --save`);
  cmds.push("# teardown", p.reader === "lambda-esm" ? `npm run ops -- esm disable ${p.fn} --queue ${p.queue}` : p.reader === "pipe" ? `npm run ops -- pipe stop ${p.pipe}` : "# (worker exits on its own)", `npm run ops -- purge ${p.queue}${p.dlq ? ` && npm run ops -- purge ${p.dlq}` : ""}`);
  return cmds;
}

// ---------- verification-results.md generation ----------

export interface TrialResult {
  run_id: string;
  scenario: Scenario;
  [k: string]: unknown;
}

const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

/** The numbers that are compared across conditions. */
export function keyMetrics(r: Record<string, unknown>): Record<string, number | undefined> {
  const g = (path: string): unknown => path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], r);
  switch (r.scenario) {
    case "v1":
      return {
        sent: num(g("sent")), duplicate_records: num(g("v1.duplicateRecords")), keys_more_than_once: num(g("v1.keysProcessedMoreThanOnce")),
        missing: num(g("v1.missing")), invocations_minus_received: undefined,
      };
    case "v2":
    case "v3":
      return {
        late_messages: num(g("order.lateMessages")), lots_out_of_order: num(g("order.lotsOutOfOrder")),
        regression: num(g("order.transitions.regression")) ?? 0, invalid: num(g("order.transitions.invalid")) ?? 0,
        peak_groups: num(g("parallelism.peakConcurrentGroups")), peak_concurrency: num(g("parallelism.peakConcurrentProcessing")),
        throughput_per_sec: num(g("parallelism.throughputPerSec")),
      };
    case "v4": {
      const att = Object.values((g("v4.attemptsPerKey") as Record<string, number>) ?? {});
      const blocked = Object.values((g("v4.blockedMs") as Record<string, number | undefined>) ?? {}).filter((x): x is number => x !== undefined);
      return {
        poison_attempts_max: att.length ? Math.max(...att) : 0, blocked_ms_max: blocked.length ? Math.max(...blocked) : undefined,
        others_processed_during_poison: num(g("v4.othersProcessedDuringPoison")), dlq_depth: num(g("v4.dlqDepth")),
      };
    }
    default:
      return {};
  }
}

export function summarize(values: (number | undefined)[]): { n: number; min?: number; max?: number; mean?: number } {
  const v = values.filter((x): x is number => x !== undefined);
  if (v.length === 0) return { n: 0 };
  return { n: v.length, min: Math.min(...v), max: Math.max(...v), mean: Number((v.reduce((a, b) => a + b, 0) / v.length).toFixed(2)) };
}

export const GEN_START = (id: string) => `<!-- generated:start ${id} -->`;
export const GEN_END = (id: string) => `<!-- generated:end ${id} -->`;

/**
 * Replace the generated block `id` in `doc`; if absent append `block` with `manualTemplate` after it.
 * Text outside the markers (interpretation, confounds) is never touched.
 */
export function upsertGenerated(doc: string, id: string, generated: string, heading: string, manualTemplate: string): string {
  const s = GEN_START(id);
  const e = GEN_END(id);
  const i = doc.indexOf(s);
  const j = doc.indexOf(e);
  const block = `${s}\n${generated.trim()}\n${e}`;
  if (i >= 0 && j > i) return doc.slice(0, i) + block + doc.slice(j + e.length);
  const sep = doc.endsWith("\n") || doc.length === 0 ? "" : "\n";
  return `${doc}${sep}\n${heading}\n\n${block}\n\n${manualTemplate}\n`;
}
