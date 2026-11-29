/** Pure: find the RepDB illustration for a Hevy exercise title. No images are imported here (so node can test it). */
export interface Art { id: string; name: string; tier: 'e' | 'c'; how: string; imgs: string[] }
export type ArtTable = Record<string, Art>

/** Same rule as tools/build-exercise-art.py: lower case, anything not a-z/0-9 becomes one space. */
export const normTitle = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/** Only an exact hit in the hand-made alias table. No fuzzy matching: no picture beats a wrong picture. */
export function findArt(title: string | null | undefined, table: ArtTable): Art | null {
  if (!title) return null
  return Object.hasOwn(table, normTitle(title)) ? table[normTitle(title)]! : null
}
