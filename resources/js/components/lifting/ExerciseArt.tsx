import { useEffect, useState } from 'react'
import { Info } from 'lucide-react'
import { artFor } from '@/lib/exerciseArtData'

/** RepDB art has a pale blue ground; it stays in a light card in both themes so it never looks like a hole in dark mode. */
const GROUND = '#dcf1fc'

function useReducedMotion(): boolean {
  const [r, setR] = useState(false)
  useEffect(() => {
    const q = window.matchMedia('(prefers-reduced-motion: reduce)')
    setR(q.matches)
    const f = () => setR(q.matches)
    q.addEventListener('change', f)
    return () => q.removeEventListener('change', f)
  }, [])
  return r
}

/** Hero picture for the Exercise page: start and finish frames flip on a loop. Renders nothing without a confident match. */
export function ExerciseArt({ title }: { title: string }) {
  const found = artFor(title)
  const still = useReducedMotion()
  if (!found) return null
  const { art, urls } = found
  const [a, b] = urls
  const label = `${art.name}: ${b ? 'start and finish positions' : 'position'}`
  return (
    <section className="mt-3 overflow-hidden rounded-3xl bg-surface" aria-label="How it looks">
      <div className="mx-auto" style={{ background: GROUND }}>
        {b && still ? (
          <div className="grid grid-cols-2" role="img" aria-label={label}>
            <figure><img src={a} alt="" className="aspect-square w-full" decoding="async" /><figcaption className="pb-2 text-center text-xs font-medium text-slate-700">Start</figcaption></figure>
            <figure><img src={b} alt="" className="aspect-square w-full" decoding="async" /><figcaption className="pb-2 text-center text-xs font-medium text-slate-700">Finish</figcaption></figure>
          </div>
        ) : (
          <div className="relative mx-auto aspect-square w-full max-w-sm" role="img" aria-label={label}>
            <img src={a} alt="" className="absolute inset-0 size-full" decoding="async" />
            {b ? <img src={b} alt="" className="art-flip absolute inset-0 size-full" decoding="async" /> : null}
          </div>
        )}
      </div>
      <div className="p-4">
        <p className="text-sm font-semibold">{art.name}</p>
        {art.tier === 'c' ? <p className="mt-0.5 text-xs text-muted">A similar movement, not an exact match for this exercise in Hevy.</p> : null}
        <details className="mt-2 text-sm">
          <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-accent"><Info className="size-4" aria-hidden />How it is done</summary>
          <p className="pb-1 text-muted">{art.how}</p>
        </details>
      </div>
    </section>
  )
}

/** Small square picture next to an exercise name (the finish frame). Decorative: the name is always beside it. */
export function ExerciseThumb({ title, size = 48 }: { title: string; size?: number }) {
  const found = artFor(title)
  if (!found) return null
  const src = found.urls[found.urls.length - 1]
  return <img src={src} alt="" width={size} height={size} loading="lazy" decoding="async" className="shrink-0 rounded-xl" style={{ background: GROUND, width: size, height: size }} />
}
