import { ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, PutCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { READER_SK, readerPk, stateKey } from "./keys.js";
import type { LedgerRecord, Milestone, RoasteryMessage } from "./types.js";
import { isMilestone, type PrevState } from "./roast.js";

export type Ddb = DynamoDBDocumentClient;

function isConditionalFailure(e: unknown): boolean {
  return e instanceof ConditionalCheckFailedException || (e as { name?: string })?.name === "ConditionalCheckFailedException";
}

/** Write a ledger record. With idempotency a conditional put rejects duplicates. */
export async function putRecord(
  ddb: Ddb,
  table: string,
  rec: LedgerRecord,
  idempotent: boolean,
): Promise<"written" | "skipped"> {
  try {
    await ddb.send(
      new PutCommand({
        TableName: table,
        Item: rec,
        ...(idempotent ? { ConditionExpression: "attribute_not_exists(sk)" } : {}),
      }),
    );
    return "written";
  } catch (e) {
    if (idempotent && isConditionalFailure(e)) return "skipped";
    throw e;
  }
}

/**
 * Apply a roast_log message to the machine state and return the state *before* the update.
 * The state only moves forward in seq; a late (lower seq) arrival does not roll the state back.
 */
export async function updateState(ddb: Ddb, table: string, msg: RoasteryMessage): Promise<PrevState> {
  const seq = msg.seq as number;
  const ev = msg.event_type as NonNullable<RoasteryMessage["event_type"]>;
  const milestone = isMilestone(ev);
  try {
    const res = await ddb.send(
      new UpdateCommand({
        TableName: table,
        Key: { pk: msg.run_id, sk: stateKey(msg.machine_id as string) },
        UpdateExpression: milestone
          ? "SET last_seq = :seq, last_event = :ev, last_milestone = :ms"
          : "SET last_seq = :seq, last_event = :ev, last_milestone = if_not_exists(last_milestone, :none)",
        ConditionExpression: "attribute_not_exists(last_seq) OR last_seq < :seq",
        ExpressionAttributeValues: milestone
          ? { ":seq": seq, ":ev": ev, ":ms": ev }
          : { ":seq": seq, ":ev": ev, ":none": "NONE" },
        ReturnValues: "ALL_OLD",
      }),
    );
    return toPrev(res.Attributes);
  } catch (e) {
    if (!isConditionalFailure(e)) throw e;
    // late or duplicate arrival: read the current state (unchanged)
    const got = await ddb.send(
      new GetCommand({ TableName: table, Key: { pk: msg.run_id, sk: stateKey(msg.machine_id as string) }, ConsistentRead: true }),
    );
    return toPrev(got.Item);
  }
}

function toPrev(item: Record<string, unknown> | undefined): PrevState {
  if (!item) return {};
  const ms = item.last_milestone as string | undefined;
  return {
    lastSeq: item.last_seq as number | undefined,
    lastMilestone: ms && ms !== "NONE" ? (ms as Milestone) : undefined,
  };
}

/** Remember when this reader last finished work (used by the seeder to report idle time). Keeps the max. */
export async function touchReader(ddb: Ddb, table: string, readerKey: string, endMs: number): Promise<void> {
  try {
    await ddb.send(
      new UpdateCommand({
        TableName: table,
        Key: { pk: readerPk(readerKey), sk: READER_SK },
        UpdateExpression: "SET last_end_ms = :t",
        ConditionExpression: "attribute_not_exists(last_end_ms) OR last_end_ms < :t",
        ExpressionAttributeValues: { ":t": endMs },
      }),
    );
  } catch (e) {
    if (!isConditionalFailure(e)) throw e;
  }
}

export async function getReaderLastEnd(ddb: Ddb, table: string, readerKey: string): Promise<number | undefined> {
  const r = await ddb.send(
    new GetCommand({ TableName: table, Key: { pk: readerPk(readerKey), sk: READER_SK }, ConsistentRead: true }),
  );
  return r.Item?.last_end_ms as number | undefined;
}

export async function putMeta(ddb: Ddb, table: string, runId: string, meta: Record<string, unknown>): Promise<void> {
  await ddb.send(new PutCommand({ TableName: table, Item: { pk: runId, sk: "META", ...meta } }));
}

export async function getMeta(ddb: Ddb, table: string, runId: string): Promise<Record<string, unknown> | undefined> {
  const r = await ddb.send(new GetCommand({ TableName: table, Key: { pk: runId, sk: "META" }, ConsistentRead: true }));
  return r.Item;
}
