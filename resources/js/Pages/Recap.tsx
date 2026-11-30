import { Head, Link, router } from '@inertiajs/react'
import { StoryPlayer, type Recap as RecapData, type RecapTrack } from '@/components/recap/StoryPlayer'
import type { PhotoRef } from '@/lib/recapStory'
import AppLayout from '@/layouts/AppLayout'

export default function Recap({ recap, photos, tracks }: { recap: RecapData; photos: PhotoRef[]; tracks: RecapTrack[] }) {
  if (recap.empty) {
    return (
      <AppLayout>
        <Head title={`${recap.label} recap`} />
        <h1 className="text-lg font-semibold">{recap.label} recap</h1>
        <p className="mt-3 rounded-2xl bg-surface p-4 text-sm text-muted">Not enough recorded in {recap.label} to make a story yet. It needs at least 5 days with something logged, or a session. <Link href="/recap" className="text-accent underline">Back to recaps</Link></p>
      </AppLayout>
    )
  }
  return (
    <>
      <Head title={`${recap.label} recap`} />
      <StoryPlayer recap={recap} photos={photos} tracks={tracks} onClose={() => router.visit('/recap')} onRebuild={recap.partial ? undefined : () => router.post(`/recap/${recap.month}/rebuild`)} />
    </>
  )
}
