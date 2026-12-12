// Small helpers shared by the playful bits of the UI.

/** A light buzz on phones that support it (Android). Silently does nothing elsewhere. */
export function vibrate(ms = 15): void {
  try { navigator.vibrate?.(ms) } catch { /* not supported */ }
}

/** True when the user asked the OS for less motion. Read once; components also get Motion's MotionConfig. */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Deterministic pseudo-random numbers, so effects look the same on every render. */
export function seeded(seed: number): () => number {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}
