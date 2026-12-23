/** Runs the particle engine off the main thread, so scrolling never waits for it. */
import { ParticleEngine, type ParticleCommand, type ParticleConfig } from "./particle-engine";

export type WorkerMessage =
  | { type: "init"; canvas: OffscreenCanvas; config: ParticleConfig }
  | ParticleCommand;

let engine: ParticleEngine | null = null;

self.addEventListener("message", ({ data }: MessageEvent<WorkerMessage>) => {
  if (data.type === "init") engine = new ParticleEngine(data.canvas, data.config);
  else engine?.handle(data);
});
