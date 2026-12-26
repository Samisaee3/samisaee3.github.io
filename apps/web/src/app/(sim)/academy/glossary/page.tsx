import type { Metadata } from "next";

import { Glossary } from "@/components/learning/glossary";

export const metadata: Metadata = { title: "المصطلحات" };

export default function Page() {
  return <Glossary />;
}
