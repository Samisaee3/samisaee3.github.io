// Social and search metadata shared by the public pages. Next replaces a parent's openGraph and twitter objects wholesale
// when a child sets them, so every page that sets its own title goes through share() to keep the card and site name.
import type { Metadata } from "next";
import { SITE } from "./site";

export const SITE_NAME = `${SITE.nameAr} | ${SITE.name}`;
export const HOME_TITLE = "مختبر الحملات: تدرّب على إعلانات Google وMeta بلا مال حقيقي";
export const HOME_DESCRIPTION =
  "محاكٍ مجاني مفتوح المصدر لإعلانات Google وMeta: أنشئ حملة، شغّلها أياماً في ثوانٍ، وتعلّم من نتائجها. دروس عربية وسوق أردني، بلا تسجيل ولا بطاقة دفع.";
export const SHARE_IMAGE = { url: "/og.png", width: 1200, height: 630, alt: "مختبر الحملات: تدرّب على إعلانات Google وMeta بلا مال حقيقي" };

export function share({ title, description, path }: { title: string; description: string; path: string }): Metadata {
  return {
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: SITE_NAME, locale: "ar_JO", url: path, title, description, images: [SHARE_IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [SHARE_IMAGE] },
  };
}
