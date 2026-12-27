/**
 * How a city lives: the land its citizens work, what the land gives, the
 * mood of its people, and what all of it comes to each turn (PLAN.md,
 * section 0.3).
 *
 * - A citizen works one hex of the city's land, which gives Food,
 *   Production and Trade, or works none as a specialist: an entertainer, a
 *   tax collector or a scientist. The city's own hex is worked for nothing.
 * - A hex is worked by one city at a time. A city may put a citizen on any
 *   hex within its reach that no other city has a citizen on: the hex then
 *   goes to it (`workBar`, `landClaims`).
 * - Food feeds the citizens and what is left grows the city. Production
 *   goes into what the city is building. Trade is split, at the rates its
 *   nation has set, into tax, science and Luxury.
 * - The first three citizens who work the land are content, and every one
 *   after them is unhappy. A nation with more cities than its government
 *   rules in peace has fewer content citizens in every city. Luxury, certain buildings and units stationed in
 *   the city make them happier. With more unhappy citizens than happy ones
 *   the city is in disorder, and gives no Production and no Trade.
 * - The nation's government, the wonders that work for the city and its
 *   trade routes all come into it (see government.ts and wonders.ts).
 *
 * Everything here is worked out from the game as it stands. Nothing is
 * stored but what `Town` holds.
 */

import { Soldier } from '../../data/soldiers.ts'
import {
  Building,
  BUILDINGS,
  FACTORY_PERCENT,
  LIBRARY_PERCENT,
  EXCHANGE_PERCENT,
  UNIVERSITY_PERCENT,
  MARKET_PERCENT,
  WORKSHOP_PERCENT,
  HARBOR_FOOD,
  COURTHOUSE_PERCENT,
  partsOf,
} from '../../data/buildings.ts'
import { CITY_WORK_RADIUS } from '../../data/cities.ts'
import {
  CELEBRATE_FROM,
  CONTENT_CITIZENS,
  FOOD_PER_CITIZEN,
  SETTLERS_FOOD,
  GROWTH_FOOD,
  LUXURY_PER_STEP,
  MARTIAL_LAW_UNITS,
  ROUTE_TRADE,
  ROUTE_TRADE_ABROAD,
  AUTO_SURPLUS,
  SPECIALIST_YIELD,
  SCIENTIST_YIELD,
  START_RATES,
  CIVIL_PRODUCTION,
  UNIT_SUPPORT,
  WATERWORKS_LIMIT,
} from '../../data/economy.ts'
import { TUNING } from '../../data/tuning.ts'
import type { Rates } from '../../data/economy.ts'
import {
  CITY_FOOD,
  CITY_PRODUCTION,
  FARM_FOOD,
  improvementAdds,
  POOR_RULE_FROM,
  RICH_TRADE_FROM,
  RAIL_PERCENT,
  RICH_GRASS_PRODUCTION,
  RIVER_TRADE,
  ROAD_TRADE,
  ROAD_TRADE_LAND,
  TERRAIN_YIELD,
} from '../../data/land.ts'
import type { SpecialDef, Yield } from '../../data/land.ts'
import { corruptionOf, unrestOf } from '../../data/governments.ts'
import type { WonderEffect } from '../../data/wonders.ts'
import { Terrain, terrainDef } from '../../data/terrain.ts'
import { holderOf, Relation, relationOf } from '../game/game.ts'
import type { GameState, Ground, Town } from '../game/game.ts'
import { gridDistance } from '../hex/grid.ts'
import { forEachWithin } from '../hex/regions.ts'
import { improvedAs, SPECIAL_SHIELD, specialOf } from '../map/types.ts'
import type { GameMap } from '../map/types.ts'
import { isMilitary, numbersOf, withCargo } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'
import { governmentOf, revolutionOf } from './government.ts'
import { wondersFor, wonderSum } from './wonders.ts'

export type { Yield } from '../../data/land.ts'

/** Does a city have a building? Of a Fortress, any part of it. */
export function has(town: Town, building: number): boolean {
  return (town.buildings[building] ?? 0) > 0
}

/** How many parts of a building a city has: 0 or 1, but for a Fortress, which has up to four. */
export function partsBuilt(town: Town, building: number): number {
  return Math.min(partsOf(building), Math.max(0, town.buildings[building] ?? 0))
}

/** Has a city all there is of a building, so that no more of it can be built? */
export function complete(town: Town, building: number): boolean {
  return partsBuilt(town, building) >= partsOf(building)
}

/** The hexes a city's citizens may work: its land and water, nearest first, without its own hex. */
export function landOf(ground: Ground, hex: number): number[] {
  const { development, neighbors } = ground
  // Kept until the land is shared out afresh or a city comes or goes: nobody may change the list.
  let kept = LANDS.get(development.workedBy)
  if (!kept || kept.cityAt !== development.cityAt || kept.neighbors !== neighbors) {
    kept = { cityAt: development.cityAt, neighbors, lands: new Map() }
    LANDS.set(development.workedBy, kept)
  }
  const known = kept.lands.get(hex)
  if (known) return known
  const id = development.cityAt[hex]
  const land: number[] = []
  if (id >= 0) {
    forEachWithin(neighbors, hex, CITY_WORK_RADIUS, (other) => {
      if (other !== hex && development.workedBy[other] === id) land.push(other)
    })
  }
  kept.lands.set(hex, land)
  return land
}

/** The land of each city asked about, by the sharing-out of the land it was read from. */
const LANDS = new WeakMap<Int16Array, { readonly cityAt: Int16Array; readonly neighbors: Int32Array; readonly lands: Map<number, number[]> }>()

/**
 * The hexes within a city's reach, nearest first: every hex its citizens
 * could work, whichever city has it now. Not its own hex, and not a hex
 * another city stands on.
 */
export function reachOf(ground: Ground, hex: number): number[] {
  const { development, neighbors } = ground
  const reach: number[] = []
  if (development.cityAt[hex] < 0) return reach
  forEachWithin(neighbors, hex, CITY_WORK_RADIUS, (other) => {
    if (other !== hex && development.cityAt[other] < 0) reach.push(other)
  })
  return reach
}

/** The cities of a game by their hex, for the list of them it holds. */
const TOWNS_AT = new WeakMap<readonly Town[], Map<number, Town>>()
function townOn(game: GameState, hex: number): Town | undefined {
  let at = TOWNS_AT.get(game.towns)
  if (!at) {
    at = new Map(game.towns.map((town) => [town.hex, town]))
    TOWNS_AT.set(game.towns, at)
  }
  return at.get(hex)
}

/** Has the city that has a hex a citizen on it now? */
export function isWorked(ground: Ground, game: GameState, hex: number): boolean {
  const { development } = ground
  const city = development.cities[development.workedBy[hex]]
  const town = city ? townOn(game, city.hex) : undefined
  return town ? outputOf(ground, game, town).worked.includes(hex) : false
}

/**
 * Why a city cannot put a citizen on a hex, in a few words, or '' if it
 * can: the hex is out of its reach, or another city has a citizen on it. A
 * hex another city has and does not work is free to take.
 */
export function workBar(ground: Ground, game: GameState, city: number, hex: number): string {
  const { development, map } = ground
  const id = development.cityAt[city]
  if (id < 0 || hex === city || development.cityAt[hex] >= 0 || gridDistance(map, hex, city) > CITY_WORK_RADIUS) return 'Out of this city\'s reach'
  if (development.workedBy[hex] === id) return ''
  const other = development.cities[development.workedBy[hex]]
  return other && isWorked(ground, game, hex) ? `${other.name} has a citizen on this hex` : ''
}

/** The special resource a hex holds, by the land it is on now, or null. */
export function specialAt(map: GameMap, hex: number): SpecialDef | null {
  return specialOf(map.terrain[hex], map.specials[hex])
}

/** Is a hex grassland that gives Production? */
export function richGrass(map: GameMap, hex: number): boolean {
  return map.terrain[hex] === Terrain.Grassland && (map.specials[hex] & SPECIAL_SHIELD) !== 0
}

/** What a hex of land gives before anything is built on it: its land or its special resource, and Trade from a river. */
function bareYield(map: GameMap, hex: number): Yield {
  const terrain = map.terrain[hex]
  const gives = specialAt(map, hex)?.gives ?? TERRAIN_YIELD[terrain] ?? TERRAIN_YIELD[0]
  const river = map.rivers[hex] !== 0 && !terrainDef(terrain).water ? RIVER_TRADE : 0
  return {
    food: gives.food,
    production: gives.production + (richGrass(map, hex) ? RICH_GRASS_PRODUCTION : 0),
    trade: gives.trade + river,
  }
}

/** What a citizen gets from working a hex: what its land gives, and what its improvement, road and railroad add. */
export function yieldOf(ground: Ground, hex: number): Yield {
  const { map, development } = ground
  const terrain = map.terrain[hex]
  const bare = bareYield(map, hex)
  const built = improvementAdds(development.improvements[hex], improvedAs(map, hex))
  const road = development.roads[hex] !== 0 && ROAD_TRADE_LAND.includes(terrain) ? ROAD_TRADE : 0
  // A railroad adds half as much again of everything the hex gives, rounded down, as in Civ 1.
  const rail = (amount: number): number => (development.rails[hex] !== 0 ? Math.floor((amount * (100 + RAIL_PERCENT)) / 100) : amount)
  return {
    food: rail(bare.food + built.food),
    production: rail(bare.production + built.production),
    trade: rail(bare.trade + road),
  }
}

/** What a hex gives the city that works it: what it yields, and 1 Food more from water for a city with a Harbor. */
export function yieldFor(ground: Ground, town: Town, hex: number): Yield {
  const gives = yieldOf(ground, hex)
  if (!has(town, Building.Harbor) || !terrainDef(ground.map.terrain[hex]).water) return gives
  return { ...gives, food: gives.food + HARBOR_FOOD }
}

/**
 * What a city's own hex gives. It is worked for nothing, as farmland and
 * with a road where the land would take them, gives 1 Food more than the
 * land would (`CITY_FOOD`), and never gives less than 1 Production.
 */
export function centerYield(ground: Ground, hex: number): Yield {
  const { map } = ground
  const terrain = map.terrain[hex]
  const bare = bareYield(map, hex)
  const road = ROAD_TRADE_LAND.includes(terrain) ? ROAD_TRADE : 0
  return {
    food: bare.food + (FARM_FOOD[improvedAs(map, hex)] ?? 0) + CITY_FOOD,
    production: Math.max(CITY_PRODUCTION, bare.production),
    trade: bare.trade + road,
  }
}

/**
 * What a hex gives under a government: 1 less of anything it gives 3 or
 * more of where the land is worked poorly; Trade more from a hex that
 * gives any where trade is free; and more again from a hex rich in Trade
 * where the government has `richTrade`.
 */
export function ruledYield(gives: Yield, rule: { readonly poorLand: boolean; readonly tradeBonus: number; readonly richTrade?: number } | null): Yield {
  if (!rule) return gives
  const cut = (amount: number): number => (rule.poorLand && amount >= POOR_RULE_FROM ? amount - 1 : amount)
  const free = gives.trade > 0 ? gives.trade + rule.tradeBonus : gives.trade
  const trade = free >= RICH_TRADE_FROM ? free + (rule.richTrade ?? 0) : free
  return { food: cut(gives.food), production: cut(gives.production), trade: cut(trade) }
}

/** How a city's people feel, and what they do. */
export interface Mood {
  /** Citizens who work the land, by how they feel. */
  readonly happy: number
  readonly content: number
  readonly unhappy: number
  /** Citizens unhappy because of the military units outside the nation's cities (`unrestIn`). They are counted in `unhappy` too. */
  readonly unrest: number
  /** Citizens who work no land. They are neither happy nor unhappy. */
  readonly entertainers: number
  readonly taxmen: number
  readonly scientists: number
  /** More unhappy citizens than happy ones: it gives no Production and no Trade. */
  readonly disorder: boolean
  /**
   * We Love the President's Day, under a government whose cities celebrate:
   * a city of `CELEBRATE_FROM` or more with no unhappy citizens and at least
   * as many happy as content, those off the land counted as content. It
   * grows by a citizen every turn it has Food to spare (PLAN.md, decision 171).
   */
  readonly celebrating: boolean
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
  /** How much of the Food eaten goes to the Settlers the city built. */
  readonly settlers: number
  /** Production toward what it is building, once its units are paid. 0 in disorder. */
  readonly production: number
  /** What the units it built cost it, wherever they are: 1 Production each. */
  readonly units: number
  /** What it could not pay of that: while above 0, it loses one of those units a turn. */
  readonly unpaid: number
  /** Trade before it is split. 0 in disorder. */
  readonly trade: number
  /** What the Trade and the specialists come to. */
  readonly tax: number
  readonly science: number
  readonly luxury: number
  /**
   * What it adds to the civil power graph (game/power.ts): the Production it makes before its units are paid, times
   * `CIVIL_PRODUCTION`, and the money and science its Trade would come to at half tax and half science. 0 in disorder.
   */
  readonly civil: number
  /** What its buildings cost its nation each turn. */
  readonly upkeep: number
  /** What its nation's size has cost it: so much in a hundred, and the Production and Trade that came to (already taken off). */
  readonly corruption: { readonly percent: number; readonly production: number; readonly trade: number }
}

/** The rates a nation has set. */
export function ratesOf(game: GameState, nation: number): Rates {
  return game.rates?.[nation] ?? START_RATES
}

/** Units stationed in a city that keep order there: armed ones of its holder, up to three. */
function garrisonOf(game: GameState, town: Town, holder: number): number {
  return Math.min(MARTIAL_LAW_UNITS, unitIndex(game).armed.get(placeKey(town.hex, holder)) ?? 0)
}

/** The Settlers a city feeds: the ones it built, while its holder still has them. */
export function settlersOf(game: GameState, town: Town, holder: number): number {
  return unitIndex(game).settlers.get(placeKey(town.hex, holder)) ?? 0
}

/**
 * What a city's output needs to know of the units, looked up once for each
 * list of units rather than for every city: a game is never changed, only
 * replaced, so a list of units stands for the same units for as long as it
 * lives. Which units are outside their nation's cities depends on who
 * holds the cities as well, so that is checked too.
 */
interface UnitIndex {
  readonly cities: GameState['cities']
  /** Armed units on a hex, by `placeKey` of the hex and their owner. */
  readonly armed: Map<number, number>
  /** Units by `placeKey` of their home and their owner, in the order of the game's list. */
  readonly homed: Map<number, Unit[]>
  /** Settlers by `placeKey` of their home and their owner. */
  readonly settlers: Map<number, number>
  /** Military units outside their nation's cities, by nation. */
  readonly afield: Map<number, number>
  /** The same units by `placeKey` of their home and their owner. */
  readonly away: Map<number, number>
  /** A bit for the owner of every unit. */
  readonly owners: number
}
const UNIT_INDEXES = new WeakMap<readonly Unit[], UnitIndex>()
const placeKey = (hex: number, owner: number): number => hex * 64 + owner + 1

function unitIndex(game: GameState): UnitIndex {
  const kept = UNIT_INDEXES.get(game.units)
  if (kept && kept.cities === game.cities) return kept
  const armed = new Map<number, number>()
  const homed = new Map<number, Unit[]>()
  const settlers = new Map<number, number>()
  const afield = new Map<number, number>()
  const away = new Map<number, number>()
  let owners = 0
  // The units aboard a support plane are counted for their home city, which pays for each as for any unit; they stand nowhere.
  const onMap = new Set<Unit>(game.units)
  for (const unit of withCargo(game.units)) {
    owners |= 1 << unit.owner
    const attack = onMap.has(unit) && numbersOf(unit).attack > 0
    if (attack) {
      const at = placeKey(unit.hex, unit.owner)
      armed.set(at, (armed.get(at) ?? 0) + 1)
      if (holderOf(game, unit.hex) !== unit.owner) {
        afield.set(unit.owner, (afield.get(unit.owner) ?? 0) + 1)
        const from = placeKey(unit.home, unit.owner)
        if (unit.home >= 0) away.set(from, (away.get(from) ?? 0) + 1)
      }
    }
    const home = placeKey(unit.home, unit.owner)
    const list = homed.get(home)
    if (list) list.push(unit)
    else homed.set(home, [unit])
    if (unit.soldier === Soldier.Settlers) settlers.set(home, (settlers.get(home) ?? 0) + 1)
  }
  const index = { cities: game.cities, armed, homed, settlers, afield, away, owners }
  UNIT_INDEXES.set(game.units, index)
  return index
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
  // Some governments get 1 Trade more from every hex that gives any, and some get less from the best land;
  // a wonder may add Trade from water.
  const seaTrade = wonder('seaTrade')
  const centre = ruledYield(centerYield(ground, town.hex), rule)
  let food = centre.food
  let production = centre.production
  let trade = centre.trade
  for (const hex of worked) {
    const gives = ruledYield(yieldFor(ground, town, hex), rule)
    food += gives.food
    production += gives.production
    trade += gives.trade
    if (seaTrade > 0 && terrainDef(ground.map.terrain[hex]).water) trade += seaTrade
  }
  production += wonder('production')
  trade += wonder('trade')
  for (const other of town.routes ?? []) trade += routeTrade(game, holder, other)
  const workshops = has(town, Building.Workshop) ? WORKSHOP_PERCENT + (has(town, Building.Factory) ? FACTORY_PERCENT : 0) : 0
  production = Math.floor((production * (100 + workshops + wonder('productionPercent'))) / 100)
  // A nation with more cities than its government rules in peace loses some of every city's Production and Trade.
  // A Courthouse halves it in its city.
  const whole = rule ? corruptionOf(rule, game.cities[holder]?.length ?? 0) : 0
  const corrupt = has(town, Building.Courthouse) ? Math.floor((whole * (100 - COURTHOUSE_PERCENT)) / 100) : whole
  const corruption = { percent: corrupt, production: Math.round((production * corrupt) / 100), trade: Math.round((trade * corrupt) / 100) }
  production -= corruption.production
  trade -= corruption.trade

  const idle = Math.max(0, town.citizens - worked.length)
  const tax1 = Math.min(idle, Math.max(0, taxmen))
  const sci1 = Math.min(idle - tax1, Math.max(0, scientists))
  const entertainers = idle - tax1 - sci1

  let luxury = Math.round((trade * rates.luxury) / 100)
  let science = Math.min(trade - luxury, Math.round((trade * rates.science) / 100))
  let tax = trade - luxury - science
  luxury += entertainers * SPECIALIST_YIELD
  tax += tax1 * SPECIALIST_YIELD
  science += sci1 * SCIENTIST_YIELD
  tax += wonder('tax')
  science += wonder('science')
  const markets = has(town, Building.MarketHall) ? MARKET_PERCENT + (has(town, Building.Exchange) ? EXCHANGE_PERCENT : 0) : 0
  tax = Math.floor((tax * (100 + markets + wonder('taxPercent'))) / 100)
  luxury = Math.floor((luxury * (100 + markets + wonder('taxPercent'))) / 100)
  const libraries = has(town, Building.Library) ? LIBRARY_PERCENT + (has(town, Building.University) ? UNIVERSITY_PERCENT : 0) : 0
  science = Math.floor((science * (100 + libraries + wonder('sciencePercent'))) / 100)
  // The same at half tax and half science, whatever the rates are: what the civil power graph counts.
  const halfScience = Math.round(trade / 2) + sci1 * SCIENTIST_YIELD + wonder('science')
  const halfTax = trade - Math.round(trade / 2) + tax1 * SPECIALIST_YIELD + wonder('tax')
  const civil =
    production * CIVIL_PRODUCTION +
    Math.floor((halfTax * (100 + markets + wonder('taxPercent'))) / 100) +
    Math.floor((halfScience * (100 + libraries + wonder('sciencePercent'))) / 100)
  // A nation in the middle of a revolution makes no science.
  if (holder >= 0 && revolutionOf(game, holder)) science = 0

  // The mood of those who work the land. The military units outside the nation's cities beyond those its government holds in
  // peace leave fewer of them content; where each weighs on its own home, it is counted below, less what the buildings have to spare.
  const workers = town.citizens - idle
  const over = unrestIn(game, town.hex, holder)
  const each = rule !== null && rule.afieldUnhappy > 0
  const born = Math.max(0, CONTENT_CITIZENS - (each ? 0 : over))
  let content = Math.min(workers, born)
  let unhappy = workers - content
  let unrest = Math.min(workers, CONTENT_CITIZENS) - Math.min(workers, born)
  let happy = 0
  let steps = Math.floor(luxury / LUXURY_PER_STEP)
  for (; steps > 0; steps--) {
    if (content > 0) {
      content--
      happy++
    } else if (unhappy > 0) {
      unhappy--
      content++
    } else break
  }
  const calmed: { label: string; citizens: number }[] = []
  /** The citizens the units would upset that nothing has calmed yet. */
  // Luxury left over when all are happy answers them first, a step for each (decision 216).
  let upset = each ? Math.max(0, over - steps) : 0
  const calm = (label: string, most: number): void => {
    const citizens = Math.min(unhappy, most)
    // What it has left when no one else is unhappy keeps those content whom the units would upset (decision 215).
    const kept = Math.min(upset, most - citizens)
    if (citizens + kept <= 0) return
    unhappy -= citizens
    content += citizens
    upset -= kept
    calmed.push({ label, citizens: citizens + kept })
  }
  let upkeep = 0
  for (const building of BUILDINGS) {
    if (!has(town, building.id)) continue
    // Every part of a Fortress is paid for.
    upkeep += building.upkeep * partsBuilt(town, building.id)
    if (building.content > 0) calm(building.name, building.content)
  }
  for (const one of wonders) if (one.effect === 'content') calm(one.name, one.amount)
  // Every unit counts, however many: a content citizen first. When no other is left a happy one turns content, and only then
  // unhappy, so that a step of Luxury makes up for one citizen upset, as it does for one born unhappy (decision 216).
  if (each) {
    const first = Math.min(upset, content)
    const rest = Math.min(upset - first, happy * 2)
    const lost = Math.ceil(rest / 2)
    unrest = first + Math.floor(rest / 2)
    content += (rest % 2) - first
    happy -= lost
    unhappy += unrest
  }
  if (rule && rule.calmPerUnit > 0) {
    const garrison = garrisonOf(game, town, holder)
    calm(garrison === 1 ? '1 unit stationed' : `${garrison} units stationed`, garrison * rule.calmPerUnit)
  }
  const disorder = unhappy > happy
  const celebrating = !!rule?.celebrates && TUNING.celebration !== 0 && town.citizens >= CELEBRATE_FROM && unhappy === 0 && happy >= content + idle
  const settlers = settlersOf(game, town, holder) * SETTLERS_FOOD
  // Its units are paid out of what it makes; in disorder it makes nothing to pay them with.
  const made = disorder ? 0 : production
  const kept = supportedBy(game, town.hex, holder).length
  // A trial for tools (src/data/tuning.ts): a city with units standing in it keeps so many of its own for nothing. Never in the game.
  const free = TUNING.freeAtHome > 0 ? Math.min(TUNING.freeAtHome, kept, unitIndex(game).armed.get(placeKey(town.hex, holder)) ?? 0) : 0
  const bySize = TUNING.freeBySize !== 0 && rule?.key === 'chiefdom' ? town.citizens : 0
  const units = Math.max(0, kept - free - bySize) * UNIT_SUPPORT * TUNING.unitSupport
  const paid = Math.min(made, units)
  const eaten = town.citizens * FOOD_PER_CITIZEN + settlers
  return {
    worked,
    mood: { happy, content, unhappy, unrest, entertainers, taxmen: tax1, scientists: sci1, disorder, celebrating, calmed },
    food,
    eaten,
    surplus: food - eaten,
    settlers,
    production: made - paid,
    units,
    unpaid: units - paid,
    trade: disorder ? 0 : trade,
    tax: disorder ? 0 : tax,
    science: disorder ? 0 : science,
    luxury,
    civil: disorder ? 0 : civil,
    upkeep,
    corruption,
  }
}

/**
 * The hexes a city on auto would work, best first, by what they give with
 * Food weighed so: the same for the same city on the same land, so worked
 * out once for each. Nobody may change the list.
 */
function picksFor(ground: Ground, town: Town, foodWeight: number): number[] {
  const harbor = has(town, Building.Harbor)
  const world = worldKept(ground.neighbors)
  let kept = world.picks.get(town.hex)
  if (!kept || kept.map !== ground.map || kept.citizens !== town.citizens || kept.harbor !== harbor || !sameLand(kept, ground, town.hex)) {
    kept = { development: ground.development, map: ground.map, land: landOf(ground, town.hex), marks: landMarks(ground, town.hex), citizens: town.citizens, harbor, picks: new Map() }
    world.picks.set(town.hex, kept)
  }
  const known = kept.picks.get(foodWeight)
  if (known) return known
  const picked = bestOf(ground, town, landOf(ground, town.hex), foodWeight)
  kept.picks.set(foodWeight, picked)
  return picked
}

/** Of some hexes, nearest first, the ones a city on auto would put its citizens on, best first, with Food weighed so. */
function bestOf(ground: Ground, town: Town, hexes: readonly number[], foodWeight: number): number[] {
  const land = hexes.map((hex, order) => ({ hex, order, ...yieldFor(ground, town, hex) }))
  const worth = (one: Yield): number => one.food * foodWeight + one.production * 2 + one.trade
  return land
    .sort((a, b) => worth(b) - worth(a) || a.order - b.order)
    .slice(0, town.citizens)
    .map((one) => one.hex)
}
interface KeptPicks extends KeptLand {
  readonly map: Ground['map']
  readonly citizens: number
  readonly harbor: boolean
  readonly picks: Map<number, number[]>
}

/**
 * What stands on a city's own hex and on each hex of its land that an
 * output is worked out from: the improvement, and whether there is a road
 * and a railroad, three numbers a hex.
 */
function landMarks(ground: Ground, hex: number): Uint8Array {
  const { improvements, roads, rails } = ground.development
  const land = landOf(ground, hex)
  const marks = new Uint8Array((land.length + 1) * 3)
  marks[0] = improvements[hex]
  marks[1] = roads[hex] !== 0 ? 1 : 0
  marks[2] = rails[hex] !== 0 ? 1 : 0
  let k = 3
  for (const at of land) {
    marks[k++] = improvements[at]
    marks[k++] = roads[at] !== 0 ? 1 : 0
    marks[k++] = rails[at] !== 0 ? 1 : 0
  }
  return marks
}

/** What was worked out from a city's land: the development it was read from, the city's land then, and its marks. */
interface KeptLand {
  development: Ground['development']
  readonly land: readonly number[]
  readonly marks: Uint8Array
}

/**
 * Is a city's land now as it was when something was worked out from it?
 * The same development, or one with the same cities in which the city has
 * the same hexes and every one of them holds what it held. (Land that
 * went from one city to another elsewhere changes nothing here.) The
 * newer development is then noted, so the next look is a quick one.
 */
function sameLand(kept: KeptLand, ground: Ground, hex: number): boolean {
  const now = ground.development
  const before = kept.development
  if (before === now) return true
  if (before.cityAt !== now.cityAt) return false
  const { improvements, roads, rails } = now
  const { marks } = kept
  if (marks[0] !== improvements[hex] || (marks[1] !== 0) !== (roads[hex] !== 0) || (marks[2] !== 0) !== (rails[hex] !== 0)) return false
  const land = landOf(ground, hex)
  if (marks.length !== (land.length + 1) * 3) return false
  if (before.workedBy !== now.workedBy && land !== kept.land) {
    for (let k = 0; k < land.length; k++) if (land[k] !== kept.land[k]) return false
  }
  let k = 3
  for (const at of land) {
    if (marks[k] !== improvements[at] || (marks[k + 1] !== 0) !== (roads[at] !== 0) || (marks[k + 2] !== 0) !== (rails[at] !== 0)) return false
    k += 3
  }
  kept.development = now
  return true
}

/** What is kept for the cities of one world, by the hex of each: the world is known by its table of neighbors, which lasts as long as it does. */
interface WorldKept {
  readonly picks: Map<number, KeptPicks>
  readonly outputs: Map<number, KeptOutput[]>
}
const WORLDS_KEPT = new WeakMap<Int32Array, WorldKept>()
function worldKept(neighbors: Int32Array): WorldKept {
  let kept = WORLDS_KEPT.get(neighbors)
  if (!kept) {
    kept = { picks: new Map(), outputs: new Map() }
    WORLDS_KEPT.set(neighbors, kept)
  }
  return kept
}

/**
 * Where a city on auto puts its citizens: on the land that gives most,
 * Food before Production before Trade, with enough of them kept off it as
 * entertainers that the city stays in order.
 */
function autoPlaced(ground: Ground, game: GameState, town: Town): Output {
  return autoWith(ground, game, town, (foodWeight) => picksFor(ground, town, foodWeight)).output
}

/** The weights a city on auto gives Food as it looks for land that feeds it. */
const AUTO_WEIGHTS = [3, 5, 8]

/** A city on auto placed by the hexes `pick` gives for each weight of Food, and the lists it asked for. */
function autoWith(ground: Ground, game: GameState, town: Town, pick: (foodWeight: number) => readonly number[]): { output: Output; asked: (readonly number[])[] } {
  const first = pick(AUTO_WEIGHTS[0])
  const asked = [first]
  let worked = [...first]
  let output = tally(ground, game, town, worked, 0, 0)
  // A city that is not growing puts the land that feeds first: a little, and if it is still short of Food, a lot.
  for (const weight of AUTO_WEIGHTS.slice(1)) {
    if (output.surplus >= (canGrow(town) ? AUTO_SURPLUS : 0)) break
    const picked = pick(weight)
    asked.push(picked)
    const fed = tally(ground, game, town, [...picked], 0, 0)
    if (fed.surplus > output.surplus) {
      worked = [...fed.worked]
      output = fed
    }
  }
  while (output.mood.unhappy > output.mood.happy && worked.length > 0) {
    worked = worked.slice(0, -1)
    output = tally(ground, game, town, worked, 0, 0)
  }
  return { output, asked }
}

/**
 * The hexes a city on auto takes from other cities: those within its reach
 * that no other city has a citizen on and that it would put its own on,
 * were they its land. Empty for a city placed by hand, and for one that
 * would work its own land anyway.
 */
export function landClaims(ground: Ground, game: GameState, town: Town): number[] {
  if (!town.auto) return []
  const { development } = ground
  const id = development.cityAt[town.hex]
  if (id < 0) return []
  const open: number[] = []
  let free = 0
  for (const hex of reachOf(ground, town.hex)) {
    if (development.workedBy[hex] !== id) {
      if (isWorked(ground, game, hex)) continue
      free++
    }
    open.push(hex)
  }
  if (free === 0) return []
  const picks = AUTO_WEIGHTS.map((weight) => bestOf(ground, town, open, weight))
  const mine = (hex: number): boolean => development.workedBy[hex] === id
  if (picks.every((list) => list.every(mine))) return []
  const { asked } = autoWith(ground, game, town, (foodWeight) => picks[AUTO_WEIGHTS.indexOf(foodWeight)])
  const claims: number[] = []
  for (const list of asked) for (const hex of list) if (!mine(hex) && !claims.includes(hex)) claims.push(hex)
  return claims
}

/**
 * The output last worked out for each city, with what it was worked out
 * from. A game is never changed, only replaced, so the same city in the
 * same game on the same land comes to the same; and so it does in another
 * game that differs in nothing an output is worked out from. That is: the
 * city, the land, who holds which city, the rates, governments,
 * revolutions, wonders and relations, and of the units only how many keep
 * order in the city, how many Settlers it feeds, what the military units
 * outside the nation's cities cost it and which nations are still in play.
 */
interface KeptOutput extends KeptLand {
  game: GameState
  town: Town
  readonly map: Ground['map']
  readonly neighbors: Int32Array
  readonly tax: number
  readonly science: number
  readonly luxury: number
  readonly garrison: number
  readonly supported: number
  readonly settlers: number
  readonly over: number
  readonly alive: number
  readonly output: Output
}
/** The output last given for each city as the game holds it: the quick way to the same answer for the same game. */
const OUTPUTS = new WeakMap<Town, KeptOutput>()
/** How many outputs are kept for a city: one for each setting of the rates a turn weighs, and one to spare. */
const OUTPUTS_KEPT = 4

/** Is a city the same in all that an output is worked out from: where it is, its citizens and how they are placed, its buildings and its trade routes? */
function sameTown(a: Town, b: Town): boolean {
  return (
    a === b ||
    (a.hex === b.hex &&
      a.citizens === b.citizens &&
      a.buildings === b.buildings &&
      a.auto === b.auto &&
      a.worked === b.worked &&
      a.taxmen === b.taxmen &&
      a.scientists === b.scientists &&
      a.routes === b.routes)
  )
}

/** What of the units an output depends on: the armed units of its holder in the city, the units it built (it pays for them), the Settlers it feeds, the content citizens the military units outside its holder's cities cost it, and the nations in play, one bit each. */
function unitsFor(game: GameState, town: Town): { garrison: number; supported: number; settlers: number; over: number; alive: number } {
  const holder = holderOf(game, town.hex)
  const index = unitIndex(game)
  let alive = index.owners
  game.cities.forEach((held, nation) => {
    if (held.length > 0) alive |= 1 << nation
  })
  const here = placeKey(town.hex, holder)
  return {
    garrison: index.armed.get(here) ?? 0,
    supported: index.homed.get(here)?.length ?? 0,
    settlers: index.settlers.get(here) ?? 0,
    over: unrestIn(game, town.hex, holder),
    alive,
  }
}

/** What a city comes to in a turn, as its citizens are placed now. The answer is kept: nobody may change it. */
export function outputOf(ground: Ground, game: GameState, town: Town): Output {
  const last = OUTPUTS.get(town)
  if (last && last.game === game && last.development === ground.development && last.map === ground.map && last.neighbors === ground.neighbors) return last.output
  const world = worldKept(ground.neighbors)
  let list = world.outputs.get(town.hex)
  if (!list) {
    list = []
    world.outputs.set(town.hex, list)
  }
  const rates = ratesOf(game, holderOf(game, town.hex))
  let units: ReturnType<typeof unitsFor> | null = null
  for (let k = 0; k < list.length; k++) {
    const kept = list[k]
    if (kept.map !== ground.map || kept.neighbors !== ground.neighbors || !sameTown(kept.town, town)) continue
    const before = kept.game
    if (before !== game) {
      if (
        before.cities !== game.cities ||
        before.government !== game.government ||
        before.revolution !== game.revolution ||
        before.wonders !== game.wonders ||
        before.relations !== game.relations ||
        before.nations !== game.nations ||
        kept.tax !== rates.tax ||
        kept.science !== rates.science ||
        kept.luxury !== rates.luxury
      )
        continue
      units ??= unitsFor(game, town)
      if (units.garrison !== kept.garrison || units.supported !== kept.supported || units.settlers !== kept.settlers || units.over !== kept.over || units.alive !== kept.alive) continue
    }
    if (!sameLand(kept, ground, town.hex)) continue
    kept.game = game
    kept.town = town
    OUTPUTS.set(town, kept)
    return kept.output
  }
  const output = outputNow(ground, game, town)
  const kept: KeptOutput = {
    game,
    town,
    map: ground.map,
    neighbors: ground.neighbors,
    development: ground.development,
    land: landOf(ground, town.hex),
    marks: landMarks(ground, town.hex),
    tax: rates.tax,
    science: rates.science,
    luxury: rates.luxury,
    ...(units ?? unitsFor(game, town)),
    output,
  }
  list.unshift(kept)
  if (list.length > OUTPUTS_KEPT) list.pop()
  OUTPUTS.set(town, kept)
  return output
}

/** What a city would come to as it is given, worked out afresh and not kept: for a rival that asks about a city as it might be (src/engine/bots/civics.ts). */
export function outputFresh(ground: Ground, game: GameState, town: Town): Output {
  return outputNow(ground, game, town)
}

function outputNow(ground: Ground, game: GameState, town: Town): Output {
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
  /** Tax less everything it pays out. */
  readonly net: number
}

/**
 * The units a city of a nation built and still pays for, wherever they are,
 * oldest first: each costs it 1 Production a turn. A unit whose home is
 * taken or razed is lost at the start of its nation's turn, so it is in no
 * other city's list.
 */
export function supportedBy(game: GameState, hex: number, nation: number): Unit[] {
  if (nation < 0 || holderOf(game, hex) !== nation) return []
  return [...(unitIndex(game).homed.get(placeKey(hex, nation)) ?? [])]
}

/** The military units a nation has: the ones it pays to keep. Settlers, caravans and transports are not counted. */
export function militaryOf(game: GameState, nation: number): number {
  let units = 0
  for (const unit of game.units) if (unit.owner === nation && isMilitary(unit)) units++
  return units
}

/**
 * The military units a nation has outside its cities: the ones its
 * government holds only so many of in peace. A unit standing in a city of
 * its nation is at peace, whatever it is: soldiers, a ship in port, an
 * aircraft at its base.
 */
export function afieldOf(game: GameState, nation: number): number {
  return unitIndex(game).afield.get(nation) ?? 0
}

/** The military units homed to a city that are outside its nation's cities. */
export function awayFrom(game: GameState, hex: number, nation: number): number {
  return unitIndex(game).away.get(placeKey(hex, nation)) ?? 0
}

/** The citizens one military unit outside its nation's cities makes unhappy in the city it is homed to: what the government says, and 1 fewer with the Assembly Hall. */
export function unhappyPerUnit(game: GameState, nation: number, hex: number): number {
  const rule = governmentOf(game, nation)
  return rule.afieldUnhappy > 0 ? Math.max(0, rule.afieldUnhappy - wonderSum(game, nation, hex, 'calmUnits')) : 0
}

/**
 * How many citizens of a city are born unhappy because of its nation's
 * military units outside its cities. In a republic and a democracy each unit
 * weighs on the city it is homed to; a chiefdom and a kingdom hold so many
 * in peace, and those beyond weigh on every city.
 */
function unrestIn(game: GameState, hex: number, holder: number): number {
  if (holder < 0) return 0
  const rule = governmentOf(game, holder)
  if (rule.afieldUnhappy > 0) return awayFrom(game, hex, holder) * unhappyPerUnit(game, holder, hex)
  return unrestOf(rule, afieldOf(game, holder))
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
  return { tax, science, buildings, net: tax - buildings }
}

/** The tax a nation's cities pay it each turn. */
export function incomeOf(ground: Ground, game: GameState, nation: number): number {
  return budgetOf(ground, game, nation).tax
}

/** What a nation pays out each turn: its buildings. Its units are paid for by their cities, in Production. */
export function costsOf(ground: Ground, game: GameState, nation: number): number {
  return budgetOf(ground, game, nation).buildings
}
