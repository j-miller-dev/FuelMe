import assert from 'node:assert/strict'
import { test } from 'node:test'
import { appearDelayMs, EMPTY_STATE, isHidden, loadState, pickQuote, QUOTES, readMs, saveState, snooze } from '../../resources/js/lib/quotes.ts'

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } }
const NOW = 1_700_000_000_000, DAY = 86_400_000

test('hide for a day, then it comes back', () => {
  const s = snooze(EMPTY_STATE, 'day', NOW)
  assert.equal(isHidden(s, NOW + DAY - 1), true)
  assert.equal(isHidden(s, NOW + DAY), false)
})
test('longer choices and off', () => {
  assert.equal(isHidden(snooze(EMPTY_STATE, 'days3', NOW), NOW + 2 * DAY), true)
  assert.equal(isHidden(snooze(EMPTY_STATE, 'week', NOW), NOW + 6 * DAY), true)
  assert.equal(isHidden(snooze(EMPTY_STATE, 'month', NOW), NOW + 29 * DAY), true)
  assert.equal(isHidden(snooze(EMPTY_STATE, 'off', NOW), NOW + 900 * DAY), true)
})
test('"just this one" stores nothing', () => { assert.deepEqual(snooze(EMPTY_STATE, 'session', NOW), EMPTY_STATE) })
test('never repeats the last quote and always picks one', () => {
  for (const r of [0, 0.3, 0.99]) assert.notEqual(pickQuote(QUOTES, QUOTES[0]!.id, r)?.id, QUOTES[0]!.id)
  assert.equal(pickQuote([], null, 0.5), null)
})
test('timing stays in range', () => {
  assert.ok(appearDelayMs(0) >= 4000 && appearDelayMs(1) <= 14000)
  assert.ok(readMs('a b') >= 7000 && readMs('word '.repeat(200)) <= 16000)
})
test('state round-trips and bad data is ignored', () => {
  const st = mem(); saveState(st, { hiddenUntil: NOW, off: true, last: 'x' })
  assert.deepEqual(loadState(st), { hiddenUntil: NOW, off: true, last: 'x' })
  st.setItem('fuel.quote.v1', '{nope'); assert.deepEqual(loadState(st), EMPTY_STATE)
})
test('every quote has text, an author and a source, with unique ids', () => {
  assert.equal(new Set(QUOTES.map((q) => q.id)).size, QUOTES.length)
  for (const q of QUOTES) { assert.ok(q.text && q.who && q.source) }
})
