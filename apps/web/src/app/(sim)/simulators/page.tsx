import type { Metadata } from "next";

import { Simulators } from "@/components/learning/simulators";

export const metadata: Metadata = { title: "المحاكيات" };

export default function Page() {
  return <Simulators />;
}
