import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global { interface Window { YT?: any; onYouTubeIframeAPIReady?: () => void } }

let apiReady: Promise<void> | null = null
function loadApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve()
  apiReady ??= new Promise<void>((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve() }
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    s.async = true
    s.onerror = () => { apiReady = null; reject(new Error('YouTube player could not load')) }
    document.head.appendChild(s)
  })
  return apiReady
}

export interface YtHandle { play: () => void; pause: () => void; setVolume: (v: number) => void; volume: () => number; isPaused: () => boolean }

/**
 * YouTube's own embedded player, kept VISIBLE at 200 x 200 (YouTube's minimum for an embed; playing it hidden as background audio is not allowed).
 * It loops. Sound needs a tap on the page first, or on the player itself.
 */
export const YoutubeAudio = forwardRef<YtHandle, { videoId: string; onReady?: () => void }>(function YoutubeAudio({ videoId, onReady }, ref) {
  const box = useRef<HTMLDivElement | null>(null)
  const player = useRef<any>(null)
  const ready = useRef(false)
  const [failed, setFailed] = useState(false)
  const onReadyRef = useRef(onReady)
  onReadyRef.current = onReady

  useImperativeHandle(ref, () => ({
    play: () => { if (ready.current) player.current?.playVideo?.() },
    pause: () => { if (ready.current) player.current?.pauseVideo?.() },
    setVolume: (v) => { if (ready.current) player.current?.setVolume?.(Math.round(Math.min(1, Math.max(0, v)) * 100)) },
    volume: () => (ready.current ? (player.current?.getVolume?.() ?? 0) / 100 : 0),
    isPaused: () => !ready.current || player.current?.getPlayerState?.() !== 1,
  }), [])

  useEffect(() => {
    let dead = false
    ready.current = false
    setFailed(false)
    loadApi().then(() => {
      if (dead || !box.current) return
      const el = document.createElement('div')
      box.current.replaceChildren(el)
      player.current = new window.YT.Player(el, {
        width: 200, height: 200, videoId,
        playerVars: { playsinline: 1, rel: 0, controls: 1, modestbranding: 1, origin: window.location.origin },
        events: {
          onReady: () => { ready.current = true; player.current?.setVolume?.(0); onReadyRef.current?.() },
          onStateChange: (e: { data: number }) => { if (e.data === 0) { player.current?.seekTo?.(0); player.current?.playVideo?.() } },   // loop
        },
      })
    }).catch(() => { if (!dead) setFailed(true) })
    return () => { dead = true; ready.current = false; try { player.current?.destroy?.() } catch { /* already gone */ } player.current = null }
  }, [videoId])

  return (
    <div className="relative size-[200px] overflow-hidden rounded-2xl bg-black">
      <div ref={box} className="size-full" />
      {failed ? <p className="absolute inset-0 grid place-items-center p-4 text-center text-xs text-white/80">The YouTube player could not load. Check your connection.</p> : null}
    </div>
  )
})
