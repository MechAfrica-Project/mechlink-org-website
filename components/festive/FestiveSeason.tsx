"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";

import { startFestiveClock, useFestive } from "./core/festive-store";

const FestiveLayer = dynamic(() => import("./FestiveLayer"), { ssr: false });

/**
 * The season switch. It ships on every page all year but weighs almost nothing:
 * the decorations are a separate download that is only requested in season.
 */
export function FestiveSeason() {
  const { phase } = useFestive();
  useEffect(() => startFestiveClock(), []);
  return phase ? <FestiveLayer /> : null;
}

const LightLine = dynamic(() => import("./LightLine"), { ssr: false });
const StarLanterns = dynamic(() => import("./StarLanterns"), { ssr: false });

/** Hangs from the bottom edge of the navigation. */
export function FestiveLightLine() {
  const { phase, enabled } = useFestive();
  return phase && enabled ? <LightLine /> : null;
}

/** Hangs in the home page hero, between the photo collage and the headline. */
export function FestiveLanterns() {
  const { phase, enabled } = useFestive();
  return phase && enabled ? <StarLanterns /> : null;
}

/** The navigation's greeting in season, or null to keep its usual message. */
export function useFestiveMessage(): string | null {
  const { phase, enabled } = useFestive();
  if (!phase || !enabled) return null;
  return phase === "christmas" ? "Afehyia pa. Merry Christmas from MechLink." : "Afehyia pa. Happy New Year from MechLink.";
}
