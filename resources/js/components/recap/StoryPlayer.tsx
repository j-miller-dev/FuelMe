import { ChevronLeft, ChevronRight, Music, Pause, Play, RotateCcw, Volume2, VolumeX, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ExerciseThumb } from '@/components/lifting/ExerciseArt'
import { YoutubeAudio, type YtHandle } from '@/components/recap/YoutubeAudio'
import { bars, COUNT_MS, countValue, defaultTrack, fade, formatCount, photoPlan, type PhotoRef, SLIDE_MS, step } from '@/lib/recapStory'
import trainingDay from '@/assets/modes/training-day.webp'
import resistance from '@/assets/modes/resistance.webp'
import bjj from '@/assets/modes/bjj.webp'
import hiit from '@/assets/modes/hiit.webp'
import norwegian from '@/assets/modes/norwegian.webp'
import tension from '@/assets/modes/phase-tension.webp'
import overload from '@/assets/modes/phase-overload.webp'
import heavy from '@/assets/modes/phase-heavyduty.webp'

export interface RecapItem { label: string; value: string; note?: string; id?: string }
export interface RecapSlide {
  kind: string; title: string; sub: string | null; items: RecapItem[]; art: string | null
  big: { text?: string; value?: number; decimals?: number; suffix?: string }
}
export interface RecapTrack { id: number; title: string; artist: string | null; credit: string | null; url: string | null; yt: string | null }
export interface Recap { month: string; label: string; partial: boolean; empty: boolean; slides: RecapSlide[] }

const ART: Record<string, string> = { 'training-day': trainingDay, resistance, bjj, hiit, norwegian, 'phase-1': tension, 'phase-2': overload, 'phase-3': heavy }

// Always-dark look per slide kind: a glow colour and a deep background.
const LOOK: Record<string, { c: string; bg: string }> = {
  intro: { c: '#4DF0B0', bg: 'linear-gradient(160deg,#06251c,#04100c 60%,#020605)' },
  volume: { c: '#4DF0B0', bg: 'linear-gradient(160deg,#062a20,#04120e 60%,#020605)' },
  prs: { c: '#FFC24D', bg: 'linear-gradient(160deg,#2b1d05,#120c03 60%,#060402)' },
  goals: { c: '#FFD84D', bg: 'linear-gradient(160deg,#2a2405,#120f03 60%,#060501)' },
  sessions: { c: '#5AB0FF', bg: 'linear-gradient(160deg,#061b30,#030c15 60%,#020509)' },
  consistency: { c: '#4DF0B0', bg: 'linear-gradient(160deg,#062a20,#04120e 60%,#020605)' },
  diet: { c: '#FF9A6B', bg: 'linear-gradient(160deg,#2e1308,#140a04 60%,#070302)' },
  sleep: { c: '#9B8CFF', bg: 'linear-gradient(160deg,#150f33,#0a0719 60%,#040310)' },
  improved: { c: '#4DF0B0', bg: 'linear-gradient(160deg,#06282a,#031214 60%,#020607)' },
  outro: { c: '#4DF0B0', bg: 'linear-gradient(160deg,#06251c,#04100c 60%,#020605)' },
}

function Count({ big, run }: { big: RecapSlide['big']; run: boolean }) {
  const [v, setV] = useState(run ? 0 : (big.value ?? 0))
  useEffect(() => {
    if (big.value === undefined) return
    if (!run) { setV(big.value); return }
    let raf = 0
    const t0 = performance.now()
    const tick = (now: number) => { setV(countValue(big.value!, now - t0, COUNT_MS, big.decimals ?? 0)); if (now - t0 < COUNT_MS) raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [big.value, big.decimals, run])
  if (big.text !== undefined) return <>{big.text}</>
  return <>{formatCount(v, big.decimals ?? 0)}<span className="text-[0.4em] font-semibold opacity-80">{big.suffix ?? ''}</span></>
}

const SPARKS = Array.from({ length: 14 }, (_, i) => ({ left: `${(i * 37 + 8) % 92}%`, d: `${(i % 7) * 0.45}s`, s: 4 + (i % 3) * 2 }))

/**
 * Full-screen tap-through story. Tap the left third to go back, the rest to go forward, hold to pause. Auto-advances unless the person has asked for
 * reduced motion (then it only moves when you tap). Every number is on screen as text, so nothing depends on the animation.
 */
const SOUND_KEY = 'fuel.recap.sound'
const VOLUME = 0.7

export function StoryPlayer({ recap, photos = [], tracks = [], onClose, onRebuild }: { recap: Recap; photos?: PhotoRef[]; tracks?: RecapTrack[]; onClose: () => void; onRebuild?: () => void }) {
  const n = recap.slides.length
  const reduced = useMemo(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const [index, setIndex] = useState(0)
  const [progress, setProgress] = useState(0)
  const [paused, setPaused] = useState(false)
  const t = useRef({ start: performance.now(), banked: 0 })
  const hold = useRef<number | null>(null)
  const held = useRef(false)

  // Photos behind slides, and music. Both are optional: with none of either, the story looks and plays as before.
  const plan = useMemo(() => photoPlan(recap.slides.map((x) => x.kind), photos), [recap.slides, photos])
  const audio = useRef<HTMLAudioElement | null>(null)
  const yt = useRef<YtHandle | null>(null)
  const [track, setTrack] = useState(() => defaultTrack(recap.month, tracks.length))
  const [soundOn, setSoundOn] = useState(true)
  useEffect(() => { try { setSoundOn(localStorage.getItem(SOUND_KEY) !== 'off') } catch { /* default on */ } }, [])
  const toggleSound = () => { const next = !soundOn; setSoundOn(next); try { localStorage.setItem(SOUND_KEY, next ? 'on' : 'off') } catch { /* ignore */ } }

  // One small adapter over whichever source is playing (an uploaded file, or YouTube's embedded player).
  const out = useCallback(() => {
    const y = yt.current
    const a = audio.current
    if (y) return { get: () => y.volume(), set: (v: number) => y.setVolume(v), play: () => { y.play(); return Promise.resolve() }, pause: () => y.pause(), paused: () => y.isPaused() }
    if (a) return { get: () => a.volume, set: (v: number) => { a.volume = Math.min(1, Math.max(0, v)) }, play: () => a.play(), pause: () => a.pause(), paused: () => a.paused }
    return null
  }, [])
  const ramp = useCallback((to: number, ms: number) => {
    const o = out()
    if (!o) return
    const from = o.get()
    const t0 = performance.now()
    const tick = (now: number) => { o.set(fade(from, to, now - t0, ms)); if (now - t0 < ms) requestAnimationFrame(tick); else if (to === 0) o.pause() }
    requestAnimationFrame(tick)
  }, [out])
  // Browsers only allow sound after a tap, so a refused play() is retried on the first tap inside the player.
  const tryPlay = useCallback(() => {
    const o = out()
    if (!o || !tracks.length || !soundOn || !o.paused()) return
    o.set(0)
    Promise.resolve(o.play()).then(() => ramp(VOLUME, 1500)).catch(() => { /* waits for a tap */ })
  }, [out, ramp, soundOn, tracks.length])
  useEffect(() => { if (soundOn && !paused) tryPlay(); else { const o = out(); if (o && !o.paused()) ramp(0, 400) } }, [soundOn, paused, track, tryPlay, ramp, out])
  useEffect(() => {
    const vis = () => { const o = out(); if (!o) return; if (document.hidden) o.pause(); else if (soundOn && !paused) tryPlay() }
    document.addEventListener('visibilitychange', vis)
    return () => { document.removeEventListener('visibilitychange', vis); out()?.pause() }
  }, [soundOn, paused, tryPlay, out])
  const cur = tracks[track]

  const go = useCallback((i: number) => { t.current = { start: performance.now(), banked: 0 }; setProgress(0); setIndex(Math.max(0, Math.min(n - 1, i))) }, [n])

  useEffect(() => {
    if (reduced || paused) return
    let raf = 0
    const base = performance.now() - t.current.banked
    const tick = (now: number) => {
      const p = (now - base) / SLIDE_MS
      t.current.banked = now - base
      if (p >= 1) { if (index < n - 1) go(index + 1); else setProgress(1); return }
      setProgress(p)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [index, paused, reduced, n, go])

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(index + 1)
      else if (e.key === 'ArrowLeft') go(index - 1)
      else if (e.key === 'Escape') onClose()
      else if (e.key === ' ') { e.preventDefault(); setPaused((p) => !p) }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [index, go, onClose])
  useEffect(() => { document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = '' } }, [])

  const s = recap.slides[index]!
  const look = LOOK[s.kind] ?? LOOK.intro!
  const photo = plan[index]
  const art = s.art ? ART[s.art] : undefined
  const sparkle = s.kind === 'prs' || s.kind === 'goals' || s.kind === 'outro' || s.kind === 'improved'
  const live = reduced ? 1 : progress

  const down = () => { held.current = false; hold.current = window.setTimeout(() => { held.current = true; setPaused(true) }, 220) }
  const up = (e: React.PointerEvent<HTMLDivElement>) => {
    if (hold.current) window.clearTimeout(hold.current)
    tryPlay()
    if (held.current) { setPaused(false); held.current = false; return }
    const r = e.currentTarget.getBoundingClientRect()
    go(step(index, n, e.clientX - r.left, r.width))
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={`${recap.label} recap`} className="fixed inset-0 z-[70] select-none overflow-hidden text-white" style={{ background: look.bg }}>
      {photo ? (
        <>
          <img key={`p${index}`} src={photo.url} alt="" className="rc-drift pointer-events-none absolute inset-0 h-full w-full object-cover" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/55 via-black/35 to-black/80" aria-hidden />
        </>
      ) : art ? <img key={`a${index}`} src={art} alt="" className="rc-drift pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25 mix-blend-screen" /> : null}
      <div key={`g${index}`} className="rc-glow pointer-events-none absolute -top-24 left-1/2 size-[28rem] -translate-x-1/2 rounded-full blur-3xl" style={{ background: look.c, opacity: 0.35 }} aria-hidden />
      {sparkle ? SPARKS.map((p, i) => <span key={`${index}-${i}`} className="rc-spark pointer-events-none absolute bottom-24 rounded-full" style={{ left: p.left, width: p.s, height: p.s, background: look.c, ['--d' as string]: p.d }} aria-hidden />) : null}

      {cur && !cur.yt && cur.url ? <audio key={cur.id} ref={audio} src={cur.url} loop preload="auto" /> : null}
      {/* tap zones sit under the controls */}
      <div className="absolute inset-0 touch-none" onPointerDown={down} onPointerUp={up} onPointerCancel={() => { if (hold.current) window.clearTimeout(hold.current); setPaused(false) }} />

      <div className="pointer-events-none relative flex h-full flex-col px-6 pb-8 pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="pointer-events-none flex gap-1" aria-hidden>
          {bars(index, live, n).map((b, i) => <span key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25"><span className="block h-full rounded-full bg-white" style={{ width: `${b * 100}%` }} /></span>)}
        </div>
        <div className="pointer-events-auto mt-3 flex items-center justify-between">
          <span className="text-xs font-semibold tracking-widest opacity-80">FUEL · {recap.label.toUpperCase()}{recap.partial ? ' SO FAR' : ''}</span>
          <div className="flex gap-1">
            {tracks.length ? <button type="button" onClick={toggleSound} aria-label={soundOn ? 'Mute music' : 'Play music'} aria-pressed={soundOn} className="grid size-11 place-items-center rounded-full bg-white/10">{soundOn ? <Volume2 aria-hidden size={18} /> : <VolumeX aria-hidden size={18} />}</button> : null}
            <button type="button" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Play' : 'Pause'} className="grid size-11 place-items-center rounded-full bg-white/10">{paused ? <Play aria-hidden size={18} /> : <Pause aria-hidden size={18} />}</button>
            <button type="button" onClick={onClose} aria-label="Close" className="grid size-11 place-items-center rounded-full bg-white/10"><X aria-hidden size={18} /></button>
          </div>
        </div>

        <div key={index} className="flex flex-1 flex-col justify-center" style={{ paddingBottom: cur?.yt ? 212 : 0 }} aria-live="polite">
          <p className="rc-rise text-sm font-semibold uppercase tracking-widest" style={{ color: look.c }}>{s.title}</p>
          <p className="rc-pop mt-2 text-[clamp(3rem,17vw,5.5rem)] font-black leading-none tracking-tight" style={{ ['--d' as string]: '0.15s' }}><Count big={s.big} run={!reduced} /></p>
          {s.sub ? <p className="rc-rise mt-3 max-w-xs text-base opacity-85" style={{ ['--d' as string]: '0.35s' }}>{s.sub}</p> : null}
          {s.items.length ? (
            <ul className="mt-6 space-y-2">
              {(cur?.yt ? s.items.slice(0, 3) : s.items).map((it, i) => (
                <li key={it.label + i} className="rc-rise flex items-center gap-3 rounded-2xl bg-white/10 px-3 py-2.5 backdrop-blur-sm" style={{ ['--d' as string]: `${0.5 + i * 0.12}s` }}>
                  {s.kind === 'prs' ? <ExerciseThumb title={it.label} size={40} /> : null}
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{it.label}</span>{it.note ? <span className="block text-xs opacity-70">{it.note}</span> : null}</span>
                  <span className="shrink-0 text-sm font-bold tabular-nums" style={{ color: look.c }}>{it.value}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {s.kind === 'outro' && onRebuild ? <button type="button" onClick={onRebuild} className="pointer-events-auto mt-6 inline-flex min-h-11 w-fit items-center gap-2 rounded-full bg-white/10 px-4 text-sm"><RotateCcw aria-hidden size={16} />Rebuild this recap</button> : null}
        </div>

        {cur?.yt ? <div className="pointer-events-auto absolute bottom-[8.5rem] left-6 z-10 shadow-xl"><YoutubeAudio ref={yt} key={cur.yt} videoId={cur.yt} onReady={tryPlay} /></div> : null}
        {cur ? (
          <div className="pointer-events-auto mb-2 flex items-center gap-2 text-xs opacity-80">
            {tracks.length > 1 ? (
              <button type="button" onClick={() => setTrack((t) => (t + 1) % tracks.length)} className="inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-full bg-white/10 px-3" aria-label="Next track"><Music aria-hidden size={14} /><span className="truncate">{cur.title}{cur.artist ? ` · ${cur.artist}` : ''}</span></button>
            ) : <span className="inline-flex items-center gap-1.5"><Music aria-hidden size={14} /><span className="truncate">{cur.title}{cur.artist ? ` · ${cur.artist}` : ''}</span></span>}
          </div>
        ) : null}
        {s.kind === 'outro' && cur?.credit ? <p className="mb-2 text-[11px] opacity-70">{cur.credit}</p> : null}
        {photo && (s.kind === 'intro' || s.kind === 'outro') ? <p className="mb-2 text-[11px] opacity-60">Photo from {new Date(photo.date + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</p> : null}

        <div className="pointer-events-auto flex items-center justify-between text-xs opacity-80">
          <button type="button" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous" className="grid size-11 place-items-center rounded-full bg-white/10 disabled:opacity-30"><ChevronLeft aria-hidden size={18} /></button>
          <span aria-hidden>{index + 1} / {n}</span>
          <button type="button" onClick={() => (index === n - 1 ? onClose() : go(index + 1))} aria-label={index === n - 1 ? 'Finish' : 'Next'} className="grid size-11 place-items-center rounded-full bg-white/10"><ChevronRight aria-hidden size={18} /></button>
        </div>
      </div>
    </div>
  )
}
