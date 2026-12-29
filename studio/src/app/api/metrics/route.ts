import { prisma } from "@/lib/db";
import { requireUser, jsonError } from "@/lib/security";

function sum(values: Array<number | null | undefined>) {
  return values.reduce<number>((total, value) => total + (value ?? 0), 0);
}
function groupBy<T>(rows: T[], keyOf: (row: T) => string) {
  const grouped: Record<string, T[]> = {};
  for (const row of rows) (grouped[keyOf(row)] ||= []).push(row);
  return grouped;
}

export async function GET() {
  try {
    const user = await requireUser();
    const now = new Date();
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const week = new Date(today);
    week.setUTCDate(week.getUTCDate() - ((week.getUTCDay() + 6) % 7));
    const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const [events, activeTasks, completedTasks, workflows, audits, agents, projects, notifications] = await Promise.all([
      prisma.usageEvent.findMany({ where: { userId: user.id }, orderBy: { startedAt: "desc" }, take: 5000 }),
      prisma.task.count({ where: { userId: user.id, status: { in: ["queued", "running"] } } }),
      prisma.task.count({ where: { userId: user.id, status: "done" } }),
      prisma.workflowRun.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 20, include: { task: { select: { title: true } }, project: { select: { name: true } } } }),
      prisma.audit.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 20 }),
      prisma.agentConfig.findMany({ where: { userId: user.id }, orderBy: { agentKey: "asc" } }),
      prisma.project.findMany({ where: { userId: user.id }, orderBy: { updatedAt: "desc" }, take: 20, include: { _count: { select: { tasks: true, artifacts: true } } } }),
      prisma.notification.findMany({ where: { userId: user.id, readAt: null }, orderBy: { createdAt: "desc" }, take: 20 })
    ]);
    const byAgent = groupBy(events, event => event.agentKey);
    const byModel = groupBy(events, event => event.modelId);
    const byKey = groupBy(events, event => event.keySlot == null ? "ENV / UNKNOWN" : `KEY ${event.keySlot}`);
    const groupSummary = (groups: Record<string, typeof events>) =>
      Object.entries(groups).map(([key, rows]) => ({
        key,
        requests: rows.length,
        inputTokens: sum(rows.map(row => row.inputTokens)),
        outputTokens: sum(rows.map(row => row.outputTokens)),
        totalTokens: sum(rows.map(row => row.totalTokens)),
        knownCostUsd: sum(rows.map(row => row.costTotalUsd)),
        unknownCostRequests: rows.filter(row => row.costTotalUsd === null).length
      })).sort((a, b) => b.knownCostUsd - a.knownCostUsd);
    const aggregates = {
      today: events.filter(e => e.startedAt >= today),
      week: events.filter(e => e.startedAt >= week),
      month: events.filter(e => e.startedAt >= month),
      all: events
    };
    const summary = (rows: typeof events) => ({
      requests: rows.length,
      inputTokens: sum(rows.map(e => e.inputTokens)),
      outputTokens: sum(rows.map(e => e.outputTokens)),
      totalTokens: sum(rows.map(e => e.totalTokens)),
      knownCostUsd: sum(rows.map(e => e.costTotalUsd)),
      unknownCostRequests: rows.filter(e => e.costTotalUsd === null).length,
      failedRequests: rows.filter(e => e.requestStatus !== "success").length,
      apiDurationMs: sum(rows.map(e => e.durationMs))
    });
    return Response.json({
      summary: { today: summary(aggregates.today), week: summary(aggregates.week), month: summary(aggregates.month), allTime: summary(aggregates.all) },
      byAgent: groupSummary(byAgent),
      byModel: groupSummary(byModel),
      byKey: groupSummary(byKey),
      tasks: { active: activeTasks, completed: completedTasks },
      workflow: {
        recent: workflows.map(w => ({
          id: w.id, status: w.status, currentStep: w.currentStep, iterations: w.iterations,
          title: w.task.title, project: w.project.name, startedAt: w.startedAt, endedAt: w.endedAt
        })),
        approved: workflows.filter(w => w.status === "APPROVED").length
      },
      audits: { recent: audits, completed: audits.filter(a => a.status === "COMPLETED").length },
      agents: agents.map(agent => ({
        agentKey: agent.agentKey, displayName: agent.displayName, role: agent.role,
        provider: agent.provider, modelId: agent.modelId, enabled: agent.enabled
      })),
      projects,
      notifications
    });
  } catch (error) {
    return jsonError(error);
  }
}
