/**
 * The city bot: what a nation's cities build with the Production the
 * military does not take, and what its Settlers and Caravans do (see
 * table.ts for the three bots).
 *
 * - **Orders.** For a city that is its to order, it weighs everything the
 *   city could build that is no military unit: each building by what it
 *   would bring the city a turn (more Food, Production, money or science,
 *   citizens put back to work), less its keep; Settlers, by the worth of
 *   the best place near to found a city, or by the land there is to
 *   improve; a Caravan, for a trade route; a wonder, in the one city that
 *   makes the most Production. Each is worth that for each point of
 *   Production it costs, and the city builds the one worth most. With
 *   nothing worth building, it has no order.
 * - **Money.** It may finish its orders with money only above what the
 *   military bot keeps for itself (`warChest`).
 * - **Settlers** found a city on the best site near them, or else improve
 *   the land of the nation's cities as the game's own auto Settlers do.
 *   With an enemy unit two hexes off they make for the nearest city.
 * - **Caravans** open a trade route with the nearest city of the nation
 *   that can take one.
 *
 * Its citizens work the land as the game places them (every city is on
 * auto).
 */

import { Building, BUILDINGS, EXCHANGE_PERCENT, FACTORY_PERCENT, GRANARY_PERCENT, HARBOR_FOOD, LIBRARY_PERCENT, MARKET_PERCENT, UNIVERSITY_PERCENT, WORKSHOP_PERCENT } from '../../data/buildings.ts'
import { FOOD_PER_CITIZEN, MOST_ROUTES, ROUTE_DISTANCE, ROUTE_TRADE, SETTLERS_FOOD, WATERWORKS_LIMIT } from '../../data/economy.ts'
import { Soldier } from '../../data/soldiers.ts'
import { WONDERS } from '../../data/wonders.ts'
import { buy, buyPrice, canSendSettlers, disband, orderBar, orderCost, orderName, wonderGranary } from '../city/build.ts'
import { centerYield, complete, outputOf, ruledYield, townsOf, yieldOf } from '../city/city.ts'
import { governmentOf } from '../city/government.ts'
import type { Output } from '../city/city.ts'
import { groundSince, holderOf, inPlay, ownsCity, Relation, relationOf, townAt, unitById } from '../game/game.ts'
import type { BuildOrder, GameState, Ground, Town } from '../game/game.ts'
import { gridDistance } from '../hex/grid.ts'
import { forEachWithin } from '../hex/regions.ts'
import { canFound, hasRoom } from '../map/development.ts'
import { errandsOf, routeBar, runErrand } from '../units/errands.ts'
import { isWater, marchToward, SPENT } from '../units/movement.ts'
import { autoBuild, autoSettle, foundBar, foundCity, landLeft } from '../units/settlers.ts'
import { FRESH, isCaravan, isSettlers } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'
import { ferryFor, seaPorts } from '../ai/navy.ts'
import { roomAboard } from '../game/game.ts'
import { moveUnit } from '../units/movement.ts'
import { colonyPort, colonySite, sitesFor } from './colonies.ts'
import { knownOf, knownRoute, knownWorth, nearestEdge, othersSeen, roomKnown } from './knows.ts'
import type { Known } from './knows.ts'
import { fuelDue } from './invasion.ts'
import { cityGapOf } from './table.ts'
import { aheadOf, mostUseful, newCity, play } from './civics.ts'
import type { Prospect } from './civics.ts'
import type { BotTable } from './table.ts'

/** Settlers keep this far from an enemy unit they see. */
const SETTLERS_SHY = 2
/** What a site is worth as a city, for each point of `siteWorth`: about what the city makes a turn when it is young. */
const SITE_YIELD = 1 / 3
/** What Settlers that improve the land bring a turn, over the years they are at it. */
const IMPROVE_YIELD = 3
/** In the look ahead, Settlers for the land bring all that the table reckons for them (`improve`) with this many hexes waiting for each, and less with fewer. */
const TILL_FULL = 6
/** Settlers kept on the land (`landPer`) walk this much further, in Movement, to a hex a citizen works than to one nobody works. */
const LAND_WORKED_FIRST = 8
/** The turns Settlers bound over the sea are reckoned to eat from their city before their city stands, in the look ahead. */
const SEA_TURNS = 20
/** A wonder is worth this for each of the nation's cities: every one works for all of them (decision 196). */
const WONDER_PER_CITY = 1

/** What the city bot thinks of a building, for the government bot to weigh the discovery that brings it: its number for what the building gives. */
export function buildingWorth(table: BotTable, building: number): number {
  const numbers = table.cities
  switch (building) {
    case Building.Barracks:
    case Building.Academy:
      return numbers.training
    case Building.Granary:
    case Building.Waterworks:
    case Building.Harbor:
      return numbers.food
    case Building.Temple:
    case Building.Theater:
    case Building.Stadium:
      return numbers.content
    case Building.MarketHall:
    case Building.Exchange:
    case Building.Courthouse:
      return numbers.money
    case Building.Library:
    case Building.University:
      return numbers.science
    case Building.Fortress:
      return numbers.walls
    case Building.Workshop:
    case Building.Factory:
      return numbers.production
    default:
      return 0
  }
}

/** What it thinks of a wonder. */
export function wonderWorth(table: BotTable): number {
  return table.cities.wonder
}

/** What the city bot needs to know of the nation to choose a city's order. */
export interface CivicNeeds {
  /** What the city comes to this turn. */
  readonly output: Output
  /** The money a turn the nation still has for the keep of new buildings, with its tax as high as it goes. */
  readonly spare: number
  /** May the nation have one more unit of Settlers? */
  readonly settlers: boolean
  /** Is there land of its cities that Settlers could still improve? */
  readonly improve: boolean
  /** Is this the city that builds its wonders? */
  readonly wonders: boolean
  /** How many cities it has. */
  readonly cities: number
  /** The share of its Production the nation gives its military now, in percent. */
  readonly share: number
  /** For a table that looks ahead: the hexes its citizens work that wait for Settlers, for each unit of its Settlers that is not at work and one more. */
  readonly waiting?: number
  /** For a table that keeps Settlers on the land (`landPer`): does it want one more for that? */
  readonly land?: boolean
  /** For a table that looks ahead: the Production a turn the nation's money stands for in each of its cities. */
  readonly bought?: number
  /** The places its Settlers are going to already, for a table that gives each its own (`claimsOf`). */
  readonly claimed?: readonly number[]
}

/** What a building would bring a city each turn, in the city bot's numbers. */
function buildingGain(ground: Ground, town: Town, building: number, table: BotTable, needs: CivicNeeds): number {
  const numbers = table.cities
  const { output } = needs
  const trade = (numbers.money + numbers.science) / 2
  switch (building) {
    case Building.Granary:
      return (numbers.food * Math.max(0, output.surplus) * GRANARY_PERCENT) / 100
    case Building.Waterworks:
      if (town.citizens < WATERWORKS_LIMIT - 1) return 0
      // The Food it has left over, and for a city at the limit its table's number for the room to grow.
      return numbers.food * Math.max(0, output.surplus) + (town.citizens >= WATERWORKS_LIMIT ? (numbers.waterworks ?? 0) : 0)
    case Building.Harbor: {
      let water = 0
      for (const hex of output.worked) if (isWater(ground, hex)) water++
      return numbers.food * water * HARBOR_FOOD
    }
    case Building.Temple:
    case Building.Theater:
    case Building.Stadium: {
      // The citizens it would put back to work: those kept off the land to keep order, and in disorder the unhappy.
      const idle = output.mood.entertainers + (output.mood.disorder ? output.mood.unhappy : 0)
      return numbers.content * Math.min(BUILDINGS[building].content, idle) * 2
    }
    case Building.MarketHall:
      return (numbers.money * (output.tax + output.luxury) * MARKET_PERCENT) / 100
    case Building.Exchange:
      return (numbers.money * (output.tax + output.luxury) * EXCHANGE_PERCENT) / 100
    case Building.Library:
      return (numbers.science * output.science * LIBRARY_PERCENT) / 100
    case Building.University:
      return (numbers.science * output.science * UNIVERSITY_PERCENT) / 100
    case Building.Workshop:
      return (numbers.production * output.production * WORKSHOP_PERCENT) / 100
    case Building.Factory:
      return (numbers.production * output.production * FACTORY_PERCENT) / 100
    case Building.Courthouse:
      return (numbers.production * output.corruption.production + trade * output.corruption.trade) / 2
    case Building.Fortress:
      return numbers.walls
    case Building.Barracks:
    case Building.Academy:
      // Units raised here fight a fifth better: worth that of the Production the city gives to units.
      return (numbers.training * output.production * needs.share) / 500
    default:
      return 0
  }
}

/**
 * The best place within reach of a hex to found a city, or -1: land a city
 * can stand on, good enough, with nobody else's unit on it, that can be
 * walked to. A better site is worth a longer walk.
 */
export function bestSite(ground: Ground, game: GameState, nation: number, from: number, table: BotTable, claimed: readonly number[] = [], reach = Infinity): number {
  // By what the nation knows (knows.ts): the land it has explored, the cities on it, the units it sees.
  const known = knownOf(ground, game, nation)
  let others: Set<number> | null = null
  const closed = (): Set<number> => (others ??= othersSeen(ground, game, nation))
  const walk = knownRoute(ground, 'foot', from, known)
  const gap = cityGapOf(table)
  // Every place worth enough as the land is. A nation that has not seen everything asks of each what it is worth by the land it has
  // seen, which is never more, and keeps its distance from the cities it knows of.
  // A table that guesses reckons the land it has not seen round a place as it reckons the land it has: nothing of how the land
  // really is goes into that, so every hex a city could stand on is asked about.
  const guess = !known.all && (table.cities.guessSites ?? 0) >= 0.5
  const good = sitesFor(ground, guess ? 0 : table.cities.siteWorth, known.all ? gap : 1).worth
  let best = -1
  let most = -Infinity
  // A nation at its first cities (`firstCities`) looks first for a place where a city could make Settlers at once.
  let strict = atFirstCities(game, nation, table)
  const make = table.cities.firstMake ?? FIRST_MAKE
  // Settlers short of Food look no further than they can get (`reach`).
  const look = (): void => forEachWithin(ground.neighbors, from, Math.min(table.cities.siteReach, reach), (hex) => {
    let worth = good[hex]
    if (guess) {
      if (worth !== worth) return
      worth = siteLooks(ground, known, hex, table)
      if (!(worth >= table.cities.siteWorth) || !(worth > most) || !roomKnown(ground, known, hex, gap)) return
    }
    // No place for a city, or not worth enough (no number); or worth no more than the best so far, which it then cannot beat
    // however near: the walk only takes from what a site is worth.
    if (!(worth > most)) return
    if (!known.all && !guess) {
      worth = knownWorth(ground, known, hex)
      if (!(worth >= table.cities.siteWorth) || !(worth > most) || !roomKnown(ground, known, hex, gap)) return
    }
    if (closed().has(hex)) return
    // A place another unit of its Settlers is going to, or one too near it for two cities, is taken.
    for (const taken of claimed) if (gridDistance(ground.map, taken, hex) < gap) return
    const far = walk.at(hex)
    if (far === Infinity) return
    const score = worth - far / 4
    if (score > most && (!strict || settlersYield(ground, game, nation, known, hex, make) >= 0)) {
      most = score
      best = hex
    }
  })
  look()
  if (strict && best < 0) {
    strict = false
    look()
  }
  return best
}

/** The Production a city of one citizen must make for a place to count as one where Settlers can be made at once, for a table that does not say (`firstMake`). */
const FIRST_MAKE = 2

/** Is the nation at its first cities (`firstCities`): fewer cities than its table says, and at war with nobody? */
export function atFirstCities(game: GameState, nation: number, table: BotTable): boolean {
  if ((game.cities[nation] ?? []).length >= Math.round(table.cities.firstCities ?? 0)) return false
  for (let other = 0; other < game.nations.length; other++) {
    if (other !== nation && inPlay(game, other) && relationOf(game, nation, other) === Relation.War) return false
  }
  return true
}

/**
 * Could a city founded on a hex make Settlers at once, by the land the nation has seen? A city of one citizen there, with its
 * citizen on one hex it has seen within reach, would have the Food Settlers eat to spare and make `make` Production: so it
 * grows to the second citizen Settlers ask for, saves for them meanwhile, and feeds them once they are made.
 */
export function raisesSettlers(ground: Ground, game: GameState, nation: number, known: Known, hex: number, make: number): boolean {
  return settlersYield(ground, game, nation, known, hex, make) >= 0
}

/**
 * How good a place is for a city that is to make Settlers, by the land seen and under the nation's government: with its one
 * citizen on the best hex for it, the Food it has to spare and the Production it makes beyond what such a city needs (the Food
 * Settlers eat, and `make` Production), the shorter of the two counting. 0 or more: Settlers can be made there at once.
 */
function settlersYield(ground: Ground, game: GameState, nation: number, known: Known, hex: number, make: number): number {
  const rule = governmentOf(game, nation)
  const center = ruledYield(centerYield(ground, hex), rule)
  let best = -Infinity
  forEachWithin(ground.neighbors, hex, 2, (other) => {
    if (other === hex || !(known.all || known.explored[other] === 1)) return
    const gives = ruledYield(yieldOf(ground, other), rule)
    const food = center.food + gives.food - FOOD_PER_CITIZEN - SETTLERS_FOOD
    const production = center.production + gives.production - make
    // Short of either, it is that far short; with both, the more it has of the two together the better.
    const score = food < 0 || production < 0 ? Math.min(food, 0) + Math.min(production, 0) : food + production
    if (score > best) best = score
  })
  return best
}

/**
 * What a city of a nation at its first cities does before anything else: makes Settlers, if it may send them, they have a place
 * and it can keep them on their way; saves what it makes for them, while it has one citizen and the Food to spare that Settlers
 * eat; or builds as any city does (`other`).
 */
export function firstCityPlan(ground: Ground, game: GameState, nation: number, town: Town, table: BotTable, needs: { readonly output: Output; readonly settlers: boolean; readonly claimed: readonly number[] }): 'settlers' | 'save' | 'other' {
  if (!needs.settlers) return 'other'
  const site = bestSite(ground, game, nation, town.hex, table, needs.claimed)
  if (site < 0) return 'other'
  if (!canSendSettlers(town)) return needs.output.surplus >= SETTLERS_FOOD ? 'save' : 'other'
  if (orderBar(game, nation, town.hex, { kind: 'unit', soldier: Soldier.Settlers, weapon: null }) !== '') return 'other'
  return feedsSettlers(ground, game, town, gridDistance(ground.map, town.hex, site), table.cities) ? 'settlers' : 'other'
}

/** How far first Settlers look for a place to make Settlers in, in hexes from where they stand. */
const FIRST_LOOK = 6

/**
 * Where the Settlers of a nation with no city yet go as they look for a place to make Settlers in: the nearest such place they
 * have seen and can walk to (the hex they stand on, if it is one); or else, while they still look (`looking`), the hex beside
 * them with most land not yet seen round it, so that they walk on; or else the place nearest to one for Settlers that they have
 * seen. -1 with nowhere to go.
 */
function settlersPlace(ground: Ground, game: GameState, unit: Unit, gap: number, make: number, looking: boolean): number {
  const known = knownOf(ground, game, unit.owner)
  const walk = knownRoute(ground, 'foot', unit.hex, known)
  const closed = othersSeen(ground, game, unit.owner)
  let best = -1
  // The next best: the place least short of what Settlers ask, a nearer one before a farther.
  let next = -1
  let least = -Infinity
  forEachWithin(ground.neighbors, unit.hex, FIRST_LOOK, (hex) => {
    if (!(known.all || known.explored[hex] === 1) || closed.has(hex) || !canFound(ground.map, ground.development, hex) || !roomFor(ground, known, hex, gap)) return
    const far = walk.at(hex)
    if (far === Infinity) return
    const gives = settlersYield(ground, game, unit.owner, known, hex, make)
    if (gives >= 0) {
      if (best < 0 || far < walk.at(best)) best = hex
    } else if (gives - far / 4 > least) {
      least = gives - far / 4
      next = hex
    }
  })
  if (best >= 0) return best
  if (!looking) return next
  let most = -Infinity
  for (let d = 0; d < 6; d++) {
    const beside = ground.neighbors[unit.hex * 6 + d]
    if (beside < 0 || isWater(ground, beside) || closed.has(beside) || walk.at(beside) === Infinity) continue
    const { all, seen } = seenRound(ground, known, beside)
    const score = (CAPITAL_LOOK * (all - seen)) / all + guessedWorth(ground, known, beside) / 100
    if (score > most) {
      most = score
      best = beside
    }
  }
  return best
}

/**
 * The place over the sea that Settlers standing on a hex would go for, or
 * -1: there is one, there is no place for a city they can walk to (or its
 * table colonizes early and the place is worth more than the one at home),
 * and a city there is worth more to the city bot than the land they could
 * still improve (`improve` says whether there is any).
 */
export function colonyFor(ground: Ground, game: GameState, nation: number, table: BotTable, from: number, improve: boolean): number {
  const site = colonySite(ground, game, nation, table)
  if (site < 0) return -1
  const numbers = table.cities
  const home = bestSite(ground, game, nation, from, table)
  // With a place at home: only a table that colonizes early goes, and only for a place worth more by its number than the one at home.
  const known = knownOf(ground, game, nation)
  if (home >= 0 && ((numbers.colonyEarly ?? 0) < 0.5 || numbers.colonies * knownWorth(ground, known, site) <= knownWorth(ground, known, home))) return -1
  const gain = numbers.colonies * numbers.settle * knownWorth(ground, known, site) * SITE_YIELD
  if (gain <= 0 || (improve && numbers.improve * IMPROVE_YIELD > gain)) return -1
  return site
}

/** The Settlers of a nation that wait for a ship: on land at no work, in or beside a port of theirs on open sea (this one, if one is named), and bound over the sea. */
export function colonistsWaiting(ground: Ground, game: GameState, nation: number, table: BotTable, port = -1): number {
  if (colonySite(ground, game, nation, table) < 0) return 0
  const ports = port >= 0 ? [port] : seaPorts(ground, game, nation)
  if (ports.length === 0) return 0
  const improve = landToImprove(ground, game, nation)
  let count = 0
  for (const unit of game.units) {
    if (unit.owner !== nation || !isSettlers(unit) || unit.job || isWater(ground, unit.hex)) continue
    if (!ports.some((hex) => gridDistance(ground.map, unit.hex, hex) <= 1)) continue
    if (colonyFor(ground, game, nation, table, unit.hex, improve) >= 0) count++
  }
  return count
}

/** Is there land of the nation's cities that Settlers could still improve? */
export function landToImprove(ground: Ground, game: GameState, nation: number): boolean {
  return (game.cities[nation] ?? []).some((hex) => landLeft(ground, game, nation, hex))
}

/**
 * The land a nation's Settlers should be at (`cities.landPer`): the hexes its citizens work now that Settlers could still improve
 * and none is at work on, and how many more Settlers its table would put to that, one for every `landPer` such hexes. The
 * hexes are those a player sees his citizens on in the city screen.
 */
export function landPlan(ground: Ground, game: GameState, nation: number, table: BotTable): { readonly hexes: number[]; readonly more: number; readonly atWork: number } {
  const per = table.cities.landPer ?? 0
  // Not before it has the cities its table asks for first (`landFrom`): until then every unit of Settlers is for a new city.
  if (per <= 0 || (game.cities[nation] ?? []).length < (table.cities.landFrom ?? 0)) return { hexes: [], more: 0, atWork: 0 }
  const { hexes, atWork } = landWaiting(ground, game, nation)
  return { hexes, more: Math.ceil(hexes.length / per), atWork }
}

/** The hexes a nation's citizens work now that Settlers could still improve and none is at work on, and its Settlers at work. */
export function landWaiting(ground: Ground, game: GameState, nation: number): { readonly hexes: number[]; readonly atWork: number } {
  const busy = new Set<number>()
  let atWork = 0
  for (const unit of game.units) {
    if (unit.owner !== nation || !isSettlers(unit) || !unit.job) continue
    busy.add(unit.hex)
    atWork++
  }
  const hexes: number[] = []
  for (const town of townsOf(game, nation)) {
    for (const hex of outputOf(ground, game, town).worked) {
      if (hex === town.hex || isWater(ground, hex) || busy.has(hex) || hexes.includes(hex)) continue
      if (autoBuild(ground, game, nation, hex) !== null) hexes.push(hex)
    }
  }
  return { hexes, atWork }
}

/** A city of the nation a Caravan from this one could open a trade route with, or -1. */
function routeFor(ground: Ground, game: GameState, nation: number, town: Town): number {
  if (town.routes.length >= MOST_ROUTES) return -1
  let best = -1
  let least = Infinity
  for (const other of townsOf(game, nation)) {
    if (other.hex === town.hex || other.routes.length >= MOST_ROUTES || town.routes.includes(other.hex)) continue
    const far = gridDistance(ground.map, town.hex, other.hex)
    if (far >= ROUTE_DISTANCE && far < least) {
      least = far
      best = other.hex
    }
  }
  return best
}

/** Is this one of the cities its table has make Settlers: large enough, with the Food left over and the Production it asks? A number a table does not ask for (0, or a table from before these) bars nothing. */
function makesSettlers(town: Town, output: Output, numbers: BotTable['cities']): boolean {
  const food = numbers.settlersFood ?? 0
  const production = numbers.settlersProduction ?? 0
  if (town.citizens < (numbers.settlersSize ?? 0)) return false
  if (food > 0 && output.surplus < food) return false
  return !(production > 0 && output.production < production)
}

/**
 * Could the city keep Settlers until they have walked `far` hexes and founded their city (-1: with no place to walk to, for good)?
 * Settlers are kept by the city that built them, and it gives a citizen for them, so the city is reckoned a citizen smaller
 * (placed as a city on auto places its citizens). Two things lose them (`startSide`):
 * - Production. A city that cannot pay for its units loses the newest, which is the Settlers it has just made: the smaller city
 *   must pay for the units it has and one more.
 * - Food. They eat from the city, and are lost the turn its store is empty and it makes less than is eaten: one turn's shortfall
 *   is reckoned for each hex of the walk, times the table's `feedSettlers`, against the store.
 * A table without the number (0) is told yes, as before 13 December 2026.
 */
export function feedsSettlers(ground: Ground, game: GameState, town: Town, far: number, numbers: BotTable['cities']): boolean {
  const care = numbers.feedSettlers ?? 0
  if (care < 0.5) return true
  if (town.citizens < 2) return false
  // The city as it would be the turn they are made: a citizen smaller and keeping them. With Settlers to feed a city on auto
  // moves citizens to the land that feeds, and then makes less: so it is asked with them there, not reckoned from what it makes now.
  const nation = holderOf(game, town.hex)
  const made: Unit = { ...FRESH, id: game.nextId, owner: nation, hex: town.hex, soldier: Soldier.Settlers, weapon: null, movesLeft: 0, home: town.hex, made: game.turn }
  const smaller = outputOf(ground, { ...game, units: [...game.units, made] }, { ...town, citizens: town.citizens - 1 })
  if (smaller.unpaid > 0) return false
  if (smaller.surplus >= 0) return true
  return far >= 0 && town.food + smaller.surplus * Math.ceil(far * care) >= 0
}

/** How many more turns the city that built these Settlers can feed them: without end while it makes the Food that is eaten. */
function foodTurns(ground: Ground, game: GameState, unit: Unit): number {
  const home = unit.home === undefined || unit.home === null ? null : townAt(game, unit.home)
  if (!home) return Infinity
  const surplus = outputOf(ground, game, home).surplus
  return surplus >= 0 ? Infinity : Math.floor(home.food / -surplus)
}

/** For tools/civil/peek.ts: told of everything a city weighs, when set. */
export const civicTrace: { on: ((hex: number, name: string, score: number, detail: string) => void) | null } = { on: null }

/** What the city bot would have a city build, or null with nothing worth building. */
export function civicOrder(ground: Ground, game: GameState, nation: number, town: Town, table: BotTable, needs: CivicNeeds): BuildOrder | null {
  const numbers = table.cities
  let best: BuildOrder | null = null
  let most = 0
  // A table that looks ahead (`civicPlan`, civics.ts): each thing is played forward in the city, and the one that brings most for
  // each turn the city is at it is built. `gain` is then what a thing brings a turn once it is there, beyond what the play shows.
  const turns = Math.round(numbers.civicPlan ?? 0)
  // (Science counts in the play for what its table says of it where it chooses its rates, `loveScience`, if it says.)
  const ahead = turns > 0 ? aheadOf(ground, game, town, { ...numbers, science: table.government.loveScience ?? numbers.science }, turns, false, needs.bought ?? 0) : null
  const alone = ahead ? play(ahead, { kind: 'none' }) : null
  const weigh = (order: BuildOrder, gain: number, prospect?: Prospect, late = 0, lump = 0): void => {
    if (orderBar(game, nation, town.hex, order) !== '') return
    let score: number
    if (ahead && alone) {
      const played = play(ahead, prospect ?? { kind: 'other', cost: orderCost(game, nation, order) })
      if (played.done < 0) return
      // What it brings a turn counts from the turn it is there (`late`: and the turns after that it still takes), to the end of the
      // turns looked at twice over. `lump` is what it brings over all those turns, and counts for the share of them that is left.
      const left = Math.max(0, 2 * turns - played.done - late)
      score = (played.total - alone.total + gain * left + (lump * left) / (2 * turns)) / played.done
      civicTrace.on?.(town.hex, orderName(order), score, `play ${(played.total - alone.total).toFixed(1)} gain ${(gain * left).toFixed(1)} lump ${((lump * left) / (2 * turns)).toFixed(1)} done ${played.done} ends ${played.citizens} (alone ${alone.citizens})`)
    } else {
      if (gain <= 0) return
      score = gain / orderCost(game, nation, order)
      civicTrace.on?.(town.hex, orderName(order), score, `gain ${gain.toFixed(2)} cost ${orderCost(game, nation, order)}`)
    }
    if (score > most) {
      most = score
      best = order
    }
  }
  for (const building of BUILDINGS) {
    if (complete(town, building.id) || building.upkeep > needs.spare) continue
    // A Granary adds nothing under a wonder that does its work in every city.
    if (building.id === Building.Granary && wonderGranary(game, town)) continue
    if (ahead) {
      // Walls and training are not in what a city makes: they count as they did. The rest is in the play, the keep too.
      const beside = building.id === Building.Fortress || building.id === Building.Barracks || building.id === Building.Academy
      const gain = beside ? buildingGain(ground, town, building.id, table, needs) - building.upkeep * numbers.money : 0
      if (beside && gain <= 0) continue
      // (A Fortress is built part by part: the play knows only whole buildings.)
      weigh({ kind: 'building', building: building.id }, gain, beside ? { kind: 'other', cost: building.cost } : { kind: 'building', building: building.id, cost: building.cost })
      continue
    }
    weigh({ kind: 'building', building: building.id }, buildingGain(ground, town, building.id, table, needs) - building.upkeep * numbers.money)
  }
  if (needs.settlers && canSendSettlers(town) && makesSettlers(town, needs.output, numbers)) {
    const site = bestSite(ground, game, nation, town.hex, table, needs.claimed ?? [])
    // With no place they can walk to: a place over the sea, if the nation has a ship that carries or can build one; or the land to improve.
    const early = (numbers.colonyEarly ?? 0) >= 0.5
    const colony = (site < 0 || early) && ferryFor(game, nation) ? colonySite(ground, game, nation, table) : -1
    const known = knownOf(ground, game, nation)
    const overSea = colony >= 0 && colonyPort(ground, game, nation, town.hex, colony) >= 0 ? numbers.colonies * numbers.settle * knownWorth(ground, known, colony) * SITE_YIELD : 0
    const tills = needs.land === true ? numbers.improve * IMPROVE_YIELD : 0
    const gain = site >= 0 ? Math.max(numbers.settle * siteLooks(ground, known, site, table) * SITE_YIELD, early ? overSea : 0, tills) : Math.max(overSea, needs.improve ? numbers.improve * IMPROVE_YIELD : 0)
    // Only Settlers the city can feed on their way: those it cannot are lost on the walk, and the citizen with them.
    const far = site >= 0 && !(early && overSea > numbers.settle * siteLooks(ground, known, site, table) * SITE_YIELD) ? gridDistance(ground.map, town.hex, site) : -1
    // In the play: a citizen goes with them, and they eat from the city until their city stands (a hex a turn), or for good on the land.
    const order: BuildOrder = { kind: 'unit', soldier: Soldier.Settlers, weapon: null }
    const away = site >= 0 ? gridDistance(ground.map, town.hex, site) + 1 : overSea > 0 ? SEA_TURNS : Infinity
    // A new city is reckoned as this one would be were it new (`newCity`), more or less as the place is better or worse than this one's.
    const founds = ahead !== null && (site >= 0 || overSea > 0)
    let lump = 0
    if (ahead && founds) {
      const here = Math.max(1, knownWorth(ground, known, town.hex))
      const there = site >= 0 ? siteLooks(ground, known, site, table) : numbers.colonies * knownWorth(ground, known, colony)
      lump = (numbers.civicSettle ?? 1) * newCity(ahead) * Math.max(0.5, Math.min(1.5, there / here))
    }
    // Settlers for the land, in the look ahead: they bring what the hexes they would improve bring, one after another, so by the
    // hexes its citizens work that wait for Settlers (`waiting`, for each unit of Settlers not yet at work and this one): with a few, little.
    const tilled = ahead && !founds ? (gain * Math.min(needs.waiting ?? 0, TILL_FULL)) / TILL_FULL : gain
    if (feedsSettlers(ground, game, town, far, numbers)) weigh(order, founds ? 0 : tilled, ahead ? { kind: 'settlers', cost: orderCost(game, nation, order), away } : undefined, away === Infinity ? 0 : away, lump)
  }
  if (numbers.routes > 0 && routeFor(ground, game, nation, town) >= 0 && !game.units.some((unit) => unit.owner === nation && isCaravan(unit) && unit.home === town.hex)) {
    weigh({ kind: 'unit', soldier: Soldier.Caravan, weapon: null }, numbers.routes * 2 * ROUTE_TRADE)
  }
  if (needs.wonders && numbers.wonder > 0) {
    for (const wonder of WONDERS) {
      weigh({ kind: 'wonder', wonder: wonder.id }, numbers.wonder * WONDER_PER_CITY * needs.cities)
    }
  }
  return best
}

/** The turns looked ahead for a spare building by a table that does not look ahead for the rest. */
const SPARE_TURNS = 50

/**
 * The building for a city that nothing is wanted in, for a table that always builds (`alwaysBuild`): the most useful of the
 * improvements it lacks that are not for war (`mostUseful`, civics.ts: what brings most against its keep at the size the
 * city is heading for, the cheaper of equals), of those whose keep is `spare` at most. Null with none.
 */
export function spareBuilding(ground: Ground, game: GameState, nation: number, town: Town, table: BotTable, spare: number): BuildOrder | null {
  const numbers = table.cities
  const open: number[] = []
  for (const building of BUILDINGS) {
    if (building.id === Building.Fortress || building.id === Building.Barracks || building.id === Building.Academy) continue
    if (building.upkeep > spare || (building.id === Building.Granary && wonderGranary(game, town))) continue
    if (orderBar(game, nation, town.hex, { kind: 'building', building: building.id }) === '') open.push(building.id)
  }
  if (open.length === 0) return null
  const ahead = aheadOf(ground, game, town, { ...numbers, science: table.government.loveScience ?? numbers.science }, Math.round(numbers.civicPlan ?? 0) || SPARE_TURNS)
  const best = mostUseful(ahead, play(ahead, { kind: 'none' }).citizens, open)
  return best < 0 ? null : { kind: 'building', building: best }
}

/** Is this an order of the city bot's: anything but a military unit? */
export function isCivic(order: BuildOrder | null): boolean {
  return order !== null && (order.kind !== 'unit' || order.weapon === null)
}

/** Finish the city bot's orders with money, the cheapest first, while that leaves the military's money alone. */
export function civicBuys(start: GameState, nation: number, table: BotTable): GameState {
  let game = start
  const wanted = townsOf(game, nation)
    .filter((town) => isCivic(town.build) && town.shields > 0)
    .map((town) => ({ hex: town.hex, price: buyPrice(game, nation, town) }))
    .filter((one): one is { hex: number; price: number } => one.price !== null)
    .sort((a, b) => a.price - b.price || a.hex - b.hex)
  for (const one of wanted) {
    if ((game.treasury[nation] ?? 0) - one.price < table.military.warChest + fuelDue(game, nation, table)) break
    game = buy(game, nation, one.hex) ?? game
  }
  return game
}

/**
 * The places the Settlers of a table that gives each its own are going to, the oldest unit choosing first, and after them the
 * places its cities that are building Settlers build them for. Nothing for a table that makes no claims.
 */
export function claimsOf(ground: Ground, game: GameState, nation: number, table: BotTable): number[] {
  const claimed: number[] = []
  if ((table.cities.claims ?? 0) < 0.5) return claimed
  for (const unit of game.units) {
    if (unit.owner !== nation || !isSettlers(unit) || unit.job || isWater(ground, unit.hex)) continue
    const site = bestSite(ground, game, nation, unit.hex, table, claimed)
    if (site >= 0) claimed.push(site)
  }
  for (const town of townsOf(game, nation)) {
    if (town.build?.kind !== 'unit' || town.build.soldier !== Soldier.Settlers || town.shields <= 0) continue
    const site = bestSite(ground, game, nation, town.hex, table, claimed)
    if (site >= 0) claimed.push(site)
  }
  return claimed
}

/** Is a hex far enough from every city the nation knows of? One that knows them all asks as before. */
function roomFor(ground: Ground, known: Known, hex: number, gap: number): boolean {
  return known.all ? hasRoom(ground.map, ground.development, hex, gap) : roomKnown(ground, known, hex, gap)
}

/** The nearest hex Settlers can walk to on which a city can be founded, or -1: for a nation with no city yet. */
function firstSite(ground: Ground, game: GameState, unit: Unit, gap: number): number {
  const known = knownOf(ground, game, unit.owner)
  const walk = knownRoute(ground, 'foot', unit.hex, known)
  const closed = othersSeen(ground, game, unit.owner)
  let best = -1
  forEachWithin(ground.neighbors, unit.hex, 8, (hex) => {
    if (closed.has(hex) || !canFound(ground.map, ground.development, hex) || !roomFor(ground, known, hex, gap) || walk.at(hex) === Infinity) return
    if (best < 0 || walk.at(hex) < walk.at(best)) best = hex
  })
  return best
}

/** A table that guesses reckons a place only when it has seen at least this share of the land within two hexes of it, in hundredths. */
const GUESS_SEEN = 50

/** What a place for a city looks worth to a nation by its table: by the land it has seen, and for a table that guesses with the rest taken to be as good. */
function siteLooks(ground: Ground, known: Known, hex: number, table: BotTable): number {
  if (known.all || (table.cities.guessSites ?? 0) < 0.5) return knownWorth(ground, known, hex)
  if (known.explored[hex] !== 1) return 0
  let kept = GUESSES.get(known.explored)
  if (!kept) {
    kept = new Float64Array(known.explored.length).fill(NaN)
    GUESSES.set(known.explored, kept)
  }
  const had = kept[hex]
  if (had === had) return had
  const { all, seen } = seenRound(ground, known, hex)
  const worth = seen * 100 >= all * GUESS_SEEN ? (knownWorth(ground, known, hex) * all) / seen : 0
  kept[hex] = worth
  return worth
}

/** What each place looks worth to a nation that guesses, by what it has explored: NaN where nobody has asked. */
const GUESSES = new WeakMap<Uint8Array, Float64Array>()

/** A place that looks worth this much is where its first Settlers found the city, without looking further. */
const CAPITAL_GOOD = 10
/** What land they have not seen round a hex is worth to first Settlers still looking, if they have seen none of it: they walk on toward new land. */
const CAPITAL_LOOK = 4

/** How much of the land within two hexes of a hex a nation has seen, and how much there is. */
function seenRound(ground: Ground, known: Known, hex: number): { all: number; seen: number } {
  let all = 0
  let seen = 0
  forEachWithin(ground.neighbors, hex, 2, (other) => {
    all++
    if (known.all || known.explored[other] === 1) seen++
  })
  return { all, seen }
}

/**
 * What a place looks worth for a city to a nation that has seen only some of the land round it: what the land it has seen there
 * is worth, with the land it has not seen taken to be as good. A player guesses the same from the edge of what they see.
 */
function guessedWorth(ground: Ground, known: Known, hex: number): number {
  const { all, seen } = seenRound(ground, known, hex)
  return seen > 0 ? (knownWorth(ground, known, hex) * all) / seen : 0
}

/**
 * The Food a city of one citizen founded on a hex would have to spare, by the land the nation has seen: what the hex gives under
 * a city and the best Food of a hex within its reach, less what a citizen eats. A first city with 2 to spare grows and sends out
 * Settlers; one with 1 takes twenty turns to its second citizen and can never feed Settlers (of 36 such nations in 48 games, 30
 * still had one city at turn 100, or none; 13 December 2026).
 */
function spareFood(ground: Ground, known: Known, hex: number): number {
  let best = 0
  forEachWithin(ground.neighbors, hex, 2, (other) => {
    if (other === hex || !(known.all || known.explored[other] === 1)) return
    best = Math.max(best, yieldOf(ground, other).food)
  })
  return centerYield(ground, hex).food + best - FOOD_PER_CITIZEN
}

/**
 * Where the Settlers of a nation with no city yet go this turn as they look for a first place: the hex they stand on, if a
 * city can be founded there and it looks good enough; or else the hex beside them that looks best, new land counting for
 * something, so that they walk on and never back. -1 with nowhere to step.
 */
function capitalSite(ground: Ground, game: GameState, unit: Unit, gap: number, food = 0): number {
  const known = knownOf(ground, game, unit.owner)
  const here = canFound(ground.map, ground.development, unit.hex) && roomFor(ground, known, unit.hex, gap)
  // A table that asks for Food (`capitalFood`) judges a place by that alone: what a city of one citizen would have to spare.
  const byFood = food >= 0.5
  if (here && (byFood ? spareFood(ground, known, unit.hex) >= food : guessedWorth(ground, known, unit.hex) >= CAPITAL_GOOD)) return unit.hex
  const walk = knownRoute(ground, 'foot', unit.hex, known)
  const closed = othersSeen(ground, game, unit.owner)
  let best = -1
  let most = -Infinity
  for (let d = 0; d < 6; d++) {
    const beside = ground.neighbors[unit.hex * 6 + d]
    if (beside < 0 || isWater(ground, beside) || closed.has(beside) || walk.at(beside) === Infinity) continue
    const { all, seen } = seenRound(ground, known, beside)
    const score = byFood ? spareFood(ground, known, beside) + (all - seen) / all : guessedWorth(ground, known, beside) + (CAPITAL_LOOK * (all - seen)) / all
    if (score > most) {
      most = score
      best = beside
    }
  }
  return best
}

/**
 * A turn for the nation's Settlers that are at no work. `foes` are the
 * enemy units it sees. Founding a city changes the land: the new ground
 * comes back.
 */
export function runSettlers(start: Ground, before: GameState, nation: number, table: BotTable, foes: readonly Unit[]): { game: GameState; ground: Ground } {
  let ground = start
  let game = before
  const danger = (hex: number): boolean => foes.some((foe) => gridDistance(ground.map, hex, foe.hex) <= SETTLERS_SHY)
  const march = (unit: Unit, target: number): void => {
    // By the land it knows: no way is planned over land it has not seen.
    const move = marchToward(ground, game, unit, target, knownRoute(ground, 'foot', target, knownOf(ground, game, nation)))
    if (move) {
      game = move.game
      ground = move.ground
    }
  }
  const found = (id: number): void => {
    const founded = foundCity(ground, game, id)
    if (founded) {
      game = founded.game
      ground = founded.ground
    }
  }
  const stepTo = (unit: Unit, hex: number): boolean => {
    const move = moveUnit(ground, game, unit.id, hex)
    if (!move || move.path.length < 2) return false
    game = move.game
    ground = move.ground
    return true
  }
  const gap = cityGapOf(table)
  // For a table that gives each unit of Settlers its own place: the places taken so far this turn, the oldest unit choosing first.
  const claims = (table.cities.claims ?? 0) >= 0.5
  const claimed: number[] = []
  // A table that keeps Settlers on the land (`landPer`): as many of those at no work as its plan asks go to the land its citizens
  // work, the nearest to such a hex first, whether or not there is a place for a city.
  const tillers = new Set<number>()
  const plan = landPlan(ground, game, nation, table)
  if (plan.more > 0) {
    const idle = game.units.filter((unit) => unit.owner === nation && isSettlers(unit) && !unit.job && !isWater(ground, unit.hex))
    const far = (unit: Unit): number => {
      let least = Infinity
      for (const hex of plan.hexes) least = Math.min(least, gridDistance(ground.map, unit.hex, hex))
      return least
    }
    for (const unit of [...idle].sort((a, b) => far(a) - far(b) || a.id - b.id).slice(0, plan.more)) tillers.add(unit.id)
  }
  for (const id of game.units.filter((unit) => unit.owner === nation && isSettlers(unit)).map((unit) => unit.id)) {
    let unit = unitById(game, id)
    if (!unit || unit.job || unit.movesLeft < SPENT) continue
    if (isWater(ground, unit.hex)) {
      // Aboard a ship: they step off on the shore from which the place over the sea is nearest on foot, once the ship lies beside it.
      const colony = colonySite(ground, game, nation, table)
      if (colony < 0) continue
      const walk = knownRoute(ground, 'foot', colony, knownOf(ground, game, nation))
      let shore = -1
      for (let d = 0; d < 6; d++) {
        const beside = ground.neighbors[unit.hex * 6 + d]
        if (beside < 0 || isWater(ground, beside) || walk.at(beside) === Infinity) continue
        if (othersSeen(ground, game, nation).has(beside)) continue
        if (shore < 0 || walk.at(beside) < walk.at(shore)) shore = beside
      }
      if (shore >= 0) stepTo(unit, shore)
      continue
    }
    // A nation with no city yet founds its capital where its Settlers stand, or on the nearest land that will take one.
    if ((game.cities[nation] ?? []).length === 0) {
      // Not beside another nation's city: it keeps its distance from every city, as it does with its own.
      const fits = (one: Unit): boolean => foundBar(ground, one) === '' && roomFor(ground, knownOf(ground, game, nation), one.hex, gap)
      // A table that looks for its first place: for the first turns of the game its Settlers walk on, a hex a turn, until they stand
      // on a place that looks good enough. When the turns are up they found where they stand.
      const turnsLeft = Math.round(table.cities.capitalWalk ?? 0) - game.turn
      // (A table with first cities, `firstCities`: toward a place where a city could make Settlers at once, and when its turns of
      // looking are up to the place nearest to that it has seen, for as many turns again at most.)
      const firsts = Math.round(table.cities.firstCities ?? 0) > 0
      if (turnsLeft > 0 || (firsts && turnsLeft > -Math.round(table.cities.capitalWalk ?? 0))) {
        const seek = (one: Unit): number => (firsts ? settlersPlace(ground, game, one, gap, table.cities.firstMake ?? FIRST_MAKE, turnsLeft > 0) : capitalSite(ground, game, one, gap, table.cities.capitalFood ?? 0))
        const place = seek(unit)
        if (place >= 0 && place !== unit.hex) {
          march(unit, place)
          const moved = unitById(game, id)
          // Come to a place that looks good: the city is founded this turn if the Settlers still can. If not, on they go next turn.
          if (moved && fits(moved) && seek(moved) === moved.hex) found(id)
          continue
        }
      }
      if (!fits(unit)) {
        const near = firstSite(ground, game, unit, gap)
        if (near >= 0) march(unit, near)
        unit = unitById(game, id)
      }
      if (unit && fits(unit)) found(id)
      continue
    }
    if (danger(unit.hex)) {
      let home = -1
      for (const city of game.cities[nation] ?? []) {
        if (home < 0 || gridDistance(ground.map, unit.hex, city) < gridDistance(ground.map, unit.hex, home)) home = city
      }
      if (home >= 0 && unit.hex !== home) march(unit, home)
      continue
    }
    // Land before cities: while fewer of its Settlers than its table asks are at work on the land, these go to the land.
    const landFirst = table.cities.landFirst ?? 0
    if (tillers.has(id) || (landFirst > 0 && game.units.filter((other) => other.owner === nation && isSettlers(other) && other.job).length < landFirst)) {
      const tilled = autoSettle(ground, game, id, game.cities[nation] ?? [], table.cities.workedFirst ?? (tillers.has(id) ? LAND_WORKED_FIRST : 0))
      if (tilled !== game) {
        ground = groundSince(ground, game, tilled)
        game = tilled
        continue
      }
    }
    let site = bestSite(ground, game, nation, unit.hex, table, claimed)
    // Settlers their city cannot feed all the way settle nearer: the best place they can still reach; and on their last turn of
    // Food, where they stand if a city may be founded there, for any city is worth more than the citizen lost with them.
    if ((table.cities.feedSettlers ?? 0) >= 0.5) {
      const turns = foodTurns(ground, game, unit)
      if (turns < Infinity && (site < 0 || gridDistance(ground.map, unit.hex, site) > turns)) {
        const near = bestSite(ground, game, nation, unit.hex, table, claimed, Math.max(0, turns))
        if (near >= 0) site = near
        else if (turns <= 0 && foundBar(ground, unit) === '' && roomFor(ground, knownOf(ground, game, nation), unit.hex, gap)) {
          found(id)
          continue
        }
      }
    }
    if (claims && site >= 0) claimed.push(site)
    // A table that colonizes early: over the sea, with a place at home, when that is worth more and there is a port to sail from.
    const early = site >= 0 && (table.cities.colonyEarly ?? 0) >= 0.5 ? colonyFor(ground, game, nation, table, unit.hex, landToImprove(ground, game, nation)) : -1
    const sailing = early >= 0 && colonyPort(ground, game, nation, unit.hex, early) >= 0
    if (site >= 0 && !danger(site) && !sailing) {
      if (unit.hex !== site) {
        march(unit, site)
        unit = unitById(game, id)
      }
      if (unit && unit.hex === site && unit.movesLeft >= SPENT && foundBar(ground, unit) === '') found(id)
      continue
    }
    // No place they can walk to: over the sea, if that is worth more than the land still to improve. They go to
    // the port nearest the place, and board a ship of their nation that lies beside them with room.
    const colony = site < 0 ? colonyFor(ground, game, nation, table, unit.hex, landToImprove(ground, game, nation)) : sailing ? early : -1
    if (colony >= 0) {
      let boarded = false
      for (let d = 0; d < 6 && !boarded; d++) {
        const beside = ground.neighbors[unit.hex * 6 + d]
        if (beside >= 0 && isWater(ground, beside) && roomAboard(game, nation, beside) > 0) boarded = stepTo(unit, beside)
      }
      if (boarded) continue
      const port = colonyPort(ground, game, nation, unit.hex, colony)
      if (port >= 0) {
        if (unit.hex !== port) march(unit, port)
        continue
      }
    }
    // A table that lets Settlers go when the land its citizens work is done (`landSpare`): with no place for a city and no such
    // hex left, they are let go, and their city has its Food and its Production back. Land nobody works waits.
    if ((table.cities.landSpare ?? 0) >= 0.5 && (table.cities.landPer ?? 0) > 0 && site < 0 && colony < 0 && plan.hexes.length === 0 && (game.cities[nation] ?? []).length >= (table.cities.landFrom ?? 0)) {
      game = disband(game, nation, id)
      continue
    }
    const worked = autoSettle(ground, game, id, game.cities[nation] ?? [], table.cities.workedFirst ?? 0)
    if (worked !== game) {
      ground = groundSince(ground, game, worked)
      game = worked
      continue
    }
    // Nowhere to found a city and nothing to improve. While there is land they can walk to on the edge of what the nation has seen,
    // they go and look for a place there, as a player's Settlers would.
    if (site < 0 && !landToImprove(ground, game, nation)) {
      const known = knownOf(ground, game, nation)
      const edge = nearestEdge(ground, known, knownRoute(ground, 'foot', unit.hex, known), false, unit.hex)
      if (edge >= 0) {
        march(unit, edge)
        continue
      }
      // Nothing left to see either: they are let go, and their city has its Food back.
      game = disband(game, nation, id)
    }
  }
  return { game, ground }
}

/** A turn for the nation's Caravans: each opens a trade route with the nearest city of the nation that can take one. */
export function runCaravans(land: Ground, start: GameState, nation: number): { game: GameState; ground: Ground } {
  let game = start
  let ground = land
  for (const id of game.units.filter((unit) => unit.owner === nation && isCaravan(unit)).map((unit) => unit.id)) {
    const unit = unitById(game, id)
    if (!unit || unit.movesLeft < SPENT || isWater(ground, unit.hex)) continue
    const open = (from: Unit): boolean => {
      const choice = errandsOf(ground, game, from).find((one) => one.errand === 'route' && one.bar === '' && ownsCity(game, nation, one.city))
      const done = choice ? runErrand(ground, game, id, 'route', choice.city) : null
      if (done) game = done
      return done !== null
    }
    if (open(unit)) continue
    let partner = -1
    let least = Infinity
    for (const city of game.cities[nation] ?? []) {
      if (routeBar(ground, game, unit, city) !== '') continue
      const far = gridDistance(ground.map, unit.hex, city)
      if (far < least) {
        least = far
        partner = city
      }
    }
    if (partner < 0) {
      game = disband(game, nation, id)
      continue
    }
    const move = marchToward(ground, game, unit, partner)
    if (!move) continue
    game = move.game
    ground = move.ground
    const arrived = unitById(game, id)
    if (arrived) open(arrived)
  }
  return { game, ground }
}
