import type { Metadata } from "next";

import { Review } from "@/components/learning/review";

export const metadata: Metadata = { title: "المراجعة" };

export default function Page() {
  return <Review />;
}
