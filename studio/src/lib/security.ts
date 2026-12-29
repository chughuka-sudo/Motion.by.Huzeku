import { createHash, createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { prisma } from "@/lib/db";

const SESSION_COOKIE = "huzeku_studio_session";

function authSecret() {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) throw new Error("AUTH_SECRET must contain at least 32 characters");
  return new TextEncoder().encode(value);
}

function encryptionKey() {
  const value = process.env.API_KEY_ENCRYPTION_KEY;
  if (!value) throw new Error("API_KEY_ENCRYPTION_KEY is required to store provider keys");
  if (/^[a-f0-9]{64}$/i.test(value)) return Buffer.from(value, "hex");
  const decoded = Buffer.from(value, "base64");
  if (decoded.length === 32) return decoded;
  throw new Error("API_KEY_ENCRYPTION_KEY must be 32 bytes encoded as base64 or 64 hex characters");
}

export function encryptSecret(plain: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv, tag, encrypted].map(part => part.toString("base64")).join(".");
}

export function decryptSecret(value: string) {
  const [iv, tag, encrypted] = value.split(".").map(part => Buffer.from(part, "base64"));
  if (!iv || !tag || !encrypted) throw new Error("Stored provider credential is invalid");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}

export function maskSecret(value: string) {
  if (value.length <= 8) return "••••••••";
  return `${value.slice(0, 3)}••••••••${value.slice(-4)}`;
}

export function hashIdentifier(value: string) {
  return createHash("sha256").update(value).digest("hex").slice(0, 12);
}

export async function createSession(userId: string) {
  const token = await new SignJWT({ sub: userId, typ: "studio-session" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(authSecret());
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 60 * 60 * 24 * 7
  });
}

export async function clearSession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function getCurrentUser() {
  try {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, authSecret());
    if (typeof payload.sub !== "string") return null;
    return await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, role: true }
    });
  } catch {
    return null;
  }
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new Error("UNAUTHENTICATED");
  return user;
}

export function jsonError(error: unknown) {
  const message = error instanceof Error ? error.message : "Unexpected server error";
  if (message === "UNAUTHENTICATED") return Response.json({ error: "Authentication required" }, { status: 401 });
  if (message === "RATE_LIMITED") return Response.json({ error: "Слишком много запросов. Попробуйте позже." }, { status: 429 });
  const safe = message.length > 500 ? message.slice(0, 500) : message;
  return Response.json({ error: safe }, { status: 500 });
}

export function checkSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host;
    const requestHost = new URL(request.url).host;
    return originHost === requestHost;
  } catch {
    return false;
  }
}

export async function consumeRateLimit(identity: string, route: string, limit: number, windowMs: number) {
  const now = Date.now();
  const bucket = Math.floor(now / windowMs);
  const windowStart = new Date(bucket * windowMs);
  const expiresAt = new Date((bucket + 1) * windowMs);
  const key = createHash("sha256").update(identity + ":" + route + ":" + bucket).digest("hex");
  const record = await prisma.rateLimit.upsert({
    where: { key },
    create: { key, count: 1, windowStart, expiresAt },
    update: { count: { increment: 1 } }
  });
  if (record.count > limit) throw new Error("RATE_LIMITED");
  if (bucket % 97 === 0) {
    await prisma.rateLimit.deleteMany({ where: { expiresAt: { lt: new Date(now - 86_400_000) } } }).catch(() => undefined);
  }
  return { remaining: Math.max(0, limit - record.count), resetAt: expiresAt.toISOString() };
}
