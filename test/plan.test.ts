import { describe, expect, it } from "vitest";
import { checkLimits, commandsFor, estimate, expandTrials, keyMetrics, messagesPerTrial, parsePlan, resolveTrial, summarize, upsertGenerated } from "../src/core/plan.js";

const YAML = `
plan: v1-visibility
purpose: visibility vs duplicates
scenario: v1
reader: lambda-esm
fn: sqsrp-v1-esm
queue: sqsrp-v1-inspect
common: { count: 200, rate: 2, idle_before_sec: 120, timeout: 60 }
conditions:
  A: { visibility: 30, env: { IDEMPOTENCY: "off" } }
  B: { visibility: 360, env: { IDEMPOTENCY: "off" } }
repeat: 3
limits: { max_total_messages: 2000, max_total_minutes: 600 }
`;

describe("parsePlan", () => {
  it("parses and fills defaults", () => {
    const p = parsePlan(YAML);
    expect(p).toMatchObject({ plan: "v1-visibility", order: "interleave", repeat: 3, drain: { until: "empty", timeout_sec: 900 } });
  });
  it("validates required fields", () => {
    expect(() => parsePlan("plan: x\nscenario: v1\nreader: lambda-esm\nqueue: q\nconditions: { A: {} }")).toThrow(/fn is required/);
    expect(() => parsePlan("plan: x\nscenario: v9\nreader: lambda-esm\nqueue: q\nconditions: { A: {} }")).toThrow(/scenario/);
    expect(() => parsePlan("plan: x\nscenario: v1\nreader: pipe\nfn: f\nqueue: q\nconditions: { A: {} }")).toThrow(/pipe is required/);
  });
  it("calibration plans get a cal- prefix so they never mix with real runs", () => {
    expect(parsePlan(YAML + "calibrate: true\n").plan).toBe("cal-v1-visibility");
  });
});

describe("expandTrials", () => {
  it("interleaves A B A B A B by default", () => {
    const t = expandTrials(parsePlan(YAML));
    expect(t.map((x) => `${x.condition}${x.rep}`)).toEqual(["A1", "B1", "A2", "B2", "A3", "B3"]);
    expect(t[0]!.runId).toBe("v1-visibility-A-r1");
  });
  it("sequential groups by condition", () => {
    const t = expandTrials({ ...parsePlan(YAML), order: "sequential" });
    expect(t.map((x) => `${x.condition}${x.rep}`)).toEqual(["A1", "A2", "A3", "B1", "B2", "B3"]);
  });
});

describe("resolveTrial", () => {
  it("condition overrides common, env always carries all defaults", () => {
    const r = resolveTrial(parsePlan(YAML), "B");
    expect(r).toMatchObject({ visibility: 360, timeout: 60, count: 200 });
    expect(r.env).toMatchObject({ IDEMPOTENCY: "off", DELAY_BASE_SEC: "20", POISON_ENABLED: "true" });
  });
  it("rejects an unknown condition", () => {
    expect(() => resolveTrial(parsePlan(YAML), "Z")).toThrow();
  });
});

describe("estimate / limits", () => {
  it("counts messages and flags exceeded limits", () => {
    const p = parsePlan(YAML);
    const e = estimate(p);
    expect(e).toMatchObject({ trials: 6, totalMessages: 1200 });
    expect(e.approxCostUsd).toBeGreaterThan(0);
    expect(checkLimits(p, e)).toEqual([]);
    expect(checkLimits({ ...p, limits: { max_total_messages: 100, max_total_minutes: 1 } }, e)).toHaveLength(2);
  });
  it("warns when repeat < 3 for a real plan but not for calibration", () => {
    const p = parsePlan(YAML);
    expect(checkLimits({ ...p, repeat: 2 }, estimate(p)).some((x) => /trend/.test(x))).toBe(true);
    expect(checkLimits({ ...p, repeat: 1, calibrate: true }, estimate(p)).some((x) => /trend/.test(x))).toBe(false);
  });
  it("roast message count follows lots x groups", () => {
    const p = parsePlan("plan: s\nscenario: v3\nreader: lambda-esm\nfn: f\nqueue: q\ncommon: { lots: 2, groups: 3 }\nconditions: { A: {} }");
    expect(messagesPerTrial(p, "A")).toBe(2 * 3 * 14);
  });
});

describe("commandsFor", () => {
  it("V1 trap order: lower the timeout before enabling, raise it after", () => {
    const p = parsePlan(YAML);
    const c = commandsFor(p, "A", "rid").join("\n");
    const iLow = c.indexOf("set-timeout sqsrp-v1-esm 30");
    const iEn = c.indexOf("esm enable");
    const iHigh = c.indexOf("set-timeout sqsrp-v1-esm 60");
    expect(iLow).toBeGreaterThan(-1);
    expect(iLow).toBeLessThan(iEn);
    expect(iEn).toBeLessThan(iHigh);
    expect(c).toContain("--run-id rid");
  });
});

describe("keyMetrics / summarize", () => {
  it("extracts V1 and V4 numbers", () => {
    expect(keyMetrics({ scenario: "v1", sent: 100, v1: { duplicateRecords: 3, keysProcessedMoreThanOnce: 3, missing: 0 } })).toMatchObject({ sent: 100, duplicate_records: 3 });
    const m = keyMetrics({ scenario: "v4", v4: { attemptsPerKey: { a: 5, b: 3 }, blockedMs: { m: 9000 }, othersProcessedDuringPoison: 20, dlqDepth: 1 } });
    expect(m).toMatchObject({ poison_attempts_max: 5, blocked_ms_max: 9000, others_processed_during_poison: 20, dlq_depth: 1 });
  });
  it("summarizes ignoring undefined", () => {
    expect(summarize([1, 2, 3, undefined])).toEqual({ n: 3, min: 1, max: 3, mean: 2 });
    expect(summarize([undefined])).toEqual({ n: 0 });
  });
});

describe("upsertGenerated", () => {
  const manual = "**解釈**: TODO(interpretation)";
  it("appends a new block with the manual template", () => {
    const d = upsertGenerated("# T\n", "r1", "facts v1", "## r1", manual);
    expect(d).toContain("<!-- generated:start r1 -->\nfacts v1\n<!-- generated:end r1 -->");
    expect(d).toContain("TODO(interpretation)");
  });
  it("regeneration replaces only the generated part and keeps hand-written text", () => {
    let d = upsertGenerated("# T\n", "r1", "facts v1", "## r1", manual);
    d = d.replace("TODO(interpretation)", "条件をそろえた比較で 30 秒は 3/200 の二重記録");
    const d2 = upsertGenerated(d, "r1", "facts v2", "## r1", manual);
    expect(d2).toContain("facts v2");
    expect(d2).not.toContain("facts v1");
    expect(d2).toContain("条件をそろえた比較で 30 秒は 3/200 の二重記録");
    expect(d2.match(/generated:start r1/g)).toHaveLength(1);
  });
});
