"use client";

import { useEffect } from "react";

import { emitFestive } from "./core/festive-events";
import { useFestive, usePrefersReducedMotion } from "./core/festive-store";
import { ParticleField } from "./core/ParticleField";
import { GreetingPill } from "./GreetingPill";
import { FESTIVE } from "./palette";

/** Harmattan light: a few warm points adrift, not a snowfall. */
const MOTES = {
  count: 26,
  shape: "mote" as const,
  colors: [FESTIVE.gold, FESTIVE.gold, FESTIVE.goldDeep, FESTIVE.mint],
  sparkColors: [FESTIVE.gold, FESTIVE.goldDeep, FESTIVE.gold, FESTIVE.mint],
  wind: -15,
  fall: 8,
};

const FIREWORKS_AFTER_MS = 1800;

/** Everything festive that belongs to the whole page rather than one component. */
export default function FestiveLayer() {
  const { phase, enabled } = useFestive();
  const still = usePrefersReducedMotion();
  const animated = enabled && !still;

  useEffect(() => {
    if (phase !== "newyear" || !animated) return;
    const timer = setTimeout(() => emitFestive("fireworks", {}), FIREWORKS_AFTER_MS);
    return () => clearTimeout(timer);
  }, [phase, animated]);

  return (
    <>
      {animated && <ParticleField look={MOTES} zIndex={40} />}
      <GreetingPill />
    </>
  );
}
