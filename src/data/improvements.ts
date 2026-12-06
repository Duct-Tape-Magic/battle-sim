/**
 * Land improvements: what people build on a hex to get more out of it.
 *
 * A hex holds at most one improvement, and a city hex holds none. Roads and
 * railroads are separate (see routes.ts) and can share a hex with any of
 * these. This is a data table: values are starting points to be tuned.
 */

import { Terrain } from './terrain.ts'

export const Improvement = {
  None: 0,
  Farmland: 1,
  Mine: 2,
  LumberCamp: 3,
  Fort: 4,
} as const

export type ImprovementId = (typeof Improvement)[keyof typeof Improvement]

export interface ImprovementDef {
  readonly id: ImprovementId
  readonly key: string
  readonly name: string
  /** Terrain ids it can stand on. */
  readonly terrains: readonly number[]
  /**
   * Needs water next door: a river along one side of the hex, a lake or the
   * sea beside it, a city beside it, or a neighboring hex of the same
   * improvement that already has water.
   */
  readonly needsWater: boolean
  /** What it is for: 'city' adds to what the hex gives the city that works it (see land.ts), 'engineers' is a work of defense. */
  readonly builtBy: 'city' | 'engineers'
  /** Turns it takes Settlers to build. */
  readonly turns: number
  /** The key of the discovery a nation needs before its Settlers can build it, or null for none. */
  readonly discovery: string | null
  /** Bonus to a defender standing here, in percent, on top of the terrain's own. */
  readonly defensePercent: number
  readonly notes: string
}

export const IMPROVEMENTS: readonly ImprovementDef[] = [
  {
    id: Improvement.None,
    key: 'none',
    name: 'Unimproved',
    terrains: [],
    needsWater: false,
    builtBy: 'city',
    turns: 0,
    discovery: null,
    defensePercent: 0,
    notes: '',
  },
  {
    id: Improvement.Farmland,
    key: 'farmland',
    name: 'Farmland',
    terrains: [Terrain.Grassland, Terrain.Desert],
    needsWater: true,
    builtBy: 'city',
    turns: 4,
    discovery: 'farming',
    defensePercent: 0,
    notes: 'Fields and pasture. Feeds the city that works it, which grows the city and its pool of recruits.',
  },
  {
    id: Improvement.Mine,
    key: 'mine',
    name: 'Mine',
    terrains: [Terrain.Hills, Terrain.Mountain],
    needsWater: false,
    builtBy: 'city',
    turns: 6,
    discovery: 'mining',
    defensePercent: 0,
    notes: 'Iron and coal for foundries and gunsmiths. The city that works it refills its weapon stocks faster.',
  },
  {
    id: Improvement.LumberCamp,
    key: 'lumber-camp',
    name: 'Lumber camp',
    terrains: [Terrain.Forest],
    needsWater: false,
    builtBy: 'city',
    turns: 4,
    discovery: 'bronze-working',
    defensePercent: 0,
    notes: 'Timber for shipyards, wagons and gun stocks. The forest around the camp still hides units.',
  },
  {
    id: Improvement.Fort,
    key: 'fort',
    name: 'Fort',
    terrains: [
      Terrain.Grassland,
      Terrain.Forest,
      Terrain.Jungle,
      Terrain.Hills,
      Terrain.Desert,
      Terrain.Tundra,
      Terrain.Snow,
    ],
    needsWater: false,
    builtBy: 'engineers',
    turns: 6,
    discovery: 'masonry',
    defensePercent: 50,
    notes: 'Walls and gun positions. A strong point to hold a pass, a bridge or a road.',
  },
]

export function improvementDef(id: number): ImprovementDef {
  const def = IMPROVEMENTS[id]
  if (!def) throw new Error(`Unknown improvement id ${id}`)
  return def
}
