import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { prisma } from "./db";
import { hasBudgetCapacity, reserveBudget, releaseBudgetReservation } from "./budgets";

describe("hasBudgetCapacity", () => {
  it("allows a request exactly at the hard-stop limit", () => {
    expect(hasBudgetCapacity(0.3, 0.2, 0.5, 1)).toBe(true);
  });

  it("includes active reservations when checking available budget", () => {
    expect(hasBudgetCapacity(0.2, 0.6, 0.3, 1)).toBe(false);
  });

  it("rejects non-finite and negative ledger values", () => {
    expect(hasBudgetCapacity(Number.NaN, 0, 0.1, 1)).toBe(false);
    expect(hasBudgetCapacity(0, -0.1, 0.1, 1)).toBe(false);
  });
});

const databaseDescribe = process.env.RUN_DB_INTEGRATION_TESTS === "true" ? describe : describe.skip;

databaseDescribe("serializable budget reservations", () => {
  it("does not allow two concurrent requests to reserve beyond one bucket limit", async () => {
    const email = `budget-reservation-${randomUUID()}@example.invalid`;
    const user = await prisma.user.create({
      data: { email, passwordHash: "test-only-password-hash" }
    });
    const bucketKey = "concurrency-test";
    const limit = [{
      scope: "day" as const,
      bucketKey,
      limitUsd: 1,
      usageWhere: { startedAt: { gte: new Date("2020-01-01T00:00:00.000Z") } }
    }];

    try {
      const results = await Promise.allSettled([
        reserveBudget(user.id, 0.65, limit),
        reserveBudget(user.id, 0.65, limit)
      ]);
      const fulfilled = results.filter(result => result.status === "fulfilled");
      const rejected = results.filter(result => result.status === "rejected");

      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      if (rejected[0]?.status === "rejected") {
        expect((rejected[0].reason as Error).message).toContain("Budget limit reached (day)");
      }
      const active = await prisma.budgetReservation.aggregate({
        where: { userId: user.id, scope: "day", bucketKey, expiresAt: { gt: new Date() } },
        _sum: { amountUsd: true }
      });
      expect(active._sum.amountUsd).toBeCloseTo(0.65);
    } finally {
      const reservations = await prisma.budgetReservation.findMany({
        where: { userId: user.id, scope: "day", bucketKey },
        select: { requestId: true }
      });
      await Promise.all(reservations.map(item => releaseBudgetReservation(user.id, item.requestId)));
      await prisma.user.delete({ where: { id: user.id } });
    }
  });
});
