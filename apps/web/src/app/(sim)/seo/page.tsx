// /seo: the Arabic SEO lab. Added 2026-12-25.
import type { Metadata } from "next";
import { SeoLab } from "@/components/seo-lab/seo-lab";

export const metadata: Metadata = { title: "SEO lab (Arabic)" };

export default function SeoPage() {
  return <SeoLab />;
}
