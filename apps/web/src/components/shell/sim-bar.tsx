"use client";
// The slim "sim bar" above every simulator page (40px): a neutral utility bar (clock, fast-forward,
// paper balance) that sits quietly above the Meta and Google UIs, like a browser's own toolbar.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, Settings as SettingsIcon } from "lucide-react";
import { useSim } from "@/lib/sim/provider";
import { Tooltip } from "@/components/ui/tooltip";
import { PaperbidMark } from "./mark";
import { WorkspaceMenu } from "./workspace-menu";
import { PlatformSwitcher } from "./platform-switcher";
import { ClockControls } from "./clock-controls";
import { Balances } from "./balances";
import { NotificationBell } from "./notification-bell";
import { ChaosIndicator, IncidentBanners } from "./chaos";
import { StorageWarning } from "./storage-warning";
import { ScenarioHud } from "@/components/learn/scenario-hud";
import { LessonCoach } from "@/components/academy/coach";

export const SIM_BAR_HEIGHT = 40;

/** Pages of the learning space carry their own menu (components/learning/shell.tsx), not the simulator's bar. */
const LEARNING = /^\/(academy|simulators|seo|planner|start)(\/|$)/;

export function SimBar() {
  const pathname = usePathname() ?? "";
  if (LEARNING.test(pathname)) return null;
  const only = /^\/(google|meta)(\/|$)/.exec(pathname)?.[1] as "google" | "meta" | undefined;
  return (
    <div className="sticky top-0 z-[700]">
      <header
        className="ps-surface flex items-center gap-1 border-b border-ps-rule-strong bg-ps-bar px-2 text-ps-bar-ink sm:gap-2 sm:px-3"
        style={{ height: SIM_BAR_HEIGHT, background: "var(--ps-bar)" }}
      >
        {only ? <BackToLearning /> : <>
        {/* Wrapped: PaperbidMark sets inline-flex itself, which would override a `hidden` class. */}
        <span className="flex shrink-0 lg:hidden">
          <PaperbidMark href="/home" tone="bar" label={false} />
        </span>
        <span className="hidden shrink-0 lg:flex">
          <PaperbidMark href="/home" tone="bar" />
        </span>
        <span aria-hidden="true" className="hidden h-4 w-px bg-ps-bar-2 xl:block" />
        {/* Below 1280px the workspace switcher lives in Settings > Workspaces, so the bar fits tablets and
            small laptops even with wider system fonts (Linux, Windows). */}
        <div className="hidden xl:block">
          <WorkspaceMenu />
        </div>
        <PlatformSwitcher />
        </>}
        <div className="ml-auto flex min-w-0 items-center gap-0.5 sm:gap-1">
          <ClockControls />
          <span aria-hidden="true" className="mx-0.5 hidden h-4 w-px bg-ps-bar-2 sm:block" />
          <Balances only={only} />
          <ChaosIndicator />
          {/* Inside a simulator, its own bell shows its own notifications. */}
          {!only && <NotificationBell />}
          <Tooltip content="Settings">
            <Link
              href="/settings"
              aria-label="Settings"
              className="ps-focus hidden size-8 items-center justify-center rounded-md text-ps-bar-ink hover:bg-ps-bar-2 sm:inline-flex"
            >
              <SettingsIcon className="size-4" aria-hidden="true" />
            </Link>
          </Tooltip>
        </div>
      </header>
      <IncidentBanners />
      <StorageWarning />
      <SetupNudge />
      {/* Scenario HUD (scenarios team): fixed corner panel while a guided scenario runs. */}
      <ScenarioHud />
      {/* Lesson coach (academy): follows the learner through the ad platforms while a lesson is open. */}
      <LessonCoach />
    </div>
  );
}

/** Each simulator is a place of its own: one way back, and the business that is open. */
function BackToLearning() {
  return (
    <>
      <Link href="/simulators" lang="ar" className="ps-focus inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium hover:bg-ps-bar-2">
        <ArrowLeft className="size-4" aria-hidden="true" />
        المحاكيات
      </Link>
      <span aria-hidden="true" className="hidden h-4 w-px bg-ps-bar-2 md:block" />
      <div className="hidden md:block">
        <WorkspaceMenu />
      </div>
    </>
  );
}

/** Platform pages need ad accounts. Nudge to onboarding when the workspace has none. */
function SetupNudge() {
  const { state } = useSim();
  const pathname = usePathname() ?? "";
  if (!state || Object.keys(state.accounts).length > 0) return null;
  if (pathname.startsWith("/onboarding") || pathname.startsWith("/settings") || /^\/campaign-lab(\/|$)/.test(pathname)) return null;
  return (
    <div className="ps-surface flex items-center justify-between gap-3 border-b border-ps-rule bg-ps-card px-3 py-1.5 text-[13px] text-ps-ink-2">
      <p>
        <span className="font-semibold text-ps-ink">This workspace has no ad accounts yet.</span> Pick a brand and some paper money to start.
      </p>
      <Link href="/start" className="ps-focus shrink-0 rounded font-semibold text-ps-primary hover:underline">
        Set up
      </Link>
    </div>
  );
}
