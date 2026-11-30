import { useState } from 'react'
import { Link, router, useForm } from '@inertiajs/react'
import { Check, Flag, Target, Trophy } from 'lucide-react'
import { Button } from '@/components/ui/button'

export interface Ladder { reps: number; kg_low: number; kg_high: number }
export interface Prediction { weeks: number; label: string; e1rm_low: number; e1rm_high: number; ladder: Ladder[] }
export interface Goal {
  kg: number; reps: number; date: string | null; start: string; status: 'reached' | 'in_progress'; reached_on: string | null
  progress_pct: number | null; milestones: number[]; verdict?: 'no_trend' | 'close' | 'open' | 'on_track' | 'possible' | 'behind'
  eta_weeks?: { fast: number; slow: number } | null; weeks_left?: number | null; note: string
}
export interface GoalCardData {
  id: string; title: string; sessions: number; step_kg: number; best_e1rm: number | null; last: { kg: number; reps: number; date: string } | null
  trend: { status: string; slope_per_week: number | null; note: string }; predictions: Prediction[]; goal: Goal | null; suggest: { kg: number; reps: number; date: string } | null
}

const kg = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))
const pretty = (ymd: string) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const VERDICT: Record<string, string> = { on_track: 'On track', possible: 'Within reach', behind: 'Behind your recent pace', open: 'Rough forecast', close: 'Go and lift it', no_trend: 'No forecast yet' }

function Steps({ done }: { done: number[] }) {
  return (
    <ol className="mt-2 flex gap-2" aria-label="Milestones">
      {[25, 50, 75, 100].map((m) => {
        const on = m === 100 ? done.includes(100) : done.includes(m)
        return <li key={m} className={`flex min-h-8 flex-1 items-center justify-center gap-1 rounded-lg text-xs font-medium ${on ? 'bg-accent text-on-accent' : 'bg-raised text-muted'}`}>{on ? <Check className="size-3.5" aria-hidden /> : null}{m}%</li>
      })}
    </ol>
  )
}

function GoalForm({ id, initial, onDone }: { id: string; initial: { kg: number; reps: number; date: string | null }; onDone: () => void }) {
  const f = useForm({ target_kg: String(initial.kg), target_reps: String(initial.reps), target_date: initial.date ?? '' })
  const ok = Number(f.data.target_kg) >= 1 && Number(f.data.target_reps) >= 1 && Number(f.data.target_reps) <= 12
  return (
    <form className="mt-3 space-y-2" onSubmit={(e) => {
      e.preventDefault()
      f.transform((d) => ({ ...d, target_date: d.target_date || null }))
      f.put(`/lifting/exercise/${encodeURIComponent(id)}/goal`, { preserveScroll: true, onSuccess: onDone })
    }}>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs text-muted">Weight (kg)<input type="number" inputMode="decimal" step="0.25" min="1" max="500" value={f.data.target_kg} onChange={(e) => f.setData('target_kg', e.target.value)} className="mt-1 block min-h-11 w-24 rounded-xl bg-canvas/60 px-3 text-sm text-ink" /></label>
        <label className="text-xs text-muted">Reps (1-12)<input type="number" inputMode="numeric" min="1" max="12" value={f.data.target_reps} onChange={(e) => f.setData('target_reps', e.target.value)} className="mt-1 block min-h-11 w-20 rounded-xl bg-canvas/60 px-3 text-sm text-ink" /></label>
        <label className="text-xs text-muted">By (optional)<input type="date" value={f.data.target_date} onChange={(e) => f.setData('target_date', e.target.value)} className="mt-1 block min-h-11 rounded-xl bg-canvas/60 px-3 text-sm text-ink" /></label>
      </div>
      {f.errors.target_kg || f.errors.target_reps || f.errors.target_date ? <p role="alert" className="text-sm text-amber-500">{f.errors.target_kg ?? f.errors.target_reps ?? f.errors.target_date}</p> : null}
      <div className="flex gap-2"><Button type="submit" disabled={!ok || f.processing}>Save goal</Button><button type="button" className="min-h-11 px-3 text-sm text-muted underline" onClick={onDone}>Cancel</button></div>
    </form>
  )
}

/** One lift: your goal with progress and milestones, the 3 and 6 month "where you could be" weights, and a suggested goal if you have none. */
export default function LiftGoalCard({ card, titleLink = false }: { card: GoalCardData; titleLink?: boolean }) {
  const [edit, setEdit] = useState(false)
  const g = card.goal
  const base = `/lifting/exercise/${encodeURIComponent(card.id)}`
  const reached = g?.status === 'reached'
  return (
    <section className={`rounded-2xl p-4 ${reached ? 'bg-accent/15 ring-1 ring-accent' : 'bg-surface'}`} aria-label={`Goal for ${card.title}`}>
      <div className="flex items-start justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">{reached ? <Trophy className="size-5 text-accent" aria-hidden /> : <Target className="size-5 text-accent" aria-hidden />}
          {titleLink ? <Link href={base} className="underline decoration-raised underline-offset-4">{card.title}</Link> : <span>Goals and predictions</span>}</h2>
        {card.last ? <span className="text-right text-xs text-muted">Last: {kg(card.last.kg)} kg × {card.last.reps}</span> : null}
      </div>

      {g ? (
        <div className="mt-3">
          <p className="text-lg font-semibold">{kg(g.kg)} kg × {g.reps}{g.date ? <span className="ml-2 text-sm font-normal text-muted">by {pretty(g.date)}</span> : null}</p>
          {reached ? (
            <p className="mt-1 text-sm">Reached on {pretty(g.reached_on!)}. You set it, you did it.</p>
          ) : (
            <>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-raised" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={g.progress_pct ?? 0} aria-label="Progress to goal">
                <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${g.progress_pct ?? 0}%` }} />
              </div>
              <p className="mt-1 text-sm"><span className="font-medium">{g.progress_pct ?? 0}%</span> of the way (by estimated 1RM, from {pretty(g.start)})</p>
              <Steps done={g.milestones} />
              {g.verdict ? <p className="mt-2 text-sm"><span className="font-medium">{VERDICT[g.verdict]}.</span> <span className="text-muted">{g.note}</span></p> : null}
            </>
          )}
          <div className="mt-2 flex gap-3 text-sm">
            <button type="button" className="min-h-11 text-accent underline" onClick={() => setEdit(!edit)}>{reached ? 'Set a new goal' : 'Change'}</button>
            <button type="button" className="min-h-11 text-muted underline" onClick={() => router.delete(`${base}/goal`, { preserveScroll: true })}>Remove</button>
          </div>
          {edit ? <GoalForm id={card.id} initial={{ kg: g.kg, reps: g.reps, date: reached ? null : g.date }} onDone={() => setEdit(false)} /> : null}
        </div>
      ) : (
        <div className="mt-2">
          {card.suggest ? (
            <div className="rounded-xl bg-raised p-3">
              <p className="flex items-center gap-2 text-sm font-medium"><Flag className="size-4 text-accent" aria-hidden />Something to aim for</p>
              <p className="mt-1 text-lg font-semibold">{kg(card.suggest.kg)} kg × {card.suggest.reps} <span className="text-sm font-normal text-muted">by {pretty(card.suggest.date)}</span></p>
              <p className="text-xs text-muted">The top of your 3 month range at your usual reps. A suggestion, not a promise.</p>
              <Button type="button" className="mt-2" onClick={() => router.put(`${base}/goal`, { target_kg: card.suggest!.kg, target_reps: card.suggest!.reps, target_date: card.suggest!.date }, { preserveScroll: true })}>Set this goal</Button>
            </div>
          ) : null}
          <button type="button" className="mt-2 min-h-11 text-sm text-accent underline" onClick={() => setEdit(!edit)}>{edit ? 'Close' : 'Set my own goal'}</button>
          {edit ? <GoalForm id={card.id} initial={{ kg: card.suggest?.kg ?? Math.round(((card.last?.kg ?? 20) + card.step_kg) * 4) / 4, reps: card.suggest?.reps ?? card.last?.reps ?? 8, date: null }} onDone={() => setEdit(false)} /> : null}
        </div>
      )}

      {card.predictions.length ? (
        <div className="mt-3 border-t border-raised pt-3">
          <h3 className="text-sm font-semibold">Where you could be</h3>
          <div className="mt-2 grid grid-cols-2 gap-3">
            {card.predictions.map((p) => (
              <div key={p.weeks} className="rounded-xl bg-raised p-3">
                <p className="text-xs font-medium text-muted">In {p.label}</p>
                <ul className="mt-1 space-y-0.5 text-sm">
                  {p.ladder.map((l) => <li key={l.reps} className="flex justify-between gap-2"><span className="text-muted">{l.reps} reps</span><span className="font-medium">{l.kg_low === l.kg_high ? kg(l.kg_low) : `${kg(l.kg_low)}–${kg(l.kg_high)}`} kg</span></li>)}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">A range from your own trend ({card.trend.slope_per_week !== null ? `about ${kg(card.trend.slope_per_week)} kg a week on estimated 1RM` : 'trend'}), capped because gains slow down. Each is a good set with about 1 rep in reserve. Estimates, not a promise.</p>
        </div>
      ) : (
        <p className="mt-3 text-xs text-muted">{card.trend.status === 'flat_or_down' ? card.trend.note : card.sessions < 4 ? 'Predictions appear after 4 sessions of this lift over at least 2 weeks.' : card.trend.note}</p>
      )}
    </section>
  )
}
