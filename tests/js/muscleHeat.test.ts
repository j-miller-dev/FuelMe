import assert from 'node:assert/strict'
import { test } from 'node:test'
import { agoText, lastHit, notHit, windowSets, type Days } from '../../resources/js/lib/muscleHeat.ts'

const days: Days = { '2026-11-29': { chest: 4, triceps: 2 }, '2026-11-27': { chest: 3, quadriceps: 6 }, '2026-11-20': { calves: 5 }, '2026-12-05': { glutes: 9 } }

test('windows count today as day 1 and ignore future dates', () => {
  assert.deepEqual(windowSets(days, '2026-11-29', 1), { chest: 4, triceps: 2 })
  assert.deepEqual(windowSets(days, '2026-11-29', 3), { chest: 7, triceps: 2, quadriceps: 6 })
  assert.deepEqual(windowSets(days, '2026-11-29', 14), { chest: 7, triceps: 2, quadriceps: 6, calves: 5 })
})
test('last hit counts whole days back, across a month end', () => {
  assert.deepEqual(lastHit(days, '2026-11-29'), { chest: 0, triceps: 0, quadriceps: 2, calves: 9 })
  assert.equal(lastHit({ '2026-11-30': { chest: 1 } }, '2026-12-02').chest, 2)
})
test('not-hit lists only the main groups with no sets', () => {
  const miss = notHit({ chest: 3, quadriceps: 0.5 })
  assert.ok(miss.includes('calves') && miss.includes('shoulders'))
  assert.ok(!miss.includes('chest') && !miss.includes('quadriceps'))
})
test('ago wording', () => {
  assert.deepEqual([0, 1, 4].map(agoText), ['today', 'yesterday', '4 days ago'])
})
