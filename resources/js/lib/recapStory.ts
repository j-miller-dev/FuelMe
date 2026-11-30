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

export interface PhotoRef { id: number; date: string; url: string }

/** Slides that can carry a photo behind the text: the ones with few rows, so the picture is not buried. */
export const PHOTO_KINDS = ['intro', 'volume', 'sessions', 'consistency', 'improved', 'outro']

/** Which photo goes behind which slide (null = none). Photos are spread evenly over the eligible slides, oldest first, and never repeated unless there are more slides than photos. */
export function photoPlan(kinds: string[], photos: PhotoRef[]): (PhotoRef | null)[] {
  const out: (PhotoRef | null)[] = kinds.map(() => null)
  const slots = kinds.map((k, i) => (PHOTO_KINDS.includes(k) ? i : -1)).filter((i) => i >= 0)
  const E = slots.length
  const P = photos.length
  if (!E || !P) return out
  if (P >= E) slots.forEach((s, k) => { out[s] = photos[Math.floor((k * P) / E)]! })
  else photos.forEach((p, j) => { out[slots[P === 1 ? 0 : Math.round((j * (E - 1)) / (P - 1))]!] = p })
  return out
}

/** The track a month starts with: the same month always starts with the same one, so a recap sounds the same each time. */
export function defaultTrack(month: string, n: number): number {
  if (n <= 0) return 0
  let h = 0
  for (const c of month) h = (h * 31 + c.charCodeAt(0)) % 9973
  return h % n
}

/** Volume while fading from `from` to `to` over `ms`. */
export function fade(from: number, to: number, elapsed: number, ms: number): number {
  const t = ms <= 0 ? 1 : Math.min(1, Math.max(0, elapsed / ms))
  return from + (to - from) * t
}

/** Largest size that fits inside max x max without changing the shape and without enlarging. */
export function fitWithin(w: number, h: number, max: number): { w: number; h: number } {
  const k = Math.min(1, max / Math.max(w, h))
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) }
}
