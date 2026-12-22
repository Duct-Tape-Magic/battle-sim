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
 * 7. Now and then a natural disaster strikes one of the cities (see disasters.ts).
 */

import { Building, BUILDINGS, GRANARY_PERCENT } from '../../data/buildings.ts'
import { FOUNDING_CITIZENS, SETTLERS_FOOD } from '../../data/economy.ts'
import { Soldier } from '../../data/soldiers.ts'
import { wonderDef } from '../../data/wonders.ts'
import { drillOf, runDrill } from '../units/training.ts'
import { groundSince, holderOf, ownsCity, refuelSide, withTown } from '../game/game.ts'
import type { BuildOrder, GameState, Ground, Town } from '../game/game.ts'
import { countScience } from '../game/power.ts'
import { openDiscoveries, rivalKnows, runScience, scienceOf } from '../science/science.ts'
import { adrift } from '../units/battle.ts'
import { autoSettle, landLeft, nextAutoCity, workOn } from '../units/settlers.ts'
import { FRESH, isSettlers, numbersOf } from '../units/unit.ts'
import type { Build, Unit } from '../units/unit.ts'
import { canSendSettlers, claimLand, orderCost, trainingAt } from './build.ts'
import { autoBuilds, improvementFor } from './governor.ts'
import { canGrow, complete, growthNeed, has, inDisorder, outputOf, partsBuilt, supportedBy, townsOf } from './city.ts'
import { runDisaster } from './disasters.ts'
import type { DisasterEvent } from './disasters.ts'
import { runRevolution } from './government.ts'
import { runRevolts } from './revolt.ts'
import type { RevoltEvent } from './revolt.ts'
import { newAsks } from './asks.ts'
import type { Need } from './asks.ts'
import { wonderCity, wonderSum } from './wonders.ts'
import { exploreCities } from '../game/sight.ts'

/** Something that happened at the start of a turn, for the screen to tell the player. */
export type TurnEvent =
  /** A unit lost: the city that built it had too little Production to pay for it. */
  | { readonly kind: 'unpaid'; readonly unit: Unit; readonly hex: number }
  /** Settlers lost: the city that built them had no Food left for them. */
  | { readonly kind: 'hungry'; readonly unit: Unit; readonly hex: number }
  /** A unit lost: the city that built it and paid for it, at `hex`, is no longer the nation's. */
  | { readonly kind: 'homeless'; readonly unit: Unit; readonly hex: number }
  /** A building the nation could not pay for is lost. */
  | { readonly kind: 'ruined'; readonly hex: number; readonly building: number }
  /** A natural disaster has struck a city, or a building of it has kept one out. */
  | DisasterEvent
  | { readonly kind: 'starved'; readonly hex: number; readonly citizens: number }
  | { readonly kind: 'grew'; readonly hex: number; readonly citizens: number }
  /** A city that celebrates We Love the President's Day grew by a citizen without a full store. */
  | { readonly kind: 'celebrated'; readonly hex: number; readonly citizens: number }
  /** A city has fallen into disorder, or come back to order. */
  | { readonly kind: 'disorder'; readonly hex: number; readonly on: boolean }
  /** A city has been in disorder so many turns in a row; or it has gone over to a nation its own is at war with. */
  | RevoltEvent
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
  /** So many aircraft and vehicles that waited at a base with attacks made were given some or all of them back, for so much money. */
  | { readonly kind: 'refuelled'; readonly units: number; readonly vehicles: number; readonly paid: number }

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

/**
 * A city after a turn of eating and storing. A city that celebrates We Love
 * the President's Day and has Food to spare grows by a citizen whatever its
 * store holds, and keeps what it has stored.
 */
function fed(town: Town, surplus: number, granary: boolean, celebrating: boolean): { town: Town; event: 'grew' | 'celebrated' | 'starved' | null } {
  const food = town.food + surplus
  if (food < 0) {
    // The store is empty and there is still not enough: a citizen is lost, though never the last.
    if (town.citizens <= FOUNDING_CITIZENS) return { town: { ...town, food: 0 }, event: null }
    return { town: { ...town, food: 0, citizens: town.citizens - 1 }, event: 'starved' }
  }
  const need = growthNeed(town)
  if (food < need) {
    if (celebrating && surplus > 0 && canGrow(town)) return { town: { ...town, citizens: town.citizens + 1, food }, event: 'celebrated' }
    return { town: { ...town, food }, event: null }
  }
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
  // Its cities look about them: this is where a game saved before cities could see finds the land round them.
  let game = exploreCities(start, before, nation)
  // Its cities on auto take the land in their reach that they would work and no other city is working.
  for (const town of townsOf(game, nation)) {
    if (!town.auto) continue
    const claimed = claimLand(ground, game, town.hex)
    if (claimed === game) continue
    ground = groundSince(ground, game, claimed)
    game = claimed
  }
  const events: TurnEvent[] = []
  const turned = runRevolution(game, nation)
  game = turned.game
  if (turned.began !== null) events.push({ kind: 'government', government: turned.began })
  // A unit is paid for by the city that built it, and Settlers eat from it. Once it is taken or razed, nothing keeps them: they are lost.
  const homeless = game.units.filter((unit) => unit.owner === nation && unit.home >= 0 && holderOf(game, unit.home) !== nation)
  if (homeless.length > 0) {
    game = { ...game, units: game.units.filter((unit) => !homeless.includes(unit)) }
    for (const unit of homeless) events.push({ kind: 'homeless', unit, hex: unit.home })
  }
  // A city found in disorder for the third turn in a row goes over to a nation this one is at war with.
  const revolts = runRevolts(ground, game, nation)
  game = revolts.game
  events.push(...revolts.events)
  const troubled = new Map(townsOf(game, nation).map((town) => [town.hex, inDisorder(ground, game, town)]))

  // 1. Cities. What each makes is reckoned on the game as the turn found it.
  let income = 0
  let science = 0
  let upkeep = 0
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
    // A city that cannot pay for the units it built loses one of them, the newest.
    if (output.unpaid > 0) {
      const here = supportedBy(game, hex, nation)
      const unpaid = here[here.length - 1]
      if (unpaid) {
        game = { ...game, units: game.units.filter((unit) => unit.id !== unpaid.id) }
        events.push({ kind: 'unpaid', unit: unpaid, hex })
      }
    }
    const result = fed(was, surplus, granary, output.mood.celebrating)
    if (result.event) events.push({ kind: result.event, hex, citizens: result.town.citizens })
    let town: Town = { ...result.town, shields: result.town.shields + output.production }
    // A citizen lost may have been one who worked the land.
    if (!town.auto && town.worked.length > town.citizens) town = { ...town, worked: town.worked.slice(0, town.citizens) }
    const order = town.build
    if (order === null) {
      // (A city on auto chooses for itself, below: it does not ask.)
      if (nation === game.player && !autoBuilds(town)) events.push({ kind: 'waiting', hex })
    } else if (order.kind === 'wonder' && !rivalKnows(game, nation, wonderDef(order.wonder).discovery)) {
      // A wonder begun in an older saved game waits, with its store, until another nation knows its discovery.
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
              made: game.turn,
            }
            const unit = { ...made, movesLeft: numbersOf(made).movement }
            game = { ...game, units: [...game.units, unit], nextId: game.nextId + 1 }
            town = { ...town, shields: 0, citizens: town.citizens - (settlers ? 1 : 0) }
            // In a city on auto a unit is ordered by hand, and made once.
            if (autoBuilds(town)) town = { ...town, build: null }
            events.push({ kind: 'completed', hex, order, unit })
          }
        }
      }
    }
    game = { ...game, towns: game.towns.map((other) => (other.hex === hex ? town : other)) }
    // A city on auto with nothing to build chooses its next improvement.
    if (town.build === null && autoBuilds(town)) {
      const next = improvementFor(ground, game, nation, town)
      if (next) game = withTown(game, { ...town, build: next })
    }
  }

  // 2. Money.
  let money = (game.treasury[nation] ?? 0) + income - upkeep
  if (money < 0) {
    money = 0
    // Units cost no money: a nation that cannot pay loses a building.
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
  game = { ...game, treasury: game.treasury.map((had, owner) => (owner === nation ? money : had)) }
  // Aircraft and vehicles that wait at a base with attacks made are given them back, as far as the money goes.
  const fuel = refuelSide(game, nation)
  game = fuel.game
  if (fuel.units > 0) events.push({ kind: 'refuelled', units: fuel.units, vehicles: fuel.vehicles, paid: fuel.paid })
  // Land units left on the water with no ship under them (their ship was lost or disbanded) are lost.
  const lost = adrift(ground, game.units, new Set())
  if (lost.length > 0) game = { ...game, units: game.units.filter((unit) => !lost.includes(unit)) }

  // 3. Science.
  // (Counted before the discovery is made: a game saved before it was counted reckons it from what the nation knows.)
  const studied = runScience(countScience(game, nation, science), nation, science)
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

  // 7. A natural disaster, now and then.
  const struck = runDisaster(ground, game, nation)
  game = struck.game
  if (struck.event !== null) events.push(struck.event)

  for (const town of townsOf(game, nation)) {
    const on = inDisorder(ground, game, town)
    if (troubled.has(town.hex) && troubled.get(town.hex) !== on) events.push({ kind: 'disorder', hex: town.hex, on })
  }
  // 8. The player's cities ask for what they need.
  if (nation === game.player) {
    const asking = newAsks(ground, game, nation)
    game = asking.game
    for (const { hex, ask } of asking.asks) events.push({ kind: 'asks', hex, building: ask.building, why: ask.why })
  }
  return { game, ground, events, income, upkeep, science }
}
