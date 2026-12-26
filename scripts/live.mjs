// Always-on simulator: keeps the last working version on http://localhost:3000 (this computer only).
//   - Restarts the server if it stops or stops answering.
//   - When the code changes, builds the new version beside the running one, tries it on a spare port, and switches only if it
//     works. A broken edit never takes the simulator down: the version before it stays up until the code changes again.
//   - Waits its turn if another copy (run-windows.bat, npm run dev) already uses the port.
// Usage: node scripts/live.mjs [--detach | --stop | --status]. Windows: always-on.bat and always-on-stop.bat.
// Log: .live/live.log. Port: PORT (default 3000).
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer, connect } from "node:net";
import { constants, setPriority } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const web = join(root, "apps/web");
const next = join(root, "node_modules/next/dist/bin/next");
const dir = join(root, ".live");
const logFile = join(dir, "live.log");
const stopFile = join(dir, "stop");
const port = Number(process.env.PORT ?? 3000);
const sparePort = Number(process.env.PAPERBID_LIVE_SPARE_PORT ?? port + 90);
/** Held while running, so a second copy knows to leave. It only says "live" and closes. */
const lockPort = Number(process.env.PAPERBID_LIVE_LOCK_PORT ?? port + 91);
const every = Number(process.env.PAPERBID_LIVE_CHECK_MS ?? 5000);
/** Code must be left alone this long before it's built, so a half-finished edit isn't. */
const quiet = Number(process.env.PAPERBID_LIVE_QUIET_MS ?? 90_000);
const SLOTS = [".next-live-a", ".next-live-b"];

mkdirSync(dir, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const url = (p) => `http://localhost:${p}/home`;
const up = (p, ms = 8000) => fetch(url(p), { signal: AbortSignal.timeout(ms) }).then((r) => r.ok, () => false);
const running = () =>
  new Promise((r) => {
    const s = connect(lockPort, "127.0.0.1", () => (s.destroy(), r(true)));
    s.on("error", () => r(false));
  });
function log(text) {
  try {
    if (existsSync(logFile) && statSync(logFile).size > 1_000_000) renameSync(logFile, logFile + ".old");
    appendFileSync(logFile, `${new Date().toISOString()} ${text}\n`);
  } catch {
    // A locked log file must not stop the simulator.
  }
  if (process.stdout.isTTY) console.log(text);
}

if (process.argv.includes("--status")) {
  console.log(`Always-on: ${(await running()) ? "on" : "off"}. Simulator: ${(await up(port)) ? "answering at " + url(port) : "not answering"}.`);
  process.exit(0);
}
if (process.argv.includes("--stop")) {
  if (!(await running())) console.log("Always-on is not running.");
  else {
    writeFileSync(stopFile, "");
    for (let i = 0; i < 60 && (await running()); i++) await wait(500);
    console.log((await running()) ? "It did not stop. See .live/live.log." : "Stopped.");
  }
  process.exit(0);
}
if (process.argv.includes("--detach")) {
  if (await running()) console.log("Always-on is already running.");
  else spawn(process.execPath, [fileURLToPath(import.meta.url)], { cwd: root, detached: true, windowsHide: true, stdio: "ignore" }).unref();
  process.exit(0);
}

const lock = createServer((s) => (s.on("error", () => {}), s.end("live")));
await new Promise((ok) => {
  lock.once("error", () => {
    log("Another always-on copy is running; this one leaves.");
    process.exit(0);
  });
  lock.listen(lockPort, "127.0.0.1", ok);
});
rmSync(stopFile, { force: true });

/** Newest change under the code that a build reads. */
function newest(path) {
  const s = statSync(path, { throwIfNoEntry: false });
  if (!s) return 0;
  if (!s.isDirectory()) return s.mtimeMs;
  return readdirSync(path, { withFileTypes: true }).reduce((m, e) => (e.name === "node_modules" || e.name.startsWith(".") ? m : Math.max(m, newest(join(path, e.name)))), 0);
}
const code = () => Math.max(...["apps/web/src", "apps/web/public", "apps/web/next.config.ts", "apps/web/package.json", "packages", "package-lock.json"].map((p) => newest(join(root, p))));
/** The stamp is written only after a version has built and answered; no stamp = not usable. */
const stamp = (slot) => {
  try {
    const s = JSON.parse(readFileSync(join(web, slot, "live.json"), "utf8"));
    return typeof s.code === "number" && existsSync(join(web, slot, "BUILD_ID")) ? s.code : 0;
  } catch {
    return 0;
  }
};
const best = () => SLOTS.filter((s) => stamp(s) > 0).sort((a, b) => stamp(b) - stamp(a))[0] ?? null;

function run(args, slot) {
  const p = spawn(process.execPath, [next, ...args], { cwd: web, windowsHide: true, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, PAPERBID_DIST_DIR: slot, NEXT_TELEMETRY_DISABLED: "1" } });
  p.on("error", (e) => log(`Could not start Next.js: ${e.message}`));
  let tail = "";
  for (const s of [p.stdout, p.stderr]) s.on("data", (d) => (tail = (tail + d).slice(-4000)));
  return { p, tail: () => tail };
}
const serve = (slot, on) => run(["start", "-H", "127.0.0.1", "-p", String(on)], slot);
const ended = (p) => p.exitCode !== null || p.signalCode !== null || p.pid === undefined;
async function kill(p) {
  if (ended(p)) return;
  p.kill();
  for (let i = 0; i < 20 && !ended(p); i++) await wait(250);
  if (!ended(p)) p.kill("SIGKILL");
}
async function answers(p, on, seconds) {
  for (let i = 0; i < seconds && !ended(p); i++) {
    if (await up(on, 5000)) return true;
    await wait(1000);
  }
  return false;
}

let server = null; // { p, tail, slot }
let builder = null;
let stopping = false;
let failedCode = 0;

async function build() {
  const from = code();
  if (from === failedCode) return;
  const slot = SLOTS.find((s) => s !== (server?.slot ?? best())) ?? SLOTS[0];
  log(`Building the new version (${slot})...`);
  rmSync(join(web, slot, "live.json"), { force: true });
  const b = (builder = run(["build"], slot));
  try {
    setPriority(b.p.pid, constants.priority.PRIORITY_BELOW_NORMAL);
  } catch {
    // Priority is a courtesy to the rest of the computer.
  }
  const exit = await new Promise((r) => (b.p.on("exit", r), b.p.on("error", () => r(1))));
  builder = null;
  if (stopping) return;
  const reject = (why, tail) => {
    failedCode = from;
    log(`${why} The version before it stays up. Details:\n${tail}`);
  };
  if (exit !== 0) return reject("The new code doesn't build.", b.tail());
  const t = serve(slot, sparePort);
  const ok = await answers(t.p, sparePort, 60);
  await kill(t.p);
  if (stopping) return;
  if (!ok) return reject("The new version builds but doesn't answer.", t.tail());
  writeFileSync(join(web, slot, "live.json"), JSON.stringify({ code: from, built: new Date().toISOString() }));
  log("The new version works.");
}

let crashes = 0;
let waiting = false;
async function keepServing() {
  const slot = best();
  if (!slot) return;
  if (server && !ended(server.p)) {
    if (server.slot === slot) return;
    log("Switching to the new version.");
    await kill(server.p);
    server = null;
  } else if (server) {
    log(`The server stopped (${server.p.exitCode ?? server.p.signalCode}); starting it again. ${server.tail().slice(-600)}`);
    server = null;
    await wait(Math.min(60_000, 1000 * 2 ** Math.min(6, crashes++)));
  }
  if (await up(port, 3000)) {
    if (!waiting) log(`Another copy already answers on port ${port}. Waiting for it to close.`);
    waiting = true;
    return;
  }
  waiting = false;
  const s = serve(slot, port);
  if (await answers(s.p, port, 90)) {
    server = { ...s, slot };
    log(`Ready: ${url(port)}`);
  } else {
    await kill(s.p);
    log(`The server didn't start; trying again. ${s.tail().slice(-600)}`);
    await wait(Math.min(60_000, 1000 * 2 ** Math.min(6, crashes++)));
  }
}

async function stop(why) {
  if (stopping) return;
  stopping = true;
  log(`Stopping (${why}).`);
  if (builder) await kill(builder.p);
  if (server) await kill(server.p);
  rmSync(stopFile, { force: true });
  process.exit(0);
}
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => void stop(sig));
process.on("uncaughtException", (e) => log(`Unexpected error, carrying on: ${e.stack ?? e}`));
process.on("unhandledRejection", (e) => log(`Unexpected error, carrying on: ${e}`));

log(`Always-on started (Node ${process.versions.node}).`);
setInterval(() => existsSync(stopFile) && void stop("asked to"), 500);

// Two loops, so a build (minutes) never delays bringing the server back.
void (async () => {
  let misses = 0;
  let good = 0;
  while (!stopping) {
    await keepServing().catch((e) => log(`Serving: ${e}`));
    if (server && !ended(server.p)) {
      misses = (await up(port, 15_000)) ? 0 : misses + 1;
      if (!misses && ++good > 60) crashes = 0;
      if (misses) good = 0;
      if (misses >= 4 && !stopping) {
        log("The server stopped answering; restarting it.");
        await kill(server.p);
        misses = 0;
      }
    }
    await wait(every);
  }
})();
while (!stopping) {
  try {
    const now = code();
    const have = best();
    // The first version is built at once; later ones after the code has been quiet for a while.
    if (!have || (now > stamp(have) && Date.now() - now > quiet)) await build();
  } catch (e) {
    log(`Checking the code: ${e}`);
  }
  await wait(every * 3);
}
