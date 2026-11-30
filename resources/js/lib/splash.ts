/** Pure: should the intro play? Once per browser session (a fresh app launch is a new session), never with reduced motion. */
export const SPLASH_KEY = 'fuel-splash-seen'

interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void }

export function shouldShowSplash(store: Store | null, reducedMotion: boolean): boolean {
  if (reducedMotion) return false
  try {
    if (!store) return false
    if (store.getItem(SPLASH_KEY)) return false
    store.setItem(SPLASH_KEY, '1')
    return true
  } catch {
    return false   // storage blocked: skip the intro rather than replay it on every page load
  }
}

/** Total time on screen before the exit fade starts, in ms. Kept short on purpose: the app is behind it. */
export const SPLASH_HOLD_MS = 2000
export const SPLASH_EXIT_MS = 400
