export const WORKFLOW_EXECUTION_LIMIT_MS = 240_000;

export function createWorkflowDeadline(timeoutMs: number) {
  const duration = Number.isFinite(timeoutMs) ? Math.max(1, Math.floor(timeoutMs)) : 1;
  const controller = new AbortController();
  const deadlineAt = Date.now() + duration;
  const timer = setTimeout(() => controller.abort(new Error("WORKFLOW_DEADLINE_EXCEEDED")), duration);

  return {
    signal: controller.signal,
    deadlineAt,
    dispose: () => clearTimeout(timer)
  };
}

export function getWorkflowFailure(error: unknown, signal?: AbortSignal): { code: string; message: string } {
  const rawMessage = error instanceof Error ? error.message : "";
  if (signal?.aborted || rawMessage === "WORKFLOW_DEADLINE_EXCEEDED") {
    return {
      code: "WORKFLOW_DEADLINE_EXCEEDED",
      message: "Workflow exceeded its 4-minute execution deadline; the active provider request was aborted."
    };
  }
  if (error instanceof Error && ["AbortError", "TimeoutError"].includes(error.name)) {
    return { code: "PROVIDER_TIMEOUT", message: "The provider request timed out before returning a response." };
  }
  const statusFromError = error !== null && typeof error === "object" && "status" in error
    ? (error as { status?: unknown }).status
    : undefined;
  const httpStatus = typeof statusFromError === "number" && Number.isInteger(statusFromError)
    ? String(statusFromError)
    : rawMessage.match(/^Provider returned HTTP (\d+)/)?.[1];
  if (httpStatus) {
    return { code: `PROVIDER_HTTP_${httpStatus}`, message: `Provider request failed with HTTP ${httpStatus}.` };
  }
  if (rawMessage.startsWith("DESIGN_")) {
    return { code: "SUPERVISOR_GATE", message: rawMessage.slice(0, 400) };
  }
  if (rawMessage.startsWith("Budget limit reached")) {
    return { code: "BUDGET_LIMIT", message: rawMessage.slice(0, 240) };
  }
  if (rawMessage.startsWith("Budget protection blocked")) {
    return { code: "UNKNOWN_MODEL_PRICE", message: "Budget protection blocked a request with unknown model pricing." };
  }
  if (/not connected|No enabled .*API key|Agent .* is disabled/i.test(rawMessage)) {
    return { code: "PROVIDER_NOT_CONFIGURED", message: rawMessage.slice(0, 240) };
  }
  return {
    code: "WORKFLOW_STEP_FAILED",
    message: "An agent step failed. Check the current step and safe error code in the workflow log."
  };
}
