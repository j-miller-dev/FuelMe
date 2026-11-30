import { Head, Link } from '@inertiajs/react'
import { CalendarHeart, ChevronRight, ImagePlus, Play } from 'lucide-react'
import AppLayout from '@/layouts/AppLayout'
import banner from '@/assets/modes/training-day.webp'

interface Props { current: { month: string; label: string }; months: { month: string; label: string; empty: boolean; volume: number | string | null }[] }

export default function Recaps({ current, months }: Props) {
  return (
    <AppLayout>
      <Head title="Monthly recap" />
      <header><h1 className="flex items-center gap-2 text-lg font-semibold"><CalendarHeart className="size-5 text-accent" aria-hidden />Monthly recap</h1></header>
      <p className="mt-1 text-sm text-muted">A short story of your month, made on the 1st from what you actually logged. It only shows real wins and real numbers.</p>

      <Link href={`/recap/${current.month}`} className="relative mt-3 block overflow-hidden rounded-2xl bg-surface">
        <img src={banner} alt="" className="h-28 w-full object-cover opacity-70" />
        <span className="absolute inset-0 flex items-center justify-between bg-gradient-to-t from-black/70 to-transparent p-4 text-white">
          <span><span className="block text-xs uppercase tracking-widest opacity-80">Preview</span><span className="block text-lg font-semibold">{current.label} so far</span></span>
          <Play aria-hidden size={22} />
        </span>
      </Link>

      <Link href="/recap/media" className="mt-2 flex min-h-12 items-center justify-between rounded-2xl bg-surface px-4 text-sm"><span className="flex items-center gap-3"><ImagePlus aria-hidden size={18} className="text-accent" />Photos and music for your recaps</span><ChevronRight aria-hidden size={18} className="text-accent" /></Link>

      <h2 className="mt-5 font-semibold">Past months</h2>
      <ul className="mt-2 space-y-2">
        {months.map((m) => (
          <li key={m.month}>
            <Link href={`/recap/${m.month}`} className="flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-surface px-4 text-sm">
              <span><span className="block font-semibold">{m.label}</span><span className="block text-xs text-muted">{m.empty ? 'Not enough recorded' : m.volume !== null ? `${m.volume} tonnes moved` : 'Tap to watch'}</span></span>
              <ChevronRight aria-hidden size={18} className="text-accent" />
            </Link>
          </li>
        ))}
        {!months.length ? <li className="rounded-2xl bg-surface p-4 text-sm text-muted">Your first recap will appear on the 1st.</li> : null}
      </ul>
    </AppLayout>
  )
}
