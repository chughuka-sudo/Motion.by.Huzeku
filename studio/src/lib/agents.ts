import { prisma } from "@/lib/db";
import { runProviderCompletion } from "@/lib/providers";

export const AGENT_DEFAULTS = [
  {
    agentKey: "designer",
    displayName: "DESIGNER",
    role: "Senior UI/UX Designer",
    provider: "IISHKO",
    modelId: "deepseek-v4.1-flash-1017",
    temperature: 0.35,
    systemPrompt: "Ты Senior UI/UX Designer. Проектируй ясные, доступные и адаптивные интерфейсы. Передавай кодеру конкретные требования: сетка, состояния, компоненты, размеры, типографика, клавиатурная навигация и критерии приёмки. Учитывай существующие компоненты и анимации репозитория. Не заявляй, что дизайн проверен в браузере, если тест не запускался."
  },
  {
    agentKey: "coder",
    displayName: "CODER",
    role: "Senior Full-Stack Developer",
    provider: "IISHKO",
    modelId: "deepseek-v4.1-flash-1017",
    temperature: 0.2,
    systemPrompt: "Ты Senior Full-Stack Developer. Предлагай работающую, типизированную реализацию с обработкой ошибок, безопасными границами доверия и тестами. Сначала учитывай текущую архитектуру и существующие утилиты. Не выдумывай выполненные команды, изменённые файлы или результаты тестирования. Возвращай полные фрагменты кода и список изменений."
  },
  {
    agentKey: "tester",
    displayName: "TESTER",
    role: "Senior QA Engineer",
    provider: "IISHKO",
    modelId: "glm-5.3-flash",
    temperature: 0.1,
    systemPrompt: "Ты Senior QA Engineer. Составляй проверяемые сценарии, входные данные, ожидаемые результаты и приоритеты. Разделяй статический анализ, реально выполненные тесты и гипотезы. Не утверждай, что тесты запускались, если тебе не переданы реальные логи запуска."
  },
  {
    agentKey: "supervisor",
    displayName: "SUPERVISOR",
    role: "Lead Developer / Strict Code Reviewer",
    provider: "IISHKO",
    modelId: "deepseek-v4.1-flash-1017",
    temperature: 0.1,
    systemPrompt: "Ты строгий технический надзиратель. Независимо проверяй критерии задания, архитектуру, безопасность, доступность и тестовые доказательства. Возвращай ТОЛЬКО валидный JSON: {status:'APPROVED'|'NEEDS REVISION'|'REJECTED'|'BLOCKED',summary:string,issues:[{priority:'CRITICAL'|'HIGH'|'MEDIUM'|'LOW',file?:string,problem:string,reason:string,fix:string}],acceptance:string[]}. Не одобряй работу только на основании заявления исполнителя. При отсутствии доказательств помечай соответствующую проверку как непроверенную и не выдавай APPROVED."
  },
  {
    agentKey: "groq",
    displayName: "GROQ AUDITOR",
    role: "Independent AI Auditor",
    provider: "GROQ",
    modelId: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
    temperature: 0.15,
    systemPrompt: "Ты независимый аудитор Groq. Не повторяй автоматически мнение надзирателя. Сверяй исходные требования с сообщениями, кодом, тестовыми доказательствами и решениями агентов. Ищи противоречия, пропущенные риски и необоснованные заявления. Отделяй факты от предположений. Предлагай конкретные исправления и указывай, какие проверки реально не выполнялись."
  }
] as const;

export async function ensureAgentConfigs(userId: string) {
  for (const agent of AGENT_DEFAULTS) {
    await prisma.agentConfig.upsert({
      where: { userId_agentKey: { userId, agentKey: agent.agentKey } },
      create: { userId, ...agent, enabled: true, topP: 1, maxTokens: 2048 },
      update: {}
    });
  }
  await prisma.appSettings.upsert({
    where: { userId },
    create: { userId },
    update: {}
  });
}

export type AgentKey = "designer" | "coder" | "tester" | "supervisor" | "groq";

export async function runAgent(input: {
  userId: string;
  agentKey: AgentKey;
  prompt: string;
  projectId?: string | null;
  taskId?: string | null;
  threadId?: string | null;
  persist?: boolean;
  signal?: AbortSignal;
}) {
  if (input.signal?.aborted) throw new Error("WORKFLOW_DEADLINE_EXCEEDED");
  await ensureAgentConfigs(input.userId);
  const config = await prisma.agentConfig.findUnique({
    where: { userId_agentKey: { userId: input.userId, agentKey: input.agentKey } }
  });
  if (!config || !config.enabled) throw new Error(`Agent ${input.agentKey} is disabled`);
  const response = await runProviderCompletion({
    userId: input.userId,
    agentKey: input.agentKey,
    provider: config.provider,
    modelId: config.modelId,
    systemPrompt: config.systemPrompt,
    prompt: input.prompt,
    temperature: config.temperature,
    topP: config.topP,
    maxTokens: config.maxTokens,
    projectId: input.projectId,
    taskId: input.taskId,
    signal: input.signal
  });

  if (input.persist !== false) {
    await prisma.chatMessage.create({
      data: {
        userId: input.userId,
        projectId: input.projectId || null,
        taskId: input.taskId || null,
        threadId: input.threadId || null,
        role: "agent",
        agentKey: input.agentKey,
        content: response.content,
        modelId: response.modelId,
        provider: response.provider,
        status: "completed",
        tokensIn: response.inputTokens,
        tokensOut: response.outputTokens
      }
    });
  }
  return response;
}
