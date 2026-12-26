import type { Metadata } from "next";

import { Today } from "@/components/learning/today";

export const metadata: Metadata = { title: "تعلّم" };

export default function Page() {
  return <Today />;
}
