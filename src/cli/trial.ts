import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { describeError } from "./errors.js";
import { getReaderLastEnd, getMeta } from "../core/ledger.js";
import { readerKey } from "../core/keys.js";
import { commandsFor, expandTrials, parsePlan, resolveTrial, type Plan } from "../core/plan.js";
import { DEFAULT_TABLE, PREFIX, docClient } from "./aws.js";
import {
  activeReaders, pipes, purge, queueDepth, setEnv, setEsmEnabled, setEsmParams, setTimeoutSec, setVisibility, snapshot,
} from "./lib.js";
import { queueAttrs, queueNameOfArn, sleep } from "./resolve.js";
import { StartPipeCommand, StopPipeCommand, DescribePipeCommand } from "@aws-sdk/client-pipes";

export const PHASES = ["preflight", "configure", "idle", "seed", "drain", "collect", "teardown"] as const;
export type Phase = (typeof PHASES)[number];
export const DATA_DIR = "docs/poc/data";

export class TrialError extends Error {
  constructor(public readonly kind: "preflight" | "drain-timeout" | "auth" | "network" | "other", msg: string) {
    super(msg);
    this.name = "TrialError";
  }
}

export interface TrialState {
  run_id: string;
  completed: Phase[];
  times: Partial<Record<Phase, { start: number; end: number }>>;
  configuration?: Record<string, unknown>;
  idle_target_sec?: number;
  /** self workers only: "after-seed" (default, the queue is full when they start) or "before-seed" (LIVE_WORKERS=1) */
  workers_started?: string;
}

const statePath = (runId: string) => `${DATA_DIR}/${runId}.state.json`;
const jsonPath = (runId: string) => `${DATA_DIR}/${runId}.json`;

export function loadState(runId: string): TrialState {
  return existsSync(statePath(runId)) ? JSON.parse(readFileSync(statePath(runId), "utf8")) : { run_id: runId, completed: [], times: {} };
}
function saveState(s: TrialState) {
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(statePath(s.run_id), JSON.stringify(s, null, 2) + "\n");
}

const DEFAULT_VIS: Record<string, number> = { "v1-inspect": 30, "v2-roast-std": 60 };
const q = (queue: string) => queue.replace(PREFIX, "");
const defaultVisibility = (queue: string) => DEFAULT_VIS[q(queue)] ?? 30;
const defaultBatch = (queue: string) => (q(queue) === "v1-inspect" ? 1 : 10);
const defaultMaxConc = (queue: string) => (q(queue) === "v2-roast-std" ? 5 : undefined);
const defaultTimeout = (fn: string) => (fn.endsWith("v1-pipe") ? 60 : 30);
const defaultReport = (plan: Plan) => plan.scenario !== "v1";

function run(cmd: string, args: string[], env: Record<string, string> = {}) {
  const r = spawnSync(cmd, args, { stdio: "inherit", env: { ...process.env, ...env } });
  if (r.status !== 0) throw new TrialError("other", `${cmd} ${args.join(" ")} exited with ${r.status}`);
}

export function classifyAwsError(e: unknown): TrialError {
  if (e instanceof TrialError) return e;
  const msg = describeError(e);
  const name = (e as Error)?.name ?? "";
  if (/ExpiredToken|UnrecognizedClient|InvalidClientTokenId|AccessDenied|not authorized|CredentialsProvider/i.test(`${name} ${msg}`)) return new TrialError("auth", msg);
  if (/ETIMEDOUT|ECONNRESET|ENOTFOUND|EHOSTUNREACH|TimeoutError|socket hang up/i.test(`${name} ${msg}`)) return new TrialError("network", msg);
  return new TrialError("other", msg);
}

async function waitDepthZero(queue: string, timeoutSec: number) {
  const end = Date.now() + timeoutSec * 1000;
  for (;;) {
    const d = await queueDepth(queue);
    if (d.visible + d.inflight + d.delayed === 0) return;
    if (Date.now() > end) throw new TrialError("preflight", `${queue} is not empty (visible=${d.visible} inflight=${d.inflight} delayed=${d.delayed})`);
    await sleep(5000);
  }
}

/** DLQs to keep empty: the plan's explicit dlq and the queue's own redrive target. */
async function dlqsOf(plan: Plan): Promise<string[]> {
  const out = new Set<string>(plan.dlq ? [plan.dlq] : []);
  const rp = (await queueAttrs(plan.queue)).RedrivePolicy;
  if (rp) out.add(queueNameOfArn(JSON.parse(rp).deadLetterTargetArn));
  return [...out];
}

async function preflight(plan: Plan, runId: string) {
  const readers = await activeReaders();
  const mine = readers[plan.queue] ?? [];
  if (mine.length) throw new TrialError("preflight", `active reader(s) on ${plan.queue}: ${mine.join(", ")} (run \`ops status\`)`);
  await waitDepthZero(plan.queue, 120);
  for (const d of await dlqsOf(plan)) await waitDepthZero(d, 120);
  if (await getMeta(docClient(), DEFAULT_TABLE, runId)) throw new TrialError("preflight", `run_id ${runId} already exists in the ledger (use a new run_id)`);
}

async function configure(plan: Plan, cond: string, st: TrialState) {
  const t = resolveTrial(plan, cond);
  const vis = t.visibility ?? defaultVisibility(plan.queue);
  await setVisibility(plan.queue, vis);
  if (plan.reader === "lambda-esm" || plan.reader === "pipe") {
    const fn = plan.fn as string;
    const target = t.timeout ?? defaultTimeout(fn);
    if (plan.reader === "lambda-esm") {
      // Lambda validates "function timeout <= visibility" when an ESM is created/updated/enabled, but not when the
      // function timeout is changed later. Lower first, update/enable the ESM, then raise to the target.
      await setTimeoutSec(fn, Math.min(target, vis));
      await setEnv(fn, { ...t.env, REPORT_BATCH_ITEM_FAILURES: String(t.report ?? defaultReport(plan)) });
      await setEsmParams(fn, plan.queue, { batch: t.batch ?? defaultBatch(plan.queue), maxConcurrency: t.max_concurrency ?? defaultMaxConc(plan.queue), report: t.report ?? defaultReport(plan) });
      await setEsmEnabled(fn, plan.queue, true);
      if (target > vis) await setTimeoutSec(fn, target);
    } else {
      await setTimeoutSec(fn, target);
      await setEnv(fn, { ...t.env, REPORT_BATCH_ITEM_FAILURES: String(t.report ?? defaultReport(plan)) });
      await pipes.send(new StartPipeCommand({ Name: plan.pipe }));
      for (let i = 0; i < 60; i++) {
        const d = await pipes.send(new DescribePipeCommand({ Name: plan.pipe }));
        if (d.CurrentState === "RUNNING") break;
        await sleep(2000);
      }
    }
  }
  st.configuration = await snapshot(plan.queue, plan.fn);
  console.log(JSON.stringify(st.configuration));
}

async function idle(plan: Plan, cond: string, st: TrialState) {
  const t = resolveTrial(plan, cond);
  st.idle_target_sec = t.idle_before_sec;
  if (!t.idle_before_sec) return console.log("idle: no target");
  const last = await getReaderLastEnd(docClient(), DEFAULT_TABLE, readerKey(plan.reader, plan.queue));
  if (last === undefined) return console.log("idle: reader has never run (recorded as 'never')");
  const wait = t.idle_before_sec * 1000 - (Date.now() - last);
  if (wait > 0) {
    console.log(`idle: waiting ${(wait / 1000).toFixed(0)} s to reach ${t.idle_before_sec} s since the last run`);
    await sleep(wait);
  }
}

function seedArgs(plan: Plan, cond: string, runId: string): string[] {
  const t = resolveTrial(plan, cond);
  const a = ["tsx", "src/cli/seed.ts", "--scenario", plan.scenario, "--queue", plan.queue, "--run-id", runId, "--reader", plan.reader, "--rate", String(t.rate ?? 10), "--note", `${plan.plan}/${cond}`];
  if (plan.scenario === "v1") a.push("--count", String(t.count ?? 100));
  else a.push("--lots", String(t.lots ?? 3), "--groups", String(t.groups ?? 6));
  if (t.interleave) a.push("--interleave");
  if (t.poison_machine) a.push("--poison-machine", t.poison_machine, "--poison-rate", String(t.poison_rate ?? 0.1));
  return a;
}

type Workers = { procs: ReturnType<typeof spawn>[]; exits: Promise<number>[] };
/** Self workers started before seeding (LIVE_WORKERS=1), picked up by drain. */
let liveWorkers: Workers | undefined;

function startSelfWorkers(plan: Plan, cond: string): Workers {
  const t = resolveTrial(plan, cond);
  const n = t.parallel ?? 1;
  const args = ["tsx", "src/cli/worker.ts", "--queue", plan.queue, "--visibility", String(t.worker_visibility ?? t.visibility ?? defaultVisibility(plan.queue)),
    "--heartbeat", String(plan.reader === "self-worker-heartbeat" ? (t.heartbeat ?? 10) : 0), "--batch", String(t.batch ?? 1), "--idempotency", t.env.IDEMPOTENCY ?? "off",
    // live workers share a slow input, so one worker can go a while without a message: give them a longer idle exit
    "--idle-exit", liveMode(plan) ? "60" : "20", "--wait-time", "5"];
  const procs = Array.from({ length: n }, () => spawn("npx", args, { stdio: "inherit", env: { ...process.env, ...t.env } }));
  const exits = procs.map((p) => new Promise<number>((res) => p.on("exit", (c) => res(c ?? 1))));
  return { procs, exits };
}

/** LIVE_WORKERS=1: self workers run while the seeder sends (default: they start after seeding, on a full queue). */
const liveMode = (plan: Plan) => plan.reader.startsWith("self") && process.env.LIVE_WORKERS === "1";

async function drain(plan: Plan, cond: string) {
  const t = resolveTrial(plan, cond);
  const deadline = Date.now() + plan.drain.timeout_sec * 1000;
  if (plan.reader.startsWith("self")) {
    const { procs, exits } = liveWorkers ?? startSelfWorkers(plan, cond);
    liveWorkers = undefined;
    const timeout = sleep(Math.max(0, deadline - Date.now())).then(() => "timeout" as const);
    const r = await Promise.race([Promise.all(exits), timeout]);
    if (r === "timeout") {
      procs.forEach((p) => p.kill("SIGINT"));
      throw new TrialError("drain-timeout", `self worker did not finish within ${plan.drain.timeout_sec} s`);
    }
    return;
  }
  if (plan.drain.until === "fixed") {
    console.log(`drain: fixed wait ${plan.drain.fixed_sec ?? 60} s`);
    return sleep((plan.drain.fixed_sec ?? 60) * 1000);
  }
  let zeroSince: number | undefined;
  for (;;) {
    const d = await queueDepth(plan.queue);
    const empty = d.visible + d.inflight + d.delayed === 0;
    if (empty) {
      zeroSince ??= Date.now();
      if (Date.now() - zeroSince >= plan.drain.settle_sec * 1000) return;
    } else zeroSince = undefined;
    if (Date.now() > deadline) throw new TrialError("drain-timeout", `${plan.queue} not drained within ${plan.drain.timeout_sec} s (visible=${d.visible} inflight=${d.inflight})`);
    await sleep(5000);
  }
}

function extras(plan: Plan, cond: string, rep: number, st: TrialState) {
  return {
    plan: plan.plan, condition: cond, rep, purpose: plan.purpose, reader_kind: plan.reader,
    conditions: resolveTrial(plan, cond), configuration: st.configuration, idle_target_sec: st.idle_target_sec,
    phases: st.times, drain: plan.drain, ...(st.workers_started ? { workers_started: st.workers_started } : {}),
  };
}

export function mergeExtras(runId: string, ex: Record<string, unknown>) {
  const p = jsonPath(runId);
  const cur = existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : {};
  writeFileSync(p, JSON.stringify({ ...cur, ...ex }, null, 2) + "\n");
}

const EXTRA_KEYS = ["plan", "condition", "rep", "purpose", "reader_kind", "conditions", "configuration", "idle_target_sec", "phases", "drain", "workers_started"];

/** Re-run analyze (with CloudWatch metrics) for a saved run and keep the trial extras. */
export function refreshMetrics(runId: string) {
  const prev = existsSync(jsonPath(runId)) ? JSON.parse(readFileSync(jsonPath(runId), "utf8")) : {};
  const keep = Object.fromEntries(EXTRA_KEYS.filter((k) => k in prev).map((k) => [k, prev[k]]));
  run("npx", ["tsx", "src/cli/analyze.ts", "--run-id", runId, "--save"]);
  // the DLQ depth must be the one measured right after the trial (collect), not the current one
  const cur = JSON.parse(readFileSync(jsonPath(runId), "utf8"));
  if (prev.v4 && cur.v4) keep.v4 = { ...cur.v4, dlqDepth: prev.v4.dlqDepth };
  mergeExtras(runId, keep);
}

async function collect(plan: Plan, cond: string, rep: number, st: TrialState, metricsWait: number) {
  run("npx", ["tsx", "src/cli/analyze.ts", "--run-id", st.run_id, "--save", "--no-metrics"]);
  mergeExtras(st.run_id, extras(plan, cond, rep, st));
  if (metricsWait > 0) {
    console.log(`collect: waiting ${metricsWait} s for CloudWatch metrics`);
    await sleep(metricsWait * 1000);
    refreshMetrics(st.run_id);
  }
}

async function teardown(plan: Plan) {
  if (plan.reader === "lambda-esm") await setEsmEnabled(plan.fn as string, plan.queue, false);
  else if (plan.reader === "pipe") await pipes.send(new StopPipeCommand({ Name: plan.pipe }));
  for (const name of [plan.queue, ...(await dlqsOf(plan))]) {
    const d = await queueDepth(name);
    if (d.visible + d.inflight + d.delayed > 0) await purge(name);
  }
}

export interface RunOptions {
  only?: Phase;
  from?: Phase;
  pauseAfter?: Phase;
  metricsWait?: number;
  force?: boolean;
}

export async function runTrial(plan: Plan, cond: string, rep: number, runId: string, o: RunOptions = {}): Promise<TrialState> {
  const st = loadState(runId);
  const phases = o.only ? [o.only] : PHASES.slice(o.from ? PHASES.indexOf(o.from) : 0);
  for (const ph of phases) {
    if (!o.only && !o.force && st.completed.includes(ph)) {
      console.log(`[${runId}] ${ph}: already done, skipping`);
      continue;
    }
    const start = Date.now();
    console.log(`[${runId}] ${ph}: start`);
    const RETRYABLE: Phase[] = ["preflight", "configure", "idle", "drain", "collect", "teardown"];
    let attempt = 0;
    for (;;) {
    try {
      switch (ph) {
        case "preflight": await preflight(plan, runId); break;
        case "configure": await configure(plan, cond, st); break;
        case "idle": await idle(plan, cond, st); break;
        case "seed":
          st.workers_started = plan.reader.startsWith("self") ? (liveMode(plan) ? "before-seed" : "after-seed") : undefined;
          if (liveMode(plan)) {
            liveWorkers = startSelfWorkers(plan, cond);
            await sleep(3000); // let the workers reach their first ReceiveMessage
          }
          run("npx", seedArgs(plan, cond, runId));
          break;
        case "drain": await drain(plan, cond); break;
        case "collect": await collect(plan, cond, rep, st, o.metricsWait ?? 0); break;
        case "teardown": await teardown(plan); break;
      }
      break;
    } catch (e) {
      const te = classifyAwsError(e);
      // network hiccups: retry phases that are safe to repeat. seed is never retried (it would double-send).
      if (te.kind === "network" && RETRYABLE.includes(ph) && attempt < 3) {
        attempt++;
        console.log(`[${runId}] ${ph}: network error (${te.message}); retry ${attempt}/3 in ${10 * attempt} s`);
        await sleep(10_000 * attempt);
        continue;
      }
      // leave the environment clean even when a phase fails
      if (ph !== "teardown" && ph !== "preflight") await teardown(plan).catch(() => undefined);
      if (ph === "seed") te.message += " (seed failed part way: this run_id is spoiled. Do not resume it; add a new rep to the plan instead)";
      throw te;
    }
    }
    st.times[ph] = { start, end: Date.now() };
    if (!st.completed.includes(ph)) st.completed.push(ph);
    saveState(st);
    console.log(`[${runId}] ${ph}: done in ${((Date.now() - start) / 1000).toFixed(1)} s`);
    if (o.pauseAfter === ph) {
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      await rl.question(`paused after ${ph}. Press Enter to continue (Ctrl-C to stop) `);
      rl.close();
    }
  }
  return st;
}

async function main() {
  const { values: v } = parseArgs({
    options: {
      plan: { type: "string" }, run: { type: "string" }, only: { type: "string" }, from: { type: "string" }, "pause-after": { type: "string" },
      "print-commands": { type: "boolean", default: false }, "metrics-wait": { type: "string", default: "150" }, force: { type: "boolean", default: false },
    },
  });
  if (!v.plan || !v.run) {
    console.log(`Usage: npm run trial -- --plan plans/<file>.yaml --run <condition>-r<n> [--only <phase>] [--from <phase>] [--pause-after <phase>] [--print-commands] [--metrics-wait <sec>]
phases: ${PHASES.join(" -> ")}`);
    process.exit(1);
  }
  const plan = parsePlan(readFileSync(v.plan, "utf8"));
  const m = /^(.+)-r(\d+)$/.exec(v.run);
  if (!m) throw new Error("--run must look like A-r1");
  const [, cond, repS] = m;
  const ref = expandTrials(plan).find((t) => t.condition === cond && t.rep === Number(repS));
  const runId = ref?.runId ?? `${plan.plan}-${cond}-r${repS}`;
  if (!plan.conditions[cond as string]) throw new Error(`unknown condition ${cond}`);
  if (v["print-commands"]) {
    console.log(commandsFor(plan, cond as string, runId).join("\n"));
    return;
  }
  for (const k of [v.only, v.from, v["pause-after"]]) if (k && !PHASES.includes(k as Phase)) throw new Error(`unknown phase: ${k}`);
  await runTrial(plan, cond as string, Number(repS), runId, {
    only: v.only as Phase | undefined, from: v.from as Phase | undefined, pauseAfter: v["pause-after"] as Phase | undefined,
    metricsWait: Number(v["metrics-wait"]), force: v.force,
  });
}

if (process.argv[1]?.endsWith("trial.ts")) {
  // exit explicitly: the drain timeout timer would otherwise keep the process alive until it fires
  main().then(() => process.exit(0), (e) => {
    console.error(`error: ${describeError(e)}`);
    process.exit(1);
  });
}
