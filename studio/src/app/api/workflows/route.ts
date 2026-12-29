import { z } from "zod";
import { prisma } from "@/lib/db";
import { executeWorkflow } from "@/lib/workflow";
import { WORKFLOW_EXECUTION_LIMIT_MS } from "@/lib/workflow-controls";
import { requireUser, jsonError, checkSameOrigin, consumeRateLimit } from "@/lib/security";

export const runtime = "nodejs";
export const maxDuration = 300;

const schema = z.object({
  projectId: z.string().min(1),
  title: z.string().min(3).max(180),
  description: z.string().min(10).max(16000),
  includeGroq: z.boolean().default(true),
  iterationLimit: z.number().int().min(0).max(4).optional()
});

export async function GET() {
  try {
    const user = await requireUser();
    const staleCutoff = new Date(Date.now() - WORKFLOW_EXECUTION_LIMIT_MS - 30_000);
    const staleRuns = await prisma.workflowRun.findMany({
      where: { userId: user.id, status: "running", createdAt: { lt: staleCutoff } },
      select: { id: true, taskId: true, logJson: true },
      take: 100
    });
    for (const stale of staleRuns) {
      const endedAt = new Date();
      let previousLog: unknown[] = [];
      try {
        const parsed = JSON.parse(stale.logJson) as unknown;
        if (Array.isArray(parsed)) previousLog = parsed;
      } catch {
        previousLog = [];
      }
      const log = [...previousLog, {
        step: "deadline-recovery",
        agent: "system",
        status: "step_failed",
        response: "Workflow did not persist a final state before its execution deadline. It was recovered as blocked when the workflow list was requested.",
        errorCode: "WORKFLOW_DEADLINE_EXCEEDED",
        at: endedAt.toISOString(),
        endedAt: endedAt.toISOString()
      }];
      const changed = await prisma.workflowRun.updateMany({
        where: { id: stale.id, userId: user.id, status: "running" },
        data: {
          status: "BLOCKED",
          currentStep: "deadline-recovered",
          logJson: JSON.stringify(log),
          endedAt
        }
      });
      if (changed.count > 0) {
        await prisma.task.updateMany({
          where: { id: stale.taskId, userId: user.id, status: "running" },
          data: { status: "blocked" }
        });
        await prisma.notification.create({
          data: {
            userId: user.id,
            type: "blocked",
            title: "Зависший workflow остановлен",
            body: "Workflow превысил предельное время исполнения и был переведён в BLOCKED."
          }
        }).catch(() => undefined);
      }
    }
    const workflows = await prisma.workflowRun.findMany({
      where: { userId: user.id },
      include: { task: { select: { title: true, description: true, status: true } }, project: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 50
    });
    return Response.json({ workflows });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  if (!checkSameOrigin(request)) return Response.json({ error: "Invalid origin" }, { status: 403 });
  try {
    const user = await requireUser();
    await consumeRateLimit(user.id, "workflows", 2, 10 * 60_000);
    const body = schema.parse(await request.json());
    const settings = await prisma.appSettings.findUnique({ where: { userId: user.id } });
    const result = await executeWorkflow({
      userId: user.id, ...body, iterationLimit: body.iterationLimit ?? settings?.maxWorkflowLoops ?? 2
    });
    return Response.json(result);
  } catch (error) {
    return jsonError(error);
  }
}
