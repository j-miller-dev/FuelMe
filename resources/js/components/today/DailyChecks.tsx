import { router } from '@inertiajs/react'
import { Check, Sun } from 'lucide-react'
import { useState } from 'react'
import { api } from '@/lib/http'

export interface Habits { sun: boolean; vitd: boolean }

/** Two one-tap daily checks that nothing else records. Your own yes or no: no dose, no medical claim, no streak. They feed the Consistency grid. */
export function DailyChecks({ h, date }: { h: Habits; date: string }) {
  const [state, setState] = useState(h)
  const [err, setErr] = useState(false)
  const set = async (k: keyof Habits) => {
    const on = !state[k]
    setState({ ...state, [k]: on })
    setErr(false)
    try { setState(await api(`/habits/${k}/${date}`, { method: 'PUT', body: { on } })); router.reload({ only: ['habits'] }) } catch { setState(state); setErr(true) }
    navigator.vibrate?.(12)
  }
  const item = (k: keyof Habits, label: string) => (
    <button type="button" aria-pressed={state[k]} onClick={() => set(k)} className={`flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl px-3 text-sm ${state[k] ? 'bg-accent text-on-accent' : 'bg-raised'}`}>
      {state[k] ? <Check aria-hidden size={16} /> : null}{label}
    </button>
  )
  return (
    <section className="mt-3 rounded-2xl bg-surface p-3" aria-label="Daily checks">
      <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold"><Sun aria-hidden size={16} className="text-accent" />Daily checks</h2>
      <div className="flex gap-2">{item('sun', 'Got outside')}{item('vitd', 'Vitamin D taken')}</div>
      {err ? <p role="alert" className="mt-2 text-xs text-muted">Could not save that. Try again.</p> : null}
    </section>
  )
}
