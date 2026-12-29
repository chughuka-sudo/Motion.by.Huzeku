import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser, jsonError, checkSameOrigin } from "@/lib/security";

const schema = z.object({
  projectId: z.string().min(1),
  title: z.string().min(3).max(180),
  description: z.string().min(5).max(12000),
  priority: z.enum(["low", "normal", "high", "critical"]).default("normal"),
  assignedTo: z.enum(["designer", "coder", "tester", "supervisor", "groq", "all"]).default("supervisor")
});

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const projectId = new URL(request.url).searchParams.get("projectId");
    const tasks = await prisma.task.findMany({
      where: { userId: user.id, ...(projectId ? { projectId } : {}) },
      orderBy: { updatedAt: "desc" },
      include: { project: { select: { name: true } }, _count: { select: { workflows: true, artifacts: true } } },
      take: 100
    });
    return Response.json({ tasks });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  if (!checkSameOrigin(request)) return Response.json({ error: "Invalid origin" }, { status: 403 });
  try {
    const user = await requireUser();
    const body = schema.parse(await request.json());
    const project = await prisma.project.findFirst({ where: { id: body.projectId, userId: user.id } });
    if (!project) return Response.json({ error: "Project not found" }, { status: 404 });
    const task = await prisma.task.create({ data: { userId: user.id, ...body } });
    return Response.json({ task }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
