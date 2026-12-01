import { Quote as QuoteIcon, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { appearDelayMs, isHidden, loadState, pickQuote, QUOTES, readMs, saveState, SESSION_KEY, snooze, type Quote, type SnoozeChoice } from '@/lib/quotes'

const THRESHOLD = 90
const CHOICES: [SnoozeChoice, string][] = [['session', 'Just this one'], ['day', '1 day'], ['days3', '3 days'], ['week', '1 week'], ['month', '1 month'], ['off', 'Until I turn it on']]
const local = () => { try { return window.localStorage } catch { return null } }
const session = () => { try { return window.sessionStorage } catch { return null } }

/**
 * A quote that slides down once per app session, a few seconds after opening, and slides away by itself. Swipe it sideways (or press X) and it
 * asks how long to stay hidden. The choice is stored on this device only. Turn it back on from More.
 */
export function QuoteSlider() {
  const [quote, setQuote] = useState<Quote | null>(null)
  const [phase, setPhase] = useState<'in' | 'ask' | 'out'>('in')
  const [dx, setDx] = useState(0)
  const [drag, setDrag] = useState(false)
  const from = useRef<number | null>(null)
  const held = useRef(false)

  useEffect(() => {
    const ss = session()
    if (ss?.getItem(SESSION_KEY)) return
    const st = loadState(local())
    if (isHidden(st, Date.now())) return
    const q = pickQuote(QUOTES, st.last, Math.random())
    if (!q) return
    const t = window.setTimeout(() => {
      try { ss?.setItem(SESSION_KEY, '1') } catch { /* ignore */ }
      saveState(local(), { ...loadState(local()), last: q.id })
      setPhase('in'); setQuote(q)
    }, appearDelayMs(Math.random()))
    return () => window.clearTimeout(t)
  }, [])

  useEffect(() => {
    if (!quote || phase !== 'in') return
    const t = window.setTimeout(() => { if (!held.current) setPhase('out') }, readMs(quote.text))
    return () => window.clearTimeout(t)
  }, [quote, phase])

  useEffect(() => {
    if (phase !== 'out') return
    const t = window.setTimeout(() => setQuote(null), 450)
    return () => window.clearTimeout(t)
  }, [phase])

  if (!quote) return null
  const choose = (c: SnoozeChoice) => { saveState(local(), snooze(loadState(local()), c, Date.now())); setPhase('out') }
  const away = (dir: number) => { setDrag(false); setDx(dir * 500); window.setTimeout(() => { setDx(0); setPhase('ask') }, 180) }

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-40 mx-auto max-w-md px-3" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 0.75rem)' }}>
      <section
        role="status" aria-live="polite" aria-label="Inspiration"
        onPointerDown={(e) => { if (phase !== 'in' || (e.target as HTMLElement).closest('button')) return; held.current = true; from.current = e.clientX; setDrag(true); e.currentTarget.setPointerCapture(e.pointerId) }}
        onPointerMove={(e) => { if (from.current !== null) setDx(e.clientX - from.current) }}
        onPointerUp={() => { const d = dx; from.current = null; held.current = false; if (Math.abs(d) > THRESHOLD) away(d > 0 ? 1 : -1); else { setDrag(false); setDx(0) } }}
        onPointerCancel={() => { from.current = null; held.current = false; setDrag(false); setDx(0) }}
        style={{ transform: `translateX(${dx}px) rotate(${dx / 70}deg)`, opacity: Math.max(0.2, 1 - Math.abs(dx) / 380), touchAction: 'pan-y', background: 'linear-gradient(135deg, color-mix(in srgb, var(--color-accent) 26%, var(--color-surface)), var(--color-surface) 70%)' }}
        className={`pointer-events-auto relative overflow-hidden rounded-2xl p-4 shadow-xl ring-1 ring-accent/40 ${phase === 'out' ? 'qt-out' : 'qt-in'} ${drag ? '' : 'motion-safe:transition-[transform,opacity] motion-safe:duration-200'}`}
      >
        <span aria-hidden className="qt-shine pointer-events-none absolute inset-y-0 -left-1/3 w-1/3" />
        {phase === 'ask' ? (
          <div>
            <p className="pr-8 text-sm font-semibold">Hide quotes for how long?</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {CHOICES.map(([c, label]) => <button key={c} type="button" onClick={() => choose(c)} className="min-h-11 rounded-xl bg-raised px-3 text-sm font-medium active:bg-accent active:text-on-accent">{label}</button>)}
            </div>
            <p className="mt-3 text-xs text-muted">Saved on this device. Turn quotes back on from More.</p>
          </div>
        ) : (
          <>
            <button type="button" onClick={() => away(1)} aria-label="Hide this quote" className="absolute right-1 top-1 flex size-11 items-center justify-center text-muted"><X className="size-4" aria-hidden /></button>
            <div className="flex gap-3 pr-8">
              <span className="qt-pop flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent"><QuoteIcon className="size-5" aria-hidden /></span>
              <div className="min-w-0">
                <p className="text-[17px] font-semibold leading-snug">{`“${quote.text}”`}</p>
                <p className="mt-2 text-xs font-medium uppercase tracking-wide text-accent">{quote.who}</p>
                <p className="text-[11px] text-muted">{quote.source}</p>
              </div>
            </div>
            <p className="mt-3 text-xs text-muted">Swipe sideways to hide it</p>
          </>
        )}
      </section>
    </div>
  )
}
