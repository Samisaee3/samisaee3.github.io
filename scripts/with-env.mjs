// Runs a command with extra environment variables on every OS: `VAR=value command` doesn't work in Windows' cmd.exe.
// Usage: node scripts/with-env.mjs NAME=value [NAME=value ...] -- npm run build
import { spawn } from "node:child_process";

const args = process.argv.slice(2);
const cut = args.indexOf("--");
const pairs = cut < 0 ? [] : args.slice(0, cut);
const command = args.slice(cut + 1);
if (cut < 0 || !command.length || !pairs.every((p) => /^[A-Z_][A-Z0-9_]*=/.test(p))) {
  console.error("Usage: node scripts/with-env.mjs NAME=value [...] -- command [args]");
  process.exit(2);
}
const env = { ...process.env, ...Object.fromEntries(pairs.map((p) => [p.slice(0, p.indexOf("=")), p.slice(p.indexOf("=") + 1)])) };
// The commands come from package.json, never from user input. A shell is needed to start npm.cmd on Windows.
const child = spawn(command.join(" "), { stdio: "inherit", shell: true, env });
child.on("exit", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => child.kill(s));
