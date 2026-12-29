export type OptionalAuditStatus = "SKIPPED" | "COMPLETED" | "FAILED";

export async function attemptOptionalAudit<T>(
  enabled: boolean,
  action: () => Promise<T>
): Promise<{ status: OptionalAuditStatus; result: T | null }> {
  if (!enabled) return { status: "SKIPPED", result: null };
  try {
    return { status: "COMPLETED", result: await action() };
  } catch {
    // Provider errors can contain untrusted response text; callers should persist a safe status, not raw details.
    return { status: "FAILED", result: null };
  }
}
