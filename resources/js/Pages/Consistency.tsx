import { Head } from '@inertiajs/react'
import { Sparkles, Trophy } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import AppLayout from '@/layouts/AppLayout'
import { ALL_METRICS, cellFor, columns, METRIC_GROUPS, METRIC_LABEL, summary, type GridDay, type Metric } from '@/lib/consistencyGrid'
import { mix } from '@/lib/muscleMap'

interface Raw {
  logged: boolean; kcal: { e: number; t: number } | null; protein: { e: number; t: number } | null; carbs: { e: number; t: number } | null
  sleepMin: number | null; sleepTargetMin: number; waterMl: number; waterTargetMl: number; sessions: number; hiit: number
}
interface Day extends GridDay { raw?: Raw; today?: boolean }
interface Grid {
  days: Day[]; today: string; weeks: number; pending: number
  level: { level: number; into: number; need: number; pct: number; xp: number }
  targets: { sleepMin: number; waterMl: number }
}

const KEY = 'fuel.consistency.metrics'
const RANGES = [{ w: 13, label: '3 months' }, { w: 26, label: '6 months' }, { w: 52, label: 'Year' }]
const DEFAULT: Metric[] = ['protein', 'sleep', 'water', 'sessions']

function useTheme() {
  const [t, setT] = useState({ accent: '#0A7F58', base: '#E9EDF1' })
  useEffect(() => {
    const read = () => {
      const cs = getComputedStyle(document.documentElement)
      const v = (n: string, d: string) => (/^#[0-9a-f]{6}$/i.test(cs.getPropertyValue(n).trim()) ? cs.getPropertyValue(n).trim() : d)
      setT({ accent: v('--accent', '#0A7F58'), base: v('--raised', '#E9EDF1') })
    }
    read()
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    mq.addEventListener('change', read)
    return () => mq.removeEventListener('change', read)
  }, [])
  return t
}

const hm = (m: number) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`
const nice = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })

function detail(m: Metric, d: Day): string {
  const r = d.raw
  const h = d.hits?.[m]
  const word = h === true ? 'hit' : h === false ? 'not quite' : 'no data'
  if (!r) return word
  const f = (x: { e: number; t: number } | null, u: string) => (x && r.logged ? `${Math.round(x.e)} of ${Math.round(x.t)} ${u}` : 'no data')
  switch (m) {
    case 'kcal': return f(r.kcal, 'kcal')
    case 'protein': return f(r.protein, 'g')
    case 'carbs': return f(r.carbs, 'g')
    case 'sleep': return r.sleepMin === null ? 'no data' : `${hm(r.sleepMin)} (goal ${hm(r.sleepTargetMin)})`
    case 'water': return r.waterMl ? `${(r.waterMl / 1000).toFixed(1)} L of ${(r.waterTargetMl / 1000).toFixed(1)} L` : 'no data'
    case 'sessions': return r.sessions ? `${r.sessions} done` : 'none'
    case 'hiit': return r.hiit ? 'done' : 'none'
    default: return h ? 'yes' : 'no data'
  }
}

export default function Consistency({ grid }: { grid: Grid }) {
  const theme = useTheme()
  const [sel, setSel] = useState<Metric[]>(DEFAULT)
  const [weeks, setWeeks] = useState(26)
  const [pick, setPick] = useState<string | null>(null)
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) ?? 'null')
      if (Array.isArray(s) && s.every((x) => ALL_METRICS.includes(x)) && s.length) setSel(s)
    } catch { /* light preference only */ }
  }, [])
  const toggle = (m: Metric) => {
    const next = sel.includes(m) ? sel.filter((x) => x !== m) : [...sel, m]
    if (!next.length) return
    setSel(next)
    try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* ignore */ }
  }

  const byDate = useMemo(() => new Map(grid.days.map((d) => [d.date, d])), [grid.days])
  const cols = useMemo(() => columns(grid.today, weeks), [grid.today, weeks])
  const shown = useMemo(() => grid.days.filter((d) => d.date >= cols[0]!.cells[0]!.date), [grid.days, cols])
  const sum = useMemo(() => summary(shown, sel), [shown, sel])
  const shade = (l: number) => (l === 0 ? theme.base : mix(theme.base, theme.accent, [0, 0.3, 0.52, 0.76, 1][l]!))
  const L = grid.level
  const chosen = pick ? byDate.get(pick) : undefined

  return (
    <AppLayout>
      <Head title="Consistency" />
      <header><h1 className="flex items-center gap-2 text-lg font-semibold"><Sparkles className="size-5 text-accent" aria-hidden />Consistency</h1></header>
      <p className="mt-1 text-sm text-muted">One square a day for whatever you choose to track. Empty squares mean no data, never a failure, and nothing here counts a streak.</p>

      <section className="mt-3 rounded-2xl bg-surface p-4" aria-label="Level">
        <div className="flex items-baseline justify-between"><p className="flex items-center gap-2 text-lg font-semibold"><Trophy className="size-5 text-accent" aria-hidden />Level {L.level}</p><p className="text-sm text-muted">{L.xp} XP</p></div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-raised" role="progressbar" aria-valuenow={L.pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progress to next level"><div className="h-full rounded-full bg-accent" style={{ width: `${L.pct}%` }} /></div>
        <p className="mt-1 text-xs text-muted">{L.need - L.into} XP to level {L.level + 1}. A day earns 1 XP for each thing you hit. XP only ever goes up. The level steps are this app's own choice, not a measurement.</p>
      </section>

      <section className="mt-3 rounded-2xl bg-surface p-3" aria-label="What to show">
        {METRIC_GROUPS.map((g) => (
          <div key={g.title} className="mb-2 last:mb-0">
            <p className="text-xs text-muted">{g.title}</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {g.keys.map((m) => <button key={m} type="button" aria-pressed={sel.includes(m)} onClick={() => toggle(m)} className={`min-h-9 rounded-full px-3 text-sm ${sel.includes(m) ? 'bg-accent text-on-accent' : 'bg-raised text-ink'}`}>{METRIC_LABEL[m]}</button>)}
            </div>
          </div>
        ))}
        <p className="mt-2 text-xs text-muted">{sel.length === 1 ? `Shade shows how close you got on ${METRIC_LABEL[sel[0]!].toLowerCase()}.` : 'Shade shows how many of your chosen things you hit that day.'}</p>
      </section>

      <section className="mt-3 rounded-2xl bg-surface p-3" aria-label="Year grid">
        <div className="flex gap-1.5" role="group" aria-label="Range">
          {RANGES.map((r) => <button key={r.w} type="button" aria-pressed={weeks === r.w} onClick={() => setWeeks(r.w)} className={`min-h-9 rounded-full px-3 text-xs ${weeks === r.w ? 'bg-accent text-on-accent' : 'bg-raised'}`}>{r.label}</button>)}
        </div>
        <div className="mt-3 overflow-x-auto" dir="ltr" ref={(el) => { if (el) el.scrollLeft = el.scrollWidth }}>
          <div className="inline-flex gap-[3px]">
            <div className="mr-1 grid grid-rows-[auto_repeat(7,1fr)] gap-[3px] text-[10px] text-muted" aria-hidden>
              <span className="h-3" />{['M', '', 'W', '', 'F', '', 'S'].map((x, i) => <span key={i} className="flex h-3.5 items-center">{x}</span>)}
            </div>
            {cols.map((c, i) => (
              <div key={i} className="grid grid-rows-[auto_repeat(7,1fr)] gap-[3px]">
                <span className="h-3 text-[10px] leading-3 text-muted">{c.month ?? ''}</span>
                {c.cells.map((cell) => {
                  if (cell.future) return <span key={cell.date} className="size-3.5" />
                  const d = byDate.get(cell.date)
                  const x = cellFor(d, sel)
                  const on = pick === cell.date
                  return (
                    <button key={cell.date} type="button" onClick={() => setPick(on ? null : cell.date)} aria-label={`${nice(cell.date)}: ${x.known ? `${x.hit} hit` : 'no data'}`} aria-pressed={on}
                      className={`size-3.5 rounded-[3px] ${on ? 'ring-2 ring-ink' : ''} ${grid.today === cell.date ? 'outline outline-1 outline-muted' : ''}`} style={{ background: shade(x.level) }} />
                  )
                })}
              </div>
            ))}
          </div>
        </div>
        <div className="mt-3 flex items-center gap-1.5 text-xs text-muted" aria-hidden>Less{[0, 1, 2, 3, 4].map((l) => <span key={l} className="size-3.5 rounded-[3px]" style={{ background: shade(l) }} />)}More</div>
        {grid.pending > 0 ? <p className="mt-2 text-xs text-muted">{grid.pending} older days are still filling in. Open this page again to load more.</p> : null}
      </section>

      {chosen && !chosen.pending ? (
        <section className="mt-3 rounded-2xl bg-surface p-4" aria-label="Day detail" aria-live="polite">
          <p className="font-semibold">{nice(chosen.date)} <span className="text-sm font-normal text-muted">{chosen.xp ?? 0} XP</span></p>
          <ul className="mt-2 space-y-1 text-sm">
            {ALL_METRICS.map((m) => <li key={m} className="flex justify-between gap-3"><span className={chosen.hits?.[m] ? 'font-medium' : 'text-muted'}>{METRIC_LABEL[m]}</span><span className="text-right text-muted">{detail(m, chosen)}</span></li>)}
          </ul>
        </section>
      ) : null}

      <section className="mt-3 rounded-2xl bg-surface p-4 text-sm" aria-label="Summary">
        <p><span className="font-semibold">{sum.active}</span> active days of {sum.tracked} with data in this range. Best week: <span className="font-semibold">{sum.bestWeek}</span> days.</p>
        <p className="mt-2 text-xs text-muted">Hit means: calories within your tolerance, protein at your floor, carbs within your tolerance (the same rules as the strip on Today), sleep at least 90% of your goal ({hm(grid.targets.sleepMin)}), water at your daily fluid guide ({(grid.targets.waterMl / 1000).toFixed(1)} L), any session done, HIIT or Norwegian 4x4 done. Daylight and vitamin D are your own one-tap checks on Today. These are everyday standards, not medical targets.</p>
      </section>
    </AppLayout>
  )
}
