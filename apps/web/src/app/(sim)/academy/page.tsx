// /academy: Arabic click-through lessons. Added 2026-12-25.
import type { Metadata } from "next";
import { Academy } from "@/components/academy/academy";

export const metadata: Metadata = { title: "Lessons (Arabic)" };

export default function AcademyPage() {
  return <Academy />;
}
