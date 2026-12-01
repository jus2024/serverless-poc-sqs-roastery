import * as cdk from "aws-cdk-lib";
import * as sqs from "aws-cdk-lib/aws-sqs";
import { Construct } from "constructs";
import { NAMES } from "../names.js";

const MAX_RECEIVE = 5; // official recommendation: 5 or more

export class Queues extends Construct {
  readonly v1: sqs.Queue;
  readonly v2: sqs.Queue;
  readonly v3: sqs.Queue;
  readonly v3Dlq: sqs.Queue;
  readonly v3ht: sqs.Queue;
  readonly v3htDlq: sqs.Queue;
  readonly v4std: sqs.Queue;
  readonly v4stdDlq: sqs.Queue;
  /** FIFO source without any redrive policy (Pipe variant: nothing ever moves the poison out) */
  readonly v4pipeNoDlq: sqs.Queue;

  constructor(scope: Construct, id: string) {
    super(scope, id);
    const std = (cid: string, name: string, visibilitySec: number, extra: Partial<sqs.QueueProps> = {}) =>
      new sqs.Queue(this, cid, {
        queueName: name,
        visibilityTimeout: cdk.Duration.seconds(visibilitySec),
        retentionPeriod: cdk.Duration.days(4),
        removalPolicy: cdk.RemovalPolicy.DESTROY,
        ...extra,
      });
    const fifo = (cid: string, name: string, visibilitySec: number, extra: Partial<sqs.QueueProps> = {}) =>
      std(cid, name, visibilitySec, { fifo: true, contentBasedDeduplication: false, ...extra });
    const dlq = (cid: string, name: string, isFifo: boolean) =>
      (isFifo ? fifo : std)(cid, name, 30, { retentionPeriod: cdk.Duration.days(14) });

    this.v1 = std("V1", NAMES.queues.v1, 30);
    this.v2 = std("V2", NAMES.queues.v2, 60);

    this.v3Dlq = dlq("V3Dlq", NAMES.queues.v3Dlq, true);
    this.v3 = fifo("V3", NAMES.queues.v3, 30, {
      deadLetterQueue: { queue: this.v3Dlq, maxReceiveCount: MAX_RECEIVE },
    });

    this.v3htDlq = dlq("V3htDlq", NAMES.queues.v3htDlq, true);
    this.v3ht = fifo("V3ht", NAMES.queues.v3ht, 30, {
      deduplicationScope: sqs.DeduplicationScope.MESSAGE_GROUP,
      fifoThroughputLimit: sqs.FifoThroughputLimit.PER_MESSAGE_GROUP_ID,
      deadLetterQueue: { queue: this.v3htDlq, maxReceiveCount: MAX_RECEIVE },
    });

    this.v4stdDlq = dlq("V4stdDlq", NAMES.queues.v4stdDlq, false);
    this.v4std = std("V4std", NAMES.queues.v4std, 30, {
      deadLetterQueue: { queue: this.v4stdDlq, maxReceiveCount: MAX_RECEIVE },
    });

    // short retention so a poison that circulates forever does not linger after the experiment
    this.v4pipeNoDlq = fifo("V4pipeNoDlq", NAMES.queues.v4pipeNoDlq, 30, { retentionPeriod: cdk.Duration.hours(1) });
  }
}
