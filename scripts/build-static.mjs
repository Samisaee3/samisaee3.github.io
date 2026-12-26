// Builds the public site as plain files (apps/web-static/out), so any static host can serve it: nothing runs on a server,
// so there is nothing to crash or restart. The simulator already runs entirely in the visitor's browser.
//   node scripts/build-static.mjs [--url https://example.com] [--skip-build]
//
// The app itself keeps its server features (nonce CSP, local API). This copies it, swaps the few server-only files, exports,
// then finishes the export:
//   - pages with an id in the address (a catalog, a report) are exported once with "_" in its place. Addresses with real
//     ids are mapped to that page: in-app navigation by a small fetch wrapper, first visits by 404.html;
//   - every page gets a Content Security Policy listing the hashes of its own inline scripts.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const web = join(root, "apps/web");
const site = join(root, "apps/web-static");
const out = join(site, "out");
const arg = (n) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : undefined);
const url = (arg("--url") ?? process.env.SITE_URL ?? "http://localhost:4173").replace(/\/$/, "");

const APP = join(site, "src/app");
const SIM = join(APP, "(sim)");

if (!process.argv.includes("--skip-build")) {
  rmSync(site, { recursive: true, force: true });
  mkdirSync(site);
  for (const f of ["src", "public", "package.json", "tsconfig.json", "next-env.d.ts"]) if (existsSync(join(web, f))) cpSync(join(web, f), join(site, f), { recursive: true, filter: (x) => !/\.test\.tsx?$/.test(x) });
  if (existsSync(join(web, "node_modules"))) symlinkSync(join(web, "node_modules"), join(site, "node_modules"), "junction");

  // apps/* are npm workspaces, and two can't share a name.
  // The copy is generated, so it has no tests of its own: `npm test` checks the source.
  const pkg = JSON.parse(readFileSync(join(site, "package.json"), "utf8"));
  delete pkg.scripts?.test;
  writeFileSync(join(site, "package.json"), JSON.stringify({ ...pkg, name: "@paperbid/web-static" }, null, 2));

  // Server-only files.
  rmSync(join(APP, "api"), { recursive: true, force: true });
  for (const f of ["src/proxy.ts", "src/instrumentation.ts"]) rmSync(join(site, f));
  writeFileSync(
    join(site, "next.config.ts"),
    `import type { NextConfig } from "next";
const config: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  transpilePackages: ["@paperbid/engine", "@paperbid/store"],
  typescript: { ignoreBuildErrors: true },
  turbopack: {
    root: ${JSON.stringify(root)},
    resolveAlias: { zod: { browser: "./src/lib/security/zod-browser.ts" } },
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};
export default config;
`,
  );

  const edit = (file, ...pairs) => {
    let s = readFileSync(file, "utf8");
    for (const [a, b] of pairs) {
      if (!s.includes(a)) throw new Error(`${relative(site, file)}: expected "${a}". Update scripts/build-static.mjs.`);
      s = s.replaceAll(a, b);
    }
    writeFileSync(file, s);
  };
  edit(
    join(APP, "layout.tsx"),
    ['import { headers } from "next/headers";\n', ""],
    ["const nonce = (await headers()).get(\"x-nonce\") ?? undefined;", "const nonce = undefined;"],
    ["async function Document", "function Document"],
    ["    <Suspense>\n      <Document>{children}</Document>\n    </Suspense>", "    <Document>{children}</Document>"],
    ['import { Suspense } from "react";\n', ""],
  );

  // Server redirects become client ones.
  const redirect = (dir, target) =>
    writeFileSync(
      join(SIM, dir, "page.tsx"),
      `"use client";
import { Suspense, useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
function Go() {
  const router = useRouter();
  const path = usePathname();
  const act = useSearchParams().get("act");
  useEffect(() => router.replace(${target} + (act ? "?act=" + encodeURIComponent(act) : "")), [router, path, act]);
  return null;
}
export default function Page() {
  return <Suspense><Go /></Suspense>;
}
`,
    );
  redirect("google", '"/google/aw/overview"');
  redirect("meta", '"/meta/adsmanager/manage/campaigns"');
  redirect("meta/billing", '"/meta/billing_hub/payment_activity"');
  redirect("meta/billing_hub", '"/meta/billing_hub/payment_activity"');
  redirect("meta/business_settings", '"/meta/business_settings/info"');
  for (const [dir, tab] of [["meta/events_manager/datasets/[datasetId]", "overview"], ["meta/commerce/catalogs/[catalogId]", "items"]]) {
    redirect(dir, `path + "/${tab}"`);
    // A page can't be a client component and list its params: move the component out.
    const page = readFileSync(join(SIM, dir, "page.tsx"), "utf8");
    writeFileSync(join(SIM, dir, "go.tsx"), page);
    writeFileSync(join(SIM, dir, "page.tsx"), `import Go from "./go";\nexport default function Page() {\n  return <Go />;\n}\n`);
  }

  // Which addresses to export for pages with a parameter.
  const { SCENARIOS } = await import(new URL("../packages/engine/src/index.ts", import.meta.url));
  const sections = [...readFileSync(join(web, "src/components/meta/create/tools/business-settings.tsx"), "utf8").matchAll(/\{ id: "([a-z_]+)", label: "[^"]+", icon:/g)].map((m) => m[1]);
  if (sections.length < 5) throw new Error("Business settings sections not found. Update scripts/build-static.mjs.");
  const params = (dir, list) => {
    const f = join(SIM, dir, "page.tsx");
    writeFileSync(f, `${readFileSync(f, "utf8")}\nexport const dynamicParams = false;\nexport function generateStaticParams() {\n  return ${JSON.stringify(list)};\n}\n`);
  };
  const tabs = (file) => {
    const m = /const [A-Z_]*TABS[^=]*= \[([\s\S]*?)\](?: as const)?;/.exec(readFileSync(join(web, file), "utf8"));
    const ids = m ? [...m[1].matchAll(/(?:id: |value: |\[)"([a-z_]+)"/g)].map((x) => x[1]) : [];
    if (!ids.length) throw new Error(`No tabs found in ${file}. Update scripts/build-static.mjs.`);
    return ids;
  };
  const T = "src/components/meta/create/tools/";
  params("meta/billing_hub/[tab]", ["payment_activity", "payment_methods", "settings"].map((tab) => ({ tab })));
  params("meta/business_settings/[section]", sections.map((section) => ({ section })));
  params("meta/instant_forms/[formId]", [{ formId: "_" }]);
  params("meta/adsmanager/reporting/[reportId]", [{ reportId: "_" }]);
  params("meta/experiments/[experimentId]", [{ experimentId: "_" }]);
  params("meta/events_manager/datasets/[datasetId]", [{ datasetId: "_" }]);
  params("meta/events_manager/datasets/[datasetId]/[tab]", tabs(`${T}events-manager.tsx`).map((tab) => ({ datasetId: "_", tab })));
  params("meta/commerce/catalogs/[catalogId]", [{ catalogId: "_" }]);
  params("meta/commerce/catalogs/[catalogId]/[tab]", tabs(`${T}commerce.tsx`).map((tab) => ({ catalogId: "_", tab })));
  params("learn/[scenarioId]", SCENARIOS.map((s) => ({ scenarioId: s.id })));
  params("learn/[scenarioId]/report", SCENARIOS.map((s) => ({ scenarioId: s.id })));

  // The id comes from the address bar, not from the exported "_" page.
  writeFileSync(
    join(site, "src/lib/static-params.ts"),
    `import { usePathname } from "next/navigation";
const ROUTES = ${JSON.stringify([
      "/meta/instant_forms/[formId]", "/meta/adsmanager/reporting/[reportId]", "/meta/experiments/[experimentId]", "/meta/billing_hub/[tab]", "/meta/business_settings/[section]",
      "/meta/events_manager/datasets/[datasetId]/[tab]", "/meta/commerce/catalogs/[catalogId]/[tab]", "/learn/[scenarioId]/report", "/learn/[scenarioId]",
    ])}.map((r) => r.split("/"));
export function useParams<T>(): T {
  const at = usePathname().replace(/\\/$/, "").split("/");
  for (const r of ROUTES) {
    if (r.length !== at.length || !r.every((s, i) => s.startsWith("[") || s === at[i])) continue;
    return Object.fromEntries(r.flatMap((s, i) => (s.startsWith("[") ? [[s.slice(1, -1), decodeURIComponent(at[i]!)]] : []))) as T;
  }
  return {} as T;
}
`,
  );
  const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
  for (const f of walk(join(site, "src")).filter((f) => f.endsWith(".tsx"))) {
    const s = readFileSync(f, "utf8");
    const m = /import \{([^}]*\buseParams\b[^}]*)\} from "next\/navigation";/.exec(s);
    if (!m) continue;
    const rest = m[1].split(",").map((x) => x.trim()).filter((x) => x && x !== "useParams");
    writeFileSync(f, s.replace(m[0], `${rest.length ? `import { ${rest.join(", ")} } from "next/navigation";\n` : ""}import { useParams } from "@/lib/static-params";`));
  }
  writeFileSync(
    join(site, "src/components/meta/manage/report-route.tsx"),
    `"use client";
import { useParams } from "@/lib/static-params";
import { ReportEditor } from "./reporting";
export function ReportEditorRoute() {
  return <ReportEditor reportId={useParams<{ reportId: string }>().reportId} />;
}
`,
  );
  edit(join(SIM, "meta/adsmanager/reporting/[reportId]/page.tsx"), ["({ params }: { params: Promise<{ reportId: string }> })", "()"], [" params={params}", ""]);

  const r = spawnSync(process.execPath, [join(root, "node_modules/next/dist/bin/next"), "build"], { cwd: site, stdio: "inherit", env: { ...process.env, NEXT_PUBLIC_SITE_URL: url, NEXT_PUBLIC_STATIC_SITE: "1", NEXT_TELEMETRY_DISABLED: "1" } });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

// ---- finish the export ----
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
// Matches the address of an id page and rewrites its id to "_".
const MAP = String.raw`(function(p){return p.replace(/^(\/meta\/(?:instant_forms|adsmanager\/reporting|experiments|events_manager\/datasets|commerce\/catalogs)\/)([^\/.]+)(?=[\/.]|$)/,function(m,a,id){return id==="new"||id==="__next"?m:a+"_"})})`;
const BOOT = `(function(){var map=${MAP},q=new URLSearchParams(location.search),to=q.get("__at");if(to&&to.charAt(0)==="/"&&to.charAt(1)!=="/")history.replaceState(null,"",to);var f=window.fetch;window.fetch=function(i,o){try{var u=new URL(typeof i==="string"||i instanceof URL?i:i.url,location.href);if(u.origin===location.origin){var p=map(u.pathname);if(p!==u.pathname){u.pathname=p;i=typeof i==="string"||i instanceof URL?u.href:new Request(u.href,i)}}}catch(e){}return f.call(this,i,o)};if("serviceWorker" in navigator&&location.protocol!=="file:")addEventListener("load",function(){navigator.serviceWorker.register("/sw.js").catch(function(){})})})();`;
const NOT_FOUND = `(function(){var map=${MAP},p=location.pathname.replace(/\\/$/,""),m=map(p);if(m!==p)location.replace(m+"?__at="+encodeURIComponent(p+location.search+location.hash))})();`;
const hash = (s) => `'sha256-${createHash("sha256").update(s).digest("base64")}'`;
let pages = 0;
for (const f of walk(out).filter((f) => f.endsWith(".html"))) {
  let html = readFileSync(f, "utf8");
  if (html.includes("data-static-boot")) continue;
  html = html.replace(/<head>/, `<head><script data-static-boot="">${/(^|[\\/])404\.html$/.test(relative(out, f)) ? NOT_FOUND + BOOT : BOOT}</script>`);
  const inline = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => hash(m[1]));
  const csp = [
    "default-src 'self'", `script-src 'self' ${[...new Set(inline)].join(" ")}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self' data:",
    "connect-src 'self'", "media-src 'self' data: blob:", "worker-src 'self' blob:", "manifest-src 'self'", "frame-src 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'",
  ].join("; ");
  html = html.replace(/<head>/, `<head><meta charSet="utf-8"/><meta http-equiv="Content-Security-Policy" content="${csp}"/><meta name="referrer" content="no-referrer"/>`);
  writeFileSync(f, html);
  pages++;
}
// Opened pages keep working without internet: files with a hash in their name never change, so they come from the cache;
// everything else comes from the network first, and from the cache only when the network fails.
writeFileSync(
  join(out, "sw.js"),
  `const CACHE = "site-v1";
const map = ${MAP};
const keep = (req, res) => { if (res.ok && res.type === "basic") { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); } return res; };
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || e.request.headers.has("range")) return;
  if (u.pathname.startsWith("/_next/static/")) return e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then((x) => keep(e.request, x))));
  e.respondWith(
    fetch(e.request).then((r) => keep(e.request, r)).catch(async () => {
      const hit = await caches.match(e.request, { ignoreSearch: true });
      if (hit) return hit;
      const page = map(u.pathname);
      if (e.request.mode === "navigate" && page !== u.pathname) return Response.redirect(page + "?__at=" + encodeURIComponent(u.pathname + u.search), 302);
      return Response.error();
    }),
  );
});
`,
);
writeFileSync(join(out, ".nojekyll"), "");
const publicPages = ["/", "/learn", "/privacy", "/terms"];
writeFileSync(join(out, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${url}/sitemap.xml\n`);
writeFileSync(join(out, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${publicPages.map((p) => `  <url><loc>${url}${p === "/" ? "/" : p}</loc></url>`).join("\n")}\n</urlset>\n`);
console.log(`${pages} pages ready in ${relative(root, out)} for ${url}`);
