// Merchant Center (simulated) shell for every /google/merchant/** page. OWNER: google ui-create.
import type { Metadata } from "next";
import { Suspense } from "react";
import { MerchantShell } from "@/components/google/merchant/shell";

export const metadata: Metadata = { title: { template: "%s | Merchant Center (simulated) | Hamla Lab", default: "Merchant Center (simulated) | Hamla Lab" } };

export default function MerchantLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <MerchantShell>{children}</MerchantShell>
    </Suspense>
  );
}
