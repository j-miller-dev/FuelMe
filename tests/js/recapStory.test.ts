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
