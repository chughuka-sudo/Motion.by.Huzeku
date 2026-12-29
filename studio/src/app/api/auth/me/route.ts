import { getCurrentUser } from "@/lib/security";

export async function GET() {
  const user = await getCurrentUser();
  return Response.json({ user });
}
