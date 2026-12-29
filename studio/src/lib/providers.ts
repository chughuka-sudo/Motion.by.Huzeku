import { prisma } from "@/lib/db";
import { decryptSecret } from "@/lib/security";
import { findModel, iishkoCatalog } from "@/lib/catalog";
import { calculateTokenCost } from "@/lib/costs";
import { releaseBudgetReservation, reserveBudget, type BudgetLimit } from "@/lib/budgets";

type Provider = "IISHKO" | "GROQ";
type ChatTurn = { role: "system" | "user" | "assistant"; content: string };
type Candidate = { key: string; slot: number | null; recordId?: string; models?: string[] };
type ProviderJson = Record<string, unknown>;

function asRecord(value: unknown): ProviderJson {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as ProviderJson
    : {};
}
type CompletionInput = {
  userId: string;
  agentKey: string;
  provider: string;
  modelId: string;
  systemPrompt: string;
  prompt: string;
  temperature: number;
  topP: number;
  maxTokens: number;
  projectId?: string | null;
  taskId?: string | null;
  signal?: AbortSignal;
};
type CompletionOutput = {
  content: string;
  provider: Provider;
  modelId: string;
  keySlot: number | null;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  tokenQuality: "reported" | "estimated";
  costInputUsd: number | null;
  costOutputUsd: number | null;
  costTotalUsd: number | null;
  costStatus: string;
  startedAt: string;
  endedAt: string;
  durationMs: number;
};

class ProviderHttpError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
    this.name = "ProviderHttpError";
  }
}

function safeBaseUrl(value: string) {
  const url = new URL(value);
  if (url.protocol !== "https:" && process.env.NODE_ENV === "production") {
    throw new Error("Provider base URL must use HTTPS in production");
  }
  return url.toString().replace(/\/$/, "");
}

async function getCandidates(userId: string, provider: Provider): Promise<Candidate[]> {
  if (provider === "GROQ") {
    const saved = await prisma.providerKey.findUnique({
      where: { userId_provider_slot: { userId, provider: "GROQ", slot: 1 } }
    });
    if (saved?.enabled) return [{ key: decryptSecret(saved.encryptedKey), slot: 1, recordId: saved.id }];
    const envKey = process.env.GROQ_API_KEY?.trim();
    return envKey ? [{ key: envKey, slot: null }] : [];
  }

  const keys = await prisma.providerKey.findMany({
    where: { userId, provider: "IISHKO", enabled: true },
    orderBy: [{ lastUsedAt: "asc" }, { slot: "asc" }]
  });
  const settings = await prisma.appSettings.findUnique({ where: { userId } });
  if (settings?.providerMode === "manual") {
    keys.splice(0, keys.length, ...keys.filter(key => key.slot === settings.manualIishkoSlot));
  } else if (settings?.providerMode === "balanced") {
    keys.sort((a, b) => a.requestCount - b.requestCount || a.slot - b.slot);
  }
  const candidates: Candidate[] = keys.map(key => ({
    key: decryptSecret(key.encryptedKey),
    slot: key.slot,
    recordId: key.id,
    models: key.modelsJson ? (() => { try { return JSON.parse(key.modelsJson) as string[]; } catch { return []; } })() : []
  }));
  const envKey = process.env.IISHKO_API_KEY?.trim();
  if (!candidates.length && envKey) candidates.push({ key: envKey, slot: 0 });
  return candidates;
}

function estimateTokens(messages: ChatTurn[]) {
  const chars = messages.reduce((sum, message) => sum + message.content.length, 0);
  return Math.max(1, Math.ceil(chars / 4));
}

function modelRates(provider: Provider, modelId: string) {
  if (provider !== "IISHKO") return { input: null, output: null };
  const model = findModel(modelId);
  return {
    input: model?.price_in_per_1m_usd ?? null,
    output: model?.price_out_per_1m_usd ?? null
  };
}

async function reserveBudgetForCompletion(input: CompletionInput, provider: Provider, messages: ChatTurn[]) {
  const settings = await prisma.appSettings.findUnique({ where: { userId: input.userId } });
  if (!settings?.hardStopBudget) return null;
  const now = new Date();
  const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const dayKey = dayStart.toISOString().slice(0, 10);
  const monthKey = monthStart.toISOString().slice(0, 7);
  const limits: BudgetLimit[] = [
    ...(input.taskId && settings.maxTaskUsd != null && settings.maxTaskUsd > 0
      ? [{ scope: "task" as const, bucketKey: input.taskId, limitUsd: settings.maxTaskUsd, usageWhere: { taskId: input.taskId } }]
      : []),
    ...(settings.maxDayUsd != null && settings.maxDayUsd > 0
      ? [{ scope: "day" as const, bucketKey: dayKey, limitUsd: settings.maxDayUsd, usageWhere: { startedAt: { gte: dayStart } } }]
      : []),
    ...(settings.maxMonthUsd != null && settings.maxMonthUsd > 0
      ? [{ scope: "month" as const, bucketKey: monthKey, limitUsd: settings.maxMonthUsd, usageWhere: { startedAt: { gte: monthStart } } }]
      : [])
  ];
  if (!limits.length) return null;

  const rates = modelRates(provider, input.modelId);
  if (rates.input === null || rates.output === null) {
    throw new Error("Budget protection blocked this call because the model price is unknown.");
  }
  const inputTokens = estimateTokens(messages);
  const reservedUsd =
    (inputTokens * rates.input) / 1_000_000 +
    (input.maxTokens * rates.output) / 1_000_000;

  return reserveBudget(input.userId, reservedUsd, limits);
}

async function updateKeyState(candidate: Candidate, patch: {
  status?: string;
  lastError?: string | null;
  lastCheckedAt?: Date;
  lastUsedAt?: Date;
  modelsJson?: string;
}) {
  if (!candidate.recordId) return;
  await prisma.providerKey.update({
    where: { id: candidate.recordId },
    data: patch
  }).catch(() => undefined);
}

async function createUsageEvent(input: CompletionInput, provider: Provider, candidate: Candidate, values: {
  startedAt: Date;
  endedAt: Date;
  durationMs: number;
  status: string;
  modelId: string;
  inputTokens?: number;
  outputTokens?: number;
  usageKind?: string;
  costInputUsd?: number | null;
  costOutputUsd?: number | null;
  costTotalUsd?: number | null;
  costStatus?: string;
  errorCode?: string | null;
}) {
  const total = values.inputTokens != null && values.outputTokens != null
    ? values.inputTokens + values.outputTokens
    : null;
  await prisma.usageEvent.create({
    data: {
      userId: input.userId,
      projectId: input.projectId || null,
      taskId: input.taskId || null,
      agentKey: input.agentKey,
      provider,
      modelId: values.modelId,
      keySlot: candidate.slot,
      inputTokens: values.inputTokens ?? null,
      outputTokens: values.outputTokens ?? null,
      totalTokens: total,
      usageKind: values.usageKind || "provider",
      costInputUsd: values.costInputUsd ?? null,
      costOutputUsd: values.costOutputUsd ?? null,
      costTotalUsd: values.costTotalUsd ?? null,
      costStatus: values.costStatus || "unknown",
      startedAt: values.startedAt,
      endedAt: values.endedAt,
      durationMs: values.durationMs,
      requestStatus: values.status,
      errorCode: values.errorCode || null
    }
  });
  if (candidate.recordId) {
    await prisma.providerKey.update({
      where: { id: candidate.recordId },
      data: {
        requestCount: { increment: 1 },
        inputTokens: { increment: values.inputTokens ?? 0 },
        outputTokens: { increment: values.outputTokens ?? 0 },
        lastUsedAt: values.endedAt
      }
    }).catch(() => undefined);
  }
}

async function requestCompletion(provider: Provider, key: string, modelId: string, messages: ChatTurn[], input: CompletionInput) {
  const base = provider === "IISHKO"
    ? safeBaseUrl(process.env.IISHKO_BASE_URL || iishkoCatalog.base_url)
    : "https://api.groq.com/openai/v1";
  const controller = new AbortController();
  const abortFromWorkflow = () => controller.abort();
  if (input.signal?.aborted) controller.abort();
  else input.signal?.addEventListener("abort", abortFromWorkflow, { once: true });
  const timeout = setTimeout(() => controller.abort(), 100_000);
  try {
    const response = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`
      },
      body: JSON.stringify({
        model: modelId,
        messages,
        temperature: input.temperature,
        top_p: input.topP,
        max_tokens: input.maxTokens,
        stream: false
      }),
      signal: controller.signal,
      cache: "no-store"
    });
    const raw = await response.text();
    let data: ProviderJson = {};
    try { data = asRecord(raw ? JSON.parse(raw) as unknown : {}); }
    catch { data = { error: { message: raw.slice(0, 300) } }; }
    if (!response.ok) {
      const providerError = asRecord(data.error);
      const message = typeof providerError.message === "string"
        ? providerError.message
        : typeof data.message === "string" ? data.message : `Provider returned HTTP ${response.status}`;
      const providerCode = providerError.code;
      throw new ProviderHttpError(
        response.status,
        message.slice(0, 400),
        typeof providerCode === "string" || typeof providerCode === "number" ? String(providerCode) : undefined
      );
    }
    const choices = Array.isArray(data.choices) ? data.choices : [];
    const firstChoice = asRecord(choices[0]);
    const answer = asRecord(firstChoice.message).content;
    if (typeof answer !== "string" || !answer.trim()) {
      throw new ProviderHttpError(502, "Provider returned an empty or unsupported response");
    }
    return { data, content: answer };
  } finally {
    clearTimeout(timeout);
    input.signal?.removeEventListener("abort", abortFromWorkflow);
  }
}

export async function runProviderCompletion(input: CompletionInput): Promise<CompletionOutput> {
  if (input.signal?.aborted) throw new Error("WORKFLOW_DEADLINE_EXCEEDED");
  const provider = input.provider.toUpperCase() === "GROQ" ? "GROQ" : "IISHKO";
  const messages: ChatTurn[] = [
    { role: "system", content: input.systemPrompt },
    { role: "user", content: input.prompt }
  ];
  const candidates = await getCandidates(input.userId, provider);
  if (input.signal?.aborted) throw new Error("WORKFLOW_DEADLINE_EXCEEDED");
  if (!candidates.length) {
    throw new Error(provider === "GROQ"
      ? "Groq is not connected. Add a Groq key in Settings or set GROQ_API_KEY."
      : "No enabled IISHKO API key is configured. Add one in Settings.");
  }

  const modelId = input.modelId;
  const eligibleCandidates = candidates.filter(candidate => !candidate.models?.length || candidate.models.includes(modelId));
  if (!eligibleCandidates.length) {
    throw new Error(`No configured IISHKO key confirmed model route "${modelId}" in its /models response.`);
  }
  if (input.signal?.aborted) throw new Error("WORKFLOW_DEADLINE_EXCEEDED");
  const rates = modelRates(provider, modelId);
  const reservationId = await reserveBudgetForCompletion(input, provider, messages);
  let usageRecorded = false;
  try {
    let lastError: unknown;
    for (let index = 0; index < Math.min(eligibleCandidates.length, 2); index++) {
      const candidate = eligibleCandidates[index];
      const startedAt = new Date();
      let result: { data: ProviderJson; content: string } | null = null;
      try {
        try {
          result = await requestCompletion(provider, candidate.key, modelId, messages, input);
        } catch (error) {
          if (input.signal?.aborted || (error instanceof Error && ["AbortError", "TimeoutError"].includes(error.name))) {
            throw error;
          }
          if (error instanceof ProviderHttpError && [401, 403, 402, 429].includes(error.status) && index + 1 < Math.min(eligibleCandidates.length, 2)) {
            await updateKeyState(candidate, {
              status: error.status === 401 ? "invalid" : error.status === 403 ? "restricted" : "limited",
              lastError: `HTTP ${error.status}: ${error.message}`,
              lastCheckedAt: new Date()
            });
            lastError = error;
            continue;
          }
          if (error instanceof ProviderHttpError && [502, 503, 504].includes(error.status)) {
            await new Promise(resolve => setTimeout(resolve, 350));
            if (input.signal?.aborted) throw new Error("WORKFLOW_DEADLINE_EXCEEDED");
            result = await requestCompletion(provider, candidate.key, modelId, messages, input);
          } else {
            throw error;
          }
        }
  
        const endedAt = new Date();
        const usage = asRecord(result.data.usage);
        const promptTokens = usage.prompt_tokens;
        const completionTokens = usage.completion_tokens;
        const reported = typeof promptTokens === "number" && Number.isFinite(promptTokens)
          && typeof completionTokens === "number" && Number.isFinite(completionTokens);
        const inputTokens = reported ? promptTokens : estimateTokens(messages);
        const outputTokens = reported
          ? completionTokens
          : Math.max(1, Math.ceil(result.content.length / 4));
        const totalReported = usage.total_tokens;
        const totalTokens = typeof totalReported === "number" && Number.isFinite(totalReported)
          ? totalReported
          : inputTokens + outputTokens;
        const cost = calculateTokenCost(inputTokens, outputTokens, rates.input, rates.output);
        const costInputUsd = cost.inputCostUsd;
        const costOutputUsd = cost.outputCostUsd;
        const costTotalUsd = cost.totalCostUsd;
        const costStatus = costTotalUsd === null
          ? "unknown"
          : reported
            ? "reference_rate"
            : "estimated_tokens_reference_rate";
        await createUsageEvent(input, provider, candidate, {
          startedAt, endedAt, durationMs: endedAt.getTime() - startedAt.getTime(),
          status: "success", modelId, inputTokens, outputTokens,
          usageKind: reported ? "provider" : "estimated",
          costInputUsd, costOutputUsd, costTotalUsd, costStatus
        });
        usageRecorded = true;
        await updateKeyState(candidate, { status: "connected", lastError: null, lastUsedAt: endedAt });
        return {
          content: result.content,
          provider,
          modelId,
          keySlot: candidate.slot,
          inputTokens,
          outputTokens,
          totalTokens,
          tokenQuality: reported ? "reported" : "estimated",
          costInputUsd,
          costOutputUsd,
          costTotalUsd,
          costStatus,
          startedAt: startedAt.toISOString(),
          endedAt: endedAt.toISOString(),
          durationMs: endedAt.getTime() - startedAt.getTime()
        };
      } catch (error) {
        const endedAt = new Date();
        const message = error instanceof Error ? error.message : "Provider request failed";
        const workflowAborted = Boolean(input.signal?.aborted);
        const timedOut = error instanceof Error && ["AbortError", "TimeoutError"].includes(error.name);
        const code = workflowAborted
          ? "WORKFLOW_DEADLINE_EXCEEDED"
          : timedOut ? "TIMEOUT" : error instanceof ProviderHttpError ? String(error.status) : "NETWORK";
        if (result) {
          // The provider already returned a billable response. Do not record it as a provider failure
          // or mark the key unhealthy if local usage accounting failed; retain the reservation until TTL.
          lastError = new Error("Provider response was received, but usage accounting could not be persisted. The budget reservation is retained temporarily.");
          break;
        }
        const failureEventRecorded = await createUsageEvent(input, provider, candidate, {
          startedAt, endedAt, durationMs: endedAt.getTime() - startedAt.getTime(),
          status: "failed", modelId, errorCode: code, costStatus: "unknown"
        }).then(() => true).catch(() => false);
        if (failureEventRecorded) usageRecorded = true;
        if (!workflowAborted) {
          await updateKeyState(candidate, {
            status: "error",
            lastError: `[${code}] ${message.slice(0, 300)}`,
            lastCheckedAt: endedAt
          });
        }
        lastError = workflowAborted ? new Error("WORKFLOW_DEADLINE_EXCEEDED") : error;
        break;
      }
    }
    throw lastError instanceof Error ? lastError : new Error("Provider request failed");
  } finally {
    if (reservationId && usageRecorded) {
      await releaseBudgetReservation(input.userId, reservationId).catch(() => undefined);
    }
  }
}

export async function checkProviderConnection(userId: string, providerInput: string, slot: number) {
  const provider: Provider = providerInput.toUpperCase() === "GROQ" ? "GROQ" : "IISHKO";
  let candidate: Candidate | undefined;
  if (provider === "GROQ") {
    const saved = await prisma.providerKey.findUnique({
      where: { userId_provider_slot: { userId, provider: "GROQ", slot: 1 } }
    });
    const key = saved?.enabled ? decryptSecret(saved.encryptedKey) : process.env.GROQ_API_KEY;
    if (key) candidate = { key, slot: saved?.enabled ? 1 : null, recordId: saved?.enabled ? saved.id : undefined };
  } else {
    const saved = await prisma.providerKey.findUnique({
      where: { userId_provider_slot: { userId, provider: "IISHKO", slot } }
    });
    if (saved?.enabled) candidate = { key: decryptSecret(saved.encryptedKey), slot, recordId: saved.id };
  }
  if (!candidate) throw new Error(`${provider} key ${slot} is not configured or is disabled`);

  const base = provider === "IISHKO"
    ? safeBaseUrl(process.env.IISHKO_BASE_URL || iishkoCatalog.base_url)
    : "https://api.groq.com/openai/v1";
  const startedAt = Date.now();
  const response = await fetch(`${base}/models`, {
    headers: { Authorization: `Bearer ${candidate.key}` },
    signal: AbortSignal.timeout(15_000),
    cache: "no-store"
  });
  const raw = await response.text();
  let data: ProviderJson;
  try { data = asRecord(JSON.parse(raw) as unknown); }
  catch { throw new Error(`Model-list check returned non-JSON HTTP ${response.status}`); }
  if (!response.ok) {
    const providerError = asRecord(data.error);
    const message = typeof providerError.message === "string"
      ? providerError.message
      : typeof data.message === "string" ? data.message : `HTTP ${response.status}`;
    await updateKeyState(candidate, {
      status: response.status === 401 ? "invalid" : response.status === 403 ? "restricted" : "error",
      lastError: `HTTP ${response.status}: ${String(message).slice(0, 300)}`,
      lastCheckedAt: new Date()
    });
    throw new Error(`Provider check failed: HTTP ${response.status} — ${String(message).slice(0, 250)}`);
  }
  const modelItems = Array.isArray(data.data) ? data.data : [];
  const models = modelItems.flatMap(item => {
    const id = asRecord(item).id;
    return typeof id === "string" && id.length > 0 ? [id] : [];
  });
  await updateKeyState(candidate, {
    status: "connected",
    lastError: null,
    lastCheckedAt: new Date(),
    modelsJson: JSON.stringify(models)
  });
  return {
    provider,
    slot: candidate.slot,
    latencyMs: Date.now() - startedAt,
    modelCount: models.length,
    models,
    note: provider === "IISHKO"
      ? "Successful /models response confirms key and gateway access only. Each model route is verified on its first completion request."
      : "Successful /models response confirms the Groq key and the model catalogue endpoint."
  };
}
