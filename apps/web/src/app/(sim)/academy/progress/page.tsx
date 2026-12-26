import type { Metadata } from "next";

import { ProgressPage } from "@/components/learning/progress-page";

export const metadata: Metadata = { title: "تقدّمي" };

export default function Page() {
  return <ProgressPage />;
}
