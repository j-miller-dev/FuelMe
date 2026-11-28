import { useEffect, useMemo, useState } from 'react'
import Model, { type IExerciseData, type Muscle } from 'react-body-highlighter'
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
