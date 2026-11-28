/** Hevy muscle names -> the body-map library's regions. Pure, so it can be tested. */
export type Region = 'trapezius' | 'upper-back' | 'lower-back' | 'chest' | 'biceps' | 'triceps' | 'forearm' | 'back-deltoids' | 'front-deltoids' | 'abs' | 'obliques' | 'adductor' | 'abductors' | 'hamstring' | 'quadriceps' | 'calves' | 'gluteal' | 'neck'

const MAP: Record<string, Region[]> = {
  chest: ['chest'], biceps: ['biceps'], triceps: ['triceps'], forearms: ['forearm'], forearm: ['forearm'],
  shoulders: ['front-deltoids', 'back-deltoids'], abdominals: ['abs', 'obliques'], abs: ['abs', 'obliques'],
  quadriceps: ['quadriceps'], hamstrings: ['hamstring'], calves: ['calves'], glutes: ['gluteal'],
  abductors: ['abductors'], adductors: ['adductor'], traps: ['trapezius'], trapezius: ['trapezius'], neck: ['neck'],
  upper_back: ['upper-back'], lower_back: ['lower-back'],
  lats: ['upper-back'],   // the library has no separate lats region; upper back is the nearest, so the map is approximate here
}

/** Regions for one Hevy muscle name ("upper_back", "Upper Back" both work). Cardio, full body and unknown names have no region. */
export function regionsFor(muscle: string | null | undefined): Region[] {
  const k = (muscle ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_')
  return MAP[k] ?? []
}

/** Sets this week -> level 1-4 (1-3, 4-7, 8-12, 13+). 0 or less = no level. */
export function setLevel(sets: number): 0 | 1 | 2 | 3 | 4 {
  if (!(sets > 0)) return 0
  return sets < 4 ? 1 : sets < 8 ? 2 : sets < 13 ? 3 : 4
}

/** Blend two #rrggbb colours: t = 0 gives a, t = 1 gives b. */
export function mix(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const [x, y] = [p(a), p(b)]
  return '#' + x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, '0')).join('')
}
