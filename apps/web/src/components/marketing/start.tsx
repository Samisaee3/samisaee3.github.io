"use client";
// Opens the learning space, where the next step is always one press away.
import { ButtonLink } from "@/components/ui/button";
import { useProgress } from "@/lib/learning/use-progress";

export function StartButton({ id }: { id?: string }) {
  const begun = !!useProgress().course;
  return (
    <ButtonLink id={id} href="/academy" variant="primary" size="lg">
      {begun ? "أكمل من حيث توقفت" : "ابدأ الآن"}
    </ButtonLink>
  );
}
