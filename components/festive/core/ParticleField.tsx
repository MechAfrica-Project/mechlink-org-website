"use client";

import { useEffect, useRef } from "react";

import { onFestive } from "./festive-events";
import type { Burst, ParticleCommand, ParticleConfig } from "./particle-engine";
import type { WorkerMessage } from "./particles.worker";

type FieldLook = Pick<
  ParticleConfig,
  "count" | "shape" | "colors" | "sparkColors" | "wind" | "fall"
>;

type Runner = { send: (command: ParticleCommand) => void; stop: () => void };

const maxDpr = () => Math.min(window.devicePixelRatio || 1, 1.5);

/** Fewer pieces on phones and modest hardware, and none when saving data. */
function pickCount(base: number): number {
  const { connection, hardwareConcurrency } = navigator as Navigator & {
    connection?: { saveData?: boolean };
  };
  if (connection?.saveData) return 0;
  const screen = window.innerWidth < 768 ? 0.45 : 1;
  const hardware = (hardwareConcurrency ?? 4) <= 4 ? 0.65 : 1;
  return Math.round(base * screen * hardware);
}

function addCanvas(host: HTMLElement): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "display:block;width:100%;height:100%";
  host.replaceChildren(canvas);
  return canvas;
}

function runOnMainThread(host: HTMLElement, config: ParticleConfig): Runner {
  const queue: ParticleCommand[] = [];
  let send = (command: ParticleCommand) => {
    queue.push(command);
  };
  let stop = () => {};
  let cancelled = false;

  void import("./particle-engine").then(({ ParticleEngine }) => {
    if (cancelled) return;
    const engine = new ParticleEngine(addCanvas(host), config);
    queue.forEach((command) => engine.handle(command));
    send = (command) => engine.handle(command);
    stop = () => engine.destroy();
  });

  return {
    send: (command) => send(command),
    stop: () => {
      cancelled = true;
      stop();
    },
  };
}

function runInWorker(host: HTMLElement, config: ParticleConfig): Runner {
  const canvas = addCanvas(host);
  const worker = new Worker(new URL("./particles.worker.ts", import.meta.url), { type: "module" });
  let runner: Runner = {
    send: (command) => worker.postMessage(command satisfies WorkerMessage),
    stop: () => worker.terminate(),
  };

  worker.addEventListener("error", () => {
    worker.terminate();
    runner = runOnMainThread(host, config);
  });

  const offscreen = canvas.transferControlToOffscreen();
  worker.postMessage({ type: "init", canvas: offscreen, config } satisfies WorkerMessage, [
    offscreen,
  ]);

  return { send: (command) => runner.send(command), stop: () => runner.stop() };
}

const canUseWorker = () =>
  typeof Worker !== "undefined" && "transferControlToOffscreen" in HTMLCanvasElement.prototype;

/** Where fireworks open when nobody says otherwise: high up, clear of the edges. */
function scatterBursts(width: number, height: number): Burst[] {
  const size = Math.max(70, Math.min(170, width * 0.13));
  return [0.24, 0.72, 0.48].map((share, index) => ({
    x: width * share,
    y: height * (0.24 + 0.1 * (index % 2)),
    size: size * (index === 2 ? 1.2 : 1),
    delay: index * 0.55,
  }));
}

export function ParticleField({
  look,
  className,
  zIndex,
}: {
  look: FieldLook;
  className?: string;
  zIndex: number;
}) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const size = () => ({ width: window.innerWidth, height: window.innerHeight, dpr: maxDpr() });
    const config: ParticleConfig = { ...look, ...size(), count: pickCount(look.count) };
    const runner = (canUseWorker() ? runInWorker : runOnMainThread)(host, config);

    // Input arrives far more often than frames do, so it is sent once per frame.
    let frame = 0;
    let scrolled = window.scrollY;
    let pointer: { x: number; y: number; vx: number; vy: number; time: number } | null = null;
    let pointerMoved = false;

    const presence = () => (window.scrollY > window.innerHeight * 0.75 ? 0.4 : 1);

    const flush = () => {
      frame = 0;
      const dy = window.scrollY - scrolled;
      if (dy) {
        scrolled = window.scrollY;
        runner.send({ type: "scroll", dy, presence: presence() });
      }
      if (pointerMoved && pointer) {
        pointerMoved = false;
        const { x, y, vx, vy } = pointer;
        runner.send({ type: "pointer", x, y, vx, vy });
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(flush);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const time = event.timeStamp;
      const { clientX: x, clientY: y } = event;
      const seconds = pointer ? Math.max(0.008, (time - pointer.time) / 1000) : 1;
      const vx = pointer ? (x - pointer.x) / seconds : 0;
      const vy = pointer ? (y - pointer.y) / seconds : 0;
      pointer = { x, y, vx, vy, time };
      pointerMoved = true;
      schedule();
    };
    const onResize = () => runner.send({ type: "resize", ...size() });
    const onVisibility = () =>
      runner.send({ type: "running", value: document.visibilityState === "visible" });

    runner.send({ type: "scroll", dy: 0, presence: presence() });
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);

    const offGust = onFestive("gust", ({ strength }) => runner.send({ type: "gust", strength }));
    const offFireworks = onFestive("fireworks", ({ at, instant }) => {
      const { width, height } = size();
      const bursts = at
        ? at.map((spot, index) => ({ ...spot, size: 96, delay: index * 0.3, instant }))
        : scatterBursts(width, height);
      runner.send({ type: "fireworks", bursts });
    });

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      offGust();
      offFireworks();
      runner.stop();
      host.replaceChildren();
    };
  }, [look]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      data-festive="particles"
      className={className}
      style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex }}
    />
  );
}
