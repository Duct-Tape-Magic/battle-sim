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
import { MOST_ROUTES, ROUTE_DISTANCE, ROUTE_TRADE, WATERWORKS_LIMIT } from '../../data/economy.ts'
import { Soldier } from '../../data/soldiers.ts'
import { WONDERS } from '../../data/wonders.ts'
import { buy, buyPrice, canSendSettlers, disband, orderBar, orderCost } from '../city/build.ts'
import { complete, townsOf } from '../city/city.ts'
import type { Output } from '../city/city.ts'
import { groundSince, ownsCity, unitById } from '../game/game.ts'
import type { BuildOrder, GameState, Ground, Town } from '../game/game.ts'
import { siteWorth } from '../game/start.ts'
import { gridDistance } from '../hex/grid.ts'
import { forEachWithin } from '../hex/regions.ts'
import { canFound, hasRoom } from '../map/development.ts'
import { errandsOf, routeBar, runErrand } from '../units/errands.ts'
import { isWater, marchToward, routeTo, SPENT } from '../units/movement.ts'
import { autoSettle, foundBar, foundCity, landLeft } from '../units/settlers.ts'
import { isCaravan, isSettlers } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'
import { ferryFor, seaPorts } from '../ai/navy.ts'
import { roomAboard } from '../game/game.ts'
import { moveUnit } from '../units/movement.ts'
import { colonyPort, colonySite, sitesFor } from './colonies.ts'
import { cityGapOf } from './table.ts'
import type { BotTable } from './table.ts'

/** Settlers keep this far from an enemy unit they see. */
const SETTLERS_SHY = 2
/** What a site is worth as a city, for each point of `siteWorth`: about what the city makes a turn when it is young. */
const SITE_YIELD = 1 / 3
/** What Settlers that improve the land bring a turn, over the years they are at it. */
const IMPROVE_YIELD = 3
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
      // A city at the limit cannot grow at all: what its number says the room to grow is worth comes on top of the Food it has over.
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
export function bestSite(ground: Ground, game: GameState, nation: number, from: number, table: BotTable): number {
  let others: Set<number> | null = null
  const closed = (): Set<number> => (others ??= new Set(game.units.filter((unit) => unit.owner !== nation).map((unit) => unit.hex)))
  const walk = routeTo(ground, 'foot', from)
  const good = sitesFor(ground, table.cities.siteWorth, cityGapOf(table)).worth
  let best = -1
  let most = -Infinity
  forEachWithin(ground.neighbors, from, table.cities.siteReach, (hex) => {
    const worth = good[hex]
    // No place for a city, or not worth enough (no number); or worth no more than the best so far, which it then cannot beat
    // however near: the walk only takes from what a site is worth.
    if (!(worth > most) || closed().has(hex)) return
    const far = walk.at(hex)
    if (far === Infinity) return
    const score = worth - far / 4
    if (score > most) {
      most = score
      best = hex
    }
  })
  return best
}

/**
 * The place over the sea that Settlers standing on a hex would go for, or
 * -1: there is one, there is no place for a city they can walk to, and a
 * city there is worth more to the city bot than the land they could still
 * improve (`improve` says whether there is any).
 */
export function colonyFor(ground: Ground, game: GameState, nation: number, table: BotTable, from: number, improve: boolean): number {
  const site = colonySite(ground, game, nation, table)
  if (site < 0 || bestSite(ground, game, nation, from, table) >= 0) return -1
  const numbers = table.cities
  const gain = numbers.colonies * numbers.settle * siteWorth(ground, site) * SITE_YIELD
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

/** What the city bot would have a city build, or null with nothing worth building. */
export function civicOrder(ground: Ground, game: GameState, nation: number, town: Town, table: BotTable, needs: CivicNeeds): BuildOrder | null {
  const numbers = table.cities
  let best: BuildOrder | null = null
  let most = 0
  const weigh = (order: BuildOrder, gain: number): void => {
    if (gain <= 0 || orderBar(game, nation, town.hex, order) !== '') return
    const score = gain / orderCost(game, nation, order)
    if (score > most) {
      most = score
      best = order
    }
  }
  for (const building of BUILDINGS) {
    if (complete(town, building.id) || building.upkeep > needs.spare) continue
    weigh({ kind: 'building', building: building.id }, buildingGain(ground, town, building.id, table, needs) - building.upkeep * numbers.money)
  }
  if (needs.settlers && canSendSettlers(town)) {
    const site = bestSite(ground, game, nation, town.hex, table)
    // With no place they can walk to: a place over the sea, if the nation has a ship that carries or can build one; or the land to improve.
    const colony = site < 0 && ferryFor(game, nation) ? colonySite(ground, game, nation, table) : -1
    const overSea = colony >= 0 && colonyPort(ground, game, nation, town.hex, colony) >= 0 ? numbers.colonies * numbers.settle * siteWorth(ground, colony) * SITE_YIELD : 0
    const gain = site >= 0 ? numbers.settle * siteWorth(ground, site) * SITE_YIELD : Math.max(overSea, needs.improve ? numbers.improve * IMPROVE_YIELD : 0)
    weigh({ kind: 'unit', soldier: Soldier.Settlers, weapon: null }, gain)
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
    if ((game.treasury[nation] ?? 0) - one.price < table.military.warChest) break
    game = buy(game, nation, one.hex) ?? game
  }
  return game
}

/** The nearest hex Settlers can walk to on which a city can be founded, or -1: for a nation with no city yet. */
function firstSite(ground: Ground, game: GameState, unit: Unit, gap: number): number {
  const walk = routeTo(ground, 'foot', unit.hex)
  const closed = new Set(game.units.filter((other) => other.owner !== unit.owner).map((other) => other.hex))
  let best = -1
  forEachWithin(ground.neighbors, unit.hex, 8, (hex) => {
    if (closed.has(hex) || !canFound(ground.map, ground.development, hex) || !hasRoom(ground.map, ground.development, hex, gap) || walk.at(hex) === Infinity) return
    if (best < 0 || walk.at(hex) < walk.at(best)) best = hex
  })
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
    const move = marchToward(ground, game, unit, target)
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
  for (const id of game.units.filter((unit) => unit.owner === nation && isSettlers(unit)).map((unit) => unit.id)) {
    let unit = unitById(game, id)
    if (!unit || unit.job || unit.movesLeft < SPENT) continue
    if (isWater(ground, unit.hex)) {
      // Aboard a ship: they step off on the shore from which the place over the sea is nearest on foot, once the ship lies beside it.
      const colony = colonySite(ground, game, nation, table)
      if (colony < 0) continue
      const walk = routeTo(ground, 'foot', colony)
      let shore = -1
      for (let d = 0; d < 6; d++) {
        const beside = ground.neighbors[unit.hex * 6 + d]
        if (beside < 0 || isWater(ground, beside) || walk.at(beside) === Infinity) continue
        if (game.units.some((other) => other.hex === beside && other.owner !== nation)) continue
        if (shore < 0 || walk.at(beside) < walk.at(shore)) shore = beside
      }
      if (shore >= 0) stepTo(unit, shore)
      continue
    }
    // A nation with no city yet founds its capital where its Settlers stand, or on the nearest land that will take one.
    if ((game.cities[nation] ?? []).length === 0) {
      // Not beside another nation's city: it keeps its distance from every city, as it does with its own.
      const fits = (one: Unit): boolean => foundBar(ground, one) === '' && hasRoom(ground.map, ground.development, one.hex, gap)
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
    const site = bestSite(ground, game, nation, unit.hex, table)
    if (site >= 0 && !danger(site)) {
      if (unit.hex !== site) {
        march(unit, site)
        unit = unitById(game, id)
      }
      if (unit && unit.hex === site && unit.movesLeft >= SPENT && foundBar(ground, unit) === '') found(id)
      continue
    }
    // No place they can walk to: over the sea, if that is worth more than the land still to improve. They go to
    // the port nearest the place, and board a ship of their nation that lies beside them with room.
    const colony = site < 0 ? colonyFor(ground, game, nation, table, unit.hex, landToImprove(ground, game, nation)) : -1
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
    const worked = autoSettle(ground, game, id, game.cities[nation] ?? [], 0)
    if (worked !== game) {
      ground = groundSince(ground, game, worked)
      game = worked
      continue
    }
    // Nowhere to found a city and nothing to improve: they are let go, and their city has its Food back.
    if (site < 0 && !landToImprove(ground, game, nation)) game = disband(game, nation, id)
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
