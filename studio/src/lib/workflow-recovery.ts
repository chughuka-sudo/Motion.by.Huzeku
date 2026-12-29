import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { WORKFLOW_EXECUTION_LIMIT_MS } from "./workflow-controls";

const STALE_WORKFLOW_GRACE_MS = 30_000;
const MAX_RECOVERY_ATTEMPTS = 3;

function isRetryableRecoveryError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: unknown; message?: unknown };
  return candidate.code === "P2034"
    || candidate.code === "P1008"
    || (typeof candidate.message === "string" && /database is locked|SQLITE_BUSY/i.test(candidate.message));
}

function appendRecoveryEvent(logJson: string, endedAt: Date): string {
  let previousLog: unknown[] = [];
  try {
    const parsed = JSON.parse(logJson) as unknown;
    if (Array.isArray(parsed)) previousLog = parsed;
  } catch {
    previousLog = [];
  }

  return JSON.stringify([...previousLog, {
    step: "deadline-recovery",
    agent: "system",
    status: "step_failed",
    response: "Workflow did not persist a final state before its execution deadline. It was recovered as blocked when the workflow list was requested.",
    errorCode: "WORKFLOW_DEADLINE_EXCEEDED",
    at: endedAt.toISOString(),
    endedAt: endedAt.toISOString()
  }]);
}

async function recoverOneStaleWorkflow(input: {
  userId: string;
  workflowId: string;
  taskId: string;
  logJson: string;
  endedAt: Date;
}): Promise<boolean> {
  const logJson = appendRecoveryEvent(input.logJson, input.endedAt);

  for (let attempt = 0; attempt < MAX_RECOVERY_ATTEMPTS; attempt++) {
    try {
      return await prisma.$transaction(async tx => {
        const changed = await tx.workflowRun.updateMany({
          where: { id: input.workflowId, userId: input.userId, status: "running" },
          data: {
            status: "BLOCKED",
            currentStep: "deadline-recovered",
            logJson,
            endedAt: input.endedAt
          }
        });
        if (changed.count === 0) return false;

        // Keep the workflow and its active task transition atomic. A task update failure
        // rolls the workflow transition back so a later recovery pass can retry it.
        await tx.task.updateMany({
          where: { id: input.taskId, userId: input.userId, status: "running" },
          data: { status: "blocked" }
        });
        return true;
      }, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 5_000,
        timeout: 10_000
      });
    } catch (error) {
      if (!isRetryableRecoveryError(error) || attempt === MAX_RECOVERY_ATTEMPTS - 1) throw error;
      await new Promise(resolve => setTimeout(resolve, 40 * (attempt + 1)));
    }
  }

  return false;
}

export async function recoverStaleWorkflowRuns(userId: string, now = new Date()): Promise<number> {
  const staleCutoff = new Date(now.getTime() - WORKFLOW_EXECUTION_LIMIT_MS - STALE_WORKFLOW_GRACE_MS);
  const staleRuns = await prisma.workflowRun.findMany({
    where: { userId, status: "running", createdAt: { lt: staleCutoff } },
    select: { id: true, taskId: true, logJson: true },
    take: 100
  });

  let recovered = 0;
  for (const stale of staleRuns) {
    const endedAt = new Date(now.getTime());
    const changed = await recoverOneStaleWorkflow({
      userId,
      workflowId: stale.id,
      taskId: stale.taskId,
      logJson: stale.logJson,
      endedAt
    });
    if (!changed) continue;

    recovered += 1;
    await prisma.notification.create({
      data: {
        userId,
        type: "blocked",
        title: "Зависший workflow остановлен",
        body: "Workflow превысил предельное время исполнения и был переведён в BLOCKED."
      }
    }).catch(() => undefined);
  }

  return recovered;
}
