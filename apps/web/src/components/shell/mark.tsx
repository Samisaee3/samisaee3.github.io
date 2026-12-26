// The Hamla Lab mark: a lab flask holding a small chart, in one ink so it sits quietly in the bars.
import Link from "next/link";
import { cn } from "@/components/ui/cn";

export function PaperbidGlyph({ size = 22, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
      <path d="M12 5h8M13.5 5v7.2L7.3 23.4A2.4 2.4 0 0 0 9.4 27h13.2a2.4 2.4 0 0 0 2.1-3.6L18.5 12.2V5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12.2 23v-2.4M16 23v-5M19.8 23v-3.6" stroke="var(--ps-primary)" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function PaperbidMark({ href = "/", className, tone = "ink", label = true }: { href?: string; className?: string; tone?: "ink" | "bar"; label?: boolean }) {
  return (
    <Link href={href} className={cn("ps-focus inline-flex items-center gap-1.5 rounded-md", className)} aria-label="Hamla Lab home">
      <PaperbidGlyph />
      {label && (
        <span
          className={cn("text-[17px] font-bold tracking-tight", tone === "bar" ? "text-ps-bar-ink" : "text-ps-ink")}
        >
          Hamla Lab
        </span>
      )}
    </Link>
  );
}
