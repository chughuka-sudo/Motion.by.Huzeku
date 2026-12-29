import { z } from "zod";
import { prisma } from "@/lib/db";
import { ensureAgentConfigs } from "@/lib/agents";
import { encryptSecret, maskSecret, requireUser, jsonError, checkSameOrigin } from "@/lib/security";
import { iishkoCatalog } from "@/lib/catalog";

const agentSchema = z.object({
  agentKey: z.enum(["designer", "coder", "tester", "supervisor", "groq"]),
  provider: z.enum(["IISHKO", "GROQ"]),
  modelId: z.string().min(1).max(160),
  systemPrompt: z.string().min(30).max(12000),
  enabled: z.boolean(),
  temperature: z.number().min(0).max(2),
  topP: z.number().min(0).max(1),
  maxTokens: z.number().int().min(1).max(32768)
});

const settingsSchema = z.object({
  providerMode: z.enum(["auto", "manual", "balanced"]).optional(),
  manualIishkoSlot: z.number().int().min(1).max(4).optional(),
  maxTaskUsd: z.number().min(0).nullable().optional(),
  maxDayUsd: z.number().min(0).nullable().optional(),
  maxMonthUsd: z.number().min(0).nullable().optional(),
  hardStopBudget: z.boolean().optional(),
  maxWorkflowLoops: z.number().int().min(0).max(4).optional(),
  agents: z.array(agentSchema).max(5).optional(),
  keys: z.record(z.string(), z.string()).optional(),
  disableKeys: z.array(z.number().int().min(1).max(4)).optional(),
  enableKeys: z.array(z.number().int().min(1).max(4)).optional(),
  clearKeys: z.array(z.number().int().min(1).max(4)).optional(),
  groqKey: z.string().max(300).optional(),
  clearGroqKey: z.boolean().optional()
});

export async function GET() {
  try {
    const user = await requireUser();
    await ensureAgentConfigs(user.id);
    const [settings, agents, keys] = await Promise.all([
      prisma.appSettings.findUnique({ where: { userId: user.id } }),
      prisma.agentConfig.findMany({ where: { userId: user.id }, orderBy: { agentKey: "asc" } }),
      prisma.providerKey.findMany({ where: { userId: user.id }, orderBy: [{ provider: "asc" }, { slot: "asc" }] })
    ]);
    const iishkoKeys = [1, 2, 3, 4].map(slot => {
      const item = keys.find(key => key.provider === "IISHKO" && key.slot === slot);
      return {
        slot,
        configured: Boolean(item),
        enabled: item?.enabled ?? false,
        masked: item?.keyHint || null,
        status: item?.status || "empty",
        lastCheckedAt: item?.lastCheckedAt?.toISOString() || null,
        lastError: item?.lastError || null,
        requests: item?.requestCount || 0,
        inputTokens: item?.inputTokens || 0,
        outputTokens: item?.outputTokens || 0
      };
    });
    const groq = keys.find(key => key.provider === "GROQ" && key.slot === 1);
    return Response.json({
      settings,
      agents,
      providers: {
        iishko: iishkoKeys,
        groq: {
          configured: Boolean(groq) || Boolean(process.env.GROQ_API_KEY),
          source: groq ? "database" : process.env.GROQ_API_KEY ? "environment" : "none",
          masked: groq?.keyHint || (process.env.GROQ_API_KEY ? maskSecret(process.env.GROQ_API_KEY) : null),
          enabled: groq?.enabled ?? Boolean(process.env.GROQ_API_KEY),
          status: groq?.status || (process.env.GROQ_API_KEY ? "environment" : "empty"),
          lastCheckedAt: groq?.lastCheckedAt?.toISOString() || null,
          lastError: groq?.lastError || null,
          requests: groq?.requestCount || 0,
          inputTokens: groq?.inputTokens || 0,
          outputTokens: groq?.outputTokens || 0
        }
      },
      models: iishkoCatalog.models,
      catalogNote: iishkoCatalog.note,
      groqModel: process.env.GROQ_MODEL || "llama-3.3-70b-versatile"
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  if (!checkSameOrigin(request)) return Response.json({ error: "Invalid origin" }, { status: 403 });
  try {
    const user = await requireUser();
    const body = settingsSchema.parse(await request.json());
    const settingsData = {
      ...(body.providerMode ? { providerMode: body.providerMode } : {}),
      ...(body.manualIishkoSlot ? { manualIishkoSlot: body.manualIishkoSlot } : {}),
      ...(body.maxTaskUsd !== undefined ? { maxTaskUsd: body.maxTaskUsd || null } : {}),
      ...(body.maxDayUsd !== undefined ? { maxDayUsd: body.maxDayUsd || null } : {}),
      ...(body.maxMonthUsd !== undefined ? { maxMonthUsd: body.maxMonthUsd || null } : {}),
      ...(body.hardStopBudget !== undefined ? { hardStopBudget: body.hardStopBudget } : {}),
      ...(body.maxWorkflowLoops !== undefined ? { maxWorkflowLoops: body.maxWorkflowLoops } : {})
    };
    if (Object.keys(settingsData).length) {
      await prisma.appSettings.upsert({
        where: { userId: user.id },
        create: { userId: user.id, ...settingsData },
        update: settingsData
      });
    }
    for (const agent of body.agents || []) {
      await prisma.agentConfig.upsert({
        where: { userId_agentKey: { userId: user.id, agentKey: agent.agentKey } },
        create: { userId: user.id, ...agent },
        update: {
          provider: agent.provider, modelId: agent.modelId, systemPrompt: agent.systemPrompt,
          enabled: agent.enabled, temperature: agent.temperature, topP: agent.topP, maxTokens: agent.maxTokens
        }
      });
    }
    for (const [rawSlot, value] of Object.entries(body.keys || {})) {
      const slot = Number(rawSlot);
      if (![1, 2, 3, 4].includes(slot) || !value.trim()) continue;
      const key = value.trim();
      const data = {
        encryptedKey: encryptSecret(key),
        keyHint: maskSecret(key),
        enabled: true,
        status: "unchecked",
        lastError: null,
        lastCheckedAt: null
      };
      await prisma.providerKey.upsert({
        where: { userId_provider_slot: { userId: user.id, provider: "IISHKO", slot } },
        create: { userId: user.id, provider: "IISHKO", slot, ...data },
        update: data
      });
    }
    for (const slot of body.enableKeys || []) {
      await prisma.providerKey.updateMany({ where: { userId: user.id, provider: "IISHKO", slot }, data: { enabled: true } });
    }
    for (const slot of body.disableKeys || []) {
      await prisma.providerKey.updateMany({ where: { userId: user.id, provider: "IISHKO", slot }, data: { enabled: false } });
    }
    for (const slot of body.clearKeys || []) {
      await prisma.providerKey.deleteMany({ where: { userId: user.id, provider: "IISHKO", slot } });
    }
    if (body.groqKey?.trim()) {
      const key = body.groqKey.trim();
      const data = { encryptedKey: encryptSecret(key), keyHint: maskSecret(key), enabled: true, status: "unchecked", lastError: null, lastCheckedAt: null };
      await prisma.providerKey.upsert({
        where: { userId_provider_slot: { userId: user.id, provider: "GROQ", slot: 1 } },
        create: { userId: user.id, provider: "GROQ", slot: 1, ...data },
        update: data
      });
    }
    if (body.clearGroqKey) {
      await prisma.providerKey.deleteMany({ where: { userId: user.id, provider: "GROQ", slot: 1 } });
    }
    return Response.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
