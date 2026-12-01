import {
  GetEventSourceMappingCommand, GetFunctionConfigurationCommand, LambdaClient, ListEventSourceMappingsCommand,
  UpdateEventSourceMappingCommand, UpdateFunctionConfigurationCommand, type EventSourceMappingConfiguration,
} from "@aws-sdk/client-lambda";
import { DescribePipeCommand, ListPipesCommand, PipesClient } from "@aws-sdk/client-pipes";
import { PurgeQueueCommand, SetQueueAttributesCommand } from "@aws-sdk/client-sqs";
import { CLIENT_CONFIG, PREFIX, sqsClient } from "./aws.js";
import { queueAttrs, queueNameOfArn, queueUrl, sleep } from "./resolve.js";

export const lambda = new LambdaClient(CLIENT_CONFIG);
export const pipes = new PipesClient(CLIENT_CONFIG);

export async function listEsms(fn: string): Promise<EventSourceMappingConfiguration[]> {
  const r = await lambda.send(new ListEventSourceMappingsCommand({ FunctionName: fn }));
  return r.EventSourceMappings ?? [];
}

export async function pickEsm(fn: string, queue?: string): Promise<EventSourceMappingConfiguration> {
  const all = await listEsms(fn);
  const hit = queue ? all.filter((e) => queueNameOfArn(e.EventSourceArn) === queue) : all;
  if (hit.length === 0) throw new Error(`no event source mapping for ${fn}${queue ? ` / ${queue}` : ""}`);
  if (hit.length > 1) throw new Error(`${fn} has ${hit.length} mappings; pass --queue (${all.map((e) => queueNameOfArn(e.EventSourceArn)).join(", ")})`);
  return hit[0]!;
}

export async function waitEsm(uuid: string, want: string[]) {
  for (let i = 0; i < 90; i++) {
    const s = (await lambda.send(new GetEventSourceMappingCommand({ UUID: uuid }))).State;
    if (s && want.includes(s)) return s;
    await sleep(2000);
  }
  throw new Error("timeout waiting for the event source mapping state");
}

export async function waitFn(fn: string) {
  for (let i = 0; i < 60; i++) {
    const c = await lambda.send(new GetFunctionConfigurationCommand({ FunctionName: fn }));
    if (c.LastUpdateStatus !== "InProgress") {
      if (c.LastUpdateStatus === "Failed") throw new Error(`function update failed: ${c.LastUpdateStatusReason}`);
      return c;
    }
    await sleep(1000);
  }
  throw new Error("timeout waiting for the function update");
}

export async function setEnv(fn: string, kv: Record<string, string>) {
  const cur = await waitFn(fn);
  await lambda.send(new UpdateFunctionConfigurationCommand({
    FunctionName: fn, Environment: { Variables: { ...(cur.Environment?.Variables ?? {}), ...kv } },
  }));
  await waitFn(fn);
}

export async function setTimeoutSec(fn: string, sec: number) {
  await waitFn(fn);
  await lambda.send(new UpdateFunctionConfigurationCommand({ FunctionName: fn, Timeout: sec }));
  await waitFn(fn);
}

export async function setVisibility(queue: string, sec: number) {
  await sqsClient().send(new SetQueueAttributesCommand({ QueueUrl: await queueUrl(queue), Attributes: { VisibilityTimeout: String(sec) } }));
}

export async function setEsmEnabled(fn: string, queue: string, enabled: boolean) {
  const e = await pickEsm(fn, queue);
  await lambda.send(new UpdateEventSourceMappingCommand({ UUID: e.UUID, Enabled: enabled }));
  return waitEsm(e.UUID!, [enabled ? "Enabled" : "Disabled"]);
}

export async function setEsmParams(fn: string, queue: string, p: { batch?: number; maxConcurrency?: number; report?: boolean }) {
  const e = await pickEsm(fn, queue);
  await lambda.send(new UpdateEventSourceMappingCommand({
    UUID: e.UUID,
    ...(p.batch !== undefined ? { BatchSize: p.batch } : {}),
    ...(p.maxConcurrency !== undefined ? { ScalingConfig: { MaximumConcurrency: p.maxConcurrency } } : {}),
    ...(p.report !== undefined ? { FunctionResponseTypes: p.report ? ["ReportBatchItemFailures"] : [] } : {}),
  }));
  return waitEsm(e.UUID!, ["Enabled", "Disabled"]);
}

export async function queueDepth(name: string) {
  const a = await queueAttrs(name);
  return {
    visible: Number(a.ApproximateNumberOfMessages),
    inflight: Number(a.ApproximateNumberOfMessagesNotVisible),
    delayed: Number(a.ApproximateNumberOfMessagesDelayed),
    visibility: Number(a.VisibilityTimeout),
  };
}

export async function purge(name: string) {
  await sqsClient().send(new PurgeQueueCommand({ QueueUrl: await queueUrl(name) }));
}

/** queue name -> readers that are (or are becoming) active on it. More than one means a conflict. */
export async function activeReaders(): Promise<Record<string, string[]>> {
  const out: Record<string, string[]> = {};
  const fns = ["v1-esm", "v1-pipe", "v2-esm", "fifo-esm", "v4-std-esm", "v4-pipe"].map((n) => PREFIX + n);
  for (const fn of fns) {
    for (const e of await listEsms(fn)) {
      if (["Enabled", "Enabling", "Updating", "Disabling"].includes(e.State ?? "")) (out[queueNameOfArn(e.EventSourceArn)] ??= []).push(`esm:${fn}(${e.State})`);
    }
  }
  for (const p of (await pipes.send(new ListPipesCommand({ NamePrefix: PREFIX }))).Pipes ?? []) {
    if (p.DesiredState === "RUNNING" || ["RUNNING", "STARTING", "UPDATING"].includes(p.CurrentState ?? "")) {
      const d = await pipes.send(new DescribePipeCommand({ Name: p.Name }));
      (out[queueNameOfArn(d.Source)] ??= []).push(`pipe:${p.Name}(${p.CurrentState})`);
    }
  }
  return out;
}

/** The configuration actually in effect (recorded with every trial so drift is visible). */
export async function snapshot(queue: string, fn?: string) {
  const out: Record<string, unknown> = { queue, queue_visibility_sec: (await queueDepth(queue)).visibility };
  if (fn) {
    const c = await lambda.send(new GetFunctionConfigurationCommand({ FunctionName: fn }));
    const env = { ...(c.Environment?.Variables ?? {}) };
    delete env.TABLE_NAME;
    out.function = fn;
    out.function_timeout_sec = c.Timeout;
    out.env = env;
    out.esm = (await listEsms(fn)).filter((e) => queueNameOfArn(e.EventSourceArn) === queue).map((e) => ({
      state: e.State, batch: e.BatchSize, max_concurrency: e.ScalingConfig?.MaximumConcurrency ?? null,
      report_batch_item_failures: (e.FunctionResponseTypes ?? []).includes("ReportBatchItemFailures"),
    }));
  }
  return out;
}
