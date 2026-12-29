import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { prisma } from "./db";
import { WORKFLOW_EXECUTION_LIMIT_MS } from "./workflow-controls";
import { recoverStaleWorkflowRuns } from "./workflow-recovery";

const databaseDescribe = process.env.RUN_DB_INTEGRATION_TESTS === "true" ? describe : describe.skip;

async function createWorkflowFixture(createdAt: Date) {
  const suffix = randomUUID();
  const user = await prisma.user.create({
    data: { email: `workflow-recovery-${suffix}@example.invalid`, passwordHash: "test-only-password-hash" }
  });
  const project = await prisma.project.create({
    data: { userId: user.id, name: "Recovery integration test" }
  });
  const task = await prisma.task.create({
    data: {
      userId: user.id,
      projectId: project.id,
      title: "Stale workflow recovery test",
      description: "Exercise idempotent stale workflow recovery.",
      status: "running"
    }
  });
  const workflow = await prisma.workflowRun.create({
    data: {
      userId: user.id,
      projectId: project.id,
      taskId: task.id,
      status: "running",
      currentStep: "coder",
      createdAt,
      startedAt: createdAt,
      logJson: JSON.stringify([{ step: "coder", agent: "coder", status: "step_started", at: createdAt.toISOString() }])
    }
  });

  return { user, task, workflow };
}

databaseDescribe("stale workflow recovery", () => {
  it("recovers workflow and task once under concurrent recovery requests", async () => {
    const now = new Date();
    const staleAt = new Date(now.getTime() - WORKFLOW_EXECUTION_LIMIT_MS - 60_000);
    const fixture = await createWorkflowFixture(staleAt);

    try {
      const results = await Promise.all([
        recoverStaleWorkflowRuns(fixture.user.id, now),
        recoverStaleWorkflowRuns(fixture.user.id, now)
      ]);
      expect(results.reduce((sum, count) => sum + count, 0)).toBe(1);

      const workflow = await prisma.workflowRun.findUniqueOrThrow({ where: { id: fixture.workflow.id } });
      const task = await prisma.task.findUniqueOrThrow({ where: { id: fixture.task.id } });
      const notifications = await prisma.notification.findMany({
        where: { userId: fixture.user.id, type: "blocked" }
      });
      const events = JSON.parse(workflow.logJson) as Array<{ step?: string; status?: string; errorCode?: string }>;

      expect(workflow.status).toBe("BLOCKED");
      expect(workflow.currentStep).toBe("deadline-recovered");
      expect(task.status).toBe("blocked");
      expect(notifications).toHaveLength(1);
      expect(events.at(-1)).toMatchObject({
        step: "deadline-recovery",
        status: "step_failed",
        errorCode: "WORKFLOW_DEADLINE_EXCEEDED"
      });
    } finally {
      await prisma.user.delete({ where: { id: fixture.user.id } });
    }
  });

  it("leaves a workflow inside the execution window running", async () => {
    const now = new Date();
    const recentAt = new Date(now.getTime() - WORKFLOW_EXECUTION_LIMIT_MS + 15_000);
    const fixture = await createWorkflowFixture(recentAt);

    try {
      await expect(recoverStaleWorkflowRuns(fixture.user.id, now)).resolves.toBe(0);
      const workflow = await prisma.workflowRun.findUniqueOrThrow({ where: { id: fixture.workflow.id } });
      const task = await prisma.task.findUniqueOrThrow({ where: { id: fixture.task.id } });
      const notifications = await prisma.notification.findMany({
        where: { userId: fixture.user.id, type: "blocked" }
      });

      expect(workflow.status).toBe("running");
      expect(task.status).toBe("running");
      expect(notifications).toHaveLength(0);
    } finally {
      await prisma.user.delete({ where: { id: fixture.user.id } });
    }
  });
});
