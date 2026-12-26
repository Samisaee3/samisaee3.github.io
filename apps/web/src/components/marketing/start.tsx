"use client";
// Opens the simulator: setup for a new visitor, home when this browser already has a workspace with ad accounts.
import { ButtonLink } from "@/components/ui/button";
import { useSimState } from "@/lib/sim/provider";

export function StartButton({ id }: { id?: string }) {
  const state = useSimState();
  const setUp = !!state && Object.keys(state.accounts).length > 0;
  return (
    <ButtonLink id={id} href={setUp ? "/home" : "/onboarding"} variant="primary" size="lg">
      {setUp ? "أكمل من حيث توقفت" : "ابدأ الآن"}
    </ButtonLink>
  );
}
