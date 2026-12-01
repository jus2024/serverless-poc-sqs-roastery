import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkLimits, estimate, expandTrials, parsePlan } from "../src/core/plan.js";

describe("committed plans", () => {
  const files = readdirSync("plans").filter((f) => f.endsWith(".yaml"));
  it("has plans", () => expect(files.length).toBeGreaterThan(0));
  for (const f of files) {
    it(`${f} parses, stays within its own limits and has no account-specific values`, () => {
      const text = readFileSync(`plans/${f}`, "utf8");
      const p = parsePlan(text);
      expect(checkLimits(p, estimate(p)).filter((x) => !/trend/.test(x))).toEqual([]);
      expect(expandTrials(p).length).toBeGreaterThan(0);
      expect(text).not.toMatch(/\b\d{12}\b|arn:aws/);
      if (p.calibrate) expect(p.plan.startsWith("cal-")).toBe(true);
    });
  }
});
