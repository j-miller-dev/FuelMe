import test from 'node:test'
import assert from 'node:assert/strict'
import { cellFor, columns, summary, type GridDay } from '../../resources/js/lib/consistencyGrid.ts'

const day = (date: string, hits: Record<string, boolean | null>, levels: Record<string, number> = {}): GridDay => ({ date, hits, levels })

test('a day with nothing known is an empty square, not a miss', () => {
  assert.deepEqual(cellFor(undefined, ['protein']), { level: 0, known: false, hit: 0 })
  assert.deepEqual(cellFor({ date: '2026-01-01', pending: true }, ['protein']), { level: 0, known: false, hit: 0 })
  assert.equal(cellFor(day('2026-01-01', { protein: null }), ['protein']).known, false)
})

test('one metric uses its own graded level; several use how many were hit', () => {
  assert.equal(cellFor(day('d', { protein: false }, { protein: 3 }), ['protein']).level, 3)
  const d = day('d', { sleep: true, water: false, sun: true, hiit: null })
  assert.equal(cellFor(d, ['sleep', 'water', 'sun', 'hiit']).level, 2) // 2 of 4 -> shade 2
  assert.equal(cellFor(d, ['sleep', 'sun']).level, 4)
  assert.equal(cellFor(d, ['water']).level, 0)
  assert.equal(cellFor(day('d', { a: true, b: false, c: false, d: false, e: false }), ['a', 'b', 'c', 'd', 'e']).level, 1) // some hit never rounds to 0
})

test('columns are Monday-first weeks ending with this week, with future days marked', () => {
  const c = columns('2026-12-02', 4) // a Wednesday
  assert.equal(c.length, 4)
  assert.equal(c[3]!.cells[0]!.date, '2026-11-30')
  assert.equal(c[3]!.cells[2]!.date, '2026-12-02')
  assert.equal(c[3]!.cells[2]!.future, false)
  assert.equal(c[3]!.cells[3]!.future, true)
  assert.equal(c[0]!.cells[0]!.date, '2026-11-09')
  assert.ok(c.every((x) => x.cells.length === 7))
  assert.equal(c.filter((x) => x.month === 'Dec').length, 1)
})

test('summary counts active days and the best week', () => {
  const days = [day('2026-11-30', { s: true }), day('2026-12-01', { s: true }), day('2026-12-08', { s: true }), day('2026-12-09', { s: false })]
  assert.deepEqual(summary(days, ['s']), { active: 3, tracked: 4, bestWeek: 2 })
})
