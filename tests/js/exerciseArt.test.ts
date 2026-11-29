import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { findArt, normTitle, type ArtTable } from '../../resources/js/lib/exerciseArt.ts'

const table = JSON.parse(readFileSync('resources/js/data/exerciseArt.json', 'utf8')) as ArtTable

test('titles are normalised the same way the builder does it', () => {
  assert.equal(normTitle('Bench Press (Barbell)'), 'bench press barbell')
  assert.equal(normTitle('  Seated Cable Row - Bar Grip '), 'seated cable row bar grip')
})
test('known titles resolve, case and punctuation do not matter', () => {
  assert.equal(findArt('Lat Pulldown (Cable)', table)?.name, 'Lat Pulldown')
  assert.equal(findArt('lat pulldown cable', table)?.id, findArt('Lat Pulldown (Machine)', table)?.id)
})
test('unknown, similar-but-different and empty titles get NO picture', () => {
  for (const t of ['Stretching', 'Calf Press (Machine)', 'Incline Chest Press (Machine)', 'Squat', 'Bench Press', '', null, undefined, '__proto__', 'constructor'])
    assert.equal(findArt(t, table), null, String(t))
})
test('every entry has existing image files and a valid tier', () => {
  for (const [k, a] of Object.entries(table)) {
    assert.equal(k, normTitle(k), k)
    assert.ok(a.tier === 'e' || a.tier === 'c', k)
    assert.ok(a.imgs.length >= 1 && a.imgs.length <= 2, k)
    for (const f of a.imgs) assert.ok(existsSync(`resources/js/assets/exercises/${f}`), `${k}: ${f}`)
  }
})
