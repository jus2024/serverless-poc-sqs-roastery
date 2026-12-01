import { GetQueueAttributesCommand, GetQueueUrlCommand } from "@aws-sdk/client-sqs";
import { GetCallerIdentityCommand, STSClient } from "@aws-sdk/client-sts";
import { CLIENT_CONFIG, sqsClient } from "./aws.js";

export async function queueUrl(name: string): Promise<string> {
  const r = await sqsClient().send(new GetQueueUrlCommand({ QueueName: name }));
  if (!r.QueueUrl) throw new Error(`queue not found: ${name}`);
  return r.QueueUrl;
}

export async function queueAttrs(name: string): Promise<Record<string, string>> {
  const r = await sqsClient().send(new GetQueueAttributesCommand({ QueueUrl: await queueUrl(name), AttributeNames: ["All"] }));
  return r.Attributes ?? {};
}

export async function queueArn(name: string): Promise<string> {
  const a = await queueAttrs(name);
  return a.QueueArn as string;
}

let acct: string | undefined;
/** Resolved at run time from the active profile; never stored in the repo. */
export async function accountId(): Promise<string> {
  if (!acct) acct = (await new STSClient(CLIENT_CONFIG).send(new GetCallerIdentityCommand({}))).Account as string;
  return acct;
}

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function queueNameOfArn(arn: string | undefined): string {
  return arn?.split(":").pop() ?? "";
}
