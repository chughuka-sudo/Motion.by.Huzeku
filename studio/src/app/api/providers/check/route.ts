import { z } from "zod";
import { checkProviderConnection } from "@/lib/providers";
import { requireUser, jsonError, checkSameOrigin } from "@/lib/security";

const schema = z.object({
  provider: z.enum(["IISHKO", "GROQ"]),
  slot: z.number().int().min(1).max(4).default(1)
});

export async function POST(request: Request) {
  if (!checkSameOrigin(request)) return Response.json({ error: "Invalid origin" }, { status: 403 });
  try {
    const user = await requireUser();
    const body = schema.parse(await request.json());
    const result = await checkProviderConnection(user.id, body.provider, body.provider === "GROQ" ? 1 : body.slot);
    return Response.json({ ok: true, result });
  } catch (error) {
    return jsonError(error);
  }
}
