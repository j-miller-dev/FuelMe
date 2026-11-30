/** Pure helpers for the year grid (no images, no React): which shade a day gets for the metrics you picked, and the Monday-first week columns. */

export type Metric = 'kcal' | 'protein' | 'carbs' | 'sleep' | 'water' | 'sessions' | 'hiit' | 'sun' | 'vitd' | 'creatine' | 'weighed'

export interface GridDay {
  date: string
  pending?: boolean
  hits?: Record<string, boolean | null>
  levels?: Record<string, number>
  xp?: number
}

export const METRIC_LABEL: Record<Metric, string> = {
  kcal: 'Calories', protein: 'Protein', carbs: 'Carbs', sleep: 'Sleep', water: 'Water', sessions: 'Sessions', hiit: 'HIIT',
  sun: 'Daylight', vitd: 'Vitamin D', creatine: 'Creatine', weighed: 'Weigh-in',
}

export const METRIC_GROUPS: { title: string; keys: Metric[] }[] = [
  { title: 'Food', keys: ['kcal', 'protein', 'carbs'] },
  { title: 'Body', keys: ['sleep', 'water', 'sun', 'vitd', 'creatine', 'weighed'] },
  { title: 'Training', keys: ['sessions', 'hiit'] },
]

export const ALL_METRICS = METRIC_GROUPS.flatMap((g) => g.keys)

/** Shade 0-4 for one day. `known` is false when none of the chosen things has any data for that day (shown as a plain empty square, never as a miss). */
export function cellFor(day: GridDay | undefined, selected: Metric[]): { level: 0 | 1 | 2 | 3 | 4; known: boolean; hit: number } {
  if (!day || day.pending || !day.hits || !selected.length) return { level: 0, known: false, hit: 0 }
  const h = day.hits
  const known = selected.some((m) => h[m] !== null && h[m] !== undefined)
  const hit = selected.filter((m) => h[m] === true).length
  if (selected.length === 1) {
    const l = Math.max(0, Math.min(4, Math.round(day.levels?.[selected[0]!] ?? 0)))
    return { level: l as 0 | 1 | 2 | 3 | 4, known, hit }
  }
  const level = hit === 0 ? 0 : Math.max(1, Math.ceil((hit / selected.length) * 4))
  return { level: Math.min(4, level) as 0 | 1 | 2 | 3 | 4, known, hit }
}

export interface Col { cells: { date: string; future: boolean }[]; month: string | null }

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const add = (d: string, n: number) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10) + n)).toISOString().slice(0, 10)
const dow = (d: string) => (new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7 // Monday = 0

/** `weeks` Monday-first columns ending with the week that holds `today`; days after today are marked `future`. A month label sits on the column that holds the 1st of a month (and on the first column). */
export function columns(today: string, weeks: number): Col[] {
  const start = add(today, -((weeks - 1) * 7 + dow(today)))
  const out: Col[] = []
  for (let w = 0; w < weeks; w++) {
    const cells = Array.from({ length: 7 }, (_, i) => { const date = add(start, w * 7 + i); return { date, future: date > today } })
    const firstOfMonth = cells.find((c) => c.date.slice(8, 10) === '01')
    const label = firstOfMonth ?? (w === 0 ? cells[0]! : undefined)
    const month = label ? MONTHS[+label.date.slice(5, 7) - 1]! : null
    out.push({ cells, month })
  }
  return out
}

/** Active days (at least one chosen thing hit) and the best single week, over the days given. */
export function summary(days: GridDay[], selected: Metric[]): { active: number; tracked: number; bestWeek: number } {
  let active = 0
  let tracked = 0
  const weeks = new Map<string, number>()
  for (const d of days) {
    const c = cellFor(d, selected)
    if (c.known) tracked++
    if (c.hit > 0) {
      active++
      const wk = add(d.date, -dow(d.date))
      weeks.set(wk, (weeks.get(wk) ?? 0) + 1)
    }
  }
  return { active, tracked, bestWeek: Math.max(0, ...weeks.values()) }
}
