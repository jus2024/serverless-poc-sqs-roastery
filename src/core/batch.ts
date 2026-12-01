import { queueNameFromArn } from "./keys.js";
import { markReaderDone, processMessage, type Ctx, type Deps } from "./process.js";
import type { SqsRecordLike } from "./types.js";

export interface BatchResult {
  batchItemFailures: { itemIdentifier: string }[];
}

/**
 * Process a batch sequentially (required to keep FIFO order).
 *
 * report=true : a failed message is reported; for FIFO the *same group's* remaining messages
 *               are reported too (not processed) so the group order is kept. Other groups continue.
 * report=false: the first failure is thrown, failing the whole batch (naive handler).
 */
export async function processBatch(d: Deps, records: SqsRecordLike[], ctx: Ctx): Promise<BatchResult> {
  const failures: { itemIdentifier: string }[] = [];
  const blockedGroups = new Set<string>();
  let ok = 0;
  let failed = 0;
  let skipped = 0;
  const queue = ctx.queue ?? queueNameFromArn(records[0]?.eventSourceARN);
  try {
    for (const rec of records) {
      const group = rec.attributes.MessageGroupId;
      if (group && blockedGroups.has(group)) {
        failures.push({ itemIdentifier: rec.messageId });
        skipped++;
        continue;
      }
      try {
        await processMessage(d, rec, ctx);
        ok++;
      } catch (e) {
        failed++;
        d.log.error("message_failed", { message_id: rec.messageId, error: (e as Error).message, group });
        if (!d.cfg.reportBatchItemFailures) throw e;
        failures.push({ itemIdentifier: rec.messageId });
        if (group) blockedGroups.add(group);
      }
    }
  } finally {
    d.log.info("batch_summary", {
      reader_type: ctx.readerType,
      env_id: ctx.envId,
      queue,
      size: records.length,
      ok,
      failed,
      skipped,
      report_batch_item_failures: d.cfg.reportBatchItemFailures,
    });
    await markReaderDone(d, ctx, queue);
  }
  return { batchItemFailures: failures };
}
