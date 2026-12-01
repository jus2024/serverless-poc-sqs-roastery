export interface WorkerConfig {
  delayBaseSec: number;
  spikeProb: number;
  spikeExtraSec: number;
  idempotency: boolean;
  processDelayMs: number;
  poisonEnabled: boolean;
  /** Temperatures above this are treated as sensor faults when poisonEnabled. */
  poisonThresholdC: number;
  reportBatchItemFailures: boolean;
}

function num(v: string | undefined, d: number, name: string): number {
  if (v === undefined || v === "") return d;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`env ${name} is not a number: ${v}`);
  return n;
}

function bool(v: string | undefined, d: boolean): boolean {
  if (v === undefined || v === "") return d;
  return ["1", "true", "on", "yes"].includes(v.toLowerCase());
}

export function loadConfig(env: Record<string, string | undefined> = process.env): WorkerConfig {
  const spikeProb = num(env.SPIKE_PROB, 0.03, "SPIKE_PROB");
  if (spikeProb < 0 || spikeProb > 1) throw new Error("SPIKE_PROB must be within 0..1");
  return {
    delayBaseSec: num(env.DELAY_BASE_SEC, 20, "DELAY_BASE_SEC"),
    spikeProb,
    spikeExtraSec: num(env.SPIKE_EXTRA_SEC, 20, "SPIKE_EXTRA_SEC"),
    idempotency: bool(env.IDEMPOTENCY, false),
    processDelayMs: num(env.PROCESS_DELAY_MS, 0, "PROCESS_DELAY_MS"),
    poisonEnabled: bool(env.POISON_ENABLED, true),
    poisonThresholdC: num(env.POISON_THRESHOLD_C, 300, "POISON_THRESHOLD_C"),
    reportBatchItemFailures: bool(env.REPORT_BATCH_ITEM_FAILURES, true),
  };
}
