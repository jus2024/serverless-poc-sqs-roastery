import { PutCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { describe, expect, it } from "vitest";
import { processBatch } from "../src/core/batch.js";
import { detect, handler } from "../src/lambda/handler.js";
import { makeDeps, rec, roastMsg } from "./helpers.js";

const ctx = { readerType: "lambda-esm" as const, envId: "req-1" };
const fifo = (seq: number, machine: string, temp = 200, id?: string) =>
  rec(roastMsg({ seq, machine_id: machine, temp_c: temp, event_type: "TEMP" }), id ?? `${machine}-${seq}`, {
    attributes: { ApproximateReceiveCount: "1", MessageGroupId: machine },
  });

function setup(over = {}) {
  const s = makeDeps(over);
  s.ddbMock.on(UpdateCommand).resolves({});
  s.ddbMock.on(PutCommand).resolves({});
  return s;
}

describe("processBatch with ReportBatchItemFailures", () => {
  it("reports only the poison and the later messages of the SAME group; other groups continue", async () => {
    const { deps, logs } = setup({ reportBatchItemFailures: true });
    const batch = [fifo(1, "F1-R01"), fifo(1, "F1-R03", 9999), fifo(2, "F1-R03"), fifo(2, "F1-R01"), fifo(3, "F1-R03")];
    const res = await processBatch(deps, batch, ctx);
    expect(res.batchItemFailures.map((f) => f.itemIdentifier)).toEqual(["F1-R03-1", "F1-R03-2", "F1-R03-3"]);
    const summary = logs.find((l) => l.event === "batch_summary")!;
    expect(summary).toMatchObject({ ok: 2, failed: 1, skipped: 2 });
  });
  it("standard queue (no group): only the failing message is reported, the rest continue", async () => {
    const { deps } = setup({ reportBatchItemFailures: true });
    const std = (seq: number, temp = 200) => rec(roastMsg({ seq, temp_c: temp, event_type: "TEMP" }), `s${seq}`);
    const res = await processBatch(deps, [std(1), std(2, 9999), std(3)], ctx);
    expect(res.batchItemFailures).toEqual([{ itemIdentifier: "s2" }]);
  });
});

describe("processBatch without ReportBatchItemFailures", () => {
  it("throws at the first failure so the whole batch fails", async () => {
    const { deps, logs } = setup({ reportBatchItemFailures: false });
    await expect(processBatch(deps, [fifo(1, "F1-R01"), fifo(1, "F1-R03", 9999), fifo(2, "F1-R01")], ctx)).rejects.toThrow();
    expect(logs.find((l) => l.event === "batch_summary")).toMatchObject({ ok: 1, failed: 1, report_batch_item_failures: false });
  });
});

describe("handler event detection", () => {
  it("distinguishes ESM and Pipe payloads", () => {
    const r = rec(roastMsg());
    expect(detect({ Records: [r] }).readerType).toBe("lambda-esm");
    expect(detect([r]).readerType).toBe("pipe");
    expect(() => detect({})).toThrow();
  });
  it("requires TABLE_NAME", async () => {
    delete process.env.TABLE_NAME;
    await expect(handler({ Records: [] }, { awsRequestId: "x" })).rejects.toThrow("TABLE_NAME");
  });
});
