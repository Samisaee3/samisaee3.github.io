// Serves apps/web-static/out the way GitHub Pages does (/foo -> foo.html, 404.html for the rest). For tests and previews.
//   node scripts/serve-static.mjs [port]
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const out = join(dirname(fileURLToPath(import.meta.url)), "../apps/web-static/out");
const port = Number(process.argv[2] ?? 4173);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".txt": "text/plain; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".json": "application/json", ".webmanifest": "application/manifest+json", ".xml": "application/xml" };
const file = (p) => existsSync(p) && statSync(p).isFile();
createServer((req, res) => {
  let path = "/";
  try {
    path = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
  } catch {}
  const at = normalize(join(out, path));
  if (at !== normalize(out) && !at.startsWith(normalize(out) + sep) && at !== normalize(out + sep)) return void res.writeHead(403).end();
  const found = path.endsWith("/") ? join(at, "index.html") : [at, `${at}.html`].find(file);
  const ok = found && file(found);
  const f = ok ? found : join(out, "404.html");
  res.writeHead(ok ? 200 : 404, { "content-type": TYPES[extname(f)] ?? "application/octet-stream" }).end(readFileSync(f));
}).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}`));
