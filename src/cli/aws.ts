import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { SQSClient } from "@aws-sdk/client-sqs";
import net from "node:net";

// Node tries IPv6/IPv4 in parallel (autoSelectFamily) and gives each attempt only 250 ms by default.
// On a slow link (IPv4 connect ~1 s, no IPv6 route) every attempt is cut off and the SDK fails with an
// empty ETIMEDOUT. Give each attempt more time. This only affects the local CLIs, not the Lambda functions.
net.setDefaultAutoSelectFamilyAttemptTimeout(Number(process.env.NET_ATTEMPT_TIMEOUT_MS ?? 3000));

import { REGION } from "../core/region.js";

export { REGION };
export const PREFIX = "sqsrp-";
export const DEFAULT_TABLE = `${PREFIX}ledger`;

/**
 * Shared SDK settings for the local CLIs: generous retries (adaptive mode) and explicit socket timeouts,
 * because the local link can be slow (~1 s per round trip) and occasionally drops connections.
 */
export const CLIENT_CONFIG = {
  region: REGION,
  maxAttempts: Number(process.env.SDK_MAX_ATTEMPTS ?? 8),
  retryMode: "adaptive" as const,
  requestHandler: { connectionTimeout: 10_000, requestTimeout: 60_000 },
};

/** Credentials come from the local AWS profile (AWS_PROFILE) / default chain. Nothing is stored in the repo. */
export function sqsClient(): SQSClient {
  return new SQSClient(CLIENT_CONFIG);
}

export function docClient(): DynamoDBDocumentClient {
  return DynamoDBDocumentClient.from(new DynamoDBClient(CLIENT_CONFIG), {
    marshallOptions: { removeUndefinedValues: true },
  });
}
