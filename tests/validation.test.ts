import { describe, expect, it } from "vitest";
import { validateRequest } from "../lib/validation";

const valid = { title: "Fix API filter", priority: 1, skill: "api", effortPoints: 2 };

describe("request validation", () => {
  it("trims a valid title", () => {
    expect(validateRequest({ ...valid, title: "  Fix API filter  " }).data).toEqual(valid);
  });

  it.each(["", "ab", " ", "x".repeat(121), null, 123])("rejects invalid title %s", (title) => {
    expect(validateRequest({ ...valid, title }).errors?.title).toBeDefined();
  });

  it.each([0, 4, 1.5, "1", null])("rejects invalid priority %s", (priority) => {
    expect(validateRequest({ ...valid, priority }).errors?.priority).toBeDefined();
  });

  it.each([0, 6, 1.5, "2", null])("rejects invalid effort %s", (effortPoints) => {
    expect(validateRequest({ ...valid, effortPoints }).errors?.effortPoints).toBeDefined();
  });

  it("rejects unsupported skills", () => {
    expect(validateRequest({ ...valid, skill: "other" }).errors?.skill).toBeDefined();
  });

  it.each([null, [], "bad", 42, undefined])("rejects malformed input %s", (input) => {
    expect(validateRequest(input).errors?.form).toBeDefined();
  });
});
