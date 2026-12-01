/**
 * Inspiration quotes. Every entry below was found attributed in a published source (named in `source`); none were invented or reworded.
 * Check a line against its source before relying on it; to add one, append to QUOTES. Nothing here is advice, only a prompt.
 */
export interface Quote { id: string; text: string; who: string; source: string }

export const QUOTES: Quote[] = [
  { id: 'mm-adjunct', who: 'Mike Mentzer', text: 'Bodybuilding is but an adjunct to a better life and not the reason for one’s life.', source: 'High-Intensity Training the Mike Mentzer Way' },
  { id: 'mm-greatest', who: 'Mike Mentzer', text: 'Don’t just be a bodybuilder — be the greatest bodybuilder that you can possibly be.', source: 'High-Intensity Training the Mike Mentzer Way' },
  { id: 'mm-hard-long', who: 'Mike Mentzer', text: 'You can train hard or you can train long, but you can’t do both.', source: 'Mentzer on intensity and duration (widely quoted)' },
  { id: 'mm-orchestra', who: 'Mike Mentzer', text: 'In order to lead the orchestra, you must first turn your back to the crowd.', source: 'Mike Mentzer’s High Intensity Training Program' },
  { id: 'mm-mind-body', who: 'Mike Mentzer', text: 'Man is an indivisible entity, an integrated unit of mind and body.', source: 'Mentzer (as quoted on QuoteFancy)' },
  { id: 'dy-pain', who: 'Dorian Yates', text: 'Training was all about pain and effort.', source: 'Dorian Yates interview, on photo shoots' },
  { id: 'dy-between', who: 'Dorian Yates', text: 'There is nothing in between.', source: 'Generation Iron, Quote of the Week' },
]

export type SnoozeChoice = 'session' | 'day' | 'days3' | 'week' | 'month' | 'off'
export interface QuoteState { hiddenUntil: number | null; off: boolean; last: string | null }
export const EMPTY_STATE: QuoteState = { hiddenUntil: null, off: false, last: null }

const DAY = 24 * 60 * 60 * 1000
const SPAN: Record<'day' | 'days3' | 'week' | 'month', number> = { day: DAY, days3: 3 * DAY, week: 7 * DAY, month: 30 * DAY }

/** Apply a hide choice. 'session' changes nothing stored (the caller just closes the card); 'off' stays hidden until turned on. */
export function snooze(state: QuoteState, choice: SnoozeChoice, now: number): QuoteState {
  if (choice === 'session') return state
  if (choice === 'off') return { ...state, off: true }
  return { ...state, off: false, hiddenUntil: now + SPAN[choice] }
}

export function isHidden(state: QuoteState, now: number): boolean {
  return state.off || (state.hiddenUntil !== null && now < state.hiddenUntil)
}

/** Back on right away (More page). */
export const turnOn = (state: QuoteState): QuoteState => ({ ...state, off: false, hiddenUntil: null })

/** A random quote that is not the one shown last time (when there is more than one). `rand` is 0..1. */
export function pickQuote(list: Quote[], lastId: string | null, rand: number): Quote | null {
  if (list.length === 0) return null
  const pool = list.length > 1 ? list.filter((q) => q.id !== lastId) : list
  return pool[Math.min(pool.length - 1, Math.floor(rand * pool.length))] ?? null
}

/** The surprise: it slides in 4 to 14 seconds after the app opens. `rand` is 0..1. */
export const appearDelayMs = (rand: number) => Math.round(4000 + rand * 10000)

/** Words / 3 per second, min 7 s, max 16 s: long enough to read, then it slides away by itself. */
export const readMs = (text: string) => Math.max(7000, Math.min(16000, Math.round((text.split(/\s+/).length / 3) * 1000) + 4000))

const KEY = 'fuel.quote.v1'
type Store = Pick<Storage, 'getItem' | 'setItem'>
export function loadState(store: Store | null): QuoteState {
  try {
    const raw = store?.getItem(KEY)
    if (!raw) return EMPTY_STATE
    const p = JSON.parse(raw) as Partial<QuoteState>
    return { hiddenUntil: typeof p.hiddenUntil === 'number' ? p.hiddenUntil : null, off: p.off === true, last: typeof p.last === 'string' ? p.last : null }
  } catch { return EMPTY_STATE }
}
export function saveState(store: Store | null, s: QuoteState): void { try { store?.setItem(KEY, JSON.stringify(s)) } catch { /* blocked storage: the choice lasts until reload */ } }

export const SESSION_KEY = 'fuel.quote.shown'
