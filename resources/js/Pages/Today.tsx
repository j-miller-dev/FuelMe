import { Head, Link, usePage } from '@inertiajs/react'
import { useState } from 'react'
import { Plus } from 'lucide-react'
import AppLayout from '@/layouts/AppLayout'
import { AddSheet } from '@/components/today/AddSheet'
import { PortionSheet } from '@/components/today/PortionSheet'
import { CalorieRing, MacroRings } from '@/components/today/Rings'
import { HitStrip, type Strip } from '@/components/today/HitStrip'
import { ReadinessCard, type Readiness } from '@/components/today/ReadinessCard'
import { SessionCard, type LiftCard } from '@/components/lifting/SessionCard'
import { AchievementCard, type Achievement } from '@/components/today/AchievementCard'
import { RecoveryCard, type RecoveryCompact } from '@/components/today/RecoveryCard'
import { PrincipleCard, type PrincipleToday } from '@/components/today/PrincipleCard'
import { CreatineCard, type Creatine } from '@/components/today/CreatineCard'
import { WaterCard, type Water } from '@/components/today/WaterCard'
import { DailyChecks, type Habits } from '@/components/today/DailyChecks'
import { RecapBanner } from '@/components/recap/RecapBanner'
import { TrainingCard } from '@/components/today/TrainingCard'
import type { TrainingProps } from '@/lib/training'
import { SLOTS, SLOT_LABEL, slotForHour, totals, type LogRow, type Slot } from '@/lib/food'
import { useLogging } from '@/lib/useLogging'
import { api } from '@/lib/http'
import { router } from '@inertiajs/react'
import { energyLabel, fmtEnergy, type EnergyUnit } from '@/lib/units'

interface Props {
  date: string; isToday: boolean; dayClass: string | null
  target: { kcal: number; protein: number; carbs: number; fat: number }
  logs: LogRow[]; previous: { date: string; count: number; kcal: number }
  calibrating: boolean; serverHour: number; weighedToday: boolean; training: TrainingProps
  strip: Strip; water: Water; creatine: Creatine; habits: Habits; recap?: { month: string; label: string } | null; readiness: Readiness | null; recovery?: RecoveryCompact | null; sessionCard?: LiftCard | null; achievements?: Achievement[]; principle: PrincipleToday | null
  estimate: { kind: 'on_target' | 'under' | 'over'; kcal: number } | null
  consistency: { counted: number; total: number; exact: number; within15: number } | null
  nudge: { lowDays: number; loggedDays: number; gapKcal: number; gapProtein: number; adds: { name: string; grams: number; unit: string; kcal: number; protein: number }[] } | null
}

const CLASS_LABEL: Record<string, string> = { rest: 'Rest fuel day', light: 'Light fuel day', moderate: 'Moderate fuel day', high: 'High fuel day', very_high: 'Very high fuel day' }
const shift = (ymd: string, d: number) => { const t = new Date(`${ymd}T12:00:00Z`); t.setUTCDate(t.getUTCDate() + d); return t.toISOString().slice(0, 10) }
const prettyDate = (ymd: string) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' })

export default function Today(p: Props) {
  const unit = (usePage().props as { energyUnit?: EnergyUnit }).energyUnit ?? 'kcal'
  const { logs, toast, setToast, add, repeat, remove, update, copy } = useLogging(p.logs, p.date)
  // The home-screen shortcut "Log food" opens the Add sheet straight away (/?add=1).
  const [adding, setAdding] = useState(() => typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('add'))
  const [editing, setEditing] = useState<LogRow | null>(null)
  const [slot, setSlot] = useState<Slot>(() => slotForHour(p.serverHour))
  const t = totals(logs)
  const [busy, setBusy] = useState(false)
  const ringKcal = p.estimate ? Math.max(t.kcal, p.estimate.kcal) : t.kcal
  const setEstimate = async (kind: 'on_target' | 'under' | 'over') => {
    setBusy(true)
    try { await api('/days/estimate', { method: 'POST', body: { kind, local_date: p.date } }); router.reload({ only: ['estimate', 'consistency', 'strip'] }) } finally { setBusy(false) }
  }
  const clearEstimate = async () => {
    setBusy(true)
    try { await api(`/days/${p.date}/estimate`, { method: 'DELETE' }); router.reload({ only: ['estimate', 'consistency', 'strip'] }) } finally { setBusy(false) }
  }
  const u = energyLabel(unit)

  const bySlot = SLOTS.map((s) => ({ s, rows: logs.filter((l) => l.meal_slot === s), kcal: logs.filter((l) => l.meal_slot === s).reduce((a, l) => a + l.kcal, 0) })).filter((g) => g.rows.length)

  return (
    <AppLayout>
      <Head title="Today" />
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-1">
          <Link href={`/?date=${shift(p.date, -1)}`} preserveScroll aria-label="Previous day" className="grid size-11 place-items-center rounded-full bg-surface">‹</Link>
          <div className="px-2">
            <h1 className="text-lg font-semibold leading-tight">{p.isToday ? 'Today' : prettyDate(p.date)}</h1>
            {p.isToday ? <div className="text-xs text-muted">{prettyDate(p.date)}</div> : null}
          </div>
          {!p.isToday ? <Link href={`/?date=${shift(p.date, 1)}`} aria-label="Next day" className="grid size-11 place-items-center rounded-full bg-surface">›</Link> : null}
        </div>
        {p.dayClass ? <span title="How much energy today's training costs, which sets your carbs. Low-volume lifting is light on this scale even when it feels heavy." className="rounded-full bg-raised px-3 py-1 text-sm text-accent">{CLASS_LABEL[p.dayClass] ?? p.dayClass}</span> : null}
      </header>

      <div className="mt-3"><CalorieRing eaten={ringKcal} target={p.target.kcal} unit={unit} calibrating={p.calibrating} /></div>
      {p.calibrating ? (
        <div className="mt-2 rounded-2xl bg-surface p-3 text-sm"><span className="text-carbs">Calibrating.</span> <span className="text-muted">Targets are a starting estimate until your weigh-ins and food logs refine your expenditure.</span></div>
      ) : null}
      {p.isToday && !p.weighedToday ? <Link href="/progress" className="mt-2 flex min-h-11 items-center justify-between rounded-2xl bg-surface px-4 text-sm"><span>Weigh in today</span><span className="text-accent" aria-hidden>›</span></Link> : null}
      {p.nudge ? (
        <Link href="/progress" className="mt-2 block rounded-2xl bg-surface p-3 text-sm">
          <span className="font-medium">A little under target lately.</span>{' '}
          <span className="text-muted">{p.nudge.adds.length ? `Easy adds from your usual foods: ${p.nudge.adds.map((a) => a.name).join(', ')}.` : 'Tap for ideas.'}</span>
        </Link>
      ) : null}
      {p.estimate ? (
        <div className="mt-2 flex items-center justify-between gap-3 rounded-2xl bg-surface p-3 text-sm">
          <span><span className="font-medium">Busy day, counted as roughly {fmtEnergy(p.estimate.kcal, unit)} {u}.</span> <span className="text-muted">Used with a wide margin of error, not as an exact day.</span></span>
          <button type="button" disabled={busy} onClick={clearEstimate} className="min-h-11 shrink-0 px-2 text-accent underline">Undo</button>
        </div>
      ) : t.kcal < p.target.kcal * 0.4 ? (
        <section className="mt-2 rounded-2xl bg-surface p-3" aria-label="Busy day">
          <p className="text-sm"><span className="font-medium">Busy day?</span> <span className="text-muted">Skip the logging. Roughly how did it go?</span></p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {([['under', 'Ate less'], ['on_target', 'About right'], ['over', 'Ate more']] as const).map(([k, label]) => (
              <button key={k} type="button" disabled={busy} onClick={() => setEstimate(k)} className="min-h-11 rounded-xl bg-raised px-2 text-sm font-medium disabled:opacity-40">{label}</button>
            ))}
          </div>
        </section>
      ) : null}
      {p.isToday && p.achievements?.length ? <AchievementCard items={p.achievements} /> : null}
      <MacroRings eaten={t} target={p.target} />
      <CreatineCard c={p.creatine} date={p.date} />
      {p.recap ? <RecapBanner month={p.recap.month} label={p.recap.label} /> : null}
      <DailyChecks key={p.date} h={p.habits} date={p.date} />
      {p.isToday ? <HitStrip strip={p.strip} energyLabel={u} fmt={(k) => fmtEnergy(k, unit)} /> : null}
      {p.isToday && p.consistency && p.consistency.total > 0 ? <p className="mt-2 text-xs text-muted">{p.consistency.counted} of the last {p.consistency.total} days counted, {p.consistency.within15} within 15% of target. A rough day still counts.</p> : null}
      {p.isToday && p.readiness ? <ReadinessCard r={p.readiness} date={p.date} /> : null}
      {p.isToday && p.sessionCard ? <div className="mt-3"><SessionCard c={p.sessionCard} heading={false} /></div> : null}
      {p.isToday && p.recovery ? <RecoveryCard r={p.recovery} /> : null}
      {p.isToday && p.principle ? <PrincipleCard p={p.principle} date={p.date} /> : null}
      <WaterCard water={p.water} date={p.date} />
      <TrainingCard training={p.training} date={p.date} isToday={p.isToday} unit={unit} hour={p.serverHour} />

      {bySlot.length === 0 ? (
        <section className="mt-4 rounded-2xl bg-surface p-5 text-center">
          <p className="font-medium">Nothing logged {p.isToday ? 'yet' : 'this day'}</p>
          <p className="mt-1 text-sm text-muted">Tap the + button to search, or start from yesterday.</p>
          {p.previous.count > 0 ? (
            <button onClick={() => void copy(p.previous.date)} className="mt-3 min-h-11 rounded-full bg-raised px-5 text-sm font-medium text-accent">
              Copy yesterday · {fmtEnergy(p.previous.kcal, unit)} {u}
            </button>
          ) : null}
        </section>
      ) : (
        <div className="mt-4 space-y-3">
          {bySlot.map(({ s, rows, kcal }) => (
            <section key={s} className="rounded-2xl bg-surface p-3" aria-label={SLOT_LABEL[s]}>
              <div className="flex items-baseline justify-between px-1">
                <h2 className="text-sm font-semibold">{SLOT_LABEL[s]}</h2>
                <span className="text-sm text-muted tabular-nums">{fmtEnergy(kcal, unit)} {u}</span>
              </div>
              <ul className="mt-1">
                {rows.map((l) => (
                  <li key={l.id} className="flex min-h-14 items-center gap-1 border-t border-raised/70 first:border-t-0">
                    <button onClick={() => l.id > 0 && !l.pending && setEditing(l)} className="min-w-0 flex-1 py-2 pl-1 text-left" aria-label={`Edit ${l.name}`}>
                      <div className="truncate text-sm">{l.name}{l.pending ? <span className="ml-2 rounded bg-raised px-1.5 text-[10px] text-muted">waiting to sync</span> : null}</div>
                      <div className="truncate text-xs text-muted tabular-nums">{l.grams ? `${Math.round(l.grams)} g · ` : ''}{Math.round(l.protein)}P {Math.round(l.carbs)}C {Math.round(l.fat)}F</div>
                    </button>
                    <span className="text-sm tabular-nums">{fmtEnergy(l.kcal, unit)}</span>
                    {l.id < 0 ? (
                      <button onClick={() => void remove(l)} aria-label={`Cancel ${l.name}, not saved yet`} className="grid size-11 place-items-center rounded-full bg-raised text-sm text-muted">✕</button>
                    ) : (
                      <button onClick={() => void repeat(l)} aria-label={`Add ${l.name} again`} className="grid size-11 place-items-center rounded-full bg-raised text-lg text-accent active:scale-90">+</button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {p.previous.count > 0 && p.isToday ? (
            <button onClick={() => void copy(p.previous.date)} className="min-h-11 w-full rounded-2xl bg-surface text-sm text-muted">Copy yesterday</button>
          ) : null}
        </div>
      )}

      <button onClick={() => setAdding(true)} aria-label="Add food"
        className="fixed left-1/2 z-20 grid size-14 -translate-x-1/2 place-items-center rounded-full bg-accent text-on-accent shadow-lg shadow-black/40 transition-transform active:scale-90"
        style={{ bottom: 'calc(5.25rem + env(safe-area-inset-bottom))' }}><Plus aria-hidden size={28} strokeWidth={2.6} /></button>

      {toast ? (
        <div role={toast.error ? 'alert' : 'status'} className="fixed inset-x-4 z-30 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-raised px-4 py-3 text-sm shadow-lg"
          style={{ bottom: 'calc(9.5rem + env(safe-area-inset-bottom))' }}>
          <span className={`min-w-0 flex-1 truncate ${toast.error ? 'text-danger' : ''}`}>{toast.msg}</span>
          {toast.undo ? <button onClick={toast.undo} className="min-h-9 shrink-0 font-semibold text-accent">Undo</button> : <button onClick={() => setToast(null)} className="min-h-9 shrink-0 text-muted">Dismiss</button>}
        </div>
      ) : null}

      {adding ? (
        <AddSheet slot={slot} setSlot={setSlot} eaten={t.kcal} target={p.target.kcal} unit={unit} previous={p.previous} onAdd={add}
          onCopy={copy} onClose={() => setAdding(false)} />
      ) : null}

      {editing ? (
        <PortionSheet title={editing.name} subtitle={editing.grams ? undefined : 'Quick add: only the meal can change'} mode="edit"
          per100={editing.grams ? { kcal: (editing.kcal / editing.grams) * 100, protein: (editing.protein / editing.grams) * 100, carbs: (editing.carbs / editing.grams) * 100, fat: (editing.fat / editing.grams) * 100, fibre: null } : { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: null }}
          unit="g" servings={[]} initialGrams={editing.grams ?? 1} initialSlot={editing.meal_slot}
          onClose={() => setEditing(null)}
          onRemove={() => { void remove(editing); setEditing(null) }}
          onSubmit={(r) => { void update(editing, editing.grams ? r : { ...r, grams: 1 }); setEditing(null) }} />
      ) : null}
    </AppLayout>
  )
}
