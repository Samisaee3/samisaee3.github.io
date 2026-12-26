// /planner: content calendar for social accounts (Arabic, nothing is published). Added 2026-12-25.
import type { Metadata } from "next";
import { Planner } from "@/components/social/planner";

export const metadata: Metadata = { title: "Content planner (Arabic)" };

export default function PlannerPage() {
  return <Planner />;
}
