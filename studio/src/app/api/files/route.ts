import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser, jsonError, checkSameOrigin } from "@/lib/security";

const schema = z.object({
  projectId: z.string().nullable().optional(),
  taskId: z.string().nullable().optional(),
  filename: z.string().min(1).max(180),
  language: z.string().max(40).default("text"),
  kind: z.enum(["code", "report", "upload"]).default("code"),
  content: z.string().max(500000)
});

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const projectId = new URL(request.url).searchParams.get("projectId");
    const artifacts = await prisma.artifact.findMany({
      where: { userId: user.id, ...(projectId ? { projectId } : {}) },
      select: { id: true, projectId: true, taskId: true, filename: true, language: true, kind: true, version: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 200
    });
    return Response.json({ artifacts });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  if (!checkSameOrigin(request)) return Response.json({ error: "Invalid origin" }, { status: 403 });
  try {
    const user = await requireUser();
    const body = schema.parse(await request.json());
    if (body.projectId && !await prisma.project.findFirst({ where: { id: body.projectId, userId: user.id } })) {
      return Response.json({ error: "Project not found" }, { status: 404 });
    }
    const latest = await prisma.artifact.findFirst({
      where: { userId: user.id, projectId: body.projectId || null, filename: body.filename },
      orderBy: { version: "desc" }
    });
    const artifact = await prisma.artifact.create({
      data: {
        userId: user.id, projectId: body.projectId || null, taskId: body.taskId || null,
        filename: body.filename, language: body.language, kind: body.kind, content: body.content,
        version: (latest?.version || 0) + 1
      }
    });
    return Response.json({ artifact: { id: artifact.id, filename: artifact.filename, version: artifact.version } }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
