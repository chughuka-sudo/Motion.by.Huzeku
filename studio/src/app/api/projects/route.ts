import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser, jsonError, checkSameOrigin } from "@/lib/security";

const schema = z.object({ name: z.string().min(2).max(100), description: z.string().max(2000).default("") });

export async function GET() {
  try {
    const user = await requireUser();
    const projects = await prisma.project.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
      include: { _count: { select: { tasks: true, artifacts: true, messages: true } } }
    });
    return Response.json({ projects });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  if (!checkSameOrigin(request)) return Response.json({ error: "Invalid origin" }, { status: 403 });
  try {
    const user = await requireUser();
    const body = schema.parse(await request.json());
    const project = await prisma.project.create({ data: { userId: user.id, ...body } });
    return Response.json({ project }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
