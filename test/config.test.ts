import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/core/config.js";

describe("loadConfig", () => {
  it("has defaults", () => {
    const c = loadConfig({});
    expect(c).toMatchObject({ delayBaseSec: 20, spikeProb: 0.03, spikeExtraSec: 20, idempotency: false, poisonEnabled: true, reportBatchItemFailures: true });
  });
  it("reads env", () => {
    const c = loadConfig({ IDEMPOTENCY: "on", POISON_ENABLED: "false", SPIKE_PROB: "0.1", REPORT_BATCH_ITEM_FAILURES: "false" });
    expect(c).toMatchObject({ idempotency: true, poisonEnabled: false, spikeProb: 0.1, reportBatchItemFailures: false });
  });
  it("rejects invalid values", () => {
    expect(() => loadConfig({ SPIKE_PROB: "2" })).toThrow();
    expect(() => loadConfig({ DELAY_BASE_SEC: "x" })).toThrow();
  });
});
