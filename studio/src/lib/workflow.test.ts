import { afterEach, describe, expect, it, vi } from "vitest";
import { attemptOptionalAudit } from "./optional-audit";
import { createWorkflowDeadline, getWorkflowFailure } from "./workflow-controls";

afterEach(() => vi.useRealTimers());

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

describe("workflow deadline and safe errors", () => {
  it("aborts provider work when the common workflow deadline expires", () => {
    vi.useFakeTimers();
    const deadline = createWorkflowDeadline(1_000);

    vi.advanceTimersByTime(999);
    expect(deadline.signal.aborted).toBe(false);
    vi.advanceTimersByTime(1);
    expect(deadline.signal.aborted).toBe(true);
    deadline.dispose();
  });

  it("maps an expired workflow to a stable safe error code", () => {
    const controller = new AbortController();
    controller.abort();

    expect(getWorkflowFailure(new Error("provider supplied details"), controller.signal)).toEqual({
      code: "WORKFLOW_DEADLINE_EXCEEDED",
      message: "Workflow exceeded its 4-minute execution deadline; the active provider request was aborted."
    });
  });

  it("keeps provider HTTP status as a safe diagnostic code", () => {
    const providerError = Object.assign(new Error("private provider response details"), { status: 429 });
    expect(getWorkflowFailure(providerError)).toEqual({
      code: "PROVIDER_HTTP_429",
      message: "Provider request failed with HTTP 429."
    });
  });
});
