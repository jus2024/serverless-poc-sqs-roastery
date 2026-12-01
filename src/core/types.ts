export type ReaderType = "lambda-esm" | "pipe" | "self-worker" | "self-worker-heartbeat";

export type EventType =
  | "PREHEAT"
  | "CHARGE"
  | "TEMP"
  | "FIRST_CRACK"
  | "SECOND_CRACK"
  | "DROP";

export type Milestone = Exclude<EventType, "TEMP">;

/** SQS message body (schema 1). */
export interface RoasteryMessage {
  schema: 1;
  run_id: string;
  kind: "inspection" | "roast_log";
  lot_id: string;
  machine_id?: string;
  seq?: number;
  event_type?: EventType;
  temp_c?: number;
}

/** Common shape of an SQS record as delivered by Lambda ESM / Pipes (and adapted from the SDK for the self worker). */
export interface SqsRecordLike {
  messageId: string;
  receiptHandle?: string;
  body: string;
  attributes: {
    ApproximateReceiveCount?: string;
    ApproximateFirstReceiveTimestamp?: string;
    SentTimestamp?: string;
    MessageGroupId?: string;
    [k: string]: string | undefined;
  };
  messageAttributes?: Record<string, { stringValue?: string; dataType?: string }>;
  eventSourceARN?: string;
}

export type Transition = "ok" | "regression" | "duplicate" | "invalid";

export interface LedgerRecord {
  pk: string;
  sk: string;
  message_id: string;
  business_key: string;
  sent_at_ms?: number;
  first_receive_ms?: number;
  receive_count?: number;
  start_ms: number;
  end_ms: number;
  reader_type: ReaderType;
  env_id: string;
  idempotency: "on" | "off";
  queue?: string;
  machine_id?: string;
  lot_id?: string;
  seq?: number;
  event_type?: EventType;
  temp_c?: number;
  prev_seq?: number;
  prev_state?: string;
  transition?: Transition;
  receive_order?: number;
}
