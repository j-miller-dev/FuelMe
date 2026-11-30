/** Pure timing helpers for the recap story player (no React, no images). Time is passed in, so everything here is testable. */

export const SLIDE_MS = 6000
export const COUNT_MS = 1400

export const easeOutCubic = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3)

/** The number shown while counting up: `elapsed` ms into a `ms` long count, ending exactly on `value`. */
export function countValue(value: number, elapsed: number, ms = COUNT_MS, decimals = 0): number {
  if (!(elapsed > 0)) return 0
  if (elapsed >= ms) return value
  const f = 10 ** decimals
  return Math.floor(value * easeOutCubic(elapsed / ms) * f) / f
}

export function formatCount(n: number, decimals: number): string {
  return n.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
}

/** Where the story is `elapsed` ms after it started on slide `start`: the slide, how far through it (0-1), and whether it ran out. */
export function position(start: number, elapsed: number, n: number, ms = SLIDE_MS): { index: number; progress: number; done: boolean } {
  if (n <= 0) return { index: 0, progress: 0, done: true }
  const total = start * ms + Math.max(0, elapsed)
  const idx = Math.floor(total / ms)
  if (idx >= n) return { index: n - 1, progress: 1, done: true }
  return { index: idx, progress: (total - idx * ms) / ms, done: false }
}

/** Tap zones: the left third goes back, the rest goes forward. Never leaves the list. */
export function step(index: number, n: number, x: number, width: number): number {
  const back = width > 0 && x / width < 1 / 3
  return Math.max(0, Math.min(n - 1, index + (back ? -1 : 1)))
}

/** Each segment of the top progress bar: 1 for slides already seen, the live fraction for the current one, 0 after. */
export function bars(index: number, progress: number, n: number): number[] {
  return Array.from({ length: n }, (_, i) => (i < index ? 1 : i === index ? Math.min(1, Math.max(0, progress)) : 0))
}
