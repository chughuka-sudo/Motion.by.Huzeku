import { NextRequest } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { createSession, checkSameOrigin, consumeRateLimit } from "@/lib/security";

const schema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(200)
});

export async function POST(request: NextRequest) {
  if (!checkSameOrigin(request)) return Response.json({ error: "Invalid origin" }, { status: 403 });
  try {
    const body = schema.parse(await request.json());
    await consumeRateLimit(body.email.toLowerCase(), "login", 8, 60_000);
    const user = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
    const ok = user ? await bcrypt.compare(body.password, user.passwordHash) : false;
    if (!user || !ok) return Response.json({ error: "Неверный email или пароль" }, { status: 401 });
    await createSession(user.id);
    return Response.json({ user: { id: user.id, email: user.email, role: user.role } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Login failed";
    return Response.json({ error: message }, { status: 400 });
  }
}
