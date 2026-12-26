import type { Metadata } from "next";
import { Suspense } from "react";
import { TestPage } from "@/components/learning/test";

export const metadata: Metadata = { title: "اختبار الوحدة" };

export default function Page() {
  // The page reads its address (?id=…), which is only known in the browser.
  return (
    <Suspense>
      <TestPage />
    </Suspense>
  );
}
