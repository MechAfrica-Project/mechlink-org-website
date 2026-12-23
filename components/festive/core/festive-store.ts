"use client";

import { useSyncExternalStore } from "react";

import {
  getFestivePhase,
  getNewYear,
  getSeasonId,
  msUntilNextDay,
  type FestivePhase,
} from "./season";

export type FestiveState = {
  /** Null outside the season: nothing festive renders or downloads. */
  phase: FestivePhase | null;
  /** False once a visitor turns the decorations off for this season. */
  enabled: boolean;
  newYear: number;
  seasonId: number;
};

const OFF_SEASON: FestiveState = { phase: null, enabled: true, newYear: 0, seasonId: 0 };

let state: FestiveState = OFF_SEASON;
const listeners = new Set<() => void>();

function commit(next: FestiveState) {
  if (
    next.phase === state.phase &&
    next.enabled === state.enabled &&
    next.newYear === state.newYear &&
    next.seasonId === state.seasonId
  ) {
    return;
  }
  state = next;
  listeners.forEach((listener) => listener());
}

/** Storage is unavailable in some private modes; decorations must survive that. */
export function readFlag(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

export function writeFlag(key: string, on: boolean) {
  try {
    if (on) window.localStorage.setItem(key, "1");
    else window.localStorage.removeItem(key);
  } catch {
    // The choice simply lasts for this page view instead.
  }
}

const offKey = (seasonId: number) => `festive:${seasonId}:off`;

/** `?festive=christmas`, `?festive=newyear` or `?festive=off` previews any phase. */
function readPreview(): FestivePhase | "off" | null {
  const value = new URLSearchParams(window.location.search).get("festive");
  return value === "christmas" || value === "newyear" || value === "off" ? value : null;
}

/**
 * Keeps the season in step with the calendar while a page is open. Re-checks at
 * every midnight in Accra, and when a tab wakes up after its timers were paused.
 */
export function startFestiveClock(): () => void {
  const preview = readPreview();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const check = () => {
    clearTimeout(timer);
    const now = new Date();
    const seasonId = getSeasonId(now);
    commit({
      phase: preview === "off" ? null : (preview ?? getFestivePhase(now)),
      enabled: !readFlag(offKey(seasonId)),
      newYear: getNewYear(now),
      seasonId,
    });
    timer = setTimeout(check, msUntilNextDay(now) + 1000);
  };

  const onVisible = () => {
    if (document.visibilityState === "visible") check();
  };

  check();
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisible);
  };
}

export function setFestiveEnabled(enabled: boolean) {
  writeFlag(offKey(state.seasonId), !enabled);
  commit({ ...state, enabled });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useFestive(): FestiveState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => OFF_SEASON,
  );
}

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeToMotion(listener: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeToMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => true,
  );
}
