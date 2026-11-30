import { useEffect, useState } from 'react'
import { shouldShowSplash, SPLASH_EXIT_MS, SPLASH_HOLD_MS } from '@/lib/splash'
import hero from '@/assets/modes/training-day.webp'
import tension from '@/assets/modes/phase-tension.webp'
import overload from '@/assets/modes/phase-overload.webp'
import heavy from '@/assets/modes/phase-heavyduty.webp'
import bjj from '@/assets/modes/bjj.webp'
import hiit from '@/assets/modes/hiit.webp'
import norwegian from '@/assets/modes/norwegian.webp'
import rope from '@/assets/modes/jumprope.webp'
import resistance from '@/assets/modes/resistance.webp'

const STRIPS = [
  { src: bjj, dir: 'sp-left' }, { src: hiit, dir: 'sp-right' }, { src: norwegian, dir: 'sp-left' }, { src: rope, dir: 'sp-right' }, { src: resistance, dir: 'sp-left' },
]

/** Intro that plays once when the app opens: the phase posters rise, the training modes slide in, FUEL lands. Tap to skip. The app is already loading behind it. */
export default function Splash() {
  const [phase, setPhase] = useState<'off' | 'in' | 'out'>('off')

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let store: Storage | null = null
    try { store = window.sessionStorage } catch { store = null }
    if (!shouldShowSplash(store, reduced)) return
    setPhase('in')
    const out = window.setTimeout(() => setPhase('out'), SPLASH_HOLD_MS)
    const off = window.setTimeout(() => setPhase('off'), SPLASH_HOLD_MS + SPLASH_EXIT_MS)
    return () => { window.clearTimeout(out); window.clearTimeout(off) }
  }, [])

  if (phase === 'off') return null
  const skip = () => setPhase((p) => (p === 'in' ? 'out' : p))
  return (
    <div
      role="presentation" onClick={skip}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden px-4 transition-opacity"
      style={{ background: '#0B0D10', opacity: phase === 'out' ? 0 : 1, transitionDuration: `${SPLASH_EXIT_MS}ms`, paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <img src={hero} alt="" aria-hidden className="sp-drift pointer-events-none absolute inset-0 size-full object-cover opacity-25 blur-[2px]" />
      <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 40%, rgba(11,13,16,0) 0%, rgba(11,13,16,.85) 70%), linear-gradient(#0B0D10, rgba(11,13,16,0) 25%, rgba(11,13,16,0) 70%, #0B0D10)' }} />

      <div className="relative flex items-end justify-center" style={{ height: '30dvh' }} aria-hidden>
        <img src={tension} alt="" decoding="async" className="sp-rise -mr-4 h-[86%] w-auto rounded-xl shadow-2xl shadow-black" style={{ ['--d' as string]: '.1s', ['--r' as string]: '-6deg' }} />
        <img src={overload} alt="" decoding="async" className="sp-rise relative z-10 h-full w-auto rounded-xl shadow-2xl shadow-black ring-1 ring-white/10" style={{ ['--d' as string]: '.28s' }} />
        <img src={heavy} alt="" decoding="async" className="sp-rise -ml-4 h-[86%] w-auto rounded-xl shadow-2xl shadow-black" style={{ ['--d' as string]: '.46s', ['--r' as string]: '6deg' }} />
      </div>

      <h1 className="sp-pop relative mt-5 text-6xl font-black italic" style={{ ['--d' as string]: '.7s', color: '#4DF0B0', textShadow: '0 0 28px rgba(77,240,176,.45)', letterSpacing: '.18em', paddingLeft: '.18em' }}>FUEL</h1>
      <p className="sp-fade relative mt-1 text-sm tracking-[.3em] text-white/70" style={{ ['--d' as string]: '1s' }}>EAT · TRAIN · RECOVER</p>

      <div className="relative mt-5 flex w-full max-w-xs flex-col gap-1.5" aria-hidden>
        {STRIPS.map((s, i) => <img key={i} src={s.src} alt="" decoding="async" className={`${s.dir} w-full`} style={{ ['--d' as string]: `${1.05 + i * 0.1}s` }} />)}
      </div>

      <div className="absolute inset-x-8 bottom-6 h-0.5 overflow-hidden rounded-full bg-white/10" aria-hidden><div className="sp-bar h-full" style={{ background: '#4DF0B0' }} /></div>
      <p className="sr-only">FUEL is loading. Tap to skip.</p>
    </div>
  )
}
