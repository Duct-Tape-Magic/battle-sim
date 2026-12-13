/**
 * Terrain types and their rules.
 *
 * This is a data table: change a number here and the game changes, with no
 * rule code to touch. Values are starting points to be tuned by playtesting.
 */

export const Terrain = {
  Ocean: 0,
  Coast: 1,
  Grassland: 2,
  Forest: 3,
  Jungle: 4,
  Hills: 5,
  Mountain: 6,
  Desert: 7,
  Wetland: 8,
  Tundra: 9,
  Snow: 10,
  Plains: 11,
} as const

export type TerrainId = (typeof Terrain)[keyof typeof Terrain]

/** How a unit gets around. Ships and aircraft arrive in later milestones. */
export type MobilityClass = 'foot' | 'mounted' | 'wheeled' | 'tracked'

export const MOBILITY_CLASSES: readonly MobilityClass[] = ['foot', 'mounted', 'wheeled', 'tracked']

export const MOBILITY_LABELS: Record<MobilityClass, string> = {
  foot: 'On foot',
  mounted: 'Mounted',
  wheeled: 'Wheeled',
  tracked: 'Tracked',
}

export interface TerrainDef {
  readonly id: TerrainId
  readonly key: string
  readonly name: string
  /** Water hexes are for ships only. */
  readonly water: boolean
  /** Movement points to enter, per mobility class. null means impassable. */
  readonly moveCost: Readonly<Record<MobilityClass, number | null>>
  /** Bonus to a defender standing here, in percent. */
  readonly defensePercent: number
  /** Extra hexes of sight for a unit standing here. */
  readonly sightBonus: number
  /** Units here stay hidden until an enemy is adjacent. */
  readonly hidesUnits: boolean
  readonly notes: string
}

const SHIPS_ONLY = { foot: null, mounted: null, wheeled: null, tracked: null } as const

export const TERRAIN: readonly TerrainDef[] = [
  {
    id: Terrain.Ocean,
    key: 'ocean',
    name: 'Ocean',
    water: true,
    moveCost: SHIPS_ONLY,
    defensePercent: 0,
    sightBonus: 0,
    hidesUnits: false,
    notes: 'Deep water. Ocean-going ships only.',
  },
  {
    id: Terrain.Coast,
    key: 'coast',
    name: 'Coast',
    water: true,
    moveCost: SHIPS_ONLY,
    defensePercent: 0,
    sightBonus: 0,
    hidesUnits: false,
    notes: 'Shallow water for all ships. A city beside it can build them.',
  },
  {
    id: Terrain.Grassland,
    key: 'grassland',
    name: 'Grassland',
    water: false,
    moveCost: { foot: 1, mounted: 1, wheeled: 1, tracked: 1 },
    defensePercent: 0,
    sightBonus: 0,
    hidesUnits: false,
    notes: 'The best land for Food, and farmland makes it better. Half of it gives Production too. Easy going for every unit.',
  },
  {
    id: Terrain.Forest,
    key: 'forest',
    name: 'Forest',
    water: false,
    moveCost: { foot: 2, mounted: 2, wheeled: 3, tracked: 2 },
    defensePercent: 25,
    sightBonus: 0,
    hidesUnits: true,
    notes: 'Good for Production. Hides units. Slow for wheeled vehicles. Settlers can clear it to plains.',
  },
  {
    id: Terrain.Jungle,
    key: 'jungle',
    name: 'Jungle',
    water: false,
    moveCost: { foot: 3, mounted: 3, wheeled: null, tracked: 3 },
    defensePercent: 25,
    sightBonus: 0,
    hidesUnits: true,
    notes: 'Hides units. Impassable to wheeled vehicles. Poor land for a city until Settlers clear it.',
  },
  {
    id: Terrain.Hills,
    key: 'hills',
    name: 'Hills',
    water: false,
    moveCost: { foot: 2, mounted: 2, wheeled: 2, tracked: 2 },
    defensePercent: 50,
    sightBonus: 1,
    hidesUnits: false,
    notes: 'Strong defensive ground with a longer view. A mine here gives the most Production.',
  },
  {
    id: Terrain.Mountain,
    key: 'mountain',
    name: 'Mountain',
    water: false,
    moveCost: { foot: 3, mounted: null, wheeled: null, tracked: null },
    defensePercent: 100,
    sightBonus: 2,
    hidesUnits: false,
    notes: 'Foot troops only. The strongest ground to defend, with the longest view.',
  },
  {
    id: Terrain.Desert,
    key: 'desert',
    name: 'Desert',
    water: false,
    moveCost: { foot: 1, mounted: 1, wheeled: 2, tracked: 1 },
    defensePercent: 0,
    sightBonus: 0,
    hidesUnits: false,
    notes: 'No Food until Settlers lay farmland. A road here brings Trade.',
  },
  {
    id: Terrain.Wetland,
    key: 'wetland',
    name: 'Wetland',
    water: false,
    moveCost: { foot: 3, mounted: 3, wheeled: null, tracked: 3 },
    defensePercent: 10,
    sightBonus: 0,
    hidesUnits: false,
    notes: 'Impassable to wheeled vehicles, slow for everything else. Poor land until Settlers drain it.',
  },
  {
    id: Terrain.Tundra,
    key: 'tundra',
    name: 'Tundra',
    water: false,
    moveCost: { foot: 1, mounted: 1, wheeled: 2, tracked: 1 },
    defensePercent: 0,
    sightBonus: 0,
    hidesUnits: false,
    notes: 'Poor land for a city.',
  },
  {
    id: Terrain.Snow,
    key: 'snow',
    name: 'Snow and ice',
    water: false,
    moveCost: { foot: 2, mounted: 2, wheeled: 3, tracked: 2 },
    defensePercent: 0,
    sightBonus: 0,
    hidesUnits: false,
    notes: 'Gives a city nothing, and is slow to cross.',
  },
  {
    id: Terrain.Plains,
    key: 'plains',
    name: 'Plains',
    water: false,
    moveCost: { foot: 1, mounted: 1, wheeled: 1, tracked: 1 },
    defensePercent: 0,
    sightBonus: 0,
    hidesUnits: false,
    notes: 'Open country that gives Food and Production both. Easy going for every unit.',
  },
]

export const TERRAIN_COUNT = TERRAIN.length

export function terrainDef(id: number): TerrainDef {
  const def = TERRAIN[id]
  if (!def) throw new Error(`Unknown terrain id ${id}`)
  return def
}

/** Bonus, in percent, to a fortified defender that neither moved nor attacked in its last turn. */
export const DUG_IN_PERCENT = 50
/** What a fortified land unit outside a city adds instead, once its nation knows Entrenchment. */
export const ENTRENCHED_PERCENT = 150
