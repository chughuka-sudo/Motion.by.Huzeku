import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

export type BudgetLimit = {
  scope: "task" | "day" | "month";
  bucketKey: string;
  limitUsd: number;
  usageWhere: Prisma.UsageEventWhereInput;
};

const RESERVATION_TTL_MS = 60 * 60 * 1_000;
const MAX_TRANSACTION_ATTEMPTS = 3;

export function hasBudgetCapacity(
  spentUsd: number,
  reservedUsd: number,
  requestedUsd: number,
  limitUsd: number
): boolean {
  const values = [spentUsd, reservedUsd, requestedUsd, limitUsd];
  if (values.some(value => !Number.isFinite(value) || value < 0)) return false;
  const total = Math.round((spentUsd + reservedUsd + requestedUsd) * 1e12) / 1e12;
  return total <= limitUsd;
}

function isRetryableTransactionError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: unknown; message?: unknown };
  return candidate.code === "P2034"
    || candidate.code === "P1008"
    || (typeof candidate.message === "string" && /database is locked|SQLITE_BUSY/i.test(candidate.message));
}

export async function reserveBudget(
  userId: string,
  amountUsd: number,
  limits: BudgetLimit[]
): Promise<string | null> {
  if (!limits.length) return null;
  if (!Number.isFinite(amountUsd) || amountUsd < 0) {
    throw new Error("Budget protection blocked a request with an invalid reservation amount.");
  }

  const requestId = randomUUID();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + RESERVATION_TTL_MS);

  for (let attempt = 0; attempt < MAX_TRANSACTION_ATTEMPTS; attempt++) {
    try {
      await prisma.$transaction(async tx => {
        await tx.budgetReservation.deleteMany({
          where: { userId, expiresAt: { lte: now } }
        });

        for (const limit of limits) {
          const usage = await tx.usageEvent.aggregate({
            where: { userId, ...limit.usageWhere },
            _sum: { costTotalUsd: true }
          });
          const activeReservations = await tx.budgetReservation.aggregate({
            where: {
              userId,
              scope: limit.scope,
              bucketKey: limit.bucketKey,
              expiresAt: { gt: now }
            },
            _sum: { amountUsd: true }
          });
          const spentUsd = usage._sum.costTotalUsd ?? 0;
          const reservedUsd = activeReservations._sum.amountUsd ?? 0;
          if (!hasBudgetCapacity(spentUsd, reservedUsd, amountUsd, limit.limitUsd)) {
            throw new Error(`Budget limit reached (${limit.scope}). Further paid requests are blocked.`);
          }
        }

        await tx.budgetReservation.createMany({
          data: limits.map(limit => ({
            requestId,
            userId,
            scope: limit.scope,
            bucketKey: limit.bucketKey,
            amountUsd,
            expiresAt
          }))
        });
      }, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 5_000,
        timeout: 10_000
      });
      return requestId;
    } catch (error) {
      if (!isRetryableTransactionError(error) || attempt === MAX_TRANSACTION_ATTEMPTS - 1) {
        throw error;
      }
      await new Promise(resolve => setTimeout(resolve, 40 * (attempt + 1)));
    }
  }

  throw new Error("Unable to reserve budget after concurrent transaction retries.");
}

export async function releaseBudgetReservation(userId: string, requestId: string): Promise<void> {
  await prisma.budgetReservation.deleteMany({ where: { userId, requestId } });
}
