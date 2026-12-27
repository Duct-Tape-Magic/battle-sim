/**
 * Land improvements: what people build on a hex to get more out of it.
 *
 * A hex holds at most one improvement, and a city hex holds none. Roads and
 * railroads are separate (see routes.ts) and can share a hex with any of
 * these. What farmland and mines add depends on the land, and so does how
 * long they take: see land.ts. Settlers no longer build lumber camps: they
 * stand only on worlds made before the land was reworked.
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
   * Needs water: a river through the hex or through one beside it, a lake
   * or the sea beside it, a city beside it, or a neighboring hex of the
   * same improvement that already has water.
   */
  readonly needsWater: boolean
  /** What it is for: 'city' adds to what the hex gives the city that works it (see land.ts), 'engineers' is a work of defense. */
  readonly builtBy: 'city' | 'engineers'
  /** Turns it takes Settlers to build, where land.ts does not say otherwise. */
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
    terrains: [Terrain.Grassland, Terrain.Plains, Terrain.Desert, Terrain.Hills],
    needsWater: true,
    builtBy: 'city',
    turns: 5,
    discovery: 'farming',
    defensePercent: 0,
    notes: 'Fields and pasture. More Food for the city that works it, which lets it grow.',
  },
  {
    id: Improvement.Mine,
    key: 'mine',
    name: 'Mine',
    terrains: [Terrain.Hills, Terrain.Mountain, Terrain.Desert],
    needsWater: false,
    builtBy: 'city',
    turns: 10,
    discovery: 'mining',
    defensePercent: 0,
    notes: 'Iron, coal and stone. More Production for the city that works it: most in hills.',
  },
  {
    id: Improvement.LumberCamp,
    key: 'lumber-camp',
    name: 'Lumber camp',
    terrains: [],
    needsWater: false,
    builtBy: 'city',
    turns: 4,
    discovery: null,
    defensePercent: 0,
    notes: 'Timber for building and for shipyards. No longer built.',
  },
  {
    id: Improvement.Fort,
    key: 'fort',
    name: 'Fort',
    terrains: [
      Terrain.Grassland,
      Terrain.Plains,
      Terrain.Forest,
      Terrain.Jungle,
      Terrain.Hills,
      Terrain.Mountain,
      Terrain.Desert,
      Terrain.Tundra,
      Terrain.Snow,
    ],
    needsWater: false,
    builtBy: 'engineers',
    turns: 6,
    discovery: 'masonry',
    defensePercent: 50,
    notes: 'Walls and gun positions. A strong point to hold a pass or a road. Its Defense adds to what the land gives.',
  },
]

export function improvementDef(id: number): ImprovementDef {
  const def = IMPROVEMENTS[id]
  if (!def) throw new Error(`Unknown improvement id ${id}`)
  return def
}
