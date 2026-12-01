import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { describeError } from "./errors.js";
import { checkLimits, estimate, expandTrials, messagesPerTrial, parsePlan, type Plan } from "../core/plan.js";
import { classifyAwsError, DATA_DIR, refreshMetrics, runTrial } from "./trial.js";
import { queueAttrs, queueNameOfArn, sleep } from "./resolve.js";
import { queueDepth } from "./lib.js";

interface CampaignState {
  plan: string;
  started_ms: number;
  completed: string[];
  messages_sent: number;
  stopped?: { reason: string; run_id?: string; at: number };
  warnings: string[];
  finalized?: boolean;
}

const statePath = (plan: string) => `${DATA_DIR}/campaign-${plan}.state.json`;

function load(plan: string): CampaignState | undefined {
  return existsSync(statePath(plan)) ? JSON.parse(readFileSync(statePath(plan), "utf8")) : undefined;
}
function save(s: CampaignState) {
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(statePath(s.plan), JSON.stringify(s, null, 2) + "\n");
}

/** A DLQ with messages in a scenario that is not about DLQs means something unexpected happened. */
async function unexpectedDlq(plan: Plan): Promise<string | undefined> {
  if (plan.scenario === "v4") return undefined;
  const rp = (await queueAttrs(plan.queue)).RedrivePolicy;
  if (!rp) return undefined;
  const dlq = queueNameOfArn(JSON.parse(rp).deadLetterTargetArn);
  const d = await queueDepth(dlq);
  return d.visible + d.inflight > 0 ? `unexpected messages in ${dlq} (${d.visible + d.inflight})` : undefined;
}

export async function runCampaign(plan: Plan, o: { yes: boolean; resume: boolean; metricsWait: number }): Promise<number> {
  const trials = expandTrials(plan);
  const est = estimate(plan);
  console.log(`plan ${plan.plan}: ${est.trials} trials, ${est.totalMessages} messages, <= ${est.maxMinutes} min (upper bound), ~$${est.approxCostUsd} Lambda (${est.lambdaGbSec} GB-s)`);
  console.log(trials.map((t) => t.runId).join("\n"));
  const problems = checkLimits(plan, est);
  if (problems.length) {
    console.log(`LIMITS: ${problems.join("; ")}`);
    if (problems.some((p) => !/trend/.test(p))) return 2;
  }
  if (!o.yes) {
    console.log("not running: pass --yes to approve this plan");
    return 0;
  }
  let st = load(plan.plan);
  if (st && st.completed.length > 0 && !o.resume) {
    console.log(`state exists (${st.completed.length} done). Use --resume to continue.`);
    return 2;
  }
  st ??= { plan: plan.plan, started_ms: Date.now(), completed: [], messages_sent: 0, warnings: [] };
  delete st.stopped;

  for (const t of trials) {
    if (st.completed.includes(t.runId)) continue;
    const n = messagesPerTrial(plan, t.condition);
    const elapsedMin = (Date.now() - st.started_ms) / 60000;
    const stop = (reason: string) => {
      st!.stopped = { reason, run_id: t.runId, at: Date.now() };
      save(st!);
      console.log(`STOPPED before ${t.runId}: ${reason}\nresume: npm run campaign -- --plan <file> --yes --resume`);
      return 3;
    };
    if (st.messages_sent + n > plan.limits.max_total_messages) return stop(`message limit (${plan.limits.max_total_messages}) would be exceeded`);
    if (elapsedMin > plan.limits.max_total_minutes) return stop(`time limit (${plan.limits.max_total_minutes} min) exceeded`);
    try {
      await runTrial(plan, t.condition, t.rep, t.runId, { metricsWait: 0 });
      const dlq = await unexpectedDlq(plan);
      st.completed.push(t.runId);
      st.messages_sent += n;
      save(st);
      if (dlq) return stop(dlq);
    } catch (e) {
      const te = classifyAwsError(e);
      st.stopped = { reason: `${te.kind}: ${te.message}`, run_id: t.runId, at: Date.now() };
      save(st);
      console.log(`STOPPED at ${t.runId}: ${te.kind}: ${te.message}\nthe trial is NOT counted. Fix the cause, then resume (a completed phase is skipped; use a fresh run if the seed already ran).`);
      return 3;
    }
  }

  // metrics lag 1-3 minutes: fetch them once for every run at the end
  if (o.metricsWait > 0) {
    console.log(`finalize: waiting ${o.metricsWait} s for CloudWatch metrics`);
    await sleep(o.metricsWait * 1000);
  }
  for (const t of trials) {
    refreshMetrics(t.runId);
    const r = JSON.parse(readFileSync(`${DATA_DIR}/${t.runId}.json`, "utf8"));
    for (const [k, v] of Object.entries(r.metrics ?? {})) {
      if (k.endsWith("_Errors") && Number(v) > 0 && plan.scenario !== "v4") st.warnings.push(`${t.runId}: ${k}=${v} (expected 0)`);
    }
  }
  st.finalized = true;
  save(st);
  console.log(st.warnings.length ? `WARNINGS:\n${st.warnings.join("\n")}` : "no warnings");
  console.log("done. next: npm run report -- --plan <file>");
  return 0;
}

async function main() {
  const { values: v } = parseArgs({ options: { plan: { type: "string" }, yes: { type: "boolean", default: false }, resume: { type: "boolean", default: false }, "metrics-wait": { type: "string", default: "180" } } });
  if (!v.plan) {
    console.log("Usage: npm run campaign -- --plan plans/<file>.yaml [--yes] [--resume] [--metrics-wait <sec>]\nWithout --yes only the estimate is printed.");
    process.exit(1);
  }
  process.exitCode = await runCampaign(parsePlan(readFileSync(v.plan, "utf8")), { yes: v.yes as boolean, resume: v.resume as boolean, metricsWait: Number(v["metrics-wait"]) });
}

if (process.argv[1]?.endsWith("campaign.ts")) {
  main().catch((e) => {
    console.error(`error: ${describeError(e)}`);
    process.exit(1);
  });
}
