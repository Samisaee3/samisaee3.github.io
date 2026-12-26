// Publishing rules per network for the content planner. Nothing is connected or published: the planner checks a post and keeps
// it on a calendar. Limits as enforced by the open source scheduler Postiz (AGPL-3.0; read from its provider sources on
// 2026-12-25, no code copied); networks change them, so check the app before a big launch.

export type NetworkId = "instagram" | "facebook" | "tiktok" | "x" | "linkedin" | "threads" | "youtube";
export interface Network {
  id: NetworkId;
  name: string;
  /** Longest text, in characters. */
  max: number;
  /** "required" = can't publish without an image or video. */
  media: "required" | "optional" | "video";
  /** Most files in one post; null = not checked, because no source for it was read. */
  maxMedia: number | null;
  note: string;
}
export const NETWORKS: Network[] = [
  { id: "instagram", name: "Instagram", max: 2200, media: "required", maxMedia: 20, note: "السطر الأول هو ما يظهر قبل «المزيد»." },
  { id: "facebook", name: "Facebook", max: 63206, media: "optional", maxMedia: null, note: "النص القصير أسهل للقراءة رغم الحد الكبير." },
  { id: "tiktok", name: "TikTok", max: 2000, media: "required", maxMedia: null, note: "فيديو واحد، أو صور فقط. الحد من داخل التطبيق 2200." },
  { id: "x", name: "X", max: 280, media: "optional", maxMedia: null, note: "الحسابات الموثقة لها حد أعلى." },
  { id: "linkedin", name: "LinkedIn", max: 3000, media: "optional", maxMedia: null, note: "الفيديو يُنشر وحده." },
  { id: "threads", name: "Threads", max: 500, media: "optional", maxMedia: null, note: "" },
  { id: "youtube", name: "YouTube", max: 5000, media: "video", maxMedia: 1, note: "يحتاج عنواناً حتى 100 حرف وفيديو واحداً." },
];
export const networkOf = (id: string): Network | undefined => NETWORKS.find((n) => n.id === id);

export type PostStatus = "idea" | "draft" | "ready" | "published";
export const STATUS_LABEL: Record<PostStatus, string> = { idea: "فكرة", draft: "مسودة", ready: "جاهز", published: "نُشر (يدوياً)" };
export interface Post {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  time: string;
  networks: NetworkId[];
  /** YouTube title. */
  title: string;
  text: string;
  images: number;
  videos: number;
  status: PostStatus;
}
export interface Issue {
  network: NetworkId | null;
  level: "error" | "note";
  text: string;
}
export const lengthOf = (t: string): number => [...t].length;

export function checkPost(p: Post): Issue[] {
  const out: Issue[] = [];
  const add = (network: NetworkId | null, level: Issue["level"], text: string) => out.push({ network, level, text });
  const n = lengthOf(p.text);
  const media = p.images + p.videos;
  if (!p.networks.length) add(null, "error", "اختر شبكة واحدة على الأقل.");
  if (!p.text.trim() && !media) add(null, "error", "اكتب نصاً أو حدد صورة أو فيديو.");
  for (const id of p.networks) {
    const net = networkOf(id);
    if (!net) continue;
    if (n > net.max) add(id, "error", `النص أطول من الحد بـ ${n - net.max} حرفاً.`);
    if (net.media === "required" && !media) add(id, "error", "يحتاج صورة أو فيديو.");
    if (net.media === "video" && (p.videos !== 1 || p.images > 0)) add(id, "error", "يحتاج فيديو واحداً بلا صور.");
    if (net.media !== "video" && net.maxMedia !== null && media > net.maxMedia) add(id, "error", `الحد ${net.maxMedia} ملفات.`);
    if (id === "tiktok" && p.videos > 0 && media > 1) add(id, "error", "فيديو واحد وحده، أو صور فقط.");
    if (id === "linkedin" && p.videos > 0 && media > 1) add(id, "error", "الفيديو يُنشر وحده.");
    if (id === "youtube" && !p.title.trim()) add(id, "error", "اكتب عنوان الفيديو.");
    if (id === "youtube" && lengthOf(p.title) > 100) add(id, "error", "عنوان الفيديو أطول من 100 حرف.");
    if ((p.text.match(/#[\p{L}\p{N}_]+/gu)?.length ?? 0) > 5 && id === "instagram") add(id, "note", "هاشتاغات كثيرة. اختر القليل الذي يصف المنشور فعلاً.");
    if (/https?:\/\//.test(p.text) && id === "instagram") add(id, "note", "الرابط في النص لا يُنقر. ضعه في السيرة أو القصة.");
  }
  if (p.networks.length > 1 && p.text.trim()) add(null, "note", "النص نفسه لكل الشبكات. عدّل السطر الأول لكل واحدة إن استطعت.");
  return out;
}

/** The weeks (Saturday first, as calendars in Jordan often start) that cover a month, as YYYY-MM-DD. */
export function monthGrid(month: string): string[] {
  const first = new Date(`${month}-01T00:00:00Z`);
  const back = (first.getUTCDay() + 1) % 7;
  const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return Array.from({ length: Math.ceil((back + days) / 7) * 7 }, (_, i) => new Date(first.getTime() + (i - back) * 86_400_000).toISOString().slice(0, 10));
}
export function shiftMonth(month: string, by: number): string {
  const d = new Date(`${month}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + by);
  return d.toISOString().slice(0, 7);
}

/** Spreadsheet programs run cells that start with = + - @ as formulas; a leading apostrophe keeps them as text. */
const cell = (v: string | number) => {
  const t = String(v);
  return `"${(/^[=+\-@\t\r]/.test(t) ? "'" + t : t).replace(/"/g, '""')}"`;
};
export function toCsv(posts: Post[]): string {
  const rows = [...posts].sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1));
  return "\uFEFF" + [["التاريخ", "الوقت", "الشبكات", "الحالة", "العنوان", "النص", "صور", "فيديو"], ...rows.map((p) => [p.date, p.time, p.networks.map((n) => networkOf(n)?.name ?? n).join(" / "), STATUS_LABEL[p.status], p.title, p.text, p.images, p.videos])].map((r) => r.map(cell).join(",")).join("\r\n");
}

const ID = /^[a-z0-9-]{1,40}$/;
/** Saved posts come from the browser's storage: keep only well-formed ones. */
export function readPosts(raw: string | null): Post[] {
  try {
    const v: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(v)) return [];
    return v.filter((p): p is Post => !!p && typeof p === "object" && ID.test(String(p.id)) && /^\d{4}-\d{2}-\d{2}$/.test(String(p.date)) && /^\d{2}:\d{2}$/.test(String(p.time)) && Array.isArray(p.networks) && p.networks.every((n: string) => !!networkOf(n)) && typeof p.text === "string" && typeof p.title === "string" && Number.isInteger(p.images) && Number.isInteger(p.videos) && p.status in STATUS_LABEL);
  } catch {
    return [];
  }
}
