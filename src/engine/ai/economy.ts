/**
 * How the computer spends its money and uses its Settlers.
 *
 * It plays by the player's rules, through the same actions:
 * - It never spends itself into a turn it cannot pay for: before anything
 *   that costs upkeep it checks that its tax would still cover its units.
 * - A city that is not calm gets a Courthouse, then a Theater, then a
 *   Stadium, as it can afford them.
 * - Its capital gets a Barracks, so that the units it buys there are Regulars.
 * - It keeps one unit of Settlers at work. They found a city if a good site
 *   is near; otherwise they improve the land of its cities.
 * - What is left goes on units, bought in turn: Infantry, Cavalry, Infantry,
 *   Gunners with field guns.
 */

import { Building, buildingDef } from '../../data/buildings.ts'
import { SITE_NEAR, SITE_ON } from '../../data/cities.ts'
import { UNIT_UPKEEP } from '../../data/economy.ts'
import { Soldier } from '../../data/soldiers.ts'
import { weaponByKey } from '../../data/weapons.ts'
import { autoBuild, autoSettle, foundBar, foundCity } from '../units/settlers.ts'
import { incomeOf, landOf, levelOf, moodOf, townsOf, upkeepOf } from '../city/city.ts'
import { buildingBar, buyBuilding, buyUnit, disband, unitBar } from '../city/market.ts'
import { unitById } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { gridDistance } from '../hex/grid.ts'
import { HexPathfinder } from '../hex/path.ts'
import { forEachWithin } from '../hex/regions.ts'
import { cityBar } from '../map/development.ts'
import { marchToward, SPENT, stepCost } from '../units/movement.ts'
import { isSettlers } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'

/** The units it buys, in turn. */
const SHOPPING: readonly (readonly [number, string])[] = [
  [Soldier.Infantry, 'musket'],
  [Soldier.Cavalry, 'sabre-and-lance'],
  [Soldier.Infantry, 'musket'],
  [Soldier.Gunners, 'field-gun'],
]
/** It buys no more than this many units in one turn. */
const MOST_BOUGHT = 3
/** The buildings that calm a city, cheapest first. */
const CALMING: readonly number[] = [Building.Courthouse, Building.Theater, Building.Stadium]
/** Settlers look for a place to found a city no further off than this. */
const SITE_REACH = 8
/** A site must be at least this good: the sum of the land on it and around it. */
const SITE_WORTH = 6

/** What the nation would have left each turn if it kept one more unit. */
function spare(game: GameState, nation: number): number {
  const due = game.orders.filter((order) => order.nation === nation).length * UNIT_UPKEEP
  return incomeOf(game, nation) - upkeepOf(game, nation) - due - UNIT_UPKEEP
}

/** Is there land of the nation's cities that Settlers could still improve? */
function landToImprove(ground: Ground, game: GameState, nation: number): boolean {
  return (game.cities[nation] ?? []).some((hex) => landOf(ground, hex).some((land) => autoBuild(ground, land) !== null))
}

/** How good a place a hex is for a city: the land it stands on and the land around it. */
function siteWorth(ground: Ground, hex: number): number {
  let worth = SITE_ON[ground.map.terrain[hex]]
  forEachWithin(ground.neighbors, hex, 2, (other, distance) => {
    if (distance > 0) worth += SITE_NEAR[ground.map.terrain[other]]
  })
  return worth
}

/**
 * The best place within reach of a hex to found a city, or -1: land a city
 * can stand on, far enough from every other city, with nobody else's unit
 * on it, that can be walked to. A better site is worth a longer walk.
 */
export function siteNear(ground: Ground, game: GameState, nation: number, from: number): number {
  const closed = new Set(game.units.filter((unit) => unit.owner !== nation).map((unit) => unit.hex))
  const cost = new HexPathfinder(ground.map, ground.neighbors).spread(
    from,
    (a, b, direction) => stepCost(ground, 'foot', a, b, direction),
    SITE_REACH * 2,
  )
  let best = -1
  let bestScore = -Infinity
  forEachWithin(ground.neighbors, from, SITE_REACH, (hex) => {
    if (cost[hex] === Infinity || closed.has(hex) || cityBar(ground.map, ground.development, hex) !== '') return
    const worth = siteWorth(ground, hex)
    if (worth < SITE_WORTH) return
    const score = worth - cost[hex] / 4
    if (score > bestScore) {
      bestScore = score
      best = hex
    }
  })
  return best
}

/** Spend the nation's money for this turn. */
export function runEconomy(ground: Ground, start: GameState, nation: number): GameState {
  let game = start
  const afford = (price: number): boolean => (game.treasury[nation] ?? 0) >= price
  const home = game.home[nation]

  // Calm the cities that are not calm.
  for (const town of townsOf(game, nation)) {
    if (moodOf(game, town) === 'calm') continue
    const building = CALMING.find((one) => buildingBar(game, nation, town.hex, one) === '')
    if (building !== undefined) game = buyBuilding(game, nation, town.hex, building) ?? game
  }

  // Regulars from the capital, once there is money to spare for them.
  const capital = townsOf(game, nation).find((town) => town.hex === home)
  if (
    capital &&
    levelOf(capital, Building.Barracks) === 0 &&
    spare(game, nation) >= 0 &&
    afford(buildingDef(Building.Barracks).price + 70)
  ) {
    game = buyBuilding(game, nation, home, Building.Barracks) ?? game
  }

  // One unit of Settlers at a time, from the biggest city that can spare a citizen.
  const hasSettlers =
    game.units.some((unit) => unit.owner === nation && isSettlers(unit)) ||
    game.orders.some((order) => order.nation === nation && order.weapon === null)
  if (!hasSettlers && spare(game, nation) >= 0) {
    const source = townsOf(game, nation)
      .filter((town) => town.citizens >= 3 && unitBar(game, nation, town.hex, Soldier.Settlers, null) === '')
      .sort((a, b) => b.citizens - a.citizens || a.hex - b.hex)[0]
    if (source && (landToImprove(ground, game, nation) || siteNear(ground, game, nation, source.hex) >= 0)) {
      game = buyUnit(game, nation, source.hex, Soldier.Settlers, null) ?? game
    }
  }

  // Units, while they can be paid for and kept.
  for (let bought = 0; bought < MOST_BOUGHT && spare(game, nation) >= 0; bought++) {
    const count =
      game.units.filter((unit) => unit.owner === nation && !isSettlers(unit)).length +
      game.orders.filter((order) => order.nation === nation && order.weapon !== null).length
    const [soldier, weaponKey] = SHOPPING[count % SHOPPING.length]
    const weapon = weaponByKey(weaponKey).id
    // The capital first, for its Barracks; then the biggest city with room.
    const where = townsOf(game, nation)
      .sort((a, b) => Number(b.hex === home) - Number(a.hex === home) || b.citizens - a.citizens || a.hex - b.hex)
      .find((town) => unitBar(game, nation, town.hex, soldier, weapon) === '')
    if (!where) break
    game = buyUnit(game, nation, where.hex, soldier, weapon) ?? game
  }
  return game
}

/**
 * A turn for the nation's Settlers that are at no work. They found a city
 * on a good site if one is near; otherwise they improve the land of the
 * nation's cities; and with nothing left to do they are disbanded, to save
 * their upkeep. Founding a city changes the land: the new ground comes back.
 */
export function runSettlers(start: Ground, before: GameState, nation: number): { game: GameState; ground: Ground } {
  let ground = start
  let game = before
  const ids = game.units.filter((unit) => unit.owner === nation && isSettlers(unit)).map((unit) => unit.id)
  for (const id of ids) {
    let unit: Unit | null = unitById(game, id)
    if (!unit || unit.job || unit.movesLeft < SPENT) continue
    const site = siteNear(ground, game, nation, unit.hex)
    if (site >= 0) {
      if (unit.hex !== site) {
        const move = marchToward(ground, game, unit, site)
        if (move) game = move.game
        unit = unitById(game, id)
      }
      if (unit && unit.hex === site && foundBar(ground, unit) === '') {
        const founded = foundCity(ground, game, id)
        if (founded) {
          game = founded.game
          ground = founded.ground
        }
      }
      continue
    }
    const worked = autoSettle(ground, game, id, game.cities[nation] ?? [])
    if (worked !== game) {
      game = worked
      continue
    }
    // Nowhere to found a city and nothing to improve.
    if (!landToImprove(ground, game, nation) || nearestCity(ground, game, nation, unit.hex) > SITE_REACH * 2) {
      game = disband(game, nation, id)
    }
  }
  return { game, ground }
}

/** How far a hex is from the nearest city its nation holds. */
function nearestCity(ground: Ground, game: GameState, nation: number, hex: number): number {
  let nearest = Infinity
  for (const city of game.cities[nation] ?? []) nearest = Math.min(nearest, gridDistance(ground.map, hex, city))
  return nearest
}
