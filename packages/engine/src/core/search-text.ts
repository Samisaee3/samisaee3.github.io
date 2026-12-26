// Text folding for searches and comparisons, shared by both platforms (added 2026-12-25, Jordan / Arabic support).
// Arabic users type the same word with and without hamza, diacritics or tatweel ("إربد" / "اربد", "عمّان" / "عمان"),
// so searches compare folded text. Folding is for comparing only: stored names and ad text are never changed.

const ARABIC = /[\u0600-\u06ff\u0750-\u077f\ufb50-\ufdff\ufe70-\ufeff]/;

/** True when the text contains Arabic letters. */
export const hasArabic = (s: string): boolean => ARABIC.test(s);

/** Lowercase, drop accents, Arabic diacritics, tatweel and bidi marks, and unify letter variants. */
export function foldSearch(s: string): string {
  return s
    .normalize("NFKC")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640\u200e\u200f\u061c]/g, "")
    .replace(/[’‘ʼ`]/g, "'")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** 0 = no match; higher is better: exact name, name prefix, word prefix, then anywhere. */
export function searchScore(query: string, name: string, others: readonly string[] = []): number {
  const q = foldSearch(query);
  if (!q) return 0;
  let best = 0;
  for (const [i, raw] of [name, ...others].entries()) {
    const n = foldSearch(raw);
    const at = n.indexOf(q);
    const s = n === q ? 4 : at === 0 ? 3 : at > 0 && /[\s,(-]/.test(n[at - 1]!) ? 2 : at > 0 ? 1 : 0;
    if (s) best = Math.max(best, s - (i ? 0.1 : 0));
  }
  return best;
}
