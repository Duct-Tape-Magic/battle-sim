/**
 * Buildings: what a city can be given, for money (PLAN.md, section 3.6).
 *
 * Only the buildings that already do something are here. The Port and the
 * Naval base wait for navies, and the Rail hub for the military railway.
 *
 * This is a data table. Values are starting points to be tuned by playtesting.
 */

export const Building = {
  Granary: 0,
  MarketHall: 1,
  Courthouse: 2,
  Theater: 3,
  Stadium: 4,
  Waterworks: 5,
  Barracks: 6,
  Academy: 7,
  Fortress: 8,
  Sawmill: 9,
  Arsenal: 10,
  Factory: 11,
  Exchange: 12,
} as const

export type BuildingId = (typeof Building)[keyof typeof Building]

export interface BuildingDef {
  readonly id: BuildingId
  readonly key: string
  readonly name: string
  /** The price of the building, or of each level of it. */
  readonly price: number
  /** How many times it can be bought in one city. */
  readonly levels: number
  /** The building a city must have first, or null. */
  readonly needs: BuildingId | null
  /** Unrest it takes away. */
  readonly calm: number
  /** What it does, in a few words. */
  readonly effect: string
}

/** Extra Food with a Granary, and extra tax with a Market hall, in percent. */
export const GRANARY_PERCENT = 50
export const MARKET_HALL_PERCENT = 50
/** Extra Materials with a Sawmill and forge, in percent. */
export const SAWMILL_PERCENT = 50
/** Defense a unit in the city gains for each level of its Fortress, in percent. */
export const FORTRESS_PERCENT = 25

export const BUILDINGS: readonly BuildingDef[] = [
  { id: Building.Granary, key: 'granary', name: 'Granary', price: 120, levels: 1, needs: null, calm: 0, effect: '+50% Food' },
  {
    id: Building.MarketHall,
    key: 'market-hall',
    name: 'Market hall',
    price: 160,
    levels: 1,
    needs: null,
    calm: 0,
    effect: '+50% tax from this city',
  },
  { id: Building.Courthouse, key: 'courthouse', name: 'Courthouse', price: 140, levels: 1, needs: null, calm: 2, effect: '−2 unrest' },
  { id: Building.Theater, key: 'theater', name: 'Theater', price: 180, levels: 1, needs: null, calm: 2, effect: '−2 unrest' },
  { id: Building.Stadium, key: 'stadium', name: 'Stadium', price: 300, levels: 1, needs: null, calm: 3, effect: '−3 unrest' },
  {
    id: Building.Waterworks,
    key: 'waterworks',
    name: 'Waterworks',
    price: 200,
    levels: 1,
    needs: null,
    calm: 0,
    effect: 'Lets the city grow past 10 citizens',
  },
  {
    id: Building.Barracks,
    key: 'barracks',
    name: 'Barracks',
    price: 100,
    levels: 1,
    needs: null,
    calm: 0,
    effect: 'Units bought here are Regulars',
  },
  {
    id: Building.Academy,
    key: 'academy',
    name: 'Academy',
    price: 300,
    levels: 1,
    needs: Building.Barracks,
    calm: 0,
    effect: 'Units bought here are Veterans',
  },
  {
    id: Building.Fortress,
    key: 'fortress',
    name: 'Fortress',
    price: 150,
    levels: 3,
    needs: null,
    calm: 0,
    effect: '+25% Defense for units in the city, each level',
  },
  {
    id: Building.Sawmill,
    key: 'sawmill',
    name: 'Sawmill and forge',
    price: 120,
    levels: 1,
    needs: null,
    calm: 0,
    effect: '+50% Materials',
  },
  {
    id: Building.Arsenal,
    key: 'arsenal',
    name: 'Arsenal',
    price: 150,
    levels: 1,
    needs: null,
    calm: 0,
    effect: 'The market keeps 4 more of every weapon',
  },
  {
    id: Building.Factory,
    key: 'factory',
    name: 'Factory',
    price: 400,
    levels: 1,
    needs: Building.Arsenal,
    calm: 0,
    effect: 'A second industry',
  },
  {
    id: Building.Exchange,
    key: 'exchange',
    name: 'Exchange',
    price: 300,
    levels: 1,
    needs: null,
    calm: 0,
    effect: 'Weapons sell for 85% of their price here, not 70%',
  },
]

export function buildingDef(id: number): BuildingDef {
  const def = BUILDINGS[id]
  if (!def) throw new Error(`Unknown building id ${id}`)
  return def
}
