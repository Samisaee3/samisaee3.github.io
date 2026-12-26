import type { Metadata } from "next";

import { Cases } from "@/components/learning/cases";

export const metadata: Metadata = { title: "حالات للتشخيص" };

export default function Page() {
  return <Cases />;
}
