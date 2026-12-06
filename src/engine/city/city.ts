/**
 * How a city lives: the land its citizens work, what the land gives, the
 * mood of its people, and what all of it comes to each turn (PLAN.md,
 * section 0.3).
 *
 * - A citizen works one hex of the city's land, which gives Food,
 *   Production and Trade, or works none as a specialist: an entertainer, a
 *   tax collector or a scientist. The city's own hex is worked for nothing.
 * - Food feeds the citizens and what is left grows the city. Production
 *   goes into what the city is building. Trade is split, at the rates its
 *   nation has set, into tax, science and Luxury.
 * - The first four citizens who work the land are content, and every one
 *   after them is unhappy. Luxury, certain buildings and units stationed in
 *   the city make them happier. With more unhappy citizens than happy ones
 *   the city is in disorder, and gives no Production and no Trade.
 * - The nation's government, the wonders that work for the city and its
 *   trade routes all come into it (see government.ts and wonders.ts).
 *
 * Everything here is worked out from the game as it stands. Nothing is
 * stored but what `Town` holds.
 */

import {
  Building,
  BUILDINGS,
  FACTORY_PERCENT,
  LIBRARY_PERCENT,
  MARKET_PERCENT,
  WORKSHOP_PERCENT,
  HARBOR_FOOD,
} from '../../data/buildings.ts'
import { CITY_WORK_RADIUS } from '../../data/cities.ts'
import {
  CONTENT_CITIZENS,
  FOOD_PER_CITIZEN,
  GROWTH_FOOD,
  LUXURY_PER_STEP,
  MARTIAL_LAW_UNITS,
  ROUTE_TRADE,
  ROUTE_TRADE_ABROAD,
  SPECIALIST_YIELD,
  START_RATES,
  UNIT_UPKEEP,
  WATERWORKS_LIMIT,
} from '../../data/economy.ts'
import type { Rates } from '../../data/economy.ts'
import { Improvement } from '../../data/improvements.ts'
import {
  CITY_PRODUCTION,
  CITY_TRADE,
  IMPROVEMENT_YIELD,
  RAIL_PRODUCTION,
  RIVER_TRADE,
  ROAD_TRADE,
  ROAD_TRADE_LAND,
  TERRAIN_YIELD,
} from '../../data/land.ts'
import type { Yield } from '../../data/land.ts'
import type { WonderEffect } from '../../data/wonders.ts'
import { difficultyDef } from '../../data/nations.ts'
import { terrainDef } from '../../data/terrain.ts'
import { salariesOf } from '../cabinet/cabinet.ts'
import { holderOf, Relation, relationOf } from '../game/game.ts'
import type { GameState, Ground, Town } from '../game/game.ts'
import { forEachWithin } from '../hex/regions.ts'
import { numbersOf } from '../units/unit.ts'
import { atWarNow, governmentOf, revolutionOf } from './government.ts'
import { wondersFor } from './wonders.ts'

export type { Yield } from '../../data/land.ts'

/** Does a city have a building? */
export function has(town: Town, building: number): boolean {
  return (town.buildings[building] ?? 0) > 0
}

/** The hexes a city's citizens may work: its land and water, nearest first, without its own hex. */
export function landOf(ground: Ground, hex: number): number[] {
  const { development, neighbors } = ground
  const id = development.cityAt[hex]
  const land: number[] = []
  if (id < 0) return land
  forEachWithin(neighbors, hex, CITY_WORK_RADIUS, (other) => {
    if (other !== hex && development.workedBy[other] === id) land.push(other)
  })
  return land
}

/** What a citizen gets from working a hex: what its land gives, and what its improvement, river, road and railroad add. */
export function yieldOf(ground: Ground, hex: number): Yield {
  const { map, development } = ground
  const terrain = map.terrain[hex]
  const bare = TERRAIN_YIELD[terrain] ?? TERRAIN_YIELD[0]
  const built = IMPROVEMENT_YIELD[development.improvements[hex]]
  let trade = bare.trade
  if (map.rivers[hex] !== 0) trade += RIVER_TRADE
  if (development.roads[hex] !== 0 && ROAD_TRADE_LAND.includes(terrain)) trade += ROAD_TRADE
  const production = bare.production + (built?.production ?? 0)
  return {
    food: bare.food + (built?.food ?? 0),
    production: production > 0 && development.rails[hex] !== 0 ? production + RAIL_PRODUCTION : production,
    trade,
  }
}

/** What a hex gives the city that works it: what it yields, and 1 Food more from water for a city with a Harbor. */
export function yieldFor(ground: Ground, town: Town, hex: number): Yield {
  const gives = yieldOf(ground, hex)
  if (!has(town, Building.Harbor) || !terrainDef(ground.map.terrain[hex]).water) return gives
  return { ...gives, food: gives.food + HARBOR_FOOD }
}

/**
 * What a city's own hex gives. It is worked for nothing, as farmland where
 * the land would take it, never gives less than 1 Production, and gives 2
 * Trade of its own.
 */
export function centerYield(ground: Ground, hex: number): Yield {
  const { map } = ground
  const terrain = map.terrain[hex]
  const bare = TERRAIN_YIELD[terrain] ?? TERRAIN_YIELD[0]
  const farmed = ROAD_TRADE_LAND.includes(terrain) ? IMPROVEMENT_YIELD[Improvement.Farmland].food : 0
  const trade = bare.trade + CITY_TRADE + (map.rivers[hex] !== 0 ? RIVER_TRADE : 0)
  return { food: bare.food + farmed, production: Math.max(CITY_PRODUCTION, bare.production), trade }
}

/** How a city's people feel, and what they do. */
export interface Mood {
  /** Citizens who work the land, by how they feel. */
  readonly happy: number
  readonly content: number
  readonly unhappy: number
  /** Citizens made unhappy by a war their government cannot make them bear. They are counted in `unhappy` too. */
  readonly war: number
  /** Citizens who work no land. They are neither happy nor unhappy. */
  readonly entertainers: number
  readonly taxmen: number
  readonly scientists: number
  /** More unhappy citizens than happy ones, or an envoy has stirred the city up: it gives no Production and no Trade. */
  readonly disorder: boolean
  /** What made citizens happier, for the screen: "Temple", 2. */
  readonly calmed: readonly { readonly label: string; readonly citizens: number }[]
}

/** What a city comes to in a turn. */
export interface Output {
  /** The hexes its citizens work. */
  readonly worked: readonly number[]
  readonly mood: Mood
  /** Food brought in, Food eaten, and what is left over to store (or the shortfall, below 0). */
  readonly food: number
  readonly eaten: number
  readonly surplus: number
  /** Production toward what it is building. 0 in disorder. */
  readonly production: number
  /** Trade before it is split. 0 in disorder. */
  readonly trade: number
  /** What the Trade and the specialists come to. */
  readonly tax: number
  readonly science: number
  readonly luxury: number
  /** What its buildings cost its nation each turn. */
  readonly upkeep: number
}

/** The rates a nation has set. */
export function ratesOf(game: GameState, nation: number): Rates {
  return game.rates?.[nation] ?? START_RATES
}

/** Units stationed in a city that keep order there: armed ones of its holder, up to three. */
function garrisonOf(game: GameState, town: Town, holder: number): number {
  let garrison = 0
  for (const unit of game.units) {
    if (unit.hex === town.hex && unit.owner === holder && numbersOf(unit).attack > 0) garrison++
  }
  return Math.min(MARTIAL_LAW_UNITS, garrison)
}

/** The Trade a city gets from one trade route: more with a city of another nation, and none while the two are at war. */
export function routeTrade(game: GameState, holder: number, other: number): number {
  const partner = holderOf(game, other)
  if (holder < 0 || partner < 0) return 0
  if (partner === holder) return ROUTE_TRADE
  return relationOf(game, holder, partner) === Relation.Peace ? ROUTE_TRADE_ABROAD : 0
}

/** What a city comes to with its citizens placed like this. */
function tally(
  ground: Ground,
  game: GameState,
  town: Town,
  worked: readonly number[],
  taxmen: number,
  scientists: number,
): Output {
  const holder = holderOf(game, town.hex)
  const rates = ratesOf(game, holder)
  const rule = holder >= 0 ? governmentOf(game, holder) : null
  const wonders = wondersFor(game, holder, town.hex)
  const wonder = (effect: WonderEffect): number => {
    let sum = 0
    for (const one of wonders) if (one.effect === effect) sum += one.amount
    return sum
  }
  // Some governments get 1 Trade more from every hex that gives any; a wonder may do the same for water.
  const more = rule?.tradeBonus ?? 0
  const seaTrade = wonder('seaTrade')
  const centre = centerYield(ground, town.hex)
  let food = centre.food
  let production = centre.production
  let trade = centre.trade + (centre.trade > 0 ? more : 0)
  for (const hex of worked) {
    const gives = yieldFor(ground, town, hex)
    food += gives.food
    production += gives.production
    trade += gives.trade + (gives.trade > 0 ? more : 0)
    if (seaTrade > 0 && terrainDef(ground.map.terrain[hex]).water) trade += seaTrade
  }
  production += wonder('production')
  trade += wonder('trade')
  for (const other of town.routes ?? []) trade += routeTrade(game, holder, other)
  // The difficulty level: a nation the computer plays gets more or less out of its cities than the player would.
  if (holder >= 0 && holder !== game.player) {
    const percent = difficultyDef(game.difficulty).incomePercent
    production = Math.floor((production * percent) / 100)
    trade = Math.floor((trade * percent) / 100)
  }
  const workshops = has(town, Building.Workshop) ? WORKSHOP_PERCENT + (has(town, Building.Factory) ? FACTORY_PERCENT : 0) : 0
  production = Math.floor((production * (100 + workshops + wonder('productionPercent'))) / 100)

  const idle = Math.max(0, town.citizens - worked.length)
  const tax1 = Math.min(idle, Math.max(0, taxmen))
  const sci1 = Math.min(idle - tax1, Math.max(0, scientists))
  const entertainers = idle - tax1 - sci1

  let luxury = Math.round((trade * rates.luxury) / 100)
  let science = Math.min(trade - luxury, Math.round((trade * rates.science) / 100))
  let tax = trade - luxury - science
  luxury += entertainers * SPECIALIST_YIELD
  tax += tax1 * SPECIALIST_YIELD
  science += sci1 * SPECIALIST_YIELD
  tax += wonder('tax')
  science += wonder('science')
  const markets = has(town, Building.MarketHall) ? MARKET_PERCENT + (has(town, Building.Exchange) ? MARKET_PERCENT : 0) : 0
  tax = Math.floor((tax * (100 + markets + wonder('taxPercent'))) / 100)
  luxury = Math.floor((luxury * (100 + markets)) / 100)
  const libraries = has(town, Building.Library) ? LIBRARY_PERCENT + (has(town, Building.University) ? LIBRARY_PERCENT : 0) : 0
  science = Math.floor((science * (100 + libraries + wonder('sciencePercent'))) / 100)
  // A nation in the middle of a revolution makes no science.
  if (holder >= 0 && revolutionOf(game, holder)) science = 0

  // The mood of those who work the land. Under some governments a war makes more of them unhappy.
  const workers = town.citizens - idle
  const weary = rule && rule.warUnhappy > 0 && wonder('calmWar') <= 0 && atWarNow(game, holder) ? rule.warUnhappy : 0
  let content = Math.min(workers, Math.max(0, CONTENT_CITIZENS - weary))
  let unhappy = workers - content
  const war = Math.min(unhappy, weary)
  let happy = 0
  for (let steps = Math.floor(luxury / LUXURY_PER_STEP); steps > 0; steps--) {
    if (content > 0) {
      content--
      happy++
    } else if (unhappy > 0) {
      unhappy--
      content++
    } else break
  }
  const calmed: { label: string; citizens: number }[] = []
  const calm = (label: string, most: number): void => {
    const citizens = Math.min(unhappy, most)
    if (citizens <= 0) return
    unhappy -= citizens
    content += citizens
    calmed.push({ label, citizens })
  }
  let upkeep = 0
  for (const building of BUILDINGS) {
    if (!has(town, building.id)) continue
    upkeep += building.upkeep
    if (building.content > 0) calm(building.name, building.content)
  }
  for (const one of wonders) if (one.effect === 'content') calm(one.name, one.amount)
  if (rule && rule.calmPerUnit > 0) {
    const garrison = garrisonOf(game, town, holder)
    calm(garrison === 1 ? '1 unit stationed' : `${garrison} units stationed`, garrison * rule.calmPerUnit)
  }
  const disorder = unhappy > happy || (town.stirred ?? 0) > 0
  const eaten = town.citizens * FOOD_PER_CITIZEN
  return {
    worked,
    mood: { happy, content, unhappy, war, entertainers, taxmen: tax1, scientists: sci1, disorder, calmed },
    food,
    eaten,
    surplus: food - eaten,
    production: disorder ? 0 : production,
    trade: disorder ? 0 : trade,
    tax: disorder ? 0 : tax,
    science: disorder ? 0 : science,
    luxury,
    upkeep,
  }
}

/**
 * Where a city on auto puts its citizens: on the land that gives most,
 * Food before Production before Trade, with enough of them kept off it as
 * entertainers that the city stays in order.
 */
function autoPlaced(ground: Ground, game: GameState, town: Town): Output {
  const land = landOf(ground, town.hex).map((hex, order) => ({ hex, order, ...yieldFor(ground, town, hex) }))
  const pick = (foodWeight: number): number[] => {
    const worth = (one: Yield): number => one.food * foodWeight + one.production * 2 + one.trade
    return [...land]
      .sort((a, b) => worth(b) - worth(a) || a.order - b.order)
      .slice(0, town.citizens)
      .map((one) => one.hex)
  }
  let worked = pick(3)
  let output = tally(ground, game, town, worked, 0, 0)
  if (output.surplus < 0) {
    // Short of Food: the land that feeds comes first.
    const fed = tally(ground, game, town, pick(8), 0, 0)
    if (fed.surplus > output.surplus) {
      worked = [...fed.worked]
      output = fed
    }
  }
  // A city an envoy stirred up stays in disorder whatever its citizens do.
  while (output.mood.unhappy > output.mood.happy && worked.length > 0) {
    worked = worked.slice(0, -1)
    output = tally(ground, game, town, worked, 0, 0)
  }
  return output
}

/** What a city comes to in a turn, as its citizens are placed now. */
export function outputOf(ground: Ground, game: GameState, town: Town): Output {
  if (town.auto) return autoPlaced(ground, game, town)
  const land = landOf(ground, town.hex)
  const kept: number[] = []
  for (const hex of town.worked) {
    if (kept.length < town.citizens && land.includes(hex) && !kept.includes(hex)) kept.push(hex)
  }
  return tally(ground, game, town, kept, town.taxmen, town.scientists)
}

/** The hexes a city's citizens work now. */
export function workedOf(ground: Ground, game: GameState, town: Town): number[] {
  return [...outputOf(ground, game, town).worked]
}

/** Is the city in disorder? */
export function inDisorder(ground: Ground, game: GameState, town: Town): boolean {
  return outputOf(ground, game, town).mood.disorder
}

/** The Food a city must have stored to gain a citizen. */
export function growthNeed(town: Town): number {
  return GROWTH_FOOD * (town.citizens + 1)
}

/** May the city gain another citizen? Past ten it needs a Waterworks. */
export function canGrow(town: Town): boolean {
  return town.citizens < WATERWORKS_LIMIT || has(town, Building.Waterworks)
}

/** The cities a nation holds, as the game knows them. */
export function townsOf(game: GameState, nation: number): Town[] {
  const held = game.cities[nation] ?? []
  return game.towns.filter((town) => held.includes(town.hex))
}

/** What a nation's cities come to in a turn, added up. */
export interface Budget {
  readonly tax: number
  readonly science: number
  /** What its buildings cost. */
  readonly buildings: number
  /** What its units cost, beyond the ones its cities keep for nothing. */
  readonly units: number
  /** What its generals are paid. */
  readonly salaries: number
  /** Tax less everything it pays out. */
  readonly net: number
}

/** The units a nation keeps for nothing: so many for each of its cities, by its government. */
export function freeUnitsOf(game: GameState, nation: number): number {
  return (game.cities[nation]?.length ?? 0) * governmentOf(game, nation).freeUnits
}

/** What a nation's units cost it each turn, beyond the ones its cities keep for nothing. */
export function upkeepOf(game: GameState, nation: number): number {
  const units = game.units.filter((unit) => unit.owner === nation).length
  const free = freeUnitsOf(game, nation)
  return Math.max(0, units - free) * UNIT_UPKEEP
}

export function budgetOf(ground: Ground, game: GameState, nation: number): Budget {
  let tax = 0
  let science = 0
  let buildings = 0
  for (const town of townsOf(game, nation)) {
    const output = outputOf(ground, game, town)
    tax += output.tax
    science += output.science
    buildings += output.upkeep
  }
  const units = upkeepOf(game, nation)
  const salaries = salariesOf(game, nation)
  return { tax, science, buildings, units, salaries, net: tax - buildings - units - salaries }
}

/** The tax a nation's cities pay it each turn. */
export function incomeOf(ground: Ground, game: GameState, nation: number): number {
  return budgetOf(ground, game, nation).tax
}

/** What a nation pays out each turn: its buildings, its units and its generals. */
export function costsOf(ground: Ground, game: GameState, nation: number): number {
  const budget = budgetOf(ground, game, nation)
  return budget.buildings + budget.units + budget.salaries
}
