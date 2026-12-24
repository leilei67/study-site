import "server-only";
import { spawn } from "node:child_process";
import { homedir } from "node:os";
import path from "node:path";

const TIMEOUT_MS = 10 * 60_000;

/**
 * Runs Claude Code on this Mac, signed in with my own account, and returns its answer as JSON matching `schema`.
 * It can only read files inside `cwd` (one chat's folder): no shell, web, MCP servers, or my settings and hooks.
 */
export async function askClaude(prompt: string, schema: object, cwd: string, opts: { system?: string; effort?: string; model?: string; tools?: string } = {}): Promise<unknown> {
  const env = { ...process.env, PATH: [process.env.PATH, path.join(homedir(), ".local/bin"), "/opt/homebrew/bin", "/usr/local/bin"].join(":") };
  // Without a key Claude Code uses my subscription, not paid API credits.
  for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "CLAUDECODE"]) delete (env as NodeJS.ProcessEnv)[k];
  const args = ["-p", "--restricted", "--safe-mode", "--strict-mcp-config", "--tools", opts.tools ?? "Read", "--no-session-persistence",
    "--model", opts.model || process.env.STUDY_MODEL || "opus", "--output-format", "json", "--json-schema", JSON.stringify(schema),
    ...(opts.system ? ["--system-prompt", opts.system] : []), ...(opts.effort ? ["--effort", opts.effort] : [])];
  const { code, out, err } = await new Promise<{ code: number | null; out: string; err: string }>((resolve, reject) => {
    const child = spawn("claude", args, { cwd, env, timeout: TIMEOUT_MS });
    let out = "", err = "";
    child.stdout.on("data", (d) => { out += d; });
    child.stderr.on("data", (d) => { err += d; });
    child.on("error", (e: NodeJS.ErrnoException) => reject(e.code === "ENOENT" ? new Error("Claude Code is not installed (no `claude` command).") : e));
    child.on("close", (code) => resolve({ code, out, err }));
    child.stdin.on("error", () => {}); // it exited before reading the prompt; "close" reports why
    child.stdin.end(prompt);
  });
  let reply: { is_error?: boolean; result?: string; structured_output?: unknown };
  try {
    reply = JSON.parse(out);
  } catch {
    throw new Error(`Claude Code stopped (${code === null ? "it was interrupted or took over 10 minutes" : `exit ${code}`}). ${err.trim().slice(0, 300)}`);
  }
  if (reply.is_error || !reply.structured_output) throw new Error(reply.result?.slice(0, 300) || "Claude gave no answer.");
  return reply.structured_output;
}
