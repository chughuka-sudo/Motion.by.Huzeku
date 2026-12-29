import { z } from "zod";
import { prisma } from "@/lib/db";
import { runGroqAudit } from "@/lib/audit";
import { requireUser, jsonError, checkSameOrigin, consumeRateLimit } from "@/lib/security";

export const runtime = "nodejs";
export const maxDuration = 300;

const schema = z.object({
  projectId: z.string().nullable().optional(),
  taskId: z.string().nullable().optional(),
  target: z.string().min(1).max(50).default("project"),
  scope: z.string().min(1).max(80).default("manual-audit"),
  focus: z.string().max(4000).optional()
});

export async function GET() {
  try {
    const user = await requireUser();
    const audits = await prisma.audit.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50
    });
    return Response.json({ audits: audits.map(audit => ({
      ...audit,
      issues: JSON.parse(audit.issuesJson),
      log: JSON.parse(audit.logJson)
    })) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  if (!checkSameOrigin(request)) return Response.json({ error: "Invalid origin" }, { status: 403 });
  try {
    const user = await requireUser();
    await consumeRateLimit(user.id, "audits", 3, 10 * 60_000);
    const body = schema.parse(await request.json());
    if (body.projectId && !await prisma.project.findFirst({ where: { id: body.projectId, userId: user.id } })) {
      return Response.json({ error: "Project not found" }, { status: 404 });
    }
    const result = await runGroqAudit({ userId: user.id, ...body });
    return Response.json({
      audit: { id: result.audit.id, status: result.audit.status, target: result.audit.target, grade: result.audit.grade, summary: result.audit.summary, issues: result.issues },
      conclusion: result.conclusion,
      questions: result.questions,
      answers: result.answers
    });
  } catch (error) {
    return jsonError(error);
  }
}
