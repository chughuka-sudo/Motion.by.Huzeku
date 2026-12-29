import { z } from "zod";
import { prisma } from "@/lib/db";
import { executeWorkflow } from "@/lib/workflow";
import { recoverStaleWorkflowRuns } from "@/lib/workflow-recovery";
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
    await recoverStaleWorkflowRuns(user.id);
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
