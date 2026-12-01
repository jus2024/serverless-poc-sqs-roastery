import { ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import { GetCommand, PutCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { describe, expect, it } from "vitest";
import { getReaderLastEnd, putRecord, touchReader, updateState } from "../src/core/ledger.js";
import { makeDeps, roastMsg } from "./helpers.js";

const ccf = () => new ConditionalCheckFailedException({ message: "x", $metadata: {} });
const base = { pk: "r", sk: "s", message_id: "m", business_key: "k", start_ms: 1, end_ms: 2, reader_type: "lambda-esm", env_id: "e", idempotency: "on" } as const;

describe("putRecord", () => {
  it("adds a condition only with idempotency and maps the failure to skipped", async () => {
    const { deps, ddbMock } = makeDeps();
    ddbMock.on(PutCommand).rejects(ccf());
    expect(await putRecord(deps.ddb, "t", { ...base }, true)).toBe("skipped");
    expect(ddbMock.commandCalls(PutCommand)[0]!.args[0].input.ConditionExpression).toBe("attribute_not_exists(sk)");
  });
  it("writes without condition when idempotency is off", async () => {
    const { deps, ddbMock } = makeDeps();
    ddbMock.on(PutCommand).resolves({});
    expect(await putRecord(deps.ddb, "t", { ...base, idempotency: "off" }, false)).toBe("written");
    expect(ddbMock.commandCalls(PutCommand)[0]!.args[0].input.ConditionExpression).toBeUndefined();
  });
  it("rethrows other errors", async () => {
    const { deps, ddbMock } = makeDeps();
    ddbMock.on(PutCommand).rejects(new Error("boom"));
    await expect(putRecord(deps.ddb, "t", { ...base }, true)).rejects.toThrow("boom");
  });
  it("does not swallow a conditional failure when idempotency is off", async () => {
    const { deps, ddbMock } = makeDeps();
    ddbMock.on(PutCommand).rejects(ccf());
    await expect(putRecord(deps.ddb, "t", { ...base }, false)).rejects.toThrow();
  });
});

describe("updateState", () => {
  it("returns the previous state on success", async () => {
    const { deps, ddbMock } = makeDeps();
    ddbMock.on(UpdateCommand).resolves({ Attributes: { last_seq: 3, last_milestone: "CHARGE" } });
    expect(await updateState(deps.ddb, "t", roastMsg({ seq: 4, event_type: "TEMP" }))).toEqual({ lastSeq: 3, lastMilestone: "CHARGE" });
  });
  it("treats the NONE placeholder as no milestone", async () => {
    const { deps, ddbMock } = makeDeps();
    ddbMock.on(UpdateCommand).resolves({ Attributes: { last_seq: 1, last_milestone: "NONE" } });
    expect((await updateState(deps.ddb, "t", roastMsg({ seq: 2, event_type: "TEMP" }))).lastMilestone).toBeUndefined();
  });
  it("on a late arrival reads the unchanged state", async () => {
    const { deps, ddbMock } = makeDeps();
    ddbMock.on(UpdateCommand).rejects(ccf());
    ddbMock.on(GetCommand).resolves({ Item: { last_seq: 8, last_milestone: "SECOND_CRACK" } });
    expect(await updateState(deps.ddb, "t", roastMsg({ seq: 6, event_type: "FIRST_CRACK" }))).toEqual({ lastSeq: 8, lastMilestone: "SECOND_CRACK" });
  });
  it("returns empty state for a new machine", async () => {
    const { deps, ddbMock } = makeDeps();
    ddbMock.on(UpdateCommand).resolves({});
    expect(await updateState(deps.ddb, "t", roastMsg())).toEqual({});
  });
});

describe("reader state", () => {
  it("keeps the max end time and ignores condition failures", async () => {
    const { deps, ddbMock } = makeDeps();
    ddbMock.on(UpdateCommand).rejects(ccf());
    await expect(touchReader(deps.ddb, "t", "lambda-esm#q", 5)).resolves.toBeUndefined();
    ddbMock.on(GetCommand).resolves({ Item: { last_end_ms: 99 } });
    expect(await getReaderLastEnd(deps.ddb, "t", "lambda-esm#q")).toBe(99);
  });
});
