// /campaign-lab: campaign plans for Jordan (hypotheses, uploads, dry runs, launch, real results). Added 2026-12-25.
import type { Metadata } from "next";
import { CampaignLab } from "@/components/lab/campaign-lab";

export const metadata: Metadata = { title: "Campaign lab (Jordan)" };

export default function CampaignLabPage() {
  return <CampaignLab />;
}
