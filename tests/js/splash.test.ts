import assert from 'node:assert/strict'
import { test } from 'node:test'
import { shouldShowSplash, SPLASH_HOLD_MS } from '../../resources/js/lib/splash.ts'

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } }

test('plays once per session, then not again', () => {
  const s = mem()
  assert.equal(shouldShowSplash(s, false), true)
  assert.equal(shouldShowSplash(s, false), false)
})
test('never plays with reduced motion, and does not burn the flag', () => {
  const s = mem()
  assert.equal(shouldShowSplash(s, true), false)
  assert.equal(shouldShowSplash(s, false), true)
})
test('blocked or missing storage skips the intro', () => {
  assert.equal(shouldShowSplash(null, false), false)
  assert.equal(shouldShowSplash({ getItem: () => { throw new Error('denied') }, setItem: () => undefined }, false), false)
})
test('the intro stays short', () => { assert.ok(SPLASH_HOLD_MS <= 2500) })
