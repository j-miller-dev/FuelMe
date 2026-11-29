/** Muscle heatmap helpers. Pure. `days` = local date -> Hevy muscle name -> hard sets that day (secondary muscles already count half). */
export type Days = Record<string, Record<string, number>>

export const RANGES = [
  { key: 'today', label: 'Today', n: 1 },
  { key: '3d', label: '3 days', n: 3 },
  { key: '7d', label: '7 days', n: 7 },
  { key: '14d', label: '14 days', n: 14 },
] as const
export type RangeKey = (typeof RANGES)[number]['key']

/** The main muscle groups listed as "not hit" when they have no sets. Neck, adductors and abductors are left off so the list stays useful. */
export const MAIN_MUSCLES = ['chest', 'upper_back', 'lats', 'shoulders', 'biceps', 'triceps', 'forearms', 'abdominals', 'lower_back', 'quadriceps', 'hamstrings', 'glutes', 'calves'] as const

const dayNum = (ymd: string): number => Math.floor(Date.parse(`${ymd}T12:00:00Z`) / 86_400_000)
export const daysBetween = (from: string, to: string): number => dayNum(to) - dayNum(from)

/** Sets per muscle over the last `n` days ending `today` (today counts as day 1). */
export function windowSets(days: Days, today: string, n: number): Record<string, number> {
  const out: Record<string, number> = {}
  for (const [d, muscles] of Object.entries(days)) {
    const ago = daysBetween(d, today)
    if (ago < 0 || ago >= n) continue
    for (const [m, s] of Object.entries(muscles)) out[m] = (out[m] ?? 0) + s
  }
  return out
}

/** Whole days since each muscle last had a set (0 = today). Muscles never hit in the data are absent. */
export function lastHit(days: Days, today: string): Record<string, number> {
  const out: Record<string, number> = {}
  for (const [d, muscles] of Object.entries(days)) {
    const ago = daysBetween(d, today)
    if (ago < 0) continue
    for (const m of Object.keys(muscles)) if (out[m] === undefined || ago < out[m]!) out[m] = ago
  }
  return out
}

/** Main muscle groups with no sets in the window. */
export function notHit(sets: Record<string, number>): string[] {
  return MAIN_MUSCLES.filter((m) => !(sets[m]! > 0))
}

export function agoText(n: number): string {
  return n === 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`
}
