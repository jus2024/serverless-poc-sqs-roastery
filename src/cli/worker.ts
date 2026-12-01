import { GetQueueUrlCommand } from "@aws-sdk/client-sqs";
import { hostname } from "node:os";
import { parseArgs } from "node:util";
import { describeError } from "./errors.js";
import { loadConfig } from "../core/config.js";
import { createLogger } from "../core/logger.js";
import { runSelfWorker } from "../core/self-worker.js";
import { DEFAULT_TABLE, docClient, sqsClient } from "./aws.js";

const USAGE = `Usage: npm run worker -- --queue <queue name> [options]
  --queue <name>        queue name, e.g. sqsrp-v1-inspect (required)
  --visibility <sec>    ReceiveMessage VisibilityTimeout (default 30)
  --heartbeat <sec>     extend visibility every N sec while processing (0 = off, default 0)
  --batch <1..10>       MaxNumberOfMessages (default 1)
  --idempotency on|off  override IDEMPOTENCY env (default: env or off)
  --wait-time <sec>     long polling (default 5)
  --idle-exit <sec>     exit after N sec without messages (0 = never, default 60)
  --table <name>        ledger table (default ${DEFAULT_TABLE})
Worker behavior (DELAY_BASE_SEC, SPIKE_PROB, PROCESS_DELAY_MS, POISON_ENABLED, ...) comes from environment variables.`;

async function main() {
  const { values } = parseArgs({
    options: {
      queue: { type: "string" },
      visibility: { type: "string", default: "30" },
      heartbeat: { type: "string", default: "0" },
      batch: { type: "string", default: "1" },
      idempotency: { type: "string" },
      "wait-time": { type: "string", default: "5" },
      "idle-exit": { type: "string", default: "60" },
      table: { type: "string", default: DEFAULT_TABLE },
      help: { type: "boolean" },
    },
  });
  if (values.help || !values.queue) {
    console.log(USAGE);
    process.exit(values.help ? 0 : 1);
  }
  const batch = Number(values.batch);
  if (!(batch >= 1 && batch <= 10)) throw new Error("--batch must be 1..10");
  if (values.idempotency && !["on", "off"].includes(values.idempotency)) throw new Error("--idempotency must be on|off");

  const env = { ...process.env };
  if (values.idempotency) env.IDEMPOTENCY = values.idempotency;
  const cfg = loadConfig(env);
  const sqs = sqsClient();
  const { QueueUrl } = await sqs.send(new GetQueueUrlCommand({ QueueName: values.queue }));
  if (!QueueUrl) throw new Error("queue not found");

  const envId = `${hostname()}#${process.pid}`;
  const log = createLogger({ worker: "self-worker" });
  const signal = { stopped: false };
  process.on("SIGINT", () => {
    signal.stopped = true;
    log.info("stopping", {});
  });

  const stats = await runSelfWorker(
    sqs,
    {
      ddb: docClient(),
      table: values.table as string,
      cfg,
      log,
      now: () => Date.now(),
      sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
      rand: Math.random,
    },
    {
      queueUrl: QueueUrl,
      queueName: values.queue,
      visibility: Number(values.visibility),
      heartbeatSec: Number(values.heartbeat),
      batch,
      waitTimeSec: Number(values["wait-time"]),
      idleExitSec: Number(values["idle-exit"]),
      envId,
    },
    signal,
  );
  log.info("worker_done", { ...stats });
}

main().catch((e) => {
  console.error(`error: ${describeError(e)}`);
  process.exit(1);
});
