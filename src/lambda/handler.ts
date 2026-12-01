import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import type { Context } from "aws-lambda";
import { processBatch, type BatchResult } from "../core/batch.js";
import { loadConfig } from "../core/config.js";
import { createLogger } from "../core/logger.js";
import type { Deps } from "../core/process.js";
import type { ReaderType, SqsRecordLike } from "../core/types.js";

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

type EsmEvent = { Records: SqsRecordLike[] };

/** ESM delivers { Records: [...] }, Pipes delivers the record array itself. */
export function detect(event: unknown): { readerType: ReaderType; records: SqsRecordLike[] } {
  if (Array.isArray(event)) return { readerType: "pipe", records: event as SqsRecordLike[] };
  const recs = (event as EsmEvent)?.Records;
  if (Array.isArray(recs)) return { readerType: "lambda-esm", records: recs };
  throw new Error("unsupported event shape");
}

export async function handler(event: unknown, context: Pick<Context, "awsRequestId">): Promise<BatchResult> {
  const table = process.env.TABLE_NAME;
  if (!table) throw new Error("TABLE_NAME is not set");
  // config is read per invocation so env changes by update-function-configuration take effect
  const cfg = loadConfig();
  const { readerType, records } = detect(event);
  const deps: Deps = {
    ddb,
    table,
    cfg,
    log: createLogger({ function: process.env.AWS_LAMBDA_FUNCTION_NAME }),
    now: () => Date.now(),
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    rand: Math.random,
  };
  return processBatch(deps, records, { readerType, envId: context.awsRequestId });
}
