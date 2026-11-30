import { Head, Link } from '@inertiajs/react'
import { ImagePlus, Music, Trash2 } from 'lucide-react'
import { useState } from 'react'
import AppLayout from '@/layouts/AppLayout'
import { api, apiForm } from '@/lib/http'
import { resizeForUpload } from '@/lib/imageResize'

interface Photo { id: number; date: string; url: string }
interface Track { id: number; title: string; artist: string | null; credit: string | null; url: string | null; yt: string | null; mb: number | null }
interface Props { photos: Photo[]; tracks: Track[]; today: string; limits: { photos: number; tracks: number } }

export default function RecapMedia(props: Props) {
  const [photos, setPhotos] = useState(props.photos)
  const [tracks, setTracks] = useState(props.tracks)
  const [date, setDate] = useState(props.today)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [t, setT] = useState({ title: '', artist: '', credit: '' })
  const [file, setFile] = useState<File | null>(null)
  const [link, setLink] = useState({ url: '', title: '' })

  const addPhotos = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true); setMsg(null)
    try {
      for (const f of Array.from(files)) {
        const blob = await resizeForUpload(f)
        const form = new FormData()
        form.append('photo', blob, blob.type === 'image/webp' ? 'p.webp' : 'p.jpg')
        form.append('local_date', date)
        setPhotos((await apiForm<{ photos: Photo[] }>('/recap/photos', form)).photos)
      }
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Upload failed.') } finally { setBusy(false) }
  }
  const addTrack = async () => {
    if (!file || !t.title.trim()) { setMsg('Pick a file and give it a title.'); return }
    setBusy(true); setMsg(null)
    try {
      const form = new FormData()
      form.append('track', file); form.append('title', t.title.trim()); form.append('artist', t.artist); form.append('credit', t.credit)
      setTracks((await apiForm<{ tracks: Track[] }>('/recap/tracks', form)).tracks)
      setT({ title: '', artist: '', credit: '' }); setFile(null)
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Upload failed.') } finally { setBusy(false) }
  }
  const addLink = async () => {
    if (!link.url.trim()) { setMsg('Paste a YouTube link.'); return }
    setBusy(true); setMsg(null)
    try {
      setTracks((await api<{ tracks: Track[] }>('/recap/tracks/youtube', { method: 'POST', body: { url: link.url.trim(), title: link.title.trim() || null } })).tracks)
      setLink({ url: '', title: '' })
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Could not add that link.') } finally { setBusy(false) }
  }
  const del = async (kind: 'photos' | 'tracks', id: number) => {
    setMsg(null)
    try {
      const r = await api<{ photos?: Photo[]; tracks?: Track[] }>(`/recap/${kind}/${id}`, { method: 'DELETE' })
      r.photos && setPhotos(r.photos); r.tracks && setTracks(r.tracks)
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Could not delete.') }
  }
  const input = 'mt-1 min-h-11 w-full rounded-xl bg-raised px-3 text-sm'

  return (
    <AppLayout>
      <Head title="Recap photos and music" />
      <h1 className="flex items-center gap-2 text-lg font-semibold"><ImagePlus className="size-5 text-accent" aria-hidden />Recap photos and music</h1>
      <p className="mt-1 text-sm text-muted">Both are private to you and used only in your recap. <Link href="/recap" className="text-accent underline">Back to recaps</Link></p>
      {msg ? <p role="alert" className="mt-3 rounded-xl bg-raised p-3 text-sm">{msg}</p> : null}

      <section className="mt-4 rounded-2xl bg-surface p-4" aria-label="Photos">
        <h2 className="font-semibold">Photos ({photos.length}/{props.limits.photos})</h2>
        <p className="mt-1 text-xs text-muted">A photo shows behind a slide in the recap of the month its date falls in. Hevy's own workout photos can't be pulled in automatically, so add them here. They are shrunk on your phone first, which also removes any location data.</p>
        <label className="mt-3 block text-sm">Date of the photo<input type="date" value={date} max={props.today} onChange={(e) => setDate(e.target.value)} className={input} /></label>
        <label className="mt-3 flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent">
          <ImagePlus aria-hidden size={18} />{busy ? 'Uploading…' : 'Add photos'}
          <input type="file" accept="image/*" multiple disabled={busy} className="sr-only" onChange={(e) => { void addPhotos(e.target.files); e.target.value = '' }} />
        </label>
        <ul className="mt-3 grid grid-cols-3 gap-2">
          {photos.map((p) => (
            <li key={p.id} className="relative overflow-hidden rounded-xl bg-raised">
              <img src={p.url} alt={`Photo from ${p.date}`} loading="lazy" className="aspect-square w-full object-cover" />
              <span className="absolute inset-x-0 bottom-0 bg-black/60 px-1.5 py-0.5 text-[11px] text-white">{p.date}</span>
              <button type="button" onClick={() => del('photos', p.id)} aria-label={`Delete photo from ${p.date}`} className="absolute right-1 top-1 grid size-9 place-items-center rounded-full bg-black/60 text-white"><Trash2 aria-hidden size={14} /></button>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-4 rounded-2xl bg-surface p-4" aria-label="Music">
        <h2 className="flex items-center gap-2 font-semibold"><Music aria-hidden size={16} className="text-accent" />Music ({tracks.length}/{props.limits.tracks})</h2>
        <p className="mt-1 text-xs text-muted">Add mp3, m4a, ogg or wav files up to 20 MB. Only use music you have the right to use: your own tracks, Pixabay Music (free to use in an app, no credit needed), or Kevin MacLeod's tracks (free, but you must credit him, so paste his credit line below). The credit is shown on the last slide.</p>
        <div className="mt-3 rounded-xl bg-raised p-3">
          <p className="text-sm font-semibold">Add a YouTube link</p>
          <p className="mt-1 text-xs text-muted">It plays through YouTube's own small player, which stays visible on screen (YouTube requires that). Needs a connection, may show an ad, and only works for videos whose owner allows embedding.</p>
          <label className="mt-2 block text-sm">Link<input value={link.url} onChange={(e) => setLink({ ...link, url: e.target.value })} inputMode="url" placeholder="https://youtu.be/..." className={input} /></label>
          <label className="mt-2 block text-sm">Title (optional)<input value={link.title} maxLength={80} onChange={(e) => setLink({ ...link, title: e.target.value })} className={input} /></label>
          <button type="button" onClick={addLink} disabled={busy} className="mt-3 min-h-12 w-full rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent disabled:opacity-50">{busy ? 'Checking…' : 'Add link'}</button>
        </div>
        <p className="mt-4 text-sm font-semibold">Or upload a file</p>
        <label className="mt-1 block text-sm">File<input type="file" accept=".mp3,.m4a,.ogg,.wav,audio/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className={input + ' py-2'} /></label>
        <label className="mt-2 block text-sm">Title<input value={t.title} maxLength={80} onChange={(e) => setT({ ...t, title: e.target.value })} className={input} /></label>
        <label className="mt-2 block text-sm">Artist (optional)<input value={t.artist} maxLength={80} onChange={(e) => setT({ ...t, artist: e.target.value })} className={input} /></label>
        <label className="mt-2 block text-sm">Credit line (optional)<input value={t.credit} maxLength={300} onChange={(e) => setT({ ...t, credit: e.target.value })} placeholder="Music: Title by Artist (source), licence" className={input} /></label>
        <button type="button" onClick={addTrack} disabled={busy} className="mt-3 min-h-12 w-full rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent disabled:opacity-50">{busy ? 'Uploading…' : 'Add track'}</button>
        <ul className="mt-3 space-y-3">
          {tracks.map((x) => (
            <li key={x.id} className="rounded-xl bg-raised p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0"><p className="truncate text-sm font-semibold">{x.title}</p><p className="truncate text-xs text-muted">{[x.artist, x.yt ? 'YouTube' : `${x.mb} MB`].filter(Boolean).join(' · ')}</p>{x.credit ? <p className="mt-1 text-xs text-muted">{x.credit}</p> : null}</div>
                <button type="button" onClick={() => del('tracks', x.id)} aria-label={`Delete ${x.title}`} className="grid size-11 shrink-0 place-items-center text-muted"><Trash2 aria-hidden size={16} /></button>
              </div>
              {x.url ? <audio controls preload="none" src={x.url} className="mt-2 w-full" /> : x.yt ? <a href={`https://www.youtube.com/watch?v=${x.yt}`} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs text-accent underline">Open on YouTube</a> : null}
            </li>
          ))}
        </ul>
      </section>
      <p className="mt-3 text-xs text-muted">These files live on your server's storage volume. The data backup on the Settings, Data page does not include them, so keep your originals.</p>
    </AppLayout>
  )
}
