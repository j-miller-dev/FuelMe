import test from 'node:test'
import assert from 'node:assert/strict'
import { bars, countValue, formatCount, position, step } from '../../resources/js/lib/recapStory.ts'

test('count-up starts at 0, ends exactly on the value and never overshoots', () => {
  assert.equal(countValue(12.4, 0, 1000, 1), 0)
  assert.equal(countValue(12.4, 1000, 1000, 1), 12.4)
  assert.equal(countValue(12.4, 5000, 1000, 1), 12.4)
  let prev = 0
  for (let t = 0; t <= 1000; t += 50) { const v = countValue(37, t, 1000); assert.ok(v >= prev && v <= 37); prev = v }
  assert.equal(countValue(37, 500, 1000), Math.floor(37 * (1 - 0.125)))
})

test('formatCount keeps the decimals asked for', () => {
  assert.equal(formatCount(12, 1).replace(/,/g, ''), '12.0')
  assert.equal(formatCount(1234, 0).replace(/[,\s]/g, ''), '1234')
})

test('position walks through the slides and stops on the last one', () => {
  assert.deepEqual(position(0, 0, 4, 1000), { index: 0, progress: 0, done: false })
  assert.deepEqual(position(0, 2500, 4, 1000), { index: 2, progress: 0.5, done: false })
  assert.deepEqual(position(2, 500, 4, 1000), { index: 2, progress: 0.5, done: false })
  assert.deepEqual(position(0, 4000, 4, 1000), { index: 3, progress: 1, done: true })
  assert.equal(position(0, 0, 0).done, true)
})

test('tapping the left third goes back, anywhere else goes forward, and it never leaves the list', () => {
  assert.equal(step(2, 5, 50, 300), 1)
  assert.equal(step(2, 5, 250, 300), 3)
  assert.equal(step(0, 5, 10, 300), 0)
  assert.equal(step(4, 5, 290, 300), 4)
})

test('progress bars fill the seen slides, part-fill the current one and leave the rest empty', () => {
  assert.deepEqual(bars(2, 0.25, 4), [1, 1, 0.25, 0])
  assert.deepEqual(bars(0, 2, 2), [1, 0])
})

import { defaultTrack, fade, fitWithin, photoPlan } from '../../resources/js/lib/recapStory.ts'

const ph = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i + 1, date: '2026-11-0' + (i + 1), url: '/p/' + (i + 1) }))
const kinds = ['intro', 'volume', 'prs', 'sessions', 'consistency', 'diet', 'outro']

test('no photos or no eligible slide means no backgrounds', () => {
  assert.deepEqual(photoPlan(kinds, []), kinds.map(() => null))
  assert.deepEqual(photoPlan(['prs', 'diet'], ph(3)), [null, null])
})

test('one photo goes on the first eligible slide; two span the ends; the rest are spread', () => {
  assert.deepEqual(photoPlan(kinds, ph(1)).map((p) => p?.id ?? 0), [1, 0, 0, 0, 0, 0, 0])
  assert.deepEqual(photoPlan(kinds, ph(2)).map((p) => p?.id ?? 0), [1, 0, 0, 0, 0, 0, 2])
  const three = photoPlan(kinds, ph(3)).map((p) => p?.id ?? 0)
  assert.equal(three.filter(Boolean).length, 3)
  assert.equal(three[0], 1); assert.equal(three[6], 3)
})

test('more photos than slides uses each slide once, oldest first, with no gaps', () => {
  const r = photoPlan(kinds, ph(10))
  const ids = r.filter(Boolean).map((p) => p!.id)
  assert.equal(ids.length, 5)
  assert.deepEqual([...ids].sort((a, b) => a - b), ids)
  assert.equal(new Set(ids).size, 5)
})

test('a month always starts on the same track, within range', () => {
  assert.equal(defaultTrack('2026-11', 4), defaultTrack('2026-11', 4))
  for (const m of ['2026-01', '2026-02', '2026-11']) { const i = defaultTrack(m, 3); assert.ok(i >= 0 && i < 3) }
  assert.equal(defaultTrack('2026-11', 0), 0)
})

test('fade ramps linearly and clamps', () => {
  assert.equal(fade(0, 0.8, 0, 1000), 0)
  assert.equal(fade(0, 0.8, 500, 1000), 0.4)
  assert.equal(fade(0.8, 0, 5000, 1000), 0)
})

test('fitWithin shrinks to the longest side, keeps the shape and never enlarges', () => {
  assert.deepEqual(fitWithin(4000, 3000, 1600), { w: 1600, h: 1200 })
  assert.deepEqual(fitWithin(3000, 4000, 1600), { w: 1200, h: 1600 })
  assert.deepEqual(fitWithin(800, 600, 1600), { w: 800, h: 600 })
})
