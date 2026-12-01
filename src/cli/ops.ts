import {
  GetFunctionConfigurationCommand,
  UpdateEventSourceMappingCommand,
  UpdateFunctionConfigurationCommand,
} from "@aws-sdk/client-lambda";
import {
  CreatePipeCommand, DeletePipeCommand, DescribePipeCommand, ListPipesCommand, StartPipeCommand, StopPipeCommand,
} from "@aws-sdk/client-pipes";
import {
  ListMessageMoveTasksCommand, PurgeQueueCommand, SetQueueAttributesCommand, StartMessageMoveTaskCommand,
} from "@aws-sdk/client-sqs";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { describeError } from "./errors.js";
import { PREFIX, REGION, sqsClient } from "./aws.js";
import { lambda, listEsms, pickEsm, pipes, setEnv, waitEsm, waitFn } from "./lib.js";
import { accountId, queueArn, queueAttrs, queueNameOfArn, queueUrl, sleep } from "./resolve.js";

const V1_PIPE = `${PREFIX}v1-pipe`;
const V1_PIPE_ROLE = `${PREFIX}v1-pipe-role`;

const HELP = `Usage: npm run ops -- <command> [args]
  status                                   queues, ESMs, pipes, functions (warns on conflicts)
  set-env <fn> K=V [K=V...]                update Lambda environment variables (merged)
  set-timeout <fn> <sec>                   function timeout only (V1: raise to 60 after the ESM exists)
  set-visibility <queue> <sec>             SQS VisibilityTimeout
  esm enable|disable <fn> [--queue <q>]    toggle an event source mapping
  esm set <fn> [--queue <q>] [--batch N] [--max-concurrency N]
  set-report <fn> on|off [--queue <q>]     REPORT_BATCH_ITEM_FAILURES env + ESM FunctionResponseTypes together
  pipe start|stop <pipe>
  pipe create-v1 [--start]                 create the V1 pipe outside CDK and print any error as is
  pipe delete-v1
  purge <queue> [--yes]
  redrive <dlq> [--yes]                    StartMessageMoveTask (DLQ -> original source), waits for completion
  cleanup [--yes]                          delete pipes created by ops (run before cdk destroy)
Names are the physical names, e.g. ${PREFIX}v1-esm, ${PREFIX}v1-inspect. Region: ${REGION}.`;

async function confirm(msg: string, yes: boolean) {
  console.log(msg);
  if (yes) return;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const a = await rl.question("proceed? [y/N] ");
  rl.close();
  if (a.trim().toLowerCase() !== "y") throw new Error("aborted");
}






async function status() {
  const names = ["v1-inspect", "v2-roast-std", "v3-roast.fifo", "v3-roast-dlq.fifo", "v3-roast-ht.fifo", "v3-roast-ht-dlq.fifo", "v4-roast-std", "v4-roast-std-dlq", "v4-pipe-nodlq.fifo"].map((n) => PREFIX + n);
  console.log("== queues (visible / in-flight / visibility s / redrive maxReceive)");
  for (const n of names) {
    const a = await queueAttrs(n);
    const rp = a.RedrivePolicy ? (JSON.parse(a.RedrivePolicy).maxReceiveCount as number) : "-";
    console.log(`${n.padEnd(34)} ${String(a.ApproximateNumberOfMessages).padStart(6)} ${String(a.ApproximateNumberOfMessagesNotVisible).padStart(6)}   vis=${a.VisibilityTimeout}s  maxReceive=${rp}`);
  }
  const active: Record<string, string[]> = {};
  console.log("== functions / event source mappings");
  const fns = ["v1-esm", "v1-pipe", "v2-esm", "fifo-esm", "v4-std-esm", "v4-pipe"].map((n) => PREFIX + n);
  for (const fn of fns) {
    const c = await lambda.send(new GetFunctionConfigurationCommand({ FunctionName: fn }));
    const env = c.Environment?.Variables ?? {};
    const shown = Object.entries(env).filter(([k]) => k !== "TABLE_NAME").map(([k, v]) => `${k}=${v}`).join(" ");
    console.log(`${fn} timeout=${c.Timeout}s  ${shown}`);
    for (const e of await listEsms(fn)) {
      const q = queueNameOfArn(e.EventSourceArn);
      const report = (e.FunctionResponseTypes ?? []).includes("ReportBatchItemFailures");
      console.log(`   ESM ${e.State?.padEnd(9)} queue=${q} batch=${e.BatchSize} maxConc=${e.ScalingConfig?.MaximumConcurrency ?? "-"} reportFailures=${report}`);
      if (["Enabled", "Enabling", "Updating"].includes(e.State ?? "")) (active[q] ??= []).push(`esm:${fn}`);
      const envReport = String(env.REPORT_BATCH_ITEM_FAILURES ?? "").toLowerCase() === "true";
      if (envReport !== report && fn !== `${PREFIX}v1-esm`) console.log(`   !! WARNING: env REPORT_BATCH_ITEM_FAILURES=${envReport} but ESM reportFailures=${report} (failures would be ignored / mis-handled)`);
    }
  }
  console.log("== pipes");
  for (const p of (await pipes.send(new ListPipesCommand({ NamePrefix: PREFIX }))).Pipes ?? []) {
    console.log(`${p.Name} desired=${p.DesiredState} current=${p.CurrentState}`);
    if (["RUNNING", "STARTING"].includes(p.CurrentState ?? "") || p.DesiredState === "RUNNING") {
      const d = await pipes.send(new DescribePipeCommand({ Name: p.Name }));
      (active[queueNameOfArn(d.Source)] ??= []).push(`pipe:${p.Name}`);
    }
  }
  const conflicts = Object.entries(active).filter(([, r]) => r.length > 1);
  console.log(conflicts.length ? `!! CONFLICT (more than one active reader): ${conflicts.map(([q, r]) => `${q} <- ${r.join(", ")}`).join("; ")}` : "no reader conflicts");
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const { values: o, positionals: p } = parseArgs({
    args: rest,
    allowPositionals: true,
    options: { queue: { type: "string" }, batch: { type: "string" }, "max-concurrency": { type: "string" }, yes: { type: "boolean", default: false }, start: { type: "boolean", default: false } },
  });
  const yes = o.yes as boolean;
  switch (cmd) {
    case "status": return status();
    case "set-env": {
      const [fn, ...kvs] = p;
      if (!fn || kvs.length === 0) throw new Error("usage: set-env <fn> K=V ...");
      const kv = Object.fromEntries(kvs.map((s) => { const i = s.indexOf("="); if (i < 1) throw new Error(`bad K=V: ${s}`); return [s.slice(0, i), s.slice(i + 1)]; }));
      await setEnv(fn, kv);
      console.log(`updated ${fn}: ${JSON.stringify(kv)} (a new execution environment will start: expect a cold start)`);
      return;
    }
    case "set-timeout": {
      const [fn, sec] = p;
      await waitFn(fn!);
      await lambda.send(new UpdateFunctionConfigurationCommand({ FunctionName: fn, Timeout: Number(sec) }));
      await waitFn(fn!);
      console.log(`${fn} timeout=${sec}s (the ESM is not re-validated by this call)`);
      return;
    }
    case "set-visibility": {
      const [q, sec] = p;
      await sqsClient().send(new SetQueueAttributesCommand({ QueueUrl: await queueUrl(q!), Attributes: { VisibilityTimeout: String(sec) } }));
      console.log(`${q} VisibilityTimeout=${sec}s`);
      return;
    }
    case "esm": {
      const [sub, fn] = p;
      const e = await pickEsm(fn!, o.queue);
      if (sub === "enable" || sub === "disable") {
        const enable = sub === "enable";
        await lambda.send(new UpdateEventSourceMappingCommand({ UUID: e.UUID, Enabled: enable }));
        console.log(`${fn} / ${queueNameOfArn(e.EventSourceArn)} -> ${await waitEsm(e.UUID!, [enable ? "Enabled" : "Disabled"])}`);
      } else if (sub === "set") {
        await lambda.send(new UpdateEventSourceMappingCommand({
          UUID: e.UUID,
          ...(o.batch ? { BatchSize: Number(o.batch) } : {}),
          ...(o["max-concurrency"] ? { ScalingConfig: { MaximumConcurrency: Number(o["max-concurrency"]) } } : {}),
        }));
        console.log(`updated: state=${await waitEsm(e.UUID!, ["Enabled", "Disabled"])}`);
      } else throw new Error("esm enable|disable|set");
      return;
    }
    case "set-report": {
      const [fn, onoff] = p;
      if (!fn || !["on", "off"].includes(onoff ?? "")) throw new Error("usage: set-report <fn> on|off [--queue q]");
      const on = onoff === "on";
      for (const e of (o.queue ? [await pickEsm(fn, o.queue)] : await listEsms(fn))) {
        await lambda.send(new UpdateEventSourceMappingCommand({ UUID: e.UUID, FunctionResponseTypes: on ? ["ReportBatchItemFailures"] : [] }));
        await waitEsm(e.UUID!, ["Enabled", "Disabled"]);
      }
      await setEnv(fn, { REPORT_BATCH_ITEM_FAILURES: String(on) });
      console.log(`${fn}: ReportBatchItemFailures ${onoff} (ESM and env updated together)`);
      return;
    }
    case "pipe": {
      const [sub, name] = p;
      if (sub === "start") await pipes.send(new StartPipeCommand({ Name: name }));
      else if (sub === "stop") await pipes.send(new StopPipeCommand({ Name: name }));
      else if (sub === "create-v1") {
        const acct = await accountId();
        try {
          const r = await pipes.send(new CreatePipeCommand({
            Name: V1_PIPE,
            RoleArn: `arn:aws:iam::${acct}:role/${V1_PIPE_ROLE}`,
            Source: await queueArn(`${PREFIX}v1-inspect`),
            Target: (await lambda.send(new GetFunctionConfigurationCommand({ FunctionName: `${PREFIX}v1-pipe` }))).FunctionArn,
            DesiredState: o.start ? "RUNNING" : "STOPPED",
            SourceParameters: { SqsQueueParameters: { BatchSize: 1 } },
            TargetParameters: { LambdaFunctionParameters: { InvocationType: "REQUEST_RESPONSE" } },
            Tags: { project: "sqs-roastery-poc" },
          }));
          console.log(`CREATED: ${r.Name} state=${r.CurrentState}`);
        } catch (e) {
          // the error text is the result of the experiment: print it verbatim
          console.log(`CREATE FAILED: ${(e as Error).name}: ${(e as Error).message}`);
          process.exitCode = 2;
        }
        return;
      } else if (sub === "delete-v1") await pipes.send(new DeletePipeCommand({ Name: V1_PIPE }));
      else throw new Error("pipe start|stop|create-v1|delete-v1");
      console.log(`pipe ${sub} ${name ?? V1_PIPE}: requested`);
      return;
    }
    case "purge": {
      const [q] = p;
      await confirm(`PURGE ${q} (all messages deleted; SQS allows one purge per queue per 60 s)`, yes);
      await sqsClient().send(new PurgeQueueCommand({ QueueUrl: await queueUrl(q!) }));
      console.log("purge requested (takes up to 60 s to finish)");
      return;
    }
    case "redrive": {
      const [dlq] = p;
      await confirm(`REDRIVE all messages of ${dlq} back to their source queue`, yes);
      const arn = await queueArn(dlq!);
      const s = await sqsClient().send(new StartMessageMoveTaskCommand({ SourceArn: arn }));
      for (let i = 0; i < 120; i++) {
        await sleep(2000);
        const t = (await sqsClient().send(new ListMessageMoveTasksCommand({ SourceArn: arn, MaxResults: 1 }))).Results?.[0];
        console.log(`status=${t?.Status} moved=${t?.ApproximateNumberOfMessagesMoved}/${t?.ApproximateNumberOfMessagesToMove}`);
        if (t && t.Status !== "RUNNING") break;
      }
      void s;
      return;
    }
    case "cleanup": {
      const found = ((await pipes.send(new ListPipesCommand({ NamePrefix: V1_PIPE }))).Pipes ?? []).filter((x) => x.Name === V1_PIPE);
      if (found.length === 0) return void console.log("nothing to clean up");
      await confirm(`DELETE pipe ${V1_PIPE} (created by ops, not managed by CDK)`, yes);
      await pipes.send(new DeletePipeCommand({ Name: V1_PIPE }));
      console.log("deleted");
      return;
    }
    default:
      console.log(HELP);
      process.exitCode = cmd ? 1 : 0;
  }
}

main().catch((e) => {
  console.error(`error: ${describeError(e)}`);
  process.exit(1);
});
