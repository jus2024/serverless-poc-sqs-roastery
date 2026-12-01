import {
  ChangeMessageVisibilityCommand,
  DeleteMessageCommand,
  ReceiveMessageCommand,
  type Message,
  type SQSClient,
} from "@aws-sdk/client-sqs";
import { markReaderDone, processMessage, type Ctx, type Deps } from "./process.js";
import type { ReaderType, SqsRecordLike } from "./types.js";

export interface SelfWorkerOptions {
  queueUrl: string;
  queueName: string;
  /** visibility timeout passed to ReceiveMessage (seconds) */
  visibility: number;
  /** 0 = no extension. Otherwise call ChangeMessageVisibility every N seconds while processing. */
  heartbeatSec: number;
  /** MaxNumberOfMessages (1..10) */
  batch: number;
  waitTimeSec: number;
  /** exit after this many seconds without any message. 0 = never. */
  idleExitSec: number;
  envId: string;
}

export function toRecord(m: Message, queueName: string): SqsRecordLike {
  const messageAttributes: SqsRecordLike["messageAttributes"] = {};
  for (const [k, v] of Object.entries(m.MessageAttributes ?? {})) {
    messageAttributes[k] = { stringValue: v.StringValue, dataType: v.DataType };
  }
  return {
    messageId: m.MessageId as string,
    receiptHandle: m.ReceiptHandle,
    body: m.Body as string,
    attributes: { ...(m.Attributes ?? {}) },
    messageAttributes,
    eventSourceARN: `arn:aws:sqs:::${queueName}`,
  };
}

export interface SelfWorkerStats {
  received: number;
  processed: number;
  failed: number;
  heartbeats: number;
}

/**
 * One loop, no parallelism: messages returned by ReceiveMessage are processed one by one in the order received.
 * A failed message is not deleted; it becomes visible again after the visibility timeout.
 */
export async function runSelfWorker(
  sqs: SQSClient,
  d: Deps,
  o: SelfWorkerOptions,
  signal?: { stopped: boolean },
): Promise<SelfWorkerStats> {
  const readerType: ReaderType = o.heartbeatSec > 0 ? "self-worker-heartbeat" : "self-worker";
  const stats: SelfWorkerStats = { received: 0, processed: 0, failed: 0, heartbeats: 0 };
  let order = 0;
  let lastActivity = d.now();

  while (!signal?.stopped) {
    const res = await sqs.send(
      new ReceiveMessageCommand({
        QueueUrl: o.queueUrl,
        MaxNumberOfMessages: o.batch,
        VisibilityTimeout: o.visibility,
        WaitTimeSeconds: o.waitTimeSec,
        MessageSystemAttributeNames: ["All"],
        MessageAttributeNames: ["All"],
      }),
    );
    const msgs = res.Messages ?? [];
    if (msgs.length === 0) {
      if (o.idleExitSec > 0 && d.now() - lastActivity >= o.idleExitSec * 1000) break;
      continue;
    }
    lastActivity = d.now();
    for (const m of msgs) {
      stats.received++;
      order++;
      const ctx: Ctx = { readerType, envId: o.envId, receiveOrder: order, queue: o.queueName };
      const rec = toRecord(m, o.queueName);
      let timer: ReturnType<typeof setInterval> | undefined;
      if (o.heartbeatSec > 0) {
        timer = setInterval(() => {
          sqs
            .send(new ChangeMessageVisibilityCommand({ QueueUrl: o.queueUrl, ReceiptHandle: m.ReceiptHandle, VisibilityTimeout: o.visibility }))
            .then(() => {
              stats.heartbeats++;
              d.log.info("heartbeat", { message_id: m.MessageId });
            })
            .catch((e) => d.log.error("heartbeat_failed", { message_id: m.MessageId, error: (e as Error).message }));
        }, o.heartbeatSec * 1000);
      }
      try {
        await processMessage(d, rec, ctx);
        await sqs.send(new DeleteMessageCommand({ QueueUrl: o.queueUrl, ReceiptHandle: m.ReceiptHandle }));
        stats.processed++;
      } catch (e) {
        stats.failed++;
        d.log.error("message_failed", { message_id: m.MessageId, error: (e as Error).message });
      } finally {
        if (timer) clearInterval(timer);
        await markReaderDone(d, ctx, o.queueName);
        lastActivity = d.now();
      }
    }
  }
  return stats;
}
