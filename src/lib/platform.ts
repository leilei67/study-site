import { execFile, spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";

// Everything that differs between macOS and Windows.
export const WINDOWS = process.platform === "win32";
export const FILE_MANAGER = WINDOWS ? "File Explorer" : "Finder";
const windowsDir = () => process.env.SystemRoot || "C:\\Windows";
const run = promisify(execFile);

/** Opens a folder, or with `select` the folder a file is in with the file selected. */
export function showInFileManager(target: string, select = false) {
  const full = path.resolve(target);
  // Explorer reads its own command line: only the path may be quoted, not "/select," with it. No Windows path contains a quote.
  const child = WINDOWS ? spawn(path.join(windowsDir(), "explorer.exe"), [`${select ? "/select," : ""}"${full}"`], { windowsVerbatimArguments: true, stdio: "ignore" })
    : spawn("open", select ? ["-R", full] : [full], { stdio: "ignore" });
  child.on("error", (e) => console.error(`${FILE_MANAGER} did not open:`, e));
}

type Command = { file: string; args: string[] };
/**
 * How to start Claude Code. Windows cannot start npm's `claude.cmd` without a shell, which would garble the prompt's
 * quotes, so this finds the program behind it. Null if it is not installed.
 */
export function windowsClaude(env: NodeJS.ProcessEnv, home: string, exists: (file: string) => boolean = existsSync): Command | null {
  const p = path.win32, dirs = (env.PATH ?? env.Path ?? "").split(";").map((d) => d.trim().replace(/^"(.*)"$/, "$1")).filter(Boolean);
  for (const dir of [...dirs, p.join(home, ".local", "bin"), p.join(env.APPDATA || p.join(home, "AppData", "Roaming"), "npm")]) {
    const exe = p.join(dir, "claude.exe"), pkg = p.join(dir, "node_modules", "@anthropic-ai", "claude-code");
    if (exists(exe)) return { file: exe, args: [] };
    if (!exists(p.join(dir, "claude.cmd"))) continue;
    if (exists(p.join(pkg, "bin", "claude.exe"))) return { file: p.join(pkg, "bin", "claude.exe"), args: [] };
    if (exists(p.join(pkg, "cli.js"))) return { file: process.execPath, args: [p.join(pkg, "cli.js")] };
  }
  return null;
}
export const claudeCommand = (): Command | null => (WINDOWS ? windowsClaude(process.env, homedir()) : { file: "claude", args: [] });

/**
 * The environment for the programs this site runs. On a Mac, apps opened from the Dock do not get the folders a terminal has.
 * On Windows, winget puts programs in a folder that a site started earlier does not know yet. There the variable is usually called "Path".
 */
export function toolEnv(env: NodeJS.ProcessEnv = process.env, home = homedir(), windows = WINDOWS): NodeJS.ProcessEnv {
  const key = windows ? Object.keys(env).find((k) => k.toUpperCase() === "PATH") ?? "Path" : "PATH";
  const more = windows ? [path.win32.join(env.LOCALAPPDATA || path.win32.join(home, "AppData", "Local"), "Microsoft", "WinGet", "Links")]
    : [path.posix.join(home, ".local/bin"), "/opt/homebrew/bin", "/usr/local/bin"];
  return { ...env, [key]: [env[key], ...more].filter(Boolean).join(windows ? ";" : ":") };
}

/** A folder with nothing in it, for programs that must not read any file. macOS has one. */
export function emptyFolder(): string {
  if (!WINDOWS) return "/var/empty";
  const dir = path.join(tmpdir(), "study-site-empty");
  mkdirSync(dir, { recursive: true });
  return dir;
}
/** Where a command can write what nobody needs. */
export const NO_FILE = WINDOWS ? "NUL" : "/dev/null";
export const INSTALL_TYPST = WINDOWS ? "winget install --id Typst.Typst" : "brew install typst";

// Windows has no `unzip`, but its own tar reads zip files. The full path avoids the tar of Git, which does not.
const tar = () => path.join(windowsDir(), "System32", "tar.exe");
export async function zipNames(zip: string): Promise<string[]> {
  const { stdout } = await (WINDOWS ? run(tar(), ["-tf", zip], { maxBuffer: 1e8 }) : run("unzip", ["-Z1", zip], { maxBuffer: 1e8 }));
  return stdout.split(/\r?\n/).filter(Boolean);
}
export async function zipText(zip: string, name: string): Promise<string> {
  const opts = { maxBuffer: 1e9, encoding: "utf8" as const };
  return (await (WINDOWS ? run(tar(), ["-xOf", zip, name], opts) : run("unzip", ["-p", zip, name], opts))).stdout;
}

/** Anki's data folder, with one folder per profile. */
export const ankiRoot = () => (WINDOWS ? path.join(process.env.APPDATA || path.join(homedir(), "AppData", "Roaming"), "Anki2")
  : path.join(homedir(), "Library", "Application Support", "Anki2"));

/** What to paste in a terminal (PowerShell on Windows) to continue a Claude Code chat. */
export function resumeCommand(cwd: string, id: string, windows = WINDOWS): string {
  return windows ? `Set-Location -LiteralPath '${cwd.replace(/'/g, "''")}'; claude --resume ${id}`
    : `cd '${cwd.replace(/'/g, "'\\''")}' && claude --resume ${id}`;
}

/** A title as a file or folder name that both systems accept. */
export function safeName(s: string): string {
  const name = s.replace(/[/\\:*?"<>|\x00-\x1f]/g, "-").replace(/^\.+/, "").trim().replace(/[. ]+$/, "") || "untitled";
  return /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name) ? `_${name}` : name;
}
