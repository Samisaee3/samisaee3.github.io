import type { Metadata } from "next";
import { QuickStart } from "@/components/academy/quick-start";

export const metadata: Metadata = { title: "ابدأ" };

export default function StartPage() {
  return <QuickStart />;
}
