import { describe, expect, it } from "vitest";
import { describeError } from "../src/cli/errors.js";
import { classifyAwsError } from "../src/cli/trial.js";

describe("describeError", () => {
  it("is never empty for SDK network errors with an empty message", () => {
    const e = Object.assign(new Error(""), { name: "TimeoutError", code: "ETIMEDOUT" });
    expect(describeError(e)).toBe("TimeoutError: ETIMEDOUT");
  });
  it("includes nested AggregateError causes", () => {
    const e = new AggregateError([Object.assign(new Error(""), { code: "EHOSTUNREACH" })], "");
    expect(describeError(e)).toContain("EHOSTUNREACH");
  });
});

describe("classifyAwsError", () => {
  it("classifies network, auth and other errors", () => {
    expect(classifyAwsError(Object.assign(new Error(""), { name: "TimeoutError", code: "ETIMEDOUT" })).kind).toBe("network");
    expect(classifyAwsError(Object.assign(new Error("The security token included in the request is expired"), { name: "ExpiredTokenException" })).kind).toBe("auth");
    expect(classifyAwsError(new Error("boom")).kind).toBe("other");
  });
});
