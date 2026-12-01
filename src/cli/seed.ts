import { SendMessageBatchCommand, GetQueueUrlCommand, type SQSClient } from "@aws-sdk/client-sqs";
import { parseArgs } from "node:util";
import { describeError } from "./errors.js";
import { getReaderLastEnd, putMeta } from "../core/ledger.js";
import { readerKey } from "../core/keys.js";
import { chunkSizeFor, planLanes } from "../core/send-lanes.js";
import { planSeed, type PlannedMessage, type SeedOptions } from "../core/seed-plan.js";
import type { ReaderType } from "../core/types.js";
import { DEFAULT_TABLE, docClient, sqsClient } from "./aws.js";

const USAGE = `Usage: npm run seed -- --scenario v1|v2|v3|v4 --queue <name> --run-id <id> --reader <type> [options]
  --scenario   v1 | v2 | v3 | v4
  --queue      queue name (e.g. sqsrp-v1-inspect). FIFO if it ends with .fifo
  --run-id     trial id (ledger partition key)
  --reader     reader whose idle time is recorded: lambda-esm | pipe | self-worker | self-worker-heartbeat
  --count      V1: number of lots/messages (default 100)
  --lots       V2-V4: lots per machine (default 3)
  --groups     V2-V4: machines (first N of 12; default 6)
  --rate       messages per second (default 10; 0 = as fast as possible)
  --lanes      max concurrent send lanes (default 12; one machine = one lane, order kept per machine)
  --interleave V2-V4: round-robin across machines
  --poison-machine <id> --poison-rate <0..1>   V4: anomalous temperatures on that machine
  --note <text>   free text stored in META
  --dry-run       print the plan, send nothing
  --table <name>`;

export interface SeedResult {
  sent: number;
  actualRate: number;
  idleMs: number | "never";
  startedAt: number;
  finishedAt: number;
}

/**
 * Send with concurrent lanes so the requested rate is reachable over a slow link.
 * Each machine's messages stay in one lane and are sent in order (FIFO group order and per-machine order kept).
 * Every chunk waits until the due time of its first message (index / rate).
 */
async function sendAll(
  sqs: SQSClient,
  queueUrl: string,
  planned: PlannedMessage[],
  rate: number,
  now: () => number,
  sleep: (ms: number) => Promise<void>,
  maxLanes: number,
): Promise<{ sent: number; startedAt: number; finishedAt: number; lanes: number; chunkSize: number }> {
  const machines = new Set(planned.map((p) => p.body.machine_id).filter(Boolean)).size;
  const laneCount = machines > 0 ? machines : maxLanes; // roast: one lane per machine; V1: maxLanes
  const chunkSize = chunkSizeFor(rate, laneCount);
  const lanes = planLanes(planned, maxLanes, chunkSize);
  const startedAt = now();
  let sent = 0;
  await Promise.all(
    lanes.map(async (chunks) => {
      for (const c of chunks) {
        if (rate > 0) {
          const wait = startedAt + (c.firstIndex / rate) * 1000 - now();
          if (wait > 0) await sleep(wait);
        }
        const sentAt = String(now());
        const res = await sqs.send(
          new SendMessageBatchCommand({
            QueueUrl: queueUrl,
            Entries: c.messages.map((p, j) => ({
              Id: String(j),
              MessageBody: JSON.stringify(p.body),
              MessageAttributes: {
                sent_at_ms: { DataType: "Number", StringValue: sentAt },
                run_id: { DataType: "String", StringValue: p.body.run_id },
              },
              ...(p.groupId ? { MessageGroupId: p.groupId, MessageDeduplicationId: p.dedupId } : {}),
            })),
          }),
        );
        if (res.Failed?.length) throw new Error(`SendMessageBatch failed: ${JSON.stringify(res.Failed)}`);
        sent += c.messages.length;
      }
    }),
  );
  return { sent, startedAt, finishedAt: now(), lanes: lanes.length, chunkSize };
}

async function main() {
  const { values: v } = parseArgs({
    options: {
      scenario: { type: "string" }, queue: { type: "string" }, "run-id": { type: "string" }, reader: { type: "string" },
      count: { type: "string", default: "100" }, lots: { type: "string", default: "3" }, groups: { type: "string", default: "6" },
      rate: { type: "string", default: "10" }, lanes: { type: "string", default: "12" }, interleave: { type: "boolean", default: false },
      "poison-machine": { type: "string" }, "poison-rate": { type: "string", default: "0" },
      note: { type: "string", default: "" }, "dry-run": { type: "boolean", default: false },
      table: { type: "string", default: DEFAULT_TABLE }, help: { type: "boolean" },
    },
  });
  if (v.help || !v.scenario || !v.queue || !v["run-id"]) {
    console.log(USAGE);
    process.exit(v.help ? 0 : 1);
  }
  if (!["v1", "v2", "v3", "v4"].includes(v.scenario)) throw new Error("--scenario must be v1|v2|v3|v4");
  const opts: SeedOptions = {
    scenario: v.scenario as SeedOptions["scenario"],
    runId: v["run-id"],
    count: Number(v.count),
    lots: Number(v.lots),
    groups: Number(v.groups),
    interleave: v.interleave as boolean,
    poisonMachine: v["poison-machine"],
    poisonRate: Number(v["poison-rate"]),
    fifo: v.queue.endsWith(".fifo"),
    date: new Date().toISOString().slice(0, 10),
  };
  const planned = planSeed(opts);
  const rate = Number(v.rate);
  console.log(`plan: ${planned.length} messages -> ${v.queue} (fifo=${opts.fifo}) rate=${rate || "max"}/s run_id=${opts.runId}`);

  if (v["dry-run"]) {
    for (const p of planned.slice(0, 15)) console.log(JSON.stringify({ group: p.groupId, body: p.body }));
    if (planned.length > 15) console.log(`... (${planned.length - 15} more)`);
    return;
  }
  if (!v.reader) throw new Error("--reader is required (needed to record the idle time)");

  const ddb = docClient();
  const sqs = sqsClient();
  const { QueueUrl } = await sqs.send(new GetQueueUrlCommand({ QueueName: v.queue }));
  if (!QueueUrl) throw new Error("queue not found");

  // Idle time since this reader last finished work: recorded right before sending (see design §8).
  const lastEnd = await getReaderLastEnd(ddb, v.table as string, readerKey(v.reader as ReaderType, v.queue));
  const idleMs: number | "never" = lastEnd === undefined ? "never" : Date.now() - lastEnd;
  console.log(`idle since last run of ${v.reader}: ${idleMs === "never" ? "never" : `${(idleMs / 1000).toFixed(1)} s`}`);

  const r = await sendAll(sqs, QueueUrl, planned, rate, () => Date.now(), (ms) => new Promise((res) => setTimeout(res, ms)), Number(v.lanes));
  const actualRate = r.sent / Math.max((r.finishedAt - r.startedAt) / 1000, 0.001);
  await putMeta(ddb, v.table as string, opts.runId, {
    scenario: opts.scenario, queue: v.queue, reader: v.reader, sent: r.sent,
    count: opts.count, lots: opts.lots, groups: opts.groups, interleave: opts.interleave,
    poison_machine: opts.poisonMachine ?? null, poison_rate: opts.poisonRate,
    rate_requested: rate, rate_actual: Number(actualRate.toFixed(2)),
    idle_ms: idleMs, note: v.note, send_lanes: r.lanes, send_chunk_size: r.chunkSize, started_ms: r.startedAt, finished_ms: r.finishedAt,
  });
  console.log(`sent ${r.sent} in ${((r.finishedAt - r.startedAt) / 1000).toFixed(1)} s (actual ${actualRate.toFixed(1)}/s). META saved.`);
}

main().catch((e) => {
  console.error(`error: ${describeError(e)}`);
  process.exit(1);
});
