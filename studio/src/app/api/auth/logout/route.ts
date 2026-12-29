import { clearSession, checkSameOrigin } from "@/lib/security";

export async function POST(request: Request) {
  if (!checkSameOrigin(request)) return Response.json({ error: "Invalid origin" }, { status: 403 });
  await clearSession();
  return Response.json({ ok: true });
}
