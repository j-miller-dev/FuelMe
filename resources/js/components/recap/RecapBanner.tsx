import { Link } from '@inertiajs/react'
import { CalendarHeart, X } from 'lucide-react'
import { useEffect, useState } from 'react'

/** On the first days of a month: a link to last month's story. Hidden for good once you close it (a light preference, kept on this phone). */
export function RecapBanner({ month, label }: { month: string; label: string }) {
  const key = `fuel.recap.seen.${month}`
  const [hidden, setHidden] = useState(true)
  useEffect(() => { try { setHidden(localStorage.getItem(key) === '1') } catch { setHidden(false) } }, [key])
  if (hidden) return null
  const close = () => { setHidden(true); try { localStorage.setItem(key, '1') } catch { /* ignore */ } }
  return (
    <section className="mt-3 flex items-center gap-2 rounded-2xl bg-accent/15 p-1 pl-4" aria-label="Monthly recap">
      <CalendarHeart aria-hidden size={18} className="shrink-0 text-accent" />
      <Link href={`/recap/${month}`} onClick={close} className="flex min-h-12 flex-1 items-center text-sm font-semibold text-accent">Your {label} recap is ready. Watch it</Link>
      <button type="button" onClick={close} aria-label="Hide" className="grid size-11 place-items-center text-muted"><X aria-hidden size={16} /></button>
    </section>
  )
}
