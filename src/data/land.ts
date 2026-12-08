/**
 * What the land gives a city: Food, Production and Trade from each hex a
 * citizen works, what is special about some hexes, and what Settlers can do
 * to the land (PLAN.md, section 0.3).
 *
 * This is a data table. The numbers are those of the first Civilization's
 * terrain chart, with our own names for the land.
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
  /* Grassland */ { food: 2, production: 0, trade: 0 },
  /* Forest */ { food: 1, production: 2, trade: 0 },
  /* Jungle */ { food: 1, production: 0, trade: 0 },
  /* Hills */ { food: 1, production: 0, trade: 0 },
  /* Mountain */ { food: 0, production: 1, trade: 0 },
  /* Desert */ { food: 0, production: 1, trade: 0 },
  /* Wetland */ { food: 1, production: 0, trade: 0 },
  /* Tundra */ { food: 1, production: 0, trade: 0 },
  /* Snow */ { food: 0, production: 0, trade: 0 },
  /* Plains */ { food: 1, production: 1, trade: 0 },
]

/** Something special a hex holds. What it is depends on the land. */
export interface SpecialDef {
  readonly key: string
  readonly name: string
  /** What the hex gives with it, in place of what the bare land gives. */
  readonly gives: Yield
}

const FISH: SpecialDef = { key: 'fish', name: 'Fish', gives: { food: 3, production: 0, trade: 2 } }

/** The special resource of each kind of land, by terrain id. Grassland has none: about half of it gives 1 Production instead. */
export const SPECIALS: readonly (SpecialDef | null)[] = [
  /* Ocean */ FISH,
  /* Coast */ FISH,
  /* Grassland */ null,
  /* Forest */ { key: 'game', name: 'Game', gives: { food: 3, production: 2, trade: 0 } },
  /* Jungle */ { key: 'gems', name: 'Gems', gives: { food: 1, production: 0, trade: 4 } },
  /* Hills */ { key: 'coal', name: 'Coal', gives: { food: 1, production: 2, trade: 0 } },
  /* Mountain */ { key: 'gold', name: 'Gold', gives: { food: 0, production: 1, trade: 6 } },
  /* Desert */ { key: 'oasis', name: 'Oasis', gives: { food: 3, production: 1, trade: 0 } },
  /* Wetland */ { key: 'oil', name: 'Oil', gives: { food: 1, production: 4, trade: 0 } },
  /* Tundra */ { key: 'herds', name: 'Herds', gives: { food: 3, production: 0, trade: 0 } },
  /* Snow */ { key: 'seals', name: 'Seals', gives: { food: 2, production: 0, trade: 0 } },
  /* Plains */ { key: 'horses', name: 'Horses', gives: { food: 1, production: 3, trade: 0 } },
]

/** The Production of grassland that is marked as rich. */
export const RICH_GRASS_PRODUCTION = 1

/** The Food farmland adds, by terrain id. Land not listed takes no farmland. */
export const FARM_FOOD: Readonly<Record<number, number>> = {
  [Terrain.Grassland]: 1,
  [Terrain.Plains]: 1,
  [Terrain.Desert]: 1,
  [Terrain.Hills]: 1,
}

/** The Production a mine adds, by terrain id. Land not listed takes no mine. */
export const MINE_PRODUCTION: Readonly<Record<number, number>> = {
  [Terrain.Hills]: 3,
  [Terrain.Mountain]: 1,
  [Terrain.Desert]: 1,
}

/** What an improvement adds to a hex of some land. A fort adds nothing. */
export function improvementAdds(improvement: number, terrain: number): Yield {
  if (improvement === Improvement.Farmland) return { food: FARM_FOOD[terrain] ?? 0, production: 0, trade: 0 }
  if (improvement === Improvement.Mine) return { food: 0, production: MINE_PRODUCTION[terrain] ?? 0, trade: 0 }
  return { food: 0, production: 0, trade: 0 }
}

/** Turns it takes Settlers to lay farmland or dig a mine, by terrain id; 5 where not listed. */
export const IMPROVE_TURNS: Readonly<Record<number, number>> = {
  [Terrain.Hills]: 10,
  [Terrain.Mountain]: 10,
}
export const IMPROVE_TURNS_USUAL = 5

/** Settlers can change the land itself: clear or drain it for the plough, or plant a forest. */
export interface LandWork {
  /** The land it becomes. */
  readonly to: number
  readonly turns: number
  /** What the work is called on this land. */
  readonly name: string
}

/** Clearing: what each kind of land becomes, by terrain id. */
export const CLEAR: Readonly<Record<number, LandWork>> = {
  [Terrain.Forest]: { to: Terrain.Plains, turns: 5, name: 'Clear the forest' },
  [Terrain.Jungle]: { to: Terrain.Grassland, turns: 15, name: 'Clear the jungle' },
  [Terrain.Wetland]: { to: Terrain.Grassland, turns: 15, name: 'Drain the wetland' },
}

/** Planting a forest: the land that takes one, by terrain id. */
export const PLANT: Readonly<Record<number, LandWork>> = {
  [Terrain.Grassland]: { to: Terrain.Forest, turns: 10, name: 'Plant a forest' },
  [Terrain.Plains]: { to: Terrain.Forest, turns: 10, name: 'Plant a forest' },
  [Terrain.Jungle]: { to: Terrain.Forest, turns: 15, name: 'Plant a forest' },
  [Terrain.Wetland]: { to: Terrain.Forest, turns: 15, name: 'Plant a forest' },
}

/** The discoveries a nation needs before its Settlers can clear land, and plant forest. */
export const CLEAR_DISCOVERY = 'farming'
export const PLANT_DISCOVERY = 'bronze-working'

/** Trade from a river through a hex of land, and from a road on open land. */
export const RIVER_TRADE = 1
export const ROAD_TRADE = 1
/** A railroad adds this share to the Production of its hex, in percent, rounded down. */
export const RAIL_PERCENT = 50
/** The open land on which a road brings Trade. */
export const ROAD_TRADE_LAND: readonly number[] = [Terrain.Grassland, Terrain.Plains, Terrain.Desert]
/** A city's own hex is worked for nothing, as farmland and with a road where the land would take them, and gives at least this much Production. */
export const CITY_PRODUCTION = 1
/**
 * Under a government that works its land poorly, a hex that gives 3 or
 * more of Food, of Production or of Trade gives 1 less of it.
 */
export const POOR_RULE_FROM = 3
/** Under a government with `richTrade`, a hex that gives this much Trade or more gives that much more again. */
export const RICH_TRADE_FROM = 3
