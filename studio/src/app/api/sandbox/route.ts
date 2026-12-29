import { spawn } from "node:child_process";
import { z } from "zod";
import { requireUser, jsonError, checkSameOrigin } from "@/lib/security";

export const runtime = "nodejs";
export const maxDuration = 20;

const schema = z.object({
  code: z.string().min(1).max(80000),
  language: z.literal("javascript"),
  confirmed: z.literal(true)
});

export async function POST(request: Request) {
  if (!checkSameOrigin(request)) return Response.json({ error: "Invalid origin" }, { status: 403 });
  try {
    await requireUser();
    const body = schema.parse(await request.json());
    if (process.env.SANDBOX_ENABLED !== "true") {
      return Response.json({ error: "Изолированный Sandbox отключён. Настройте Docker и SANDBOX_ENABLED=true." }, { status: 503 });
    }
    const image = process.env.SANDBOX_IMAGE || "motion-huzeku-sandbox:local";
    const timeoutMs = Math.max(1000, Math.min(12000, Number(process.env.SANDBOX_TIMEOUT_MS || 10000)));
    const args = [
      "run", "--rm", "-i", "--network=none",
      "--memory=256m", "--cpus=0.5", "--pids-limit=48",
      "--read-only", "--tmpfs", "/tmp:rw,nosuid,nodev,noexec,size=16m",
      "--cap-drop=ALL", "--security-opt=no-new-privileges",
      "--user=65534:65534",
      image, "node", "--input-type=commonjs"
    ];
    const result = await new Promise<{ stdout: string; stderr: string; code: number | null; timedOut: boolean }>((resolve, reject) => {
      const child = spawn("docker", args, { stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
      let stdout = "";
      let stderr = "";
      let settled = false;
      const finish = (value: { stdout: string; stderr: string; code: number | null; timedOut: boolean }) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      };
      const timer = setTimeout(() => {
        child.kill("SIGKILL");
        finish({ stdout, stderr: stderr + "\nExecution timed out.", code: null, timedOut: true });
      }, timeoutMs);
      child.stdout.on("data", chunk => { stdout = (stdout + chunk.toString()).slice(0, 100000); });
      child.stderr.on("data", chunk => { stderr = (stderr + chunk.toString()).slice(0, 100000); });
      child.on("error", error => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(error);
        }
      });
      child.on("close", code => finish({ stdout, stderr, code, timedOut: false }));
      child.stdin.end(body.code);
    }).catch(error => {
      throw new Error(`Docker sandbox unavailable: ${error instanceof Error ? error.message : "spawn failed"}`);
    });
    return Response.json({ ok: result.code === 0 && !result.timedOut, ...result, isolation: "docker / no network / read-only root / 256 MB / 0.5 CPU" });
  } catch (error) {
    return jsonError(error);
  }
}
