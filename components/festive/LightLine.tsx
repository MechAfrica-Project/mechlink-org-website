"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

import { emitFestive, onFestive } from "./core/festive-events";
import { usePrefersReducedMotion } from "./core/festive-store";
import { nsorommaPath } from "./core/nsoromma";
import styles from "./festive.module.css";
import { FESTIVE } from "./palette";

const STAR = nsorommaPath(13);
const BULB_GAP = 58;
const SAG = 9;
const SWEEP_STEP_MS = 42;

type Layout = { wire: string; bulbs: { x: number; y: number }[]; starX: number };

/** One shallow curve per bulb gap, ending at the star on the right. */
function layOut(width: number): Layout {
  const gutter = Math.min(64, Math.max(16, width * 0.05));
  const starX = width - gutter - 13;
  const count = Math.max(5, Math.round((starX - gutter) / BULB_GAP));
  const gap = starX / (count + 0.5);
  let wire = "M0 0";
  const bulbs = Array.from({ length: count }, (_, index) => {
    const from = index * gap;
    wire += `Q${from + gap / 2} ${SAG * 2} ${from + gap} 0`;
    return { x: from + gap / 2, y: SAG };
  });
  wire += `Q${starX - gap / 4} ${SAG} ${starX} 0H${width}`;
  return { wire, bulbs, starX };
}

/**
 * A line of lights under the navigation that switches on as the page is read.
 * The last thing to light is the star, when the visitor reaches the end.
 */
export default function LightLine() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const still = usePrefersReducedMotion();
  const layout = useMemo(() => layOut(width), [width]);
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");

  useEffect(() => {
    const element = hostRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = hostRef.current;
    if (!element || !width) return;
    // Classes are set directly: scrolling should not re-render the navigation.
    const lights = Array.from(element.querySelectorAll<SVGGElement>("[data-light]"));
    const timers: ReturnType<typeof setTimeout>[] = [];
    let sweeping = false;
    let frame = 0;
    let starWasLit = true; // Loading a page already at its end is not an arrival.

    const show = (count: number) =>
      lights.forEach((light, index) => light.classList.toggle(styles.lit, index < count));

    const read = () => {
      frame = 0;
      if (sweeping) return;
      const distance = document.documentElement.scrollHeight - window.innerHeight;
      const progress = distance > 0 ? Math.min(1, window.scrollY / distance) : 1;
      const arrived = progress > 0.985;
      show(arrived ? lights.length : 1 + Math.floor(progress * (lights.length - 1)));
      if (arrived && !starWasLit) {
        const box = lights[lights.length - 1].getBoundingClientRect();
        emitFestive("fireworks", {
          at: [{ x: box.left + box.width / 2, y: box.top + box.height / 2 }],
          instant: true,
        });
      }
      starWasLit = arrived;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };

    /** Runs the whole line on, holds it, then settles back to the reading position. */
    const sweep = () => {
      if (still) return;
      timers.splice(0).forEach(clearTimeout);
      sweeping = true;
      show(0);
      lights.forEach((light, index) => {
        timers.push(setTimeout(() => light.classList.add(styles.lit), index * SWEEP_STEP_MS));
      });
      const settleAt = lights.length * SWEEP_STEP_MS + 1100;
      lights.forEach((_, index) => {
        const remaining = lights.length - index;
        timers.push(setTimeout(() => show(remaining), settleAt + index * SWEEP_STEP_MS * 0.7));
      });
      timers.push(
        setTimeout(() => {
          sweeping = false;
          read();
        }, settleAt + lights.length * SWEEP_STEP_MS * 0.7),
      );
    };

    read();
    sweep();
    const offSweep = onFestive("sweep", sweep);
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      timers.forEach(clearTimeout);
      offSweep();
      window.removeEventListener("scroll", schedule);
    };
  }, [width, still]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      data-festive="light-line"
      className="pointer-events-none absolute inset-x-0 top-full h-10"
    >
      {width > 0 && (
        <svg width={width} height="40" className="overflow-visible">
          <defs>
            <radialGradient id={`${id}lamp`}>
              <stop offset="0" stopColor={FESTIVE.gold} stopOpacity="0.75" />
              <stop offset="0.4" stopColor={FESTIVE.gold} stopOpacity="0.28" />
              <stop offset="1" stopColor={FESTIVE.gold} stopOpacity="0" />
            </radialGradient>
          </defs>
          <path d={layout.wire} fill="none" stroke="var(--color-slate)" strokeWidth="1" />
          {layout.bulbs.map(({ x, y }) => (
            <g key={x} data-light transform={`translate(${x} ${y + 5})`}>
              <circle r="19" fill={`url(#${id}lamp)`} className={styles.halo} />
              <path d="M0-5V-3" stroke="var(--color-slate)" />
              <circle r="3.6" className={styles.bulb} />
            </g>
          ))}
          <g data-light transform={`translate(${layout.starX} 17)`}>
            <circle r="38" fill={`url(#${id}lamp)`} className={styles.halo} />
            <path d="M0-17V-12" stroke="var(--color-slate)" />
            <path d={STAR} fillRule="evenodd" className={styles.star} />
          </g>
        </svg>
      )}
    </div>
  );
}
