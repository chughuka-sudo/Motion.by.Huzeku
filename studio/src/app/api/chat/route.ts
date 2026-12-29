import { z } from "zod";
import { prisma } from "@/lib/db";
import { runAgent, type AgentKey } from "@/lib/agents";
import { runGroqAudit } from "@/lib/audit";
import { ensureAgentConfigs } from "@/lib/agents";
import { requireUser, jsonError, checkSameOrigin, consumeRateLimit } from "@/lib/security";

const schema = z.object({
  message: z.string().min(1).max(16000),
  projectId: z.string().nullable().optional(),
  taskId: z.string().nullable().optional(),
  agent: z.enum(["all", "designer", "coder", "tester", "supervisor", "groq"]).optional(),
  threadId: z.string().max(100).optional()
});
const agentKeys: AgentKey[] = ["designer", "coder", "tester", "supervisor", "groq"];

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const url = new URL(request.url);
    const projectId = url.searchParams.get("projectId");
    const messages = await prisma.chatMessage.findMany({
      where: { userId: user.id, ...(projectId ? { projectId } : {}) },
      orderBy: { createdAt: "desc" },
      take: 100
    });
    return Response.json({ messages: messages.reverse() });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  if (!checkSameOrigin(request)) return Response.json({ error: "Invalid origin" }, { status: 403 });
  try {
    const user = await requireUser();
    await consumeRateLimit(user.id, "chat", 8, 60_000);
    await ensureAgentConfigs(user.id);
    const body = schema.parse(await request.json());
    if (body.projectId) {
      const project = await prisma.project.findFirst({ where: { id: body.projectId, userId: user.id } });
      if (!project) return Response.json({ error: "Project not found" }, { status: 404 });
    }
    await prisma.chatMessage.create({
      data: {
        userId: user.id, projectId: body.projectId || null, taskId: body.taskId || null,
        threadId: body.threadId || null, role: "user", content: body.message, status: "completed"
      }
    });

    const auditRequest = body.message.match(/(?:грок|groq).{0,30}(?:проверь|чекни|аудит|провести проверку)/i);
    if (auditRequest) {
      const target = /дизайнер|designer/i.test(body.message) ? "designer"
        : /кодер|coder/i.test(body.message) ? "coder"
        : /тестер|tester/i.test(body.message) ? "tester"
        : /надзирател|supervisor/i.test(body.message) ? "supervisor"
        : "project";
      const audit = await runGroqAudit({
        userId: user.id, projectId: body.projectId, taskId: body.taskId,
        target, scope: "chat-command"
      });
      return Response.json({ mode: "audit", audit: { id: audit.audit.id, status: audit.audit.status, conclusion: audit.conclusion, issues: audit.issues } });
    }

    const mentions = [...body.message.matchAll(/@(designer|coder|tester|supervisor|groq)\b/gi)].map(match => match[1].toLowerCase() as AgentKey);
    const recipients = [...new Set(mentions.length ? mentions : body.agent && body.agent !== "all" ? [body.agent] : agentKeys)];
    const recent = await prisma.chatMessage.findMany({
      where: { userId: user.id, ...(body.projectId ? { projectId: body.projectId } : {}) },
      orderBy: { createdAt: "desc" },
      take: 12
    });
    const context = recent.reverse().map(item => `${item.agentKey || item.role}: ${item.content.slice(0, 1800)}`).join("\n\n").slice(-12000);
    const project = body.projectId ? await prisma.project.findFirst({ where: { id: body.projectId, userId: user.id } }) : null;

    const replies = await Promise.all(recipients.map(async agentKey => {
      const prompt = `НОВОЕ СООБЩЕНИЕ ПОЛЬЗОВАТЕЛЯ:
${body.message}

ПРОЕКТ:
${project?.name || "Без выбранного проекта"}
${project?.description || ""}

ПОСЛЕДНИЙ РЕЛЕВАНТНЫЙ КОНТЕКСТ:
${context}

Работай в рамках своей роли. Уточняй, что тебе нужно от другого агента. Не утверждай, что код запущен или проверен, если нет фактического результата.`;
      try {
        const result = await runAgent({
          userId: user.id, agentKey, projectId: body.projectId, taskId: body.taskId,
          threadId: body.threadId, prompt
        });
        return { agentKey, ...result, status: "completed" };
      } catch (error) {
        const message = error instanceof Error ? error.message : "Agent request failed";
        await prisma.chatMessage.create({
          data: {
            userId: user.id, projectId: body.projectId || null, taskId: body.taskId || null,
            threadId: body.threadId || null, role: "agent", agentKey, content: message,
            provider: agentKey === "groq" ? "GROQ" : "IISHKO", status: "failed"
          }
        });
        return { agentKey, error: message, status: "failed" };
      }
    }));
    return Response.json({ mode: "chat", replies });
  } catch (error) {
    return jsonError(error);
  }
}
