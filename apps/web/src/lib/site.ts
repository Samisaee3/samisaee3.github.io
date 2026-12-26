// Site-wide facts for the public pages. One place to change them.
export const SITE = {
  name: "Hamla Lab",
  nameAr: "مختبر الحملات",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://samisaee3.github.io",
  repo: "https://github.com/Samisaee3/samisaee3.github.io",
  /** The project this one is a modified version of (AGPL-3.0). */
  original: { name: "Paperbid", author: "Brayden Cruz", repo: "https://github.com/fakepersonvm/paperbid" },
  legalUpdated: "2026-12-26",
} as const;

/** The public site is plain files: no server, so no local API and no paid keyword data. */
export const STATIC_SITE = process.env.NEXT_PUBLIC_STATIC_SITE === "1";
