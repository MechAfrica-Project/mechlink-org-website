/** Lets the greeting set off effects drawn by components it knows nothing about. */
type FestiveEvents = {
  /** A breath of Harmattan wind. `strength` of 1 is a firm gust. */
  gust: { strength: number };
  /** Fireworks in viewport pixels. Without `at`, the field picks the spots. */
  fireworks: { at?: { x: number; y: number }[]; instant?: boolean };
  /** Replays the mechlink.org light sequence. */
  sweep: Record<string, never>;
};

const target = typeof window === "undefined" ? null : new EventTarget();

export function emitFestive<K extends keyof FestiveEvents>(name: K, detail: FestiveEvents[K]) {
  target?.dispatchEvent(new CustomEvent(name, { detail }));
}

export function onFestive<K extends keyof FestiveEvents>(
  name: K,
  handler: (detail: FestiveEvents[K]) => void,
): () => void {
  const listener = (event: Event) => handler((event as CustomEvent<FestiveEvents[K]>).detail);
  target?.addEventListener(name, listener);
  return () => target?.removeEventListener(name, listener);
}
