// Runs study-suite. When someone presses Update in it, closes it, updates this folder and opens it again.
// `npm run dev`, "Start study site.command" and "Start study site.cmd" start this. What comes after `npm run dev --` goes to next dev.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url)), wanted = path.join(root, ".data", "update-wanted"); // src/lib/updates.ts makes this file
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
let running, closing = false;
const run = (...args) => {
  running = spawn(process.execPath, args, { cwd: root, stdio: "inherit", env: { ...process.env, STUDY_STARTER: "1" } });
  return new Promise((done) => running.on("exit", (code) => done(code ?? 1)));
};
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => { closing = true; running?.kill(signal); });

rmSync(wanted, { force: true });
for (;;) {
  const site = run("node_modules/next/dist/bin/next", "dev", "-H", "127.0.0.1", "-p", "3100", ...process.argv.slice(2));
  let code;
  site.then((c) => { code = c; });
  while (code === undefined && !existsSync(wanted)) await sleep(500);
  if (closing || code !== undefined) process.exit(await site);
  await sleep(1000); // so that the page hears that its button worked
  // On Windows a signal only ends the first process, and the server it started would keep the port and the database.
  if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(running.pid), "/T", "/F"]);
  else running.kill("SIGTERM");
  await site;
  rmSync(wanted, { force: true });
  if (closing) process.exit(0);
  await run("scripts/update.mjs", "--closed");
  if (closing) process.exit(0);
}
