import type { Metadata } from "next";
import { Suspense } from "react";
import { CoursePage } from "@/components/learning/course";

export const metadata: Metadata = { title: "المسار" };

export default function Page() {
  // The page reads its address (?id=…), which is only known in the browser.
  return (
    <Suspense>
      <CoursePage />
    </Suspense>
  );
}
