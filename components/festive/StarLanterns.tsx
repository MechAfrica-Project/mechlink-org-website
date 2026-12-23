"use client";

import { useEffect, useId, useRef } from "react";

import { onFestive } from "./core/festive-events";
import { usePrefersReducedMotion } from "./core/festive-store";
import { nsorommaPath } from "./core/nsoromma";
import styles from "./festive.module.css";
import { FESTIVE } from "./palette";

/**
 * A pair, placed in the clear space between the headline and the photo collage.
 * `at` is a share of the hero's width; `drop` is how far each one hangs. That
 * space only exists on wide screens, so narrower ones go without.
 */
const LANTERNS = [
  { at: 0.528, drop: 408, size: 56, delay: 0.5 },
  { at: 0.574, drop: 566, size: 28, delay: 1.1 },
];

const polygon = (radius: number, turn = 0) =>
  `${Array.from({ length: 8 }, (_, point) => {
    const angle = ((point + turn) * Math.PI) / 4 - Math.PI / 2;
    return `${point ? "L" : "M"}${(Math.cos(angle) * radius).toFixed(2)} ${(Math.sin(angle) * radius).toFixed(2)}`;
  }).join("")}Z`;

/** Straight lines from each point to its third neighbour: a star made of links. */
const links = (radius: number) =>
  Array.from({ length: 8 }, (_, point) => {
    const spot = (index: number) => {
      const angle = (index * Math.PI) / 4 - Math.PI / 2;
      return `${(Math.cos(angle) * radius).toFixed(2)} ${(Math.sin(angle) * radius).toFixed(2)}`;
    };
    return `M${spot(point)}L${spot(point + 3)}`;
  }).join("");

function Lantern({ size, glowId, delay }: { size: number; glowId: string; delay: number }) {
  const line = { pathLength: 1, fill: "none", stroke: FESTIVE.goldDeep, strokeLinejoin: "round" as const };
  return (
    <>
      <circle r={size * 2.1} fill={`url(#${glowId})`} className={styles.breathe} />
      <path d={polygon(size)} className={styles.fill} style={{ animationDelay: `${delay + 1.5}s` }} fill={FESTIVE.lamp} fillOpacity="0.34" />
      <path d={links(size)} {...line} strokeWidth="1.1" className={styles.draw} style={{ animationDelay: `${delay}s` }} />
      <path d={polygon(size)} {...line} strokeWidth="1.4" className={styles.draw} style={{ animationDelay: `${delay + 0.5}s` }} />
      <path
        d={nsorommaPath(size * 0.5)}
        fill={FESTIVE.gold}
        fillRule="evenodd"
        className={styles.fill}
        style={{ animationDelay: `${delay + 1.7}s` }}
      />
      {Array.from({ length: 8 }, (_, point) => {
        const angle = (point * Math.PI) / 4;
        return (
          <circle
            key={point}
            cx={(Math.cos(angle) * size).toFixed(2)}
            cy={(Math.sin(angle) * size).toFixed(2)}
            r="2.4"
            fill={FESTIVE.goldDeep}
            className={styles.fill}
            style={{ animationDelay: `${delay + 0.12 * point}s` }}
          />
        );
      })}
    </>
  );
}

/** Paper-star lanterns hung in the hero, each a small network of joined points. */
export default function StarLanterns() {
  const hostRef = useRef<HTMLDivElement>(null);
  const still = usePrefersReducedMotion();
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");

  useEffect(() => {
    const host = hostRef.current;
    if (!host || still) return;
    const lanterns = Array.from(host.querySelectorAll<HTMLElement>("[data-lantern]"));
    const swings = lanterns.map((_, index) => ({ angle: 0.1 - index * 0.06, speed: 0, turn: index }));
    let frame = 0;
    let last = 0;
    let time = 0;
    let scrolled = window.scrollY;

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = last ? Math.min((now - last) / 1000, 0.04) : 1 / 60;
      last = now;
      time += dt;
      const moved = window.scrollY - scrolled;
      scrolled = window.scrollY;
      lanterns.forEach((lantern, index) => {
        const swing = swings[index];
        // Longer threads swing more slowly, as real ones do.
        const pull = 980 / LANTERNS[index].drop;
        const breeze = 0.16 * Math.sin(time * 0.7 + index * 1.9);
        const nudge = Math.max(-40, Math.min(40, moved)) * 0.0004 * (index % 2 ? 1 : -1);
        swing.speed += (-pull * Math.sin(swing.angle) - 0.5 * swing.speed + breeze) * dt + nudge;
        swing.angle = Math.max(-0.2, Math.min(0.2, swing.angle + swing.speed * dt));
        lantern.style.transform = `rotate(${swing.angle.toFixed(4)}rad)`;
      });
    };

    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      if (entry.isIntersecting) frame = requestAnimationFrame(tick);
    });
    observer.observe(host);
    const offGust = onFestive("gust", ({ strength }) =>
      swings.forEach((swing) => {
        swing.speed -= 0.22 * strength;
      }),
    );
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      offGust();
    };
  }, [still]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      data-festive="lanterns"
      className="pointer-events-none absolute inset-0 z-[15] hidden overflow-hidden xl:block"
    >
      {LANTERNS.map(({ at, drop, size, delay }) => (
        <div
          key={at}
          data-lantern
          className="absolute top-0 origin-top"
          style={{ left: `${at * 100}%` }}
        >
          <svg width="1" height={drop + size} className="overflow-visible">
            <defs>
              <radialGradient id={`${id}${size}`}>
                <stop offset="0" stopColor={FESTIVE.gold} stopOpacity="0.42" />
                <stop offset="1" stopColor={FESTIVE.gold} stopOpacity="0" />
              </radialGradient>
            </defs>
            <path d={`M0 0V${drop - size}`} stroke="var(--color-slate)" strokeWidth="1" />
            <g transform={`translate(0 ${drop})`}>
              <Lantern size={size} glowId={`${id}${size}`} delay={delay} />
            </g>
          </svg>
        </div>
      ))}
    </div>
  );
}
