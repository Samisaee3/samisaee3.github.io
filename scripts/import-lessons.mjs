// Brings the Arabic lessons of the «تعلّم» project (github.com/Samisaee3/taallam-ads-platform, GPL-3.0) into this app:
//   node scripts/import-lessons.mjs /path/to/taallam-ads-platform
// Writes apps/web/src/content/learn/{courses,terms}.json, lessons/<course>.json and components/learning/scenes.css.
// Edit lessons there, then run this again; don't edit the generated files. Stops on any lesson it can't show.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import postcss from "postcss";

const from = process.argv[2];
if (!from || !existsSync(join(from, "site/data/lessons"))) {
  console.error("usage: node scripts/import-lessons.mjs <taallam-ads-platform folder>");
  process.exit(1);
}
const web = join(dirname(fileURLToPath(import.meta.url)), "../apps/web/src");
const out = join(web, "content/learn");
mkdirSync(join(out, "lessons"), { recursive: true });

// The lesson files are plain `L.lessons[id] = {…}` scripts: run them with nothing but that object in reach.
const box = { L: { lessons: {}, courses: {} }, Object, Number };
box.window = box;
vm.createContext(box);
const run = (f) => vm.runInContext(readFileSync(join(from, "site/data", f), "utf8"), box, { filename: f, timeout: 2000 });
const COURSES = ["google", "meta", "mb", "smm", "tiktok", "seo"];
for (const c of COURSES) run(`course-${c}.js`);
for (const f of readdirSync(join(from, "site/data/lessons")).sort()) if (f.endsWith(".js")) run(`lessons/${f}`);
const { lessons, courses } = JSON.parse(JSON.stringify(box.L));

const problems = [];
const SCENES = new Set("shop people auction serp pages product lanes order report terms split ui camp adprev lp tbl trend feed gserp vert".split(" "));
const terms = new Map();
const byCourse = Object.fromEntries(COURSES.map((c) => [c, {}]));
for (const l of Object.values(lessons)) {
  const at = (s) => `${l.id}/${s.id}`;
  for (const s of l.steps) {
    if (s.scene && !SCENES.has(s.scene.k)) problems.push(`${at(s)}: scene ${s.scene.k}`);
    if (s.type === "choice" && s.opts.filter((o) => o[1]).length !== 1) problems.push(`${at(s)}: needs one right answer`);
    if (s.type === "tap" && !Object.values(s.targets).some((t) => t[0])) problems.push(`${at(s)}: no right target`);
    if (!["choice", "tap", "order", "pick", "input", "fin"].includes(s.type)) problems.push(`${at(s)}: type ${s.type}`);
    if (s.term && !terms.has(s.term[1])) terms.set(s.term[1], { ar: s.term[0], en: s.term[1], lesson: l.id });
  }
  const { screens, sources, output, steps, id, course, unit, title, en, minutes, skills, lab } = l;
  const sheet = screens.find((s) => s.type === "handin");
  byCourse[course][id] = {
    id, course, unit, title, en, minutes, skills, lab, steps,
    sources: (sources ?? []).map(([t, u]) => [t, /^https:\/\//.test(u) ? u : ""]),
    quiz: screens.find((s) => s.type === "quiz")?.qs ?? [],
    // The worksheet the learner fills, and the lesson's own answer to compare with.
    sheet: sheet && { title: sheet.title, fields: sheet.fields.map(([k, label]) => ({ k, label, model: output?.data?.[k] ?? "" })) },
  };
}
const index = COURSES.map((id) => {
  const c = courses[id];
  return {
    id, title: c.title, en: c.en, promise: c.promise, job: c.job, project: { name: c.project.name, brief: c.project.brief },
    units: c.units.map((u) => ({
      n: u.n, title: u.t, why: u.why, out: u.out,
      lessons: u.L.map(([lid, title, goal]) => {
        if (!lessons[lid]) problems.push(`${id} unit ${u.n}: no lesson ${lid}`);
        return { id: lid, title, goal, minutes: lessons[lid]?.minutes ?? 0 };
      }),
    })),
    cases: Object.values(lessons).filter((l) => l.course === id && l.lab).sort((a, b) => a.lab.n - b.lab.n).map((l) => ({ id: l.id, title: l.title, client: l.lab.client, level: l.lab.lv, symptom: l.lab.sym, minutes: l.minutes })),
  };
});
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
const write = (f, v) => writeFileSync(join(out, f), JSON.stringify(v) + "\n");
write("courses.json", index);
write("terms.json", [...terms.values()].sort((a, b) => a.ar.localeCompare(b.ar, "ar")));
for (const c of COURSES) write(`lessons/${c}.json`, byCourse[c]);

// The lesson player's styles, kept inside .ms so they can't reach the ad platforms.
const css = postcss.parse(readFileSync(join(from, "site/css/micro.css"), "utf8"));
css.walkRules((r) => {
  if (r.parent.type === "atrule" && /keyframes/.test(r.parent.name)) return;
  r.selectors = r.selectors.map((s) => (/^\.ms(?![-\w])/.test(s) ? s : s.startsWith("[dir=rtl] ") ? `.ms${s.slice(9)}` : `.ms ${s}`)).map((s) => s.replace(/\.ring\b/g, ".mring"));
});
css.walkAtRules(/keyframes/, (r) => (r.params = `ms-${r.params}`));
css.walkDecls(/^animation(-name)?$/, (d) => (d.value = d.value.replace(/^(?!none)([\w-]+)/, "ms-$1")));
mkdirSync(join(web, "components/learning"), { recursive: true });
writeFileSync(join(web, "components/learning/scenes.css"), `/* Generated by scripts/import-lessons.mjs from site/css/micro.css of «تعلّم» (GPL-3.0). */\n${css.toString()}`);

// Its drawings (shop, search page, report table, phone…): functions that return HTML from the lesson's own text, escaped.
const src = readFileSync(join(from, "site/js/micro.js"), "utf8");
const part = (a, b) => {
  const i = src.indexOf(a);
  const j = src.indexOf(b, i);
  if (i < 0 || j < 0) throw new Error(`micro.js has changed: ${a}`);
  return src.slice(i, j);
};
const scenes = `/* eslint-disable */
// Generated by scripts/import-lessons.mjs from site/js/micro.js of «تعلّم» (GPL-3.0). Types: scenes.d.ts.
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
${part("const face=", "function animHud")}${part("const SC={}", "/* ---------- النطق")}
export { AV, SC, hudHTML };
`;
writeFileSync(join(web, "components/learning/scenes.js"), scenes.replaceAll('class="ring"', 'class="mring"'));

console.log(`${Object.keys(lessons).length} lessons, ${terms.size} terms, ${index.reduce((a, c) => a + c.units.length, 0)} units`);
