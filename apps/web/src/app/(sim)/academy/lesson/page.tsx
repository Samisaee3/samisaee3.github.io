import type { Metadata } from "next";
import { Suspense } from "react";
import { LessonPage } from "@/components/learning/lesson";

export const metadata: Metadata = { title: "درس" };

export default function Page() {
  // The page reads its address (?id=…), which is only known in the browser.
  return (
    <Suspense>
      <LessonPage />
    </Suspense>
  );
}
