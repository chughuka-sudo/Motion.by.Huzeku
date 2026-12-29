import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  prisma: {
    providerKey: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn()
    },
    appSettings: { findUnique: vi.fn() },
    usageEvent: { create: vi.fn() }
  },
  decryptSecret: vi.fn((value: string) => value),
  reserveBudget: vi.fn(),
  releaseBudgetReservation: vi.fn()
}));

vi.mock("./db", () => ({ prisma: mocks.prisma }));
vi.mock("./security", () => ({ decryptSecret: mocks.decryptSecret }));
vi.mock("./budgets", () => ({
  reserveBudget: mocks.reserveBudget,
  releaseBudgetReservation: mocks.releaseBudgetReservation
}));

import { iishkoCatalog } from "./catalog";
import { runProviderCompletion } from "./providers";

const model = iishkoCatalog.models.find(
  item => item.price_in_per_1m_usd !== null && item.price_out_per_1m_usd !== null
);
if (!model) throw new Error("The test catalog must include at least one model with known reference pricing.");

const input = {
  userId: "provider-test-user",
  agentKey: "coder",
  provider: "IISHKO",
  modelId: model.id,
  systemPrompt: "You are a test agent.",
  prompt: "Return a short test response.",
  temperature: 0.2,
  topP: 1,
  maxTokens: 128
};

function response(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

function successfulResponse(content = "provider response") {
  return response({
    choices: [{ message: { content } }],
    usage: { prompt_tokens: 12, completion_tokens: 4, total_tokens: 16 }
  });
}

function setupProvider(keys = 1) {
  mocks.prisma.providerKey.findMany.mockResolvedValue(
    Array.from({ length: keys }, (_, index) => ({
      id: `provider-key-${index + 1}`,
      userId: input.userId,
      provider: "IISHKO",
      slot: index + 1,
      enabled: true,
      encryptedKey: `test-secret-${index + 1}`,
      modelsJson: null,
      requestCount: 0,
      lastUsedAt: null
    }))
  );
  mocks.prisma.appSettings.findUnique.mockResolvedValue({
    providerMode: "auto",
    manualIishkoSlot: 1,
    hardStopBudget: false,
    maxTaskUsd: null,
    maxDayUsd: null,
    maxMonthUsd: null
  });
  mocks.prisma.providerKey.update.mockResolvedValue({});
  mocks.prisma.usageEvent.create.mockResolvedValue({});
  mocks.reserveBudget.mockResolvedValue("reservation-test-id");
  mocks.releaseBudgetReservation.mockResolvedValue(undefined);
  mocks.decryptSecret.mockImplementation((value: string) => value);
}

describe("runProviderCompletion provider transport", () => {
  const originalBaseUrl = process.env.IISHKO_BASE_URL;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.IISHKO_BASE_URL = "https://iishko.test/v1";
    setupProvider();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalBaseUrl === undefined) delete process.env.IISHKO_BASE_URL;
    else process.env.IISHKO_BASE_URL = originalBaseUrl;
  });

  it("moves to the next eligible key after HTTP 429 and records a successful fallback", async () => {
    setupProvider(2);
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response({ error: { message: "rate limited" } }, 429))
      .mockResolvedValueOnce(successfulResponse("fallback completed"));
    vi.stubGlobal("fetch", fetchMock);

    const result = await runProviderCompletion(input);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.content).toBe("fallback completed");
    expect(result.keySlot).toBe(2);
    expect(mocks.prisma.providerKey.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "provider-key-1" },
        data: expect.objectContaining({ status: "limited" })
      })
    );
    expect(mocks.prisma.usageEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ requestStatus: "success", keySlot: 2 })
      })
    );
  });

  it("retries one transient HTTP 503 on the same key", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response({ error: { message: "temporarily unavailable" } }, 503))
      .mockResolvedValueOnce(successfulResponse("retry succeeded"));
    vi.stubGlobal("fetch", fetchMock);

    const result = await runProviderCompletion(input);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.content).toBe("retry succeeded");
    expect(result.keySlot).toBe(1);
  });

  it("aborts the active HTTP request without retrying or marking the key unhealthy", async () => {
    setupProvider(2);
    const controller = new AbortController();
    const fetchMock = vi.fn((_url: unknown, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      const abort = () => reject(new DOMException("The request was aborted.", "AbortError"));
      if (init?.signal?.aborted) abort();
      else init?.signal?.addEventListener("abort", abort, { once: true });
    }));
    vi.stubGlobal("fetch", fetchMock);

    const pending = runProviderCompletion({ ...input, signal: controller.signal });
    await new Promise(resolve => setTimeout(resolve, 0));
    controller.abort();

    await expect(pending).rejects.toThrow("WORKFLOW_DEADLINE_EXCEEDED");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(mocks.prisma.providerKey.update).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "error" })
      })
    );
  });

  it("retains the budget reservation and preserves key health when a billable response cannot be recorded", async () => {
    setupProvider();
    mocks.prisma.appSettings.findUnique.mockResolvedValue({
      providerMode: "auto",
      manualIishkoSlot: 1,
      hardStopBudget: true,
      maxTaskUsd: null,
      maxDayUsd: 2,
      maxMonthUsd: null
    });
    mocks.prisma.usageEvent.create.mockRejectedValueOnce(new Error("database write failed"));
    const fetchMock = vi.fn().mockResolvedValueOnce(successfulResponse("billable response"));
    vi.stubGlobal("fetch", fetchMock);

    await expect(runProviderCompletion(input)).rejects.toThrow("usage accounting could not be persisted");
    expect(mocks.reserveBudget).toHaveBeenCalledOnce();
    expect(mocks.releaseBudgetReservation).not.toHaveBeenCalled();
    expect(mocks.prisma.providerKey.update).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "error" })
      })
    );
  });
});
