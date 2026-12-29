import { prisma } from "@/lib/db";
import { requireUser, jsonError } from "@/lib/security";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const artifact = await prisma.artifact.findFirst({
      where: { id, userId: user.id },
      select: {
        id: true, projectId: true, taskId: true, filename: true, language: true,
        kind: true, version: true, content: true, createdAt: true
      }
    });
    if (!artifact) return Response.json({ error: "File not found" }, { status: 404 });
    return Response.json({ artifact });
  } catch (error) {
    return jsonError(error);
  }
}
