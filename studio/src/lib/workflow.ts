import { prisma } from "@/lib/db";
import { runAgent } from "@/lib/agents";
import { runGroqAudit } from "@/lib/audit";

export type OptionalAuditStatus = "SKIPPED" | "COMPLETED" | "FAILED";

export async function attemptOptionalAudit<T>(
  enabled: boolean,
  action: () => Promise<T>
): Promise<{ status: OptionalAuditStatus; result: T | null }> {
  if (!enabled) return { status: "SKIPPED", result: null };
  try {
    return { status: "COMPLETED", result: await action() };
  } catch {
    return { status: "FAILED", result: null };
  }
}

type Review = {
  status: "APPROVED" | "NEEDS REVISION" | "REJECTED" | "BLOCKED";
  summary: string;
  issues: Array<{ priority: string; file?: string; problem: string; reason: string; fix: string }>;
  acceptance: string[];
};

function parseReview(value: string): Review {
  const fenced = value.match(/\x60\x60\x60(?:json)?\s*([\s\S]*?)\x60\x60\x60/i)?.[1];
  const raw = fenced || value.slice(value.indexOf("{"), value.lastIndexOf("}") + 1);
  try {
    const data = JSON.parse(raw) as Partial<Review>;
    if (!["APPROVED", "NEEDS REVISION", "REJECTED", "BLOCKED"].includes(String(data.status))) throw new Error("invalid review status");
    if (typeof data.summary !== "string" || !Array.isArray(data.issues) || !Array.isArray(data.acceptance)) throw new Error("invalid review structure");
    return data as Review;
  } catch {
    return {
      status: "BLOCKED",
      summary: "Надзиратель не вернул валидное структурированное заключение. Автоматическое принятие запрещено.",
      issues: [{
        priority: "HIGH",
        problem: "Невалидный формат review",
        reason: "Workflow не может надёжно интерпретировать вердикт.",
        fix: "Повторно запросить структурированный JSON-отчёт у надзирателя."
      }],
      acceptance: []
    };
  }
}

function extractCodeArtifacts(text: string) {
  const blocks = [...text.matchAll(/\x60\x60\x60([a-zA-Z0-9+#._-]*)\s*\n([\s\S]*?)\x60\x60\x60/g)];
  return blocks.slice(0, 20).map((match, index) => {
    const body = match[2].trim();
    const named = body.match(/^(?:\/\/|#|<!--)\s*FILE:\s*([^\n>]+)(?:-->)?\s*\n/i);
    const filename = named?.[1]?.trim() || `implementation-${index + 1}.${match[1] || "txt"}`;
    return { filename: filename.replace(/[^a-zA-Z0-9._/-]/g, "-").slice(0, 120), language: match[1] || "text", content: named ? body.slice(named[0].length) : body };
  });
}

export async function executeWorkflow(input: {
  userId: string;
  projectId: string;
  title: string;
  description: string;
  includeGroq: boolean;
  iterationLimit: number;
}) {
  const project = await prisma.project.findFirst({ where: { id: input.projectId, userId: input.userId } });
  if (!project) throw new Error("Project not found");
  const iterationLimit = Math.max(0, Math.min(4, input.iterationLimit));
  const task = await prisma.task.create({
    data: {
      userId: input.userId,
      projectId: input.projectId,
      title: input.title.slice(0, 180),
      description: input.description,
      status: "running",
      priority: "normal",
      assignedTo: "supervisor"
    }
  });
  const workflow = await prisma.workflowRun.create({
    data: {
      userId: input.userId,
      projectId: input.projectId,
      taskId: task.id,
      status: "running",
      currentStep: "planning",
      iterationLimit
    }
  });
  const log: Array<{ step: string; agent: string; status: string; response: string; at: string }> = [];
  const step = async (name: string, agent: "designer" | "coder" | "tester" | "supervisor" | "groq", prompt: string) => {
    await prisma.workflowRun.update({ where: { id: workflow.id }, data: { currentStep: name, logJson: JSON.stringify(log) } });
    const result = await runAgent({
      userId: input.userId, agentKey: agent, projectId: input.projectId, taskId: task.id,
      threadId: workflow.id, prompt
    });
    log.push({ step: name, agent, status: "completed", response: result.content, at: result.endedAt });
    await prisma.workflowRun.update({ where: { id: workflow.id }, data: { logJson: JSON.stringify(log) } });
    return result.content;
  };

  const baseContext = `ПРОЕКТ: ${project.name}
ОПИСАНИЕ ПРОЕКТА: ${project.description}
ЗАДАНИЕ: ${task.title}
ПОЛНОЕ ТРЕБОВАНИЕ:
${task.description}`;
  try {
    await step("planning", "supervisor", `Разбери задачу, выдели допущения, риски, критерии приёмки и план. Не одобряй ещё не созданный результат. Ответь кратко и структурированно.\n${baseContext}`);

    let design = await step("design", "designer", `Разработай дизайн и подробную спецификацию для кодера. Включи компоненты, состояния, адаптивность, доступность, поведение ошибок и критерии приёмки.\n${baseContext}`);
    let designReview = parseReview(await step("design-review", "supervisor", `Проверь спецификацию дизайнера по исходному заданию. Верни JSON ровно по схеме из системного промпта. Никаких утверждений о браузерном тестировании без доказательств.\n${baseContext}\nСПЕЦИФИКАЦИЯ:\n${design}`));
    for (let attempt = 0; attempt < iterationLimit && designReview.status === "NEEDS REVISION"; attempt++) {
      design = await step(`design-revision-${attempt + 1}`, "designer", `Исправь дизайн по замечаниям надзирателя. Верни полную обновлённую спецификацию.\n${JSON.stringify(designReview.issues)}\n${baseContext}`);
      designReview = parseReview(await step(`design-review-${attempt + 1}`, "supervisor", `Повторно проверь исправленную спецификацию. Верни JSON по системной схеме.\n${baseContext}\nСПЕЦИФИКАЦИЯ:\n${design}`));
    }
    if (designReview.status !== "APPROVED") throw new Error(`DESIGN_${designReview.status}: ${designReview.summary}`);

    let code = await step("implementation", "coder", `Реализуй утверждённую спецификацию. Включи код в fenced-блоках с указанием языка и по возможности именем файла в первой строке как // FILE: path. Перечисли реальные изменения и команды, которые нужно запустить. Не заявляй о выполненных тестах.\n${baseContext}\nУТВЕРЖДЁННЫЙ ДИЗАЙН:\n${design}`);
    let test = await step("qa", "tester", `Проведи QA-анализ предоставленной реализации. Разделяй статические выводы и фактически выполненные тесты. Укажи сценарии, приоритет, шаги воспроизведения, ожидаемый/фактический результат.\n${baseContext}\nКОД И ОПИСАНИЕ РЕАЛИЗАЦИИ:\n${code}`);
    let finalReview = parseReview(await step("supervisor-review", "supervisor", `Проведи независимую проверку исходного задания, утверждённого дизайна, кода и QA-отчёта. Верни JSON по системной схеме. APPROVED разрешён только при обоснованном выполнении критериев.\n${baseContext}\nДИЗАЙН:\n${design}\nРЕАЛИЗАЦИЯ:\n${code}\nQA:\n${test}`));

    for (let attempt = 0; attempt < iterationLimit && finalReview.status === "NEEDS REVISION"; attempt++) {
      const feedback = JSON.stringify(finalReview.issues);
      code = await step(`implementation-revision-${attempt + 1}`, "coder", `Исправь реализацию по конкретным замечаниям надзирателя и тестера. Предоставь обновлённые полные файлы и список исправлений.\nЗАМЕЧАНИЯ:\n${feedback}\nQA:\n${test}\n${baseContext}`);
      test = await step(`qa-retest-${attempt + 1}`, "tester", `Повторно проверь исправленную версию. Сверь каждый прежний дефект и добавь регрессионные риски.\n${baseContext}\nОБНОВЛЁННАЯ РЕАЛИЗАЦИЯ:\n${code}\nПРЕДЫДУЩИЙ QA:\n${test}`);
      finalReview = parseReview(await step(`supervisor-re-review-${attempt + 1}`, "supervisor", `Повторно проверь исправления. Верни JSON по системной схеме.\n${baseContext}\nКОД:\n${code}\nQA:\n${test}\nПРЕДЫДУЩИЕ ЗАМЕЧАНИЯ:\n${feedback}`));
    }

    const artifacts = extractCodeArtifacts(code);
    for (const artifact of artifacts) {
      await prisma.artifact.create({
        data: {
          userId: input.userId, projectId: input.projectId, taskId: task.id,
          filename: artifact.filename, language: artifact.language, content: artifact.content,
          kind: "code", version: 1
        }
      });
    }


    let audit: { id: string | null; grade: number | null; status: "COMPLETED" | "FAILED" } | null = null;
    if (input.includeGroq) {
      await prisma.workflowRun.update({
        where: { id: workflow.id },
        data: { currentStep: "groq-audit", logJson: JSON.stringify(log) }
      });
    }
    const auditAttempt = await attemptOptionalAudit(input.includeGroq, () => runGroqAudit({
      userId: input.userId, projectId: input.projectId, taskId: task.id,
      target: "project", scope: "workflow-final"
    }));
    if (auditAttempt.status === "COMPLETED" && auditAttempt.result) {
      audit = { id: auditAttempt.result.audit.id, grade: auditAttempt.result.audit.grade, status: "COMPLETED" };
      log.push({
        step: "groq-audit", agent: "groq", status: "completed",
        response: "Optional independent audit completed.", at: new Date().toISOString()
      });
    } else if (auditAttempt.status === "FAILED") {
      const failedAt = new Date();
      const failureSummary = "Дополнительный аудит Groq не завершён. Основной результат Supervisor сохранён.";
      log.push({
        step: "groq-audit", agent: "groq", status: "failed",
        response: "Optional Groq audit failed; main Supervisor result was preserved. Provider error details are omitted.",
        at: failedAt.toISOString()
      });
      const failedAudit = await prisma.audit.create({
        data: {
          userId: input.userId, projectId: input.projectId, taskId: task.id,
          target: "project", scope: "workflow-final", status: "FAILED",
          grade: null, summary: failureSummary,
          issuesJson: JSON.stringify([{
            priority: "MEDIUM", agent: "groq",
            problem: "Optional independent audit unavailable",
            evidence: "The main workflow result was completed independently of the optional audit.",
            fix: "Retry the Groq audit separately after checking provider connectivity."
          }]),
          logJson: JSON.stringify({
            steps: [{ step: "groq-audit", status: "FAILED", at: failedAt.toISOString() }]
          })
        }
      }).catch(() => null);
      audit = { id: failedAudit?.id ?? null, grade: null, status: "FAILED" };
    }
    await prisma.artifact.create({
      data: {
        userId: input.userId, projectId: input.projectId, taskId: task.id,
        filename: "workflow-report.md", language: "markdown",
        content: `# ${task.title}\n\n## Design\n\n${design}\n\n## Implementation\n\n${code}\n\n## QA\n\n${test}\n\n## Supervisor\n\n${JSON.stringify(finalReview, null, 2)}\n\n## Optional Groq Audit\n\nStatus: ${audit?.status || "SKIPPED"}\n\n${audit?.status === "FAILED" ? "The independent audit could not complete. The main Supervisor result is unchanged." : audit?.status === "COMPLETED" ? `Audit ID: ${audit.id || "unavailable"} · Grade: ${audit.grade ?? "ungraded"}` : "Not requested."}`,
        kind: "report", version: 1
      }
    });

    const status = finalReview.status === "APPROVED" ? "APPROVED" : finalReview.status;
    await prisma.task.update({ where: { id: task.id }, data: { status: status === "APPROVED" ? "done" : "needs_revision" } });
    await prisma.workflowRun.update({
      where: { id: workflow.id },
      data: { status, currentStep: "finished", iterations: log.filter(item => item.step.includes("revision")).length, logJson: JSON.stringify(log), endedAt: new Date() }
    });
    await prisma.notification.create({
      data: {
        userId: input.userId,
        type: audit?.status === "FAILED" ? "audit-warning" : status === "APPROVED" ? "approved" : "review",
        title: audit?.status === "FAILED" ? "Workflow завершён без Groq Audit" : status === "APPROVED" ? "Задание принято надзирателем" : "Задание не прошло проверку",
        body: `${task.title}: ${finalReview.summary}${audit?.status === "FAILED" ? " Дополнительный аудит Groq не выполнен; основной результат сохранён." : ""}`
      }
    }).catch(() => undefined);
    return { taskId: task.id, workflowId: workflow.id, status, review: finalReview, audit, log, artifactCount: artifacts.length };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Workflow failed";
    log.push({ step: "workflow-error", agent: "system", status: "failed", response: message, at: new Date().toISOString() });
    await prisma.task.update({ where: { id: task.id }, data: { status: "blocked" } }).catch(() => undefined);
    await prisma.workflowRun.update({
      where: { id: workflow.id },
      data: { status: "BLOCKED", currentStep: "blocked", logJson: JSON.stringify(log), endedAt: new Date() }
    }).catch(() => undefined);
    await prisma.notification.create({
      data: { userId: input.userId, type: "blocked", title: "Workflow остановлен", body: message }
    }).catch(() => undefined);
    return { taskId: task.id, workflowId: workflow.id, status: "BLOCKED", error: message, log };
  }
}
