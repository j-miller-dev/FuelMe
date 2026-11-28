import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mix, regionsFor, setLevel } from '../../resources/js/lib/muscleMap.ts'

test('hevy muscles map to regions', () => {
  assert.deepEqual(regionsFor('quadriceps'), ['quadriceps'])
  assert.deepEqual(regionsFor('Upper Back'), ['upper-back'])
  assert.deepEqual(regionsFor('shoulders'), ['front-deltoids', 'back-deltoids'])
  assert.deepEqual(regionsFor('abdominals'), ['abs', 'obliques'])
})
test('muscles with no region give nothing, never a guess', () => {
  for (const m of ['cardio', 'full_body', 'other', '', null, undefined, 'unknown_thing']) assert.deepEqual(regionsFor(m), [])
})
test('weekly set levels', () => {
  assert.deepEqual([0, 0.5, 1, 3, 4, 7, 8, 12, 13, 30].map(setLevel), [0, 1, 1, 1, 2, 2, 3, 3, 4, 4])
  assert.equal(setLevel(-2), 0)
})
test('mix blends colours', () => {
  assert.equal(mix('#000000', '#ffffff', 0), '#000000')
  assert.equal(mix('#000000', '#ffffff', 1), '#ffffff')
  assert.equal(mix('#000000', '#ffffff', 0.5), '#808080')
})
