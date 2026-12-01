import type { LedgerRecord, RoasteryMessage } from "./types.js";

export function pad6(n: number): string {
  return String(n).padStart(6, "0");
}

export function businessKey(msg: RoasteryMessage): string {
  if (msg.kind === "inspection") return msg.lot_id;
  if (!msg.machine_id || msg.seq === undefined) {
    throw new Error("roast_log message requires machine_id and seq");
  }
  return `${msg.machine_id}#${pad6(msg.seq)}`;
}

/**
 * Ledger sort key.
 * idempotency on : one record per business key (conditional put rejects duplicates)
 * idempotency off: one record per processing (duplicates are kept)
 */
export function ledgerSk(
  bizKey: string,
  idempotent: boolean,
  p: { messageId: string; envId: string; endMs: number },
): string {
  return idempotent ? `REC#${bizKey}` : `REC#${bizKey}#${p.messageId}#${p.envId}#${p.endMs}`;
}

export const metaKey = () => ({ sk: "META" });
export const stateKey = (machineId: string) => `STATE#${machineId}`;
export const readerPk = (readerKey: string) => `READER#${readerKey}`;
export const READER_SK = "LAST";

/** Extract the queue name from an SQS ARN without keeping the account id. */
export function queueNameFromArn(arn: string | undefined): string | undefined {
  return arn?.split(":").pop();
}

export function readerKey(readerType: LedgerRecord["reader_type"], queue: string | undefined): string {
  return `${readerType}#${queue ?? "unknown"}`;
}
