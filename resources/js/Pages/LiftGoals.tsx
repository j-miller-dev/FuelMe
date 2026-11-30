import { Head, Link } from '@inertiajs/react'
import { Target, Trophy } from 'lucide-react'
import LiftGoalCard, { type GoalCardData } from '@/components/lifting/LiftGoalCard'
import AppLayout from '@/layouts/AppLayout'

interface Board { active: GoalCardData[]; reached: GoalCardData[]; lifts: GoalCardData[]; notes: string[] }

export default function LiftGoals({ board }: { board: Board }) {
  const empty = !board.active.length && !board.reached.length && !board.lifts.length
  return (
    <AppLayout>
      <Head title="Lift goals" />
      <header><h1 className="flex items-center gap-2 text-lg font-semibold"><Target className="size-5 text-accent" aria-hidden />Lift goals</h1></header>
      <p className="mt-1 text-sm text-muted">Pick a weight and reps to chase, see roughly where your own trend could take each lift in 3 and 6 months, and watch the bar fill. No streaks: a goal is just something to aim at. <Link href="/lifting" className="text-accent underline">Back to Lifting</Link></p>

      {empty ? <p className="mt-4 rounded-2xl bg-surface p-4 text-sm text-muted">Predictions need a lift with at least 4 sessions over 2 weeks or more. Sync Hevy on the Lifting page, or open any lift from Best lifts to set a goal.</p> : null}

      {board.reached.length ? (
        <section className="mt-4" aria-label="Trophy shelf">
          <h2 className="flex items-center gap-2 font-semibold"><Trophy className="size-4 text-accent" aria-hidden />Trophy shelf</h2>
          <ul className="mt-2 space-y-3">{board.reached.map((c) => <li key={c.id}><LiftGoalCard card={c} titleLink /></li>)}</ul>
        </section>
      ) : null}

      {board.active.length ? (
        <section className="mt-4" aria-label="Chasing">
          <h2 className="font-semibold">Chasing</h2>
          <ul className="mt-2 space-y-3">{board.active.map((c) => <li key={c.id}><LiftGoalCard card={c} titleLink /></li>)}</ul>
        </section>
      ) : null}

      {board.lifts.length ? (
        <section className="mt-4" aria-label="Where your lifts could be">
          <h2 className="font-semibold">Where your lifts could be</h2>
          <p className="text-xs text-muted">Lifts with a clear upward trend and no goal yet.</p>
          <ul className="mt-2 space-y-3">{board.lifts.map((c) => <li key={c.id}><LiftGoalCard card={c} titleLink /></li>)}</ul>
        </section>
      ) : null}

      <ul className="mt-4 list-disc space-y-1 pl-5 text-xs text-muted">{board.notes.map((n) => <li key={n}>{n}</li>)}</ul>
    </AppLayout>
  )
}
