/**
 * What the land gives a city: Food, Production and Trade from each hex a
 * citizen works (PLAN.md, section 0.3).
 *
 * This is a data table. Values are starting points to be tuned by playtesting.
 */

import { Improvement } from './improvements.ts'
import { Terrain } from './terrain.ts'

/** What one hex gives the city that works it, each turn. */
export interface Yield {
  readonly food: number
  readonly production: number
  readonly trade: number
}

/** What bare land gives, by terrain id. */
export const TERRAIN_YIELD: readonly Yield[] = [
  /* Ocean */ { food: 1, production: 0, trade: 2 },
  /* Coast */ { food: 1, production: 0, trade: 2 },
  /* Grassland */ { food: 2, production: 1, trade: 0 },
  /* Forest */ { food: 1, production: 2, trade: 0 },
  /* Jungle */ { food: 1, production: 0, trade: 0 },
  /* Hills */ { food: 1, production: 1, trade: 0 },
  /* Mountain */ { food: 0, production: 1, trade: 0 },
  /* Desert */ { food: 0, production: 1, trade: 0 },
  /* Wetland */ { food: 1, production: 0, trade: 0 },
  /* Tundra */ { food: 1, production: 0, trade: 0 },
  /* Snow */ { food: 0, production: 0, trade: 0 },
]

/** What an improvement adds to its hex, by improvement id. A fort adds nothing. */
export const IMPROVEMENT_YIELD: Readonly<Record<number, Yield>> = {
  [Improvement.Farmland]: { food: 1, production: 0, trade: 0 },
  [Improvement.Mine]: { food: 0, production: 2, trade: 0 },
  [Improvement.LumberCamp]: { food: 0, production: 1, trade: 0 },
}

/** Trade from a river along a hex, and from a road on open land. */
export const RIVER_TRADE = 1
export const ROAD_TRADE = 1
/** Production a railroad adds to a hex that gives any. */
export const RAIL_PRODUCTION = 1
/** The open land on which a road brings Trade. */
export const ROAD_TRADE_LAND: readonly number[] = [Terrain.Grassland, Terrain.Desert]
/** A city's own hex is worked for nothing, as farmland where the land would take it, and gives at least this much Production. */
export const CITY_PRODUCTION = 1
/** The Trade a city's own hex gives besides what its land does: its market square. */
export const CITY_TRADE = 2
