import { describe, expect, it, vi } from "vitest";
import { attemptOptionalAudit } from "./optional-audit";

describe("attemptOptionalAudit", () => {
  it("skips the audit without calling the provider when disabled", async () => {
    const action = vi.fn(async () => "audit-result");

    await expect(attemptOptionalAudit(false, action)).resolves.toEqual({
      status: "SKIPPED",
      result: null
    });
    expect(action).not.toHaveBeenCalled();
  });

  it("returns the audit result when the independent review succeeds", async () => {
    const result = { auditId: "audit-123", grade: 92 };
    const action = vi.fn(async () => result);

    await expect(attemptOptionalAudit(true, action)).resolves.toEqual({
      status: "COMPLETED",
      result
    });
    expect(action).toHaveBeenCalledOnce();
  });

  it("contains a provider failure and returns a safe failed status", async () => {
    const action = vi.fn(async () => {
      throw new Error("upstream provider error with private response details");
    });

    await expect(attemptOptionalAudit(true, action)).resolves.toEqual({
      status: "FAILED",
      result: null
    });
    expect(action).toHaveBeenCalledOnce();
  });
});
