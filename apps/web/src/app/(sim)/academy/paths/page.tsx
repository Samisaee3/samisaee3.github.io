import type { Metadata } from "next";

import { Paths } from "@/components/learning/today";

export const metadata: Metadata = { title: "المسارات" };

export default function Page() {
  return <Paths />;
}
