// /google/aw/rules — Automated rules. OWNER: google ui-create.
import type { Metadata } from "next";
import { Suspense } from "react";
import { GSpinner } from "@/components/google/create/ui";
import { RulesPage } from "@/components/google/create/tools/rules";

export const metadata: Metadata = { title: "Rules" };

export default function Page() {
  return (
    <Suspense fallback={<GSpinner />}>
      <RulesPage />
    </Suspense>
  );
}
