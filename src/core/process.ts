import { type WorkerConfig } from "./config.js";
import { businessKey, ledgerSk, queueNameFromArn, readerKey } from "./keys.js";
import { putRecord, touchReader, updateState, type Ddb } from "./ledger.js";
import type { Logger } from "./logger.js";
import { judgeTransition } from "./roast.js";
import type { LedgerRecord, ReaderType, RoasteryMessage, SqsRecordLike } from "./types.js";

export class PoisonMessageError extends Error {
  constructor(public readonly bizKey: string, public readonly tempC: number | undefined) {
    super(`sensor fault: temp_c=${tempC} (${bizKey})`);
    this.name = "PoisonMessageError";
  }
}

export interface Deps {
  ddb: Ddb;
  table: string;
  cfg: WorkerConfig;
  log: Logger;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  rand: () => number;
}

export interface Ctx {
  readerType: ReaderType;
  envId: string;
  /** self worker only: order in which ReceiveMessage returned the message */
  receiveOrder?: number;
  /** override when the record carries no eventSourceARN (self worker) */
  queue?: string;
}

export interface ProcessResult {
  businessKey: string;
  written: boolean;
  record: LedgerRecord;
}

export function parseBody(body: string): RoasteryMessage {
  const m = JSON.parse(body) as RoasteryMessage;
  if (m?.schema !== 1 || !m.run_id || !m.lot_id || !m.kind) throw new Error("unexpected message schema");
  return m;
}

function attrNum(rec: SqsRecordLike, name: string): number | undefined {
  const v = rec.messageAttributes?.[name]?.stringValue;
  if (v === undefined) return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

/** V1: 20s normally, +extra with probability p (rolled per call, like a real external service). */
export function judgeDelayMs(cfg: WorkerConfig, rand: () => number): { ms: number; spike: boolean } {
  const spike = rand() < cfg.spikeProb;
  return { ms: (cfg.delayBaseSec + (spike ? cfg.spikeExtraSec : 0)) * 1000, spike };
}

export async function processMessage(d: Deps, rec: SqsRecordLike, ctx: Ctx): Promise<ProcessResult> {
  const msg = parseBody(rec.body);
  const bizKey = businessKey(msg);
  const queue = ctx.queue ?? queueNameFromArn(rec.eventSourceARN);
  const receiveCount = Number(rec.attributes.ApproximateReceiveCount ?? NaN);
  const log = d.log.child({
    run_id: msg.run_id,
    reader_type: ctx.readerType,
    env_id: ctx.envId,
    message_id: rec.messageId,
    business_key: bizKey,
    receive_count: Number.isFinite(receiveCount) ? receiveCount : undefined,
    machine_id: msg.machine_id,
    queue,
  });

  const startMs = d.now();
  log.info("process_start", { start_ms: startMs });

  let extra: Partial<LedgerRecord> = {};
  if (msg.kind === "inspection") {
    const { ms, spike } = judgeDelayMs(d.cfg, d.rand);
    log.info("delay_decided", { delay_ms: ms, spike });
    await d.sleep(ms);
  } else {
    if (d.cfg.poisonEnabled && (msg.temp_c === undefined || msg.temp_c > d.cfg.poisonThresholdC)) {
      log.error("poison_failed", { temp_c: msg.temp_c, seq: msg.seq });
      throw new PoisonMessageError(bizKey, msg.temp_c);
    }
    const prev = await updateState(d.ddb, d.table, msg);
    const transition = judgeTransition(prev, { seq: msg.seq as number, event_type: msg.event_type! });
    if (transition !== "ok") log.info("invalid_transition", { transition, seq: msg.seq, prev_seq: prev.lastSeq, prev_state: prev.lastMilestone });
    if (d.cfg.processDelayMs > 0) await d.sleep(d.cfg.processDelayMs);
    extra = {
      machine_id: msg.machine_id,
      seq: msg.seq,
      event_type: msg.event_type,
      temp_c: msg.temp_c,
      prev_seq: prev.lastSeq,
      prev_state: prev.lastMilestone,
      transition,
    };
  }

  const endMs = d.now();
  const idem = d.cfg.idempotency;
  const first = Number(rec.attributes.ApproximateFirstReceiveTimestamp ?? NaN);
  const record: LedgerRecord = {
    pk: msg.run_id,
    sk: ledgerSk(bizKey, idem, { messageId: rec.messageId, envId: ctx.envId, endMs }),
    message_id: rec.messageId,
    business_key: bizKey,
    sent_at_ms: attrNum(rec, "sent_at_ms") ?? (rec.attributes.SentTimestamp ? Number(rec.attributes.SentTimestamp) : undefined),
    first_receive_ms: Number.isFinite(first) ? first : undefined,
    receive_count: Number.isFinite(receiveCount) ? receiveCount : undefined,
    start_ms: startMs,
    end_ms: endMs,
    reader_type: ctx.readerType,
    env_id: ctx.envId,
    idempotency: idem ? "on" : "off",
    queue,
    lot_id: msg.lot_id,
    ...(ctx.receiveOrder !== undefined ? { receive_order: ctx.receiveOrder } : {}),
    ...extra,
  };
  // drop undefined attributes (DocumentClient rejects them by default)
  for (const k of Object.keys(record) as (keyof LedgerRecord)[]) if (record[k] === undefined) delete record[k];

  const res = await putRecord(d.ddb, d.table, record, idem);
  if (res === "skipped") log.info("idempotent_skip", { end_ms: endMs });
  log.info("process_end", { start_ms: startMs, end_ms: endMs, duration_ms: endMs - startMs, written: res === "written" });
  return { businessKey: bizKey, written: res === "written", record };
}

export async function markReaderDone(d: Deps, ctx: Ctx, queue: string | undefined): Promise<void> {
  await touchReader(d.ddb, d.table, readerKey(ctx.readerType, queue), d.now());
}
