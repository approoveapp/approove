import { describe, expect, it } from "vitest";
import { hasCopyForApproval } from "./approval-rules";

describe("hasCopyForApproval", () => {
  it("exige copy com conteúdo", () => {
    expect(hasCopyForApproval("Legenda do post")).toBe(true);
    expect(hasCopyForApproval("")).toBe(false);
    expect(hasCopyForApproval("   \n ")).toBe(false);
    expect(hasCopyForApproval(null)).toBe(false);
    expect(hasCopyForApproval(undefined)).toBe(false);
  });
});
