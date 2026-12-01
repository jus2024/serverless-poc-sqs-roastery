import { CloudWatchClient, GetMetricDataCommand } from "@aws-sdk/client-cloudwatch";
import { CloudWatchLogsClient, FilterLogEventsCommand } from "@aws-sdk/client-cloudwatch-logs";
import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import { writeFileSync, mkdirSync } from "node:fs";
import { parseArgs } from "node:util";
import { describeError } from "./errors.js";
import {
  analyzeOrder, analyzeParallelism, analyzeV1, analyzeV4, type PoisonEvent, type Rec,
} from "../core/analysis.js";
import { getMeta } from "../core/ledger.js";
import { CLIENT_CONFIG, DEFAULT_TABLE, PREFIX, docClient } from "./aws.js";
import { queueAttrs } from "./resolve.js";

const cw = new CloudWatchClient(CLIENT_CONFIG);
const cwl = new CloudWatchLogsClient(CLIENT_CONFIG);

/** Which functions read a queue (used to pick CloudWatch metrics and log groups). */
export function functionsForQueue(queue: string, reader?: string): string[] {
  const q = queue.replace(PREFIX, "");
  const esm = q === "v1-inspect" ? "v1-esm" : q === "v2-roast-std" ? "v2-esm" : q === "v4-roast-std" ? "v4-std-esm" : "fifo-esm";
  const pipe = q === "v1-inspect" ? "v1-pipe" : "v4-pipe";
  const fns = reader === "pipe" ? [pipe] : reader?.startsWith("self") ? [] : reader === "lambda-esm" ? [esm] : [esm, pipe];
  return fns.map((f) => PREFIX + f);
}

export async function loadRun(runId: string, table = DEFAULT_TABLE) {
  const ddb = docClient();
  const items: Record<string, unknown>[] = [];
  let key: Record<string, unknown> | undefined;
  do {
    const r = await ddb.send(new QueryCommand({
      TableName: table, KeyConditionExpression: "pk = :p", ExpressionAttributeValues: { ":p": runId },
      ConsistentRead: true, ExclusiveStartKey: key,
    }));
    items.push(...(r.Items ?? []));
    key = r.LastEvaluatedKey;
  } while (key);
  const recs = items.filter((i) => String(i.sk).startsWith("REC#")) as unknown as Rec[];
  const meta = (await getMeta(ddb, table, runId)) ?? {};
  return { recs, meta };
}

async function metricSums(namespace: string, name: string, dims: Record<string, string>, startMs: number, endMs: number): Promise<number> {
  const r = await cw.send(new GetMetricDataCommand({
    StartTime: new Date(startMs), EndTime: new Date(endMs),
    MetricDataQueries: [{ Id: "m", MetricStat: { Metric: { Namespace: namespace, MetricName: name, Dimensions: Object.entries(dims).map(([Name, Value]) => ({ Name, Value })) }, Period: 60, Stat: "Sum" } }],
  }));
  return (r.MetricDataResults?.[0]?.Values ?? []).reduce((a, b) => a + b, 0);
}

async function poisonEvents(runId: string, fns: string[], startMs: number): Promise<PoisonEvent[]> {
  const out: PoisonEvent[] = [];
  for (const fn of fns) {
    let token: string | undefined;
    do {
      const r = await cwl.send(new FilterLogEventsCommand({
        logGroupName: `/aws/lambda/${fn}`, startTime: startMs - 60_000,
        filterPattern: `{ $.event = "poison_failed" && $.run_id = "${runId}" }`, nextToken: token,
      })).catch(() => undefined);
      for (const e of r?.events ?? []) {
        // Lambda log lines look like "<ts>\t<requestId>\t<LEVEL>\t{json}": parse from the first "{"
        const raw = e.message ?? "";
        const at = raw.indexOf("{");
        if (at < 0) continue;
        let j: Record<string, any>;
        try { j = JSON.parse(raw.slice(at)); } catch { continue; }
        out.push({ ts: e.timestamp ?? Date.parse(j.ts), business_key: j.business_key, machine_id: j.machine_id, receive_count: j.receive_count });
      }
      token = r?.nextToken;
    } while (token);
  }
  return out;
}

const fmt = (v: unknown) => (v === undefined || v === null ? "-" : typeof v === "object" ? JSON.stringify(v) : String(v));
const row = (k: string, v: unknown) => `| ${k} | ${fmt(v)} |`;

async function main() {
  const { values: o } = parseArgs({
    options: { "run-id": { type: "string" }, scenario: { type: "string" }, save: { type: "boolean", default: false }, table: { type: "string", default: DEFAULT_TABLE }, "no-metrics": { type: "boolean", default: false }, json: { type: "boolean", default: false } },
  });
  if (!o["run-id"]) throw new Error("usage: npm run analyze -- --run-id <id> [--scenario v1|v2|v3|v4] [--save] [--no-metrics]");
  const runId = o["run-id"];
  const { recs, meta } = await loadRun(runId, o.table);
  if (!meta.scenario && !o.scenario) throw new Error(`no META for ${runId}; pass --scenario`);
  const scenario = (o.scenario ?? meta.scenario) as string;
  const queue = String(meta.queue ?? "");
  const reader = String(meta.reader ?? "");
  const sent = Number(meta.sent ?? 0);
  const startedMs = Number(meta.started_ms ?? Math.min(...recs.map((r) => r.start_ms)));
  const finishedMs = Math.max(Number(meta.finished_ms ?? 0), ...recs.map((r) => r.end_ms), startedMs);

  const result: Record<string, unknown> = {
    run_id: runId, scenario, queue, reader, sent,
    idle_ms: meta.idle_ms, rate_requested: meta.rate_requested, rate_actual: meta.rate_actual, note: meta.note,
    lots: meta.lots, groups: meta.groups, interleave: meta.interleave, ledger_records: recs.length,
    readers_seen: [...new Set(recs.map((r) => r.reader_type))], idempotency_seen: [...new Set(recs.map((r) => r.idempotency))],
  };
  if (scenario === "v1") result.v1 = analyzeV1(recs, sent);
  else {
    const selfWorker = recs.some((r) => r.reader_type.startsWith("self"));
    result.order = analyzeOrder(recs, selfWorker ? "receive_order" : "start_ms");
    if (selfWorker) result.order_by_start_ms = analyzeOrder(recs, "start_ms");
    result.parallelism = analyzeParallelism(recs);
    result.duplicates = recs.length - new Set(recs.map((r) => r.business_key)).size;
  }
  if (scenario === "v4") {
    const fns = functionsForQueue(queue, reader);
    const events = await poisonEvents(runId, fns, startedMs);
    let dlq: number | undefined;
    const dlqName = queue.includes("v4-roast-std") ? `${PREFIX}v4-roast-std-dlq` : queue.endsWith(".fifo") && queue.includes("v3-roast") ? `${PREFIX}v3-roast-dlq.fifo` : undefined;
    if (dlqName) dlq = Number((await queueAttrs(dlqName)).ApproximateNumberOfMessages);
    result.v4 = analyzeV4(recs, events, dlq);
  }
  if (!o["no-metrics"] && queue) {
    const end = finishedMs + 5 * 60_000;
    const m: Record<string, number> = {};
    m.sqs_NumberOfMessagesReceived = await metricSums("AWS/SQS", "NumberOfMessagesReceived", { QueueName: queue }, startedMs - 60_000, end);
    m.sqs_NumberOfMessagesSent = await metricSums("AWS/SQS", "NumberOfMessagesSent", { QueueName: queue }, startedMs - 60_000, end);
    for (const fn of functionsForQueue(queue, reader)) {
      m[`${fn}_Invocations`] = await metricSums("AWS/Lambda", "Invocations", { FunctionName: fn }, startedMs - 60_000, end);
      m[`${fn}_Errors`] = await metricSums("AWS/Lambda", "Errors", { FunctionName: fn }, startedMs - 60_000, end);
    }
    result.metrics = m;
    result.metrics_note = "CloudWatch metrics lag 1-3 minutes; re-run if the run just finished. Function metrics include any other run in the same window.";
  }

  if (o.json) console.log(JSON.stringify(result, null, 2));
  else {
    console.log(`### ${runId} (${scenario})\n\n| item | value |\n|---|---|`);
    for (const [k, v] of Object.entries(result)) console.log(row(k, v));
  }
  if (o.save) {
    mkdirSync("docs/poc/data", { recursive: true });
    writeFileSync(`docs/poc/data/${runId}.json`, JSON.stringify(result, null, 2) + "\n");
    console.error(`saved docs/poc/data/${runId}.json`);
  }
}

if (process.argv[1]?.endsWith("analyze.ts")) {
  main().catch((e) => {
    console.error(`error: ${describeError(e)}`);
    process.exit(1);
  });
}
