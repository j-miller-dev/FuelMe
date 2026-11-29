import { useEffect, useMemo, useState } from 'react'
import Model, { type IExerciseData, type Muscle } from 'react-body-highlighter'
import { agoText, lastHit, notHit, RANGES, windowSets, type Days, type RangeKey } from '@/lib/muscleHeat'
import { mix, regionsFor, setLevel } from '@/lib/muscleMap'

/** The app's own colours (they change with light/dark), read from the CSS variables so the map matches the theme. */
function useTheme() {
  const read = () => {
    const cs = getComputedStyle(document.documentElement)
    const v = (n: string, d: string) => (/^#[0-9a-f]{6}$/i.test(cs.getPropertyValue(n).trim()) ? cs.getPropertyValue(n).trim() : d)
    return { accent: v('--accent', '#0A7F58'), base: v('--raised', '#E9EDF1') }
  }
  const [t, setT] = useState({ accent: '#0A7F58', base: '#E9EDF1' })
  useEffect(() => {
    setT(read())
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const on = () => setT(read())
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return t
}

function Pair({ data, colors, base }: { data: IExerciseData[]; colors: string[]; base: string }) {
  const style = { width: '100%', maxWidth: '8.5rem', padding: 0 }
  return (
    <div className="flex items-start justify-center gap-2">
      <div className="w-1/2"><Model type="anterior" data={data} highlightedColors={colors} bodyColor={base} style={style} /></div>
      <div className="w-1/2"><Model type="posterior" data={data} highlightedColors={colors} bodyColor={base} style={style} /></div>
    </div>
  )
}

/** One exercise: primary muscles in the full accent colour, secondary muscles lighter. Front and back views. */
export function ExerciseMuscles({ primary, secondary }: { primary: string | null; secondary: string[] }) {
  const { accent, base } = useTheme()
  const main = regionsFor(primary)
  const second = [...new Set(secondary.flatMap(regionsFor))].filter((r) => !main.includes(r))
  const data = useMemo<IExerciseData[]>(() => [
    ...(second.length ? [{ name: 'secondary', muscles: second as Muscle[], frequency: 1 }] : []),
    ...(main.length ? [{ name: 'primary', muscles: main as Muscle[], frequency: 2 }] : []),
  ], [main.join(), second.join()])   // eslint-disable-line react-hooks/exhaustive-deps
  if (!main.length && !second.length) return null
  const colors = [mix(base, accent, 0.4), accent]
  return (
    <figure className="mt-3 rounded-2xl bg-surface p-3" aria-label="Muscles worked">
      <Pair data={data} colors={colors} base={base} />
      <figcaption className="mt-1 flex flex-wrap justify-center gap-x-4 text-xs text-muted">
        {main.length ? <span><span className="mr-1 inline-block size-2.5 rounded-sm align-middle" style={{ background: accent }} />Main: <span className="capitalize">{(primary ?? '').replace(/_/g, ' ')}</span></span> : null}
        {second.length ? <span><span className="mr-1 inline-block size-2.5 rounded-sm align-middle" style={{ background: mix(base, accent, 0.4) }} />Also: <span className="capitalize">{secondary.map((s) => s.replace(/_/g, ' ')).join(', ')}</span></span> : null}
      </figcaption>
    </figure>
  )
}

/** The week: each muscle shaded by hard sets (1-3, 4-7, 8-12, 13+). The numbers stay in the list beside it; colour is never the only cue. */
export function WeekMuscles({ sets }: { sets: Record<string, number> }) {
  const { accent, base } = useTheme()
  const colors = [0.25, 0.5, 0.75, 1].map((t) => mix(base, accent, t))
  const byLevel: Record<number, Set<string>> = { 1: new Set(), 2: new Set(), 3: new Set(), 4: new Set() }
  for (const [m, n] of Object.entries(sets)) { const l = setLevel(n); if (l) for (const r of regionsFor(m)) byLevel[l]!.add(r) }
  // a region shared by two muscles (e.g. shoulders front/back) takes the highest level
  for (const l of [1, 2, 3]) for (const r of byLevel[l]!) for (let h = l + 1; h <= 4; h++) if (byLevel[h]!.has(r)) byLevel[l]!.delete(r)
  const data: IExerciseData[] = [1, 2, 3, 4].filter((l) => byLevel[l]!.size).map((l) => ({ name: `level ${l}`, muscles: [...byLevel[l]!] as Muscle[], frequency: l }))
  if (!data.length) return null
  const used = new Set(data.map((d) => d.frequency))
  const colorsUsed = [1, 2, 3, 4].map((l, i) => (used.has(l) ? colors[i]! : base))
  return <div className="mt-3"><Pair data={data} colors={colorsUsed} base={base} /></div>
}

/** Pick a window (today / 3 / 7 / 14 days) and see which muscles you hit, how hard, and which main groups are still untouched. */
export function MuscleHeat({ days, today }: { days: Days; today: string }) {
  const [range, setRange] = useState<RangeKey>('7d')
  const n = RANGES.find((r) => r.key === range)!.n
  const sets = useMemo(() => windowSets(days, today, n), [days, today, n])
  const seen = useMemo(() => lastHit(days, today), [days, today])
  const list = Object.entries(sets).sort((a, b) => b[1] - a[1])
  const miss = notHit(sets)
  const { accent, base } = useTheme()
  return (
    <div>
      <div role="group" aria-label="Time range" className="mt-2 grid grid-cols-4 gap-2">
        {RANGES.map((r) => (
          <button key={r.key} type="button" aria-pressed={range === r.key} onClick={() => setRange(r.key)}
            className={`min-h-11 rounded-xl text-sm font-medium ${range === r.key ? 'bg-accent text-on-accent' : 'bg-raised text-ink'}`}>{r.label}</button>
        ))}
      </div>
      {list.length ? <WeekMuscles sets={sets} /> : <p className="mt-3 text-sm text-muted">No working sets logged in this window.</p>}
      <p className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-muted" aria-label="Shade key">
        <span className="flex items-center gap-1"><span className="inline-block size-2.5 rounded-sm" style={{ background: base, outline: '1px solid currentColor' }} />none</span>
        {[['1-3', 0.25], ['4-7', 0.5], ['8-12', 0.75], ['13+', 1]].map(([l, t]) => <span key={l as string} className="flex items-center gap-1"><span className="inline-block size-2.5 rounded-sm" style={{ background: mix(base, accent, t as number) }} />{l}</span>)}
        <span>hard sets</span>
      </p>
      {list.length ? (
        <ul className="mt-3 grid grid-cols-1 gap-y-1 text-sm">
          {list.map(([m, s]) => (
            <li key={m} className="flex items-baseline justify-between gap-2">
              <span className="capitalize">{m.replace(/_/g, ' ')}</span>
              <span className="text-right"><span className="font-medium">{Number.isInteger(s) ? s : s.toFixed(1)}</span> <span className="text-xs text-muted">· last {agoText(seen[m] ?? 0)}</span></span>
            </li>
          ))}
        </ul>
      ) : null}
      {miss.length ? (
        <p className="mt-3 rounded-xl bg-raised p-3 text-sm"><span className="font-medium">Not hit {n === 1 ? 'today' : `in ${n} days`}:</span> <span className="capitalize">{miss.map((m) => m.replace(/_/g, ' ')).join(', ')}</span>
          <span className="mt-1 block text-xs text-muted">{n <= 3 ? 'Normal on a split: a short window only shows what you trained.' : 'Check this against your plan. On a HIT split some groups only come around every week or so.'}</span></p>
      ) : <p className="mt-3 rounded-xl bg-raised p-3 text-sm">Every main muscle group has had at least a set {n === 1 ? 'today' : `in the last ${n} days`}.</p>}
    </div>
  )
}
