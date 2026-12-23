"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";

import { emitFestive } from "./core/festive-events";
import {
  readFlag,
  setFestiveEnabled,
  useFestive,
  usePrefersReducedMotion,
  writeFlag,
} from "./core/festive-store";
import { nsorommaPath } from "./core/nsoromma";
import { FESTIVE } from "./palette";

const STAR = nsorommaPath(11);
const EASE = [0.16, 1, 0.3, 1] as const;
const INTRO_AT_MS = 2600;
const INTRO_FOR_MS = 6500;

/**
 * A star above the theme switch. It introduces itself with a short greeting
 * once per visitor, then opens a fuller one, and the off switch, when pressed.
 */
export function GreetingPill() {
  const { phase, enabled, newYear, seasonId } = useFestive();
  const still = usePrefersReducedMotion();
  const [open, setOpen] = useState(false);
  const [intro, setIntro] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const isNewYear = phase === "newyear";
  const seenKey = `festive:${seasonId}:${phase}:greeted`;

  useEffect(() => {
    if (!enabled || readFlag(seenKey)) return;
    const show = setTimeout(() => {
      writeFlag(seenKey, true);
      setIntro(true);
    }, INTRO_AT_MS);
    return () => clearTimeout(show);
  }, [enabled, seenKey]);

  useEffect(() => {
    if (!intro) return;
    const hide = setTimeout(() => setIntro(false), INTRO_FOR_MS);
    return () => clearTimeout(hide);
  }, [intro]);

  const close = () => {
    setOpen(false);
    toggleRef.current?.focus({ preventScroll: true });
  };

  const onToggle = () => {
    setIntro(false);
    if (enabled) setOpen((value) => !value);
    else setFestiveEnabled(true);
  };

  const label = !enabled ? "Turn on decorations" : open ? "Close greeting" : "Open our greeting";

  return (
    <div
      data-festive="greeting"
      className="fixed bottom-5 right-5 z-[45] flex flex-col items-end gap-3 md:bottom-[76px]"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) close();
      }}
    >
      <AnimatePresence>
        {open && enabled && (
          <motion.section
            id={panelId}
            aria-label="Season's greetings from MechLink"
            className="relative w-[min(372px,calc(100vw-40px))] origin-bottom-right rounded-[20px] border border-steel bg-void p-7 shadow-[0_24px_64px_-16px_rgba(10,31,23,0.35)]"
            initial={still ? false : { opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: still ? 0 : 10, scale: still ? 1 : 0.97 }}
            transition={{ duration: 0.45, ease: EASE }}
          >
            <button
              type="button"
              onClick={close}
              aria-label="Close greeting"
              className="absolute right-3 top-3 grid h-10 w-10 cursor-pointer place-items-center rounded-full text-slate transition-colors hover:bg-graphite hover:text-cloud"
            >
              <X className="h-4 w-4" />
            </button>
            <p className="text-[44px] font-black leading-[0.95] tracking-tighter text-cloud" lang="ak">
              Afehyia pa
            </p>
            <p className="mt-4 text-base leading-relaxed text-silver">
              {isNewYear
                ? `Happy New Year from all of us at MechLink. Here's to what we build together in ${newYear}.`
                : "Merry Christmas from all of us at MechLink. Thank you for building with us this year."}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
              {!still && (
                <button
                  type="button"
                  className="min-h-11 cursor-pointer rounded-full bg-accent-primary px-6 text-sm font-bold text-void transition-transform hover:scale-105 active:scale-95"
                  onClick={() => {
                    emitFestive("sweep", {});
                    emitFestive("gust", { strength: 1 });
                    if (isNewYear) emitFestive("fireworks", {});
                  }}
                >
                  {isNewYear ? "Light the fireworks" : "Light the line"}
                </button>
              )}
              <button
                type="button"
                className="text-link-hover min-h-11 cursor-pointer text-sm font-medium text-silver hover:text-cloud"
                onClick={() => {
                  setFestiveEnabled(false);
                  close();
                }}
              >
                Turn off decorations
              </button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <button
        ref={toggleRef}
        type="button"
        onClick={onToggle}
        aria-label={label}
        title={label}
        aria-expanded={enabled ? open : undefined}
        aria-controls={open ? panelId : undefined}
        className="flex h-[42px] cursor-pointer items-center rounded-full border border-steel bg-carbon/90 shadow-[0_8px_24px_rgba(0,0,0,0.12)] backdrop-blur-xl transition-colors hover:border-ash"
      >
        <motion.span
          className="block overflow-hidden whitespace-nowrap text-sm font-medium text-cloud"
          initial={false}
          animate={{ width: intro ? "auto" : 0, opacity: intro ? 1 : 0 }}
          transition={{ duration: still ? 0 : 0.6, ease: EASE }}
          aria-hidden="true"
        >
          <span className="pl-5 pr-1">
            {isNewYear ? "Afehyia pa. Happy New Year." : "Afehyia pa. Merry Christmas."}
          </span>
        </motion.span>
        <span className="grid h-10 w-10 place-items-center">
          <svg width="26" height="26" viewBox="-13 -13 26 26" aria-hidden="true">
            <path
              d={STAR}
              fillRule="evenodd"
              fill={enabled ? FESTIVE.gold : "none"}
              stroke={enabled ? FESTIVE.goldDeep : "var(--color-slate)"}
              strokeWidth="0.9"
            />
          </svg>
        </span>
      </button>
    </div>
  );
}
