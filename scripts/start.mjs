// Starts the simulator the fast way: a production build, rebuilt only when the code is newer than the last build,
// served on http://localhost:3000. Falls back to the development server if the build fails.
// Usage: node scripts/start.mjs [--no-open]. Port: PORT (default 3000).
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = process.env.PORT ?? "3000";
const url = `http://localhost:${port}/home`;
const up = () => fetch(url, { signal: AbortSignal.timeout(3000) }).then((r) => r.ok, () => false);
const npm = (args) => ({ command: `npm run ${args}`, options: { cwd: root, stdio: "inherit", shell: true, env: { ...process.env, PORT: port, NEXT_TELEMETRY_DISABLED: "1" } } });

function newest(path) {
  if (!existsSync(path)) return 0;
  const s = statSync(path);
  if (!s.isDirectory()) return s.mtimeMs;
  return readdirSync(path, { withFileTypes: true }).reduce((m, e) => (e.name === "node_modules" || e.name.startsWith(".") ? m : Math.max(m, newest(join(path, e.name)))), 0);
}

function openBrowser() {
  if (process.argv.includes("--no-open")) return;
  const [cmd, args] = process.platform === "win32" ? ["cmd", ["/c", "start", "", url]] : process.platform === "darwin" ? ["open", [url]] : ["xdg-open", [url]];
  spawn(cmd, args, { stdio: "ignore", detached: true }).on("error", () => {}).unref();
}

if (await up()) {
  console.log(`The simulator is already running: ${url}`);
  console.log("To load new code, close its window (or press Ctrl+C there) and start this file again.");
  openBrowser();
  process.exit(0);
}

const buildId = join(root, "apps/web/.next/BUILD_ID");
const sources = ["apps/web/src", "apps/web/public", "apps/web/next.config.ts", "apps/web/package.json", "packages", "package-lock.json"].map((p) => newest(join(root, p)));
let script = "start";
if (!existsSync(buildId) || Math.max(...sources) > statSync(buildId).mtimeMs) {
  console.log("Preparing the simulator (first run, or the code changed). This takes a few minutes...");
  const b = npm("build");
  if (spawnSync(b.command, b.options).status !== 0) {
    console.log("The build failed, so the slower development server starts instead. The messages above say why.");
    script = "dev";
  }
}

const s = npm(script);
const server = spawn(s.command, s.options);
server.on("exit", (code) => process.exit(code ?? 0));
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => server.kill(sig));
for (let i = 0; i < 90; i++) {
  if (await up()) {
    console.log(`\nReady: ${url}\nKeep this window open. Press Ctrl+C to stop.\n`);
    openBrowser();
    break;
  }
  await new Promise((r) => setTimeout(r, 1000));
}
