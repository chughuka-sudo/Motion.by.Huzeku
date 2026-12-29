import { prisma } from "@/lib/db";
import { runAgent, type AgentKey } from "@/lib/agents";

function extractJson<T>(value: string): T | null {
  const fenced = value.match(/\x60\x60\x60(?:json)?\s*([\s\S]*?)\x60\x60\x60/i)?.[1];
  const candidate = fenced || value.slice(value.indexOf("{"), value.lastIndexOf("}") + 1);
  if (!candidate || candidate === value && !value.includes("{")) return null;
  try { return JSON.parse(candidate) as T; } catch { return null; }
}

const TARGETS: AgentKey[] = ["designer", "coder", "tester", "supervisor"];

export async function runGroqAudit(input: {
  userId: string;
  projectId?: string | null;
  taskId?: string | null;
  signal?: AbortSignal;
  target: string;
  scope: string;
  focus?: string;
}) {
  const where = {
    userId: input.userId,
    ...(input.projectId ? { projectId: input.projectId } : {}),
    ...(input.taskId ? { taskId: input.taskId } : {})
  };
  const [messages, tasks, workflows, artifacts, configs] = await Promise.all([
    prisma.chatMessage.findMany({ where, orderBy: { createdAt: "desc" }, take: 36 }),
    prisma.task.findMany({ where: { userId: input.userId, ...(input.projectId ? { projectId: input.projectId } : {}) }, orderBy: { updatedAt: "desc" }, take: 10 }),
    prisma.workflowRun.findMany({ where: { userId: input.userId, ...(input.projectId ? { projectId: input.projectId } : {}) }, orderBy: { createdAt: "desc" }, take: 5 }),
    prisma.artifact.findMany({ where, select: { filename: true, language: true, version: true, kind: true, content: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 20 }),
    prisma.agentConfig.findMany({ where: { userId: input.userId }, select: { agentKey: true, displayName: true, role: true, provider: true, modelId: true, enabled: true } })
  ]);
  const orderedMessages = messages.reverse().map(message => ({
    agent: message.agentKey || message.role,
    model: message.modelId,
    status: message.status,
    content: message.content.slice(0, 3500),
    createdAt: message.createdAt.toISOString()
  }));
  const context = JSON.stringify({
    target: input.target,
    scope: input.scope,
    messages: orderedMessages,
    tasks: tasks.map(task => ({ title: task.title, description: task.description, status: task.status, priority: task.priority })),
    workflows: workflows.map(run => ({ status: run.status, currentStep: run.currentStep, iterations: run.iterations, log: run.logJson.slice(-9000) })),
    artifacts: artifacts.map(artifact => ({ ...artifact, content: artifact.content.slice(0, 5000) })),
    agents: configs
  }, null, 2).slice(0, 42_000);

  const log: Array<{ step: string; agent?: string; prompt?: string; response?: string; at: string }> = [];
  const interrogation = await runAgent({
    userId: input.userId,
    agentKey: "groq",
    projectId: input.projectId,
    taskId: input.taskId,
    signal: input.signal,
    prompt: `Ты начинаешь независимый аудит. Цель проверки: ${input.target}. Область: ${input.scope}. Дополнительный фокус пользователя: ${input.focus || "Не задан"}.
Проанализируй переданные доказательства и верни только JSON вида {"questions":[{"agent":"designer|coder|tester|supervisor","question":"один конкретный вопрос"}]}.
Задай до 4 вопросов, которые помогут проверить неясные решения или слабые места. Не задавай общий вопрос "есть ли ошибки". Если дополнительный диалог не нужен, верни пустой questions.
ДАННЫЕ:
${context}`
  });
  log.push({ step: "Начальная независимая проверка и подготовка вопросов", agent: "groq", response: interrogation.content, at: interrogation.endedAt });

  const questionData = extractJson<{ questions?: Array<{ agent: AgentKey; question: string }> }>(interrogation.content);
  const selected = input.target === "project" || input.target === "all"
    ? TARGETS
    : TARGETS.filter(key => input.target.toLowerCase().includes(key));
  const allowed = new Set(selected.length ? selected : TARGETS);
  const questions = (questionData?.questions || []).filter(q =>
    allowed.has(q.agent) && typeof q.question === "string" && q.question.length <= 1600
  ).slice(0, 4);

  const answers: Array<{ agent: string; question: string; answer: string }> = [];
  for (const item of questions) {
    const response = await runAgent({
      userId: input.userId,
      agentKey: item.agent,
      projectId: input.projectId,
      taskId: input.taskId,
      signal: input.signal,
      prompt: `Независимый аудитор Groq задаёт уточняющий вопрос по текущей работе. Ответь по фактам и данным задачи. Не выдумывай выполненные проверки.
ВОПРОС: ${item.question}
КОНТЕКСТ:
${context.slice(-13_000)}`
    });
    answers.push({ agent: item.agent, question: item.question, answer: response.content });
    log.push({ step: "Перекрёстный вопрос", agent: item.agent, prompt: item.question, response: response.content, at: response.endedAt });
  }

  const final = await runAgent({
    userId: input.userId,
    agentKey: "groq",
    projectId: input.projectId,
    taskId: input.taskId,
    signal: input.signal,
    prompt: `Заверши независимый аудит цели "${input.target}". Пользовательский фокус: ${input.focus || "Не задан"}.
Не повторяй выводы надзирателя без проверки. Сопоставь исходные данные, замечания и ответы агентов. Верни JSON:
{"status":"COMPLETED","grade":0-100,"summary":"...","agreesWith":["..."],"disagreesWith":["..."],"issues":[{"priority":"CRITICAL|HIGH|MEDIUM|LOW","agent":"...","problem":"...","evidence":"...","fix":"..."}],"unverified":["..."],"nextActions":["..."]}.
Если данных недостаточно, укажи это в unverified и не делай неподтверждённых утверждений.
КОНТЕКСТ:
${context}
ВОПРОСЫ И ОТВЕТЫ:
${JSON.stringify(answers, null, 2)}`
  });
  log.push({ step: "Итоговое независимое заключение", agent: "groq", response: final.content, at: final.endedAt });

  const parsed = extractJson<{
    grade?: number; summary?: string; issues?: Array<Record<string, unknown>>;
  }>(final.content);
  const issues = Array.isArray(parsed?.issues) ? parsed!.issues : [];
  const summary = typeof parsed?.summary === "string" ? parsed.summary : final.content.slice(0, 1400);
  const audit = await prisma.audit.create({
    data: {
      userId: input.userId,
      projectId: input.projectId || null,
      taskId: input.taskId || null,
      scope: input.scope,
      target: input.target,
      status: "COMPLETED",
      grade: typeof parsed?.grade === "number" ? Math.max(0, Math.min(100, parsed.grade)) : null,
      summary,
      issuesJson: JSON.stringify(issues),
      logJson: JSON.stringify({
        contextSnapshot: JSON.parse(context),
        interrogation: interrogation.content,
        questions,
        answers,
        conclusion: final.content,
        steps: log
      })
    }
  });
  await prisma.notification.create({
    data: {
      userId: input.userId,
      type: "audit",
      title: "Groq завершил аудит",
      body: `Проверка: ${input.target}. Найдено замечаний: ${issues.length}.`
    }
  });
  return { audit, conclusion: final.content, questions, answers, issues };
}
