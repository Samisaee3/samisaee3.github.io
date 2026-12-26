// On-page SEO checks for the SEO lab, in Arabic. Every check says which Google Search Central page it comes from, and a
// check is an error only when that page asks for it; lengths are notes, because Google sets no limit and just truncates.
// Pages read 2026-12-25. Nothing here predicts a ranking: Google doesn't publish how pages are ranked.

export interface SeoImage {
  file: string;
  alt: string;
}
export interface SeoPage {
  id: string;
  /** What someone would type to find this page. */
  topic: string;
  title: string;
  description: string;
  slug: string;
  h1: string;
  /** Text with "## " subheadings and [text](url) links. */
  body: string;
  images: SeoImage[];
  noindex: boolean;
}
export type Level = "ok" | "note" | "error";
export interface Finding {
  id: CheckId;
  level: Level;
  text: string;
  source: string;
}

const DOC = "https://developers.google.com/search/docs/";
export const SOURCES = {
  title: DOC + "appearance/title-link",
  snippet: DOC + "appearance/snippet",
  url: DOC + "crawling-indexing/url-structure",
  images: DOC + "appearance/google-images",
  links: DOC + "crawling-indexing/links-crawlable",
  starter: DOC + "fundamentals/seo-starter-guide",
  spam: DOC + "essentials/spam-policies",
  noindex: DOC + "crawling-indexing/block-indexing",
} as const;

export const CHECKS = {
  index: "الصفحة مسموح بفهرستها",
  title: "عنوان واضح ومحدد",
  titleTopic: "العنوان يذكر موضوع الصفحة",
  titleUnique: "العنوان غير مكرر في صفحة أخرى",
  description: "وصف مفيد وخاص بالصفحة",
  url: "رابط مقروء",
  heading: "عنوان رئيسي داخل الصفحة",
  body: "نص مكتوب للناس عن الموضوع",
  stuffing: "بلا حشو كلمات",
  images: "الصور لها اسم ونص بديل",
  links: "روابط داخلية بنص واضح",
} as const;
export type CheckId = keyof typeof CHECKS;

/** Arabic spelling variants people mix: hamza forms, ta marbuta, alef maqsura, diacritics, tatweel. */
export const fold = (t: string): string => t.normalize("NFKD").replace(/[\u064B-\u065F\u0670\u0640\u0300-\u036f]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ؤ/g, "و").replace(/ئ/g, "ي").toLowerCase();
/** Words without a leading conjunction or article, so "والعطور" and "عطور" match. */
export const words = (t: string): string[] => (fold(t).match(/[\p{L}\p{N}]+/gu) ?? []).map((w) => (w.length > 4 ? w.replace(/^[وفبلك]?ال/, "") : w));
const FILLER = new Set(["في", "من", "على", "علي", "عن", "الي", "مع", "او", "و", "the", "a", "of", "in", "for", "and", "to"]);
const topicWords = (t: string) => [...new Set(words(t))].filter((w) => !FILLER.has(w));
/** Share of the topic's words that appear in a text. */
export function covers(topic: string, text: string): number {
  const t = topicWords(topic);
  const has = new Set(words(text));
  return t.length ? t.filter((w) => has.has(w)).length / t.length : 0;
}

export interface BodyLink {
  text: string;
  href: string;
}
export const linksIn = (body: string): BodyLink[] => [...body.matchAll(/\[([^\]]*)\]\(([^)]*)\)/g)].map((m) => ({ text: m[1]!.trim(), href: m[2]!.trim() }));
export const plainText = (body: string): string => body.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/^#+\s*/gm, "");

const VAGUE_TITLE = new Set(["home", "homepage", "untitled", "page", "new page", "الرييسيه", "الصفحه الرييسيه", "صفحه", "بدون عنوان", "منتج", "منتجات", "profile"]);
const VAGUE_LINK = new Set(["هنا", "اضغط هنا", "انقر هنا", "اقرا المزيد", "المزيد", "الرابط", "click here", "here", "read more", "more", "link"]);
const CAMERA_FILE = /^(img|dsc|image|photo|screenshot|whatsapp|untitled|صوره)?[\s_\-\d()]*(at)?[\s_\-\d.]*$/i;

/** The word repeated most among the given words, ignoring fillers. */
function mostRepeated(ws: string[]): { word: string; n: number } {
  const n = new Map<string, number>();
  for (const w of ws) if (!FILLER.has(w) && w.length > 1) n.set(w, (n.get(w) ?? 0) + 1);
  return [...n].reduce((a, [word, c]) => (c > a.n ? { word, n: c } : a), { word: "", n: 0 });
}

export function checkPage(p: SeoPage, others: SeoPage[] = []): Finding[] {
  const out: Finding[] = [];
  const say = (id: CheckId, level: Level, text: string, source: string) => out.push({ id, level, text, source });
  const same = (a: string, b: string) => fold(a).trim() === fold(b).trim();

  if (p.noindex) say("index", "error", "وسم noindex مفعّل، فلن تظهر الصفحة في Google مهما كان محتواها.", SOURCES.noindex);
  else say("index", "ok", "لا يوجد ما يمنع الفهرسة.", SOURCES.noindex);

  const title = p.title.trim();
  if (!title) say("title", "error", "لا يوجد عنوان. اكتب عنواناً يصف هذه الصفحة وحدها.", SOURCES.title);
  else if (VAGUE_TITLE.has(fold(title).trim())) say("title", "error", `«${title}» عام ولا يقول ما في الصفحة.`, SOURCES.title);
  else if ([...title].length > 60) say("title", "note", `العنوان ${[...title].length} حرفاً. لا يوجد حد رسمي، لكن Google يقصّه حسب عرض الجهاز. ضع الأهم أولاً.`, SOURCES.title);
  else say("title", "ok", "العنوان واضح وطوله مناسب.", SOURCES.title);

  if (title && p.topic.trim()) {
    const c = covers(p.topic, title);
    if (c === 0) say("titleTopic", "error", `العنوان لا يذكر «${p.topic}» ولا أي كلمة منها.`, SOURCES.title);
    else if (c < 0.6) say("titleTopic", "note", `العنوان يذكر جزءاً من «${p.topic}». أكمل الفكرة إذا كان ذلك طبيعياً.`, SOURCES.title);
    else say("titleTopic", "ok", "من يبحث عن الموضوع سيعرف أن الصفحة عنه.", SOURCES.title);
  }
  if (title && others.some((o) => o.id !== p.id && o.title.trim() && same(o.title, title))) say("titleUnique", "error", "صفحة أخرى لها العنوان نفسه. كل صفحة تحتاج عنواناً يخصها.", SOURCES.title);
  else if (title) say("titleUnique", "ok", "لا صفحة أخرى بهذا العنوان.", SOURCES.title);

  const d = p.description.trim();
  if (!d) say("description", "note", "لا يوجد وصف. سيختار Google نصاً من الصفحة، والأفضل أن تكتب ملخصاً يخصها.", SOURCES.snippet);
  else if (same(d, title)) say("description", "error", "الوصف نسخة من العنوان. أضف ما لا يقوله العنوان: السعر، التوصيل، الفرق.", SOURCES.snippet);
  else if (others.some((o) => o.id !== p.id && same(o.description, d) && d)) say("description", "error", "الوصف نفسه مكرر في صفحة أخرى.", SOURCES.snippet);
  else if (words(d).length < 6) say("description", "note", "الوصف قصير جداً. جملة أو جملتان بمعلومة مفيدة تكفيان.", SOURCES.snippet);
  else if ([...d].length > 160) say("description", "note", `الوصف ${[...d].length} حرفاً. لا حد رسمياً، لكنه سيُقص غالباً.`, SOURCES.snippet);
  else say("description", "ok", "الوصف يضيف معلومة إلى العنوان.", SOURCES.snippet);

  const slug = p.slug.trim().replace(/^\/+|\/+$/g, "");
  if (!slug) say("url", "error", "اكتب رابطاً للصفحة، مثل عطور-رجالية.", SOURCES.url);
  else if (/\s/.test(slug)) say("url", "error", "في الرابط مسافات. افصل الكلمات بشرطة -.", SOURCES.url);
  else if (/_/.test(slug)) say("url", "error", "استخدم الشرطة - بدل الشرطة السفلية _ بين الكلمات.", SOURCES.url);
  else if (/[?&=]/.test(slug) || !/\p{L}{2,}/u.test(slug)) say("url", "error", "الرابط أرقام أو رموز لا يفهمها القارئ. استخدم كلمات تصف الصفحة.", SOURCES.url);
  else say("url", "ok", "الرابط مقروء. الحروف العربية مقبولة وتُرمَّز عند النسخ.", SOURCES.url);

  if (!p.h1.trim()) say("heading", "error", "لا يوجد عنوان رئيسي ظاهر في الصفحة.", SOURCES.title);
  else if (covers(p.h1, title) === 0 && title) say("heading", "note", "العنوان داخل الصفحة مختلف تماماً عن عنوان النتيجة، وقد يستبدله Google.", SOURCES.title);
  else say("heading", "ok", "العنوان داخل الصفحة يوافق عنوان النتيجة.", SOURCES.title);

  const text = plainText(p.body);
  const ws = words(text);
  if (ws.length < 20) say("body", "error", "الصفحة شبه فارغة. أجب عمّا يريده الباحث: ما المنتج، لمن، كم سعره، وكيف يصل.", SOURCES.starter);
  else if (p.topic.trim() && covers(p.topic, text + " " + p.h1) < 0.6) say("body", "error", `النص لا يستخدم كلمات من يبحث عن «${p.topic}».`, SOURCES.starter);
  else say("body", "ok", "النص يتحدث عن الموضوع بكلمات الباحث. لا يوجد عدد كلمات مطلوب.", SOURCES.starter);

  const inTitle = mostRepeated(words(title));
  const inBody = mostRepeated(ws);
  if (inTitle.n >= 3) say("stuffing", "error", `«${inTitle.word}» مكررة ${inTitle.n} مرات في العنوان. هذا حشو.`, SOURCES.spam);
  else if (ws.length >= 20 && inBody.n >= 6 && inBody.n / ws.length > 0.08) say("stuffing", "error", `«${inBody.word}» تكررت ${inBody.n} مرات في ${ws.length} كلمة. اقرأ النص بصوت عالٍ وأعد صياغته.`, SOURCES.spam);
  else say("stuffing", "ok", "لا تكرار غير طبيعي.", SOURCES.spam);

  const bad = p.images.find((i) => !i.alt.trim() || CAMERA_FILE.test(i.file.trim().replace(/\.\w+$/, "")) || mostRepeated(words(i.alt)).n >= 3);
  if (!p.images.length) say("images", "note", "لا توجد صور. أضف صورة قريبة من النص الذي يشرحها إن كانت تفيد القارئ.", SOURCES.images);
  else if (!bad) say("images", "ok", "كل صورة لها اسم ملف ونص بديل يصفانها.", SOURCES.images);
  else if (!bad.alt.trim()) say("images", "error", `الصورة ${bad.file || "بلا اسم"} بلا نص بديل. صف ما فيها لمن لا يراها.`, SOURCES.images);
  else if (mostRepeated(words(bad.alt)).n >= 3) say("images", "error", "النص البديل محشو بالكلمات. صف الصورة بجملة عادية.", SOURCES.images);
  else say("images", "error", `اسم الملف «${bad.file}» لا يصف الصورة. مثال: عطر-خشبي-رجالي.jpg`, SOURCES.images);

  const links = linksIn(p.body);
  const vague = links.find((l) => !l.text || VAGUE_LINK.has(fold(l.text).trim()));
  const dead = links.find((l) => !/^(https?:\/\/[^\s]+|\/[^\s]*)$/.test(l.href));
  if (dead) say("links", "error", `الرابط «${dead.text || dead.href}» لا يصل إلى صفحة. Google يتبع الروابط ذات العنوان الحقيقي فقط.`, SOURCES.links);
  else if (vague) say("links", "error", `نص الرابط «${vague.text || "فارغ"}» لا يقول إلى أين يأخذك.`, SOURCES.links);
  else if (!links.some((l) => l.href.startsWith("/"))) say("links", "note", "لا رابط إلى صفحة أخرى في موقعك. اكتبه هكذا: [عطور نسائية](/عطور-نسائية)", SOURCES.links);
  else say("links", "ok", "الروابط حقيقية ونصها واضح.", SOURCES.links);

  return out;
}

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** The tags to hand to whoever builds the site. */
export function headHtml(p: SeoPage, site: string): string {
  const url = `https://${site}/${p.slug.trim().replace(/^\/+|\/+$/g, "").split("/").map(encodeURIComponent).join("/")}`;
  return [`<title>${esc(p.title.trim())}</title>`, p.description.trim() && `<meta name="description" content="${esc(p.description.trim())}">`, p.noindex && `<meta name="robots" content="noindex">`, `<link rel="canonical" href="${esc(url)}">`].filter(Boolean).join("\n");
}
