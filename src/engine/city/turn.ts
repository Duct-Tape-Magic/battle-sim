/**
 * The start of a nation's turn (PLAN.md, sections 0.3 and 3.1).
 *
 * 0. A revolution moves on a turn, and at its end the new government begins.
 * 1. Cities: citizens bring in Food and eat, and so do the Settlers the
 *    city built. What is left over is stored, and a full store makes a new
 *    citizen. A city short of Food empties its store and then loses its
 *    newest Settlers, and with none to lose a citizen. Production goes into what the city is
 *    building, and a full order is done: a unit musters, a building or a
 *    wonder stands. A wonder is built once in the world: when it stands,
 *    every other city working on it is left without an order.
 * 2. Money: the tax of the cities comes in; buildings and units are paid.
 *    A nation that cannot pay has an empty treasury and loses something it
 *    pays for: its newest unit deserts, if it has more units than its
 *    cities keep for nothing; if not, the building that costs most to keep
 *    falls into ruin.
 * 3. Science: what the cities made goes toward the next discovery.
 * 4. Settlers carry on with their work, and what they finish changes the land.
 * 5. Settlers on auto go about their business. With nothing left to improve
 *    at their city, or the city lost, they move on to the nearest other
 *    city with land left, and come off auto when there is none.
 * 6. Training: the units of the type the nation trains have trained a turn
 *    more, and rise a level after ten (see units/training.ts).
 */

import { Building, BUILDINGS, GRANARY_PERCENT } from '../../data/buildings.ts'
import { FOUNDING_CITIZENS, SETTLERS_FOOD } from '../../data/economy.ts'
import { Soldier } from '../../data/soldiers.ts'
import { drillOf, runDrill } from '../units/training.ts'
import { groundSince, ownsCity } from '../game/game.ts'
import type { BuildOrder, GameState, Ground, Town } from '../game/game.ts'
import { openDiscoveries, runScience, scienceOf } from '../science/science.ts'
import { adrift } from '../units/battle.ts'
import { autoSettle, landLeft, nextAutoCity, workOn } from '../units/settlers.ts'
import { FRESH, isMilitary, isSettlers, numbersOf } from '../units/unit.ts'
import type { Build, Unit } from '../units/unit.ts'
import { canSendSettlers, orderCost, trainingAt } from './build.ts'
import { canGrow, complete, growthNeed, has, inDisorder, outputOf, partsBuilt, townsOf, upkeepOf } from './city.ts'
import { runRevolution } from './government.ts'
import { newAsks } from './asks.ts'
import type { Need } from './asks.ts'
import { wonderCity, wonderSum } from './wonders.ts'

/** Something that happened at the start of a turn, for the screen to tell the player. */
export type TurnEvent =
  | { readonly kind: 'deserted'; readonly unit: Unit }
  /** Settlers lost: the city that built them had no Food left for them. */
  | { readonly kind: 'hungry'; readonly unit: Unit; readonly hex: number }
  /** A building the nation could not pay for is lost. */
  | { readonly kind: 'ruined'; readonly hex: number; readonly building: number }
  | { readonly kind: 'starved'; readonly hex: number; readonly citizens: number }
  | { readonly kind: 'grew'; readonly hex: number; readonly citizens: number }
  /** A city has fallen into disorder, or come back to order. */
  | { readonly kind: 'disorder'; readonly hex: number; readonly on: boolean }
  /** A city has finished what it was building. `unit` is the unit, for a unit. */
  | { readonly kind: 'completed'; readonly hex: number; readonly order: BuildOrder; readonly unit: Unit | null }
  /** The revolution is over: a new government begins. */
  | { readonly kind: 'government'; readonly government: number }
  /** A city has nothing to build and waits for an order. */
  | { readonly kind: 'waiting'; readonly hex: number }
  /** A city asks for a building it needs, for the first time. */
  | { readonly kind: 'asks'; readonly hex: number; readonly building: number; readonly why: Need }
  | { readonly kind: 'built'; readonly unit: Unit; readonly build: Build }
  /** Settlers on auto have improved all they can at their city, and wait for orders. */
  | { readonly kind: 'idle'; readonly unit: Unit; readonly hex: number }
  | { readonly kind: 'discovered'; readonly key: string }
  /** The nation works toward no discovery: it has one to choose. */
  | { readonly kind: 'choose' }
  /** So many units of the type the nation trains rose a level this turn. */
  | { readonly kind: 'trained'; readonly soldier: number; readonly units: number }

export interface SideStart {
  readonly game: GameState
  /** The land as it stands now: Settlers may have changed it. */
  readonly ground: Ground
  readonly events: readonly TurnEvent[]
  /** Tax that came in, and what went out: buildings and units. */
  readonly income: number
  readonly upkeep: number
  /** Science the cities made. */
  readonly science: number
}

/** A city after a turn of eating and storing. */
function fed(town: Town, surplus: number, granary: boolean): { town: Town; event: 'grew' | 'starved' | null } {
  const food = town.food + surplus
  if (food < 0) {
    // The store is empty and there is still not enough: a citizen is lost, though never the last.
    if (town.citizens <= FOUNDING_CITIZENS) return { town: { ...town, food: 0 }, event: null }
    return { town: { ...town, food: 0, citizens: town.citizens - 1 }, event: 'starved' }
  }
  const need = growthNeed(town)
  if (food < need) return { town: { ...town, food }, event: null }
  // A full store with no room to grow stays full.
  if (!canGrow(town)) return { town: { ...town, food: need }, event: null }
  const grown = { ...town, citizens: town.citizens + 1 }
  // A Granary keeps half of what the bigger city will need.
  const kept = granary ? Math.floor((growthNeed(grown) * GRANARY_PERCENT) / 100) : 0
  return { town: { ...grown, food: kept }, event: 'grew' }
}

/** The building a nation pays most to keep, among those no other building of its city needs. Null with nothing to pay for. */
function costliest(game: GameState, nation: number): { hex: number; building: number } | null {
  let best: { hex: number; building: number } | null = null
  let most = 0
  for (const town of townsOf(game, nation)) {
    for (const building of BUILDINGS) {
      if (!has(town, building.id) || building.upkeep < most || building.upkeep <= 0) continue
      if (BUILDINGS.some((other) => other.needs === building.id && has(town, other.id))) continue
      most = building.upkeep
      best = { hex: town.hex, building: building.id }
    }
  }
  return best
}

/** Run the start of a nation's turn. */
export function startSide(start: Ground, before: GameState, nation: number): SideStart {
  let ground = start
  let game = before
  const events: TurnEvent[] = []
  const turned = runRevolution(game, nation)
  game = turned.game
  if (turned.began !== null) events.push({ kind: 'government', government: turned.began })
  const troubled = new Map(townsOf(game, nation).map((town) => [town.hex, inDisorder(ground, game, town)]))

  // 1. Cities. What each makes is reckoned on the game as the turn found it.
  let income = 0
  let science = 0
  let upkeep = upkeepOf(game, nation)
  const outputs = new Map(townsOf(game, nation).map((town) => [town.hex, outputOf(ground, game, town)]))
  for (const [hex, output] of outputs) {
    const was = game.towns.find((town) => town.hex === hex)
    if (!was) continue
    income += output.tax
    science += output.science
    upkeep += output.upkeep
    const granary = has(was, Building.Granary) || wonderSum(game, nation, hex, 'granary') > 0
    // Settlers eat from the city that built them. When its store runs out they are lost, before any citizen starves.
    let surplus = output.surplus
    while (was.food + surplus < 0) {
      const fedHere = game.units.filter((unit) => unit.home === hex && unit.owner === nation && isSettlers(unit))
      const hungry = fedHere[fedHere.length - 1]
      if (!hungry) break
      game = { ...game, units: game.units.filter((unit) => unit.id !== hungry.id) }
      events.push({ kind: 'hungry', unit: hungry, hex })
      surplus += SETTLERS_FOOD
    }
    const result = fed(was, surplus, granary)
    if (result.event) events.push({ kind: result.event, hex, citizens: result.town.citizens })
    let town: Town = {
      ...result.town,
      shields: result.town.shields + output.production,
      stirred: Math.max(0, (result.town.stirred ?? 0) - 1),
    }
    // A citizen lost may have been one who worked the land.
    if (!town.auto && town.worked.length > town.citizens) town = { ...town, worked: town.worked.slice(0, town.citizens) }
    const order = town.build
    if (order === null) {
      if (nation === game.player) events.push({ kind: 'waiting', hex })
    } else {
      // Whatever a city makes empties its store: what was over is gone, so one big store never pays for unit after unit.
      const cost = orderCost(game, nation, order)
      if (town.shields >= cost) {
        if (order.kind === 'building') {
          if (!complete(town, order.building)) {
            // One more part of it: the only part, but for a Fortress.
            const buildings = town.buildings.map((had, id) => (id === order.building ? partsBuilt(town, id) + 1 : had))
            town = { ...town, buildings, shields: 0 }
            events.push({ kind: 'completed', hex, order, unit: null })
          }
          town = { ...town, build: null }
        } else if (order.kind === 'wonder') {
          if (wonderCity(game, order.wonder) < 0) {
            town = { ...town, shields: 0 }
            // Every other city working on it stops. What it had stored stays for its next order.
            game = {
              ...game,
              wonders: game.wonders.map((at, id) => (id === order.wonder ? hex : at)),
              towns: game.towns.map((other) =>
                other.hex !== hex && other.build?.kind === 'wonder' && other.build.wonder === order.wonder ? { ...other, build: null } : other,
              ),
            }
            events.push({ kind: 'completed', hex, order, unit: null })
          }
          town = { ...town, build: null }
        } else {
          const settlers = order.soldier === Soldier.Settlers
          // Settlers wait for a citizen to take with them.
          if (!settlers || canSendSettlers(town)) {
            const made: Unit = {
              ...FRESH,
              id: game.nextId,
              owner: nation,
              hex,
              soldier: order.soldier as Unit['soldier'],
              weapon: order.weapon,
              training: trainingAt(game, town),
              movesLeft: 0,
              home: hex,
            }
            const unit = { ...made, movesLeft: numbersOf(made).movement }
            game = { ...game, units: [...game.units, unit], nextId: game.nextId + 1 }
            town = { ...town, shields: 0, citizens: town.citizens - (settlers ? 1 : 0) }
            events.push({ kind: 'completed', hex, order, unit })
          }
        }
      }
    }
    game = { ...game, towns: game.towns.map((other) => (other.hex === hex ? town : other)) }
  }

  // 2. Money.
  let money = (game.treasury[nation] ?? 0) + income - upkeep
  if (money < 0) {
    money = 0
    // Only a unit the nation pays for deserts: a military unit, and only while it has more than it keeps for nothing.
    const mine = game.units.filter((unit) => unit.owner === nation && isMilitary(unit))
    const deserter = mine[mine.length - 1]
    if (deserter && upkeepOf(game, nation) > 0) {
      game = { ...game, units: game.units.filter((unit) => unit.id !== deserter.id) }
      events.push({ kind: 'deserted', unit: deserter })
    } else {
      const ruin = costliest(game, nation)
      if (ruin) {
        game = {
          ...game,
          towns: game.towns.map((town) =>
            // A Fortress falls a part at a time.
            town.hex === ruin.hex ? { ...town, buildings: town.buildings.map((had, id) => (id === ruin.building ? Math.max(0, had - 1) : had)) } : town,
          ),
        }
        events.push({ kind: 'ruined', hex: ruin.hex, building: ruin.building })
      }
    }
  }
  game = { ...game, treasury: game.treasury.map((had, owner) => (owner === nation ? money : had)) }
  // Land units left on the water with no ship under them (their ship deserted, or was disbanded) are lost.
  const lost = adrift(ground, game.units, new Set())
  if (lost.length > 0) game = { ...game, units: game.units.filter((unit) => !lost.includes(unit)) }

  // 3. Science.
  const studied = runScience(game, nation, science)
  game = studied.game
  if (studied.discovered !== null) events.push({ kind: 'discovered', key: studied.discovered })
  if (scienceOf(game, nation).researching === null && (game.cities[nation]?.length ?? 0) > 0 && openDiscoveries(game, nation).length > 0) {
    events.push({ kind: 'choose' })
  }

  // 4. Settlers at work.
  const worked = workOn(ground, game, nation)
  game = worked.game
  ground = worked.ground
  for (const done of worked.finished) events.push({ kind: 'built', unit: done.unit, build: done.build })

  // 5. Settlers on auto.
  for (const unit of game.units) {
    if (unit.owner !== nation || !isSettlers(unit) || unit.tends < 0) continue
    const city = unit.tends
    const done = !ownsCity(game, nation, city) || (!unit.job && !landLeft(ground, game, nation, city))
    if (!done) {
      const walked = autoSettle(ground, game, unit.id)
      ground = groundSince(ground, game, walked)
      game = walked
      continue
    }
    // That city is done, or lost: they move on to the nearest other city with land left, and come off auto only when there is none.
    const next = nextAutoCity(ground, game, unit)
    game = { ...game, units: game.units.map((other) => (other.id === unit.id ? { ...other, tends: next } : other)) }
    if (next >= 0) {
      const walked = autoSettle(ground, game, unit.id)
      ground = groundSince(ground, game, walked)
      game = walked
    } else if (ownsCity(game, nation, city)) events.push({ kind: 'idle', unit, hex: city })
  }

  // 6. Training.
  const drill = runDrill(game, nation)
  game = drill.game
  if (drill.promoted.length > 0) events.push({ kind: 'trained', soldier: drillOf(game, nation), units: drill.promoted.length })

  for (const town of townsOf(game, nation)) {
    const on = inDisorder(ground, game, town)
    if (troubled.has(town.hex) && troubled.get(town.hex) !== on) events.push({ kind: 'disorder', hex: town.hex, on })
  }
  // 7. The player's cities ask for what they need.
  if (nation === game.player) {
    const asking = newAsks(ground, game, nation)
    game = asking.game
    for (const { hex, ask } of asking.asks) events.push({ kind: 'asks', hex, building: ask.building, why: ask.why })
  }
  return { game, ground, events, income, upkeep, science }
}
