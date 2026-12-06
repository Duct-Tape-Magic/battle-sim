/**
 * A nation the computer plays.
 *
 * - It makes war and peace as diplomacyAi.ts says, and fights only the
 *   nations it is at war with. While it waits for the player's answer to
 *   something it has said, it does not attack the player.
 * - It spends its money and uses its Settlers as economy.ts says.
 * - The two units with the best Defense are its guard. They go to the city
 *   the army started from and stay there, dug in. They never attack. If that
 *   city is lost, there is no guard: everyone hunts.
 * - Every other unit is a hunter. It goes for the nearest enemy unit its
 *   side can see. When it sees none it goes for the nearest city it can get
 *   to that is free or an enemy's, and takes it by walking in. With no
 *   enemy and no such city, it goes into the nearest city of its side that
 *   has room, so that it does not stand in anybody's way; and a hunter
 *   that cannot get any nearer where it is going falls back toward such a
 *   city, to let whoever blocks the way come past. It
 *   halts on the way as soon as an enemy unit comes into sight. A hunter
 *   stays in any city of its side that has fewer units than its personality
 *   keeps in each (two for a Fortress-builder, one for the others). A
 *   vehicle that is about to be lost for want of supply turns for the
 *   nearest city of its side. Beside an enemy unit, it
 *   attacks for certain at an even chance or better (an Aggressor at four
 *   chances in ten, a Fortress-builder at six). At a worse chance it may
 *   still attack: the worse the chance, the less likely (see `attackWill`).
 *   When it does not, it holds where it stands and thinks again next turn.
 *   While it holds it wrecks the farmland, mine or lumber camp it stands on,
 *   if that land feeds a city of another nation. It leaves forts and roads
 *   alone: it shelters in the one and marches on the other.
 * - Its ships are no guards and no hunters. A warship attacks an enemy
 *   beside it as a hunter would. Otherwise it makes for the nearest enemy
 *   ship or enemy unit on the shore that it sees; seeing none, it lies off
 *   the nearest enemy city on the coast; and at peace it stays in port.
 * - A ship that carries soldiers is its ferry. While all the cities it
 *   could take lie over the sea, its hunters gather at a port and board
 *   the ferry there. The ferry sails when it is full, when nobody else is
 *   waiting, or every sixth turn regardless, to the shore nearest such a
 *   city, and the hunters step off and hunt. With nobody to carry, it
 *   sails to the coast of a nation it has not met, and then home.
 * - A ferry also carries its colonist (colonies.ts): it waits off the port
 *   the Settlers walk to, and sails them to the place over the sea nearest
 *   by water, where they step off.
 * - Its bombers bomb cities, and its aircraft carrier takes them where they
 *   cannot reach from its cities (air.ts).
 *
 * It plays by the same rules through the same actions as the player. It
 * knows the land from the start, but sees your units only by sight.
 */

import { Improvement } from '../../data/improvements.ts'
import { terrainDef } from '../../data/terrain.ts'
import { nextUint32 } from '../core/rng.ts'
import { disband } from '../city/build.ts'
import { townsOf } from '../city/city.ts'
import { startSide } from '../city/turn.ts'
import type { TurnEvent } from '../city/turn.ts'
import {
  atWar,
  groundAfter,
  hasMet,
  holderOf,
  inPlay,
  ownsCity,
  peacefulCities,
  restSide,
  roomAboard,
  STACK_LIMIT,
  townAt,
  turnsFromLoss,
  unitById,
  winnerOf,
} from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { seesHex, seesUnit, sightOf, wouldSeeEnemy } from '../game/sight.ts'
import { gridDistance } from '../hex/grid.ts'
import { HexPathfinder } from '../hex/path.ts'
import { forEachWithin } from '../hex/regions.ts'
import { attackHex, defenseOf, oddsAgainst, targetsOf } from '../units/battle.ts'
import type { BattleReport, Odds } from '../units/battle.ts'
import { isWater, knowledgeOf, moveUnit, pathTo, reachOf, SPENT, stepCost } from '../units/movement.ts'
import {
  hangarOf,
  isAircraft,
  isCaravan,
  isEnvoy,
  isFighter,
  isLandUnit,
  isSettlers,
  isShip,
  isUnarmed,
  mobilityOf,
  numbersOf,
  unitWeapon,
} from '../units/unit.ts'
import { wreck } from '../units/wreck.ts'
import { END_TURN } from '../../data/economy.ts'
import { personalityDef } from '../../data/nations.ts'
import { talkFrom } from '../diplomacy/diplomacy.ts'
import { runDiplomacy, settleMeetings } from './diplomacyAi.ts'
import { runEconomy, runSettlers } from './economy.ts'
import { BLIND_ODDS, BOMBER_DARES, FIGHTER_DARES, FOLLOW_UP, frontDistance, wantsCarrier } from './air.ts'
import { coloniesFor } from './colonies.ts'
import { isCarrier, isFerry, LANDING_REACH, seaPorts } from './navy.ts'
import { basesFor, bombCity, bombTargets, canFly, flyTo } from '../units/air.ts'
import type { BombReport } from '../units/air.ts'
import { envoyTarget, nearestCityOf, peacePlan, routePartner } from './peace.ts'
import { errandsOf, runErrand } from '../units/errands.ts'
import type { Errand } from '../units/errands.ts'
import type { Mobility, Unit } from '../units/unit.ts'

/** A hunter always attacks when its chance to win is at least this. */
export const FAIR_CHANCE = 0.5

/**
 * How likely a hunter is to attack, from 0 to 1, given its chance to win.
 * At an even chance or better it always does. Below that its will falls
 * away faster than the chance does: 64% at a 40% chance, 36% at 30%, 16% at
 * 20%, 4% at 10%. It thinks again every turn, so a standoff does not last.
 */
export function attackWill(chance: number, fair = FAIR_CHANCE): number {
  const part = Math.min(1, Math.max(0, chance) / fair)
  return part * part
}

/**
 * How likely a hunter is to attack at a given chance to win: `attackWill`,
 * or another rule to try out. `fair` is the chance at which its nation's
 * personality always attacks.
 */
export type Will = (chance: number, fair: number) => number
/** How many units stay to guard the city the army started from. */
export const HOME_GUARDS = 2
/** No unit is given more orders than this in one turn. */
const MOST_ORDERS = 12
/** A ferry that waits for more to board sails anyway every this many turns. */
const FERRY_PATIENCE = 6
/** Hunters this near a ferry, in hexes, are on their way to board it. */
const BOARDING_REACH = 2
/** What a hunter wrecks: the land a city lives on. */
const RAIDED: readonly number[] = [Improvement.Farmland, Improvement.Mine, Improvement.LumberCamp]

/** One thing the computer did, for the screen to play back. */
export type TurnStep =
  | {
      readonly kind: 'move'
      /** The unit as it was before it moved. */
      readonly unit: Unit
      readonly path: readonly number[]
      /** The hexes of the cities it took on the way. */
      readonly captured: readonly number[]
      /** The game after the move. */
      readonly game: GameState
    }
  | {
      readonly kind: 'fight'
      readonly report: BattleReport
      /** The game after the fight. */
      readonly game: GameState
    }
  | {
      readonly kind: 'wreck'
      /** The unit as it was before it wrecked the land it stands on. */
      readonly unit: Unit
      /** The improvement that is gone (see src/data/improvements.ts). */
      readonly improvement: number
      /** The hex of the city whose land it was. */
      readonly city: number
      /** The game after it. */
      readonly game: GameState
    }
  | {
      readonly kind: 'bomb'
      /** What happened when its aircraft bombed a city. */
      readonly report: BombReport
      /** The game after it. */
      readonly game: GameState
    }
  | {
      readonly kind: 'theft'
      /** The envoy as it was before it tried. It is used up either way. */
      readonly unit: Unit
      /** The hex of the city it stole from. */
      readonly city: number
      /** The key of the discovery it took, or null when it was caught. */
      readonly stolen: string | null
      /** The game after it. */
      readonly game: GameState
    }

export interface SideTurn {
  /** The game after everything the side did. */
  readonly game: GameState
  /** The land as it stands now: the side may have founded a city or wrecked an improvement. */
  readonly ground: Ground
  readonly steps: readonly TurnStep[]
}

/**
 * The units that guard the home city: the two with the best Defense, the
 * older unit between equals. While one of them is not there yet, the best
 * unit that is stands in for it and stays. So a guard relieved by a unit
 * with a newer weapon does not march off before that unit arrives.
 */
export function guardsOf(game: GameState, nation: number): number[] {
  const home = game.home[nation]
  if (!ownsCity(game, nation, home)) return []
  const armed = game.units
    .filter((unit) => unit.owner === nation && !isUnarmed(unit) && isLandUnit(unit))
    .sort((a, b) => numbersOf(b).defense - numbersOf(a).defense || a.id - b.id)
  const guards = armed.slice(0, HOME_GUARDS)
  const missing = guards.filter((unit) => unit.hex !== home).length
  const standIns = armed.slice(HOME_GUARDS).filter((unit) => unit.hex === home).slice(0, missing)
  return [...guards, ...standIns].map((unit) => unit.id)
}

/**
 * Play one side's whole turn. `will` says how likely a hunter is to attack at
 * a given chance to win; the simulator passes other rules to try them out.
 */
export function playSide(land: Ground, start: GameState, nation: number, will: Will = attackWill): SideTurn {
  let ground = land
  const personality = personalityDef(start.nations[nation]?.personality ?? -1)
  // Whoever has come up to its borders since it last moved, it meets now; then it makes its war and peace.
  let game = runDiplomacy(ground, settleMeetings(ground, start), nation)
  game = runEconomy(ground, game, nation)
  const settled = runSettlers(ground, game, nation)
  game = settled.game
  ground = settled.ground
  /** The Settlers it sends over the sea this turn, or -1. */
  const colonist = settled.colonist
  const steps: TurnStep[] = []
  const finder = new HexPathfinder(ground.map, ground.neighbors)
  /**
   * What it costs each kind of unit to get to a hex from everywhere else,
   * worked out once a turn. The way never leads through a city of a nation
   * it is at peace with: those are closed to it, and it marches round them.
   */
  const shut = new Set(peacefulCities(game, nation))
  const costs = new Map<string, Float64Array>()
  const costTo = (target: number, mobility: Mobility): Float64Array => {
    const key = `${mobility} ${target}`
    let cost = costs.get(key)
    if (!cost) {
      const ship = mobility === 'sea' || mobility === 'coast'
      // A ship puts in only at a city of its own nation.
      const foreign = (hex: number): boolean => ship && ground.development.cityAt[hex] >= 0 && !ownsCity(game, nation, hex)
      cost = finder.spread(target, (from, to, direction) =>
        shut.has(from) || shut.has(to) || foreign(from) || foreign(to) ? Infinity : stepCost(ground, mobility, from, to, direction),
      )
      costs.set(key, cost)
    }
    return cost
  }

  /**
   * What it costs a unit to get where `cost` leads from where it is. For
   * soldiers aboard a ship, from the shore beside it: they step off first.
   */
  const costFor = (unit: Unit, cost: Float64Array): number => {
    if (isShip(unit) || !isWater(ground, unit.hex)) return cost[unit.hex]
    let least = Infinity
    for (let d = 0; d < 6; d++) {
      const beside = ground.neighbors[unit.hex * 6 + d]
      if (beside >= 0 && !isWater(ground, beside)) least = Math.min(least, cost[beside] + 1)
    }
    return least
  }

  /**
   * Is this nation an enemy to fight now? One it is at war with, the player
   * left alone while an answer to something it said is awaited.
   */
  const foe = (other: number): boolean =>
    other !== nation && atWar(game, nation, other) && !(other === game.player && talkFrom(game, nation) !== null)

  /**
   * Move a unit as near a hex as it can get this turn. Says whether it
   * moved. A `wary` unit halts at the first hex from which it sees an enemy.
   */
  const approach = (unit: Unit, target: number, wary: boolean): boolean => {
    const mobility = mobilityOf(unit)
    if (mobility === null || unit.movesLeft < SPENT || unit.hex === target) return false
    const cost = costTo(target, mobility)
    const from = costFor(unit, cost)
    const reach = reachOf(ground, game, unit, knowledgeOf(ground, game, nation))
    let best = -1
    for (let hex = 0; hex < reach.canStop.length; hex++) {
      if (reach.canStop[hex] !== 1 || !(cost[hex] < from)) continue
      if (best < 0 || better(hex, best)) best = hex
    }
    if (best < 0) return false
    if (wary) {
      const halt = pathTo(reach, best).find(
        (hex) => hex !== unit.hex && reach.canStop[hex] === 1 && wouldSeeEnemy(ground, game, nation, hex, foe),
      )
      if (halt !== undefined) best = halt
    }
    const move = moveUnit(ground, game, unit.id, best)
    if (!move || move.path.length < 2) return false
    // Coming up beside a nation it had not met, it meets it.
    game = settleMeetings(ground, move.game)
    steps.push({ kind: 'move', unit, path: move.path, captured: move.captured, game })
    return true

    // Nearer first; then with more Movement left; then on ground that defends better.
    function better(a: number, b: number): boolean {
      if (cost[a] !== cost[b]) return cost[a] < cost[b]
      if (reach.left[a] !== reach.left[b]) return reach.left[a] > reach.left[b]
      return terrainDef(ground.map.terrain[a]).defensePercent > terrainDef(ground.map.terrain[b]).defensePercent
    }
  }

  /**
   * Decide something that happens with this likelihood. Anything short of
   * certain either way takes a roll from the game's luck, so that the same
   * game always plays out the same way.
   */
  const dares = (likelihood: number): boolean => {
    if (likelihood >= 1) return true
    if (likelihood <= 0) return false
    const rng = { ...game.rng }
    const roll = nextUint32(rng) / 4294967296
    game = { ...game, rng }
    return roll < likelihood
  }

  /**
   * The nearest city, free or an enemy's, that the unit can get to, or -1.
   * Nearest as the crow flies; the way there is checked.
   */
  const cityFor = (unit: Unit): number => {
    const mobility = mobilityOf(unit)
    if (mobility === null) return -1
    const others = ground.development.cities
      .map((city) => city.hex)
      .filter((hex) => {
        const holder = holderOf(game, hex)
        return holder < 0 || foe(holder)
      })
      .sort((a, b) => gridDistance(ground.map, unit.hex, a) - gridDistance(ground.map, unit.hex, b) || a - b)
    for (const hex of others) if (costFor(unit, costTo(hex, mobility)) < Infinity) return hex
    return -1
  }

  /**
   * Where a unit with nothing to hunt goes: the nearest city of its side
   * that has room for it, or -1 if it is in a city of its side already or
   * there is none.
   */
  const quartersFor = (unit: Unit): number => {
    if (ownsCity(game, nation, unit.hex)) return -1
    let best = -1
    let least = Infinity
    for (const hex of game.cities[nation] ?? []) {
      if (game.units.filter((other) => other.hex === hex && isLandUnit(other)).length >= STACK_LIMIT) continue
      const far = gridDistance(ground.map, unit.hex, hex)
      if (far < least) {
        least = far
        best = hex
      }
    }
    return best
  }

  const guards = guardsOf(game, nation)
  /**
   * Does the unit stay to hold the city of its side it stands in? It does
   * while the city has fewer other units than its nation keeps in each.
   */
  const garrisons = (unit: Unit): boolean => {
    const town = ownsCity(game, nation, unit.hex) ? townAt(game, unit.hex) : null
    if (!town) return false
    // The capital's guards count only at home: anywhere else they are on their way there.
    const atHome = unit.hex === game.home[nation]
    const others = game.units.filter(
      (other) =>
        other.id !== unit.id &&
        other.hex === unit.hex &&
        other.owner === nation &&
        isLandUnit(other) &&
        numbersOf(other).attack > 0 &&
        (atHome || !guards.includes(other.id)),
    ).length
    return others < personality.garrison
  }

  /**
   * Wreck the land the unit stands on, if it feeds a city of another
   * nation. Says whether it did. It takes the unit's Movement for the turn.
   */
  const raid = (unit: Unit): boolean => {
    const improvement = ground.development.improvements[unit.hex]
    const city = ground.development.cities[ground.development.workedBy[unit.hex]]
    if (!RAIDED.includes(improvement) || !city) return false
    const holder = holderOf(game, city.hex)
    if (holder < 0 || !foe(holder)) return false
    const wrecked = wreck(ground, game, unit.id)
    if (!wrecked) return false
    game = wrecked
    ground = groundAfter(ground, { kind: 'wreck', hex: unit.hex })
    steps.push({ kind: 'wreck', unit, improvement, city: city.hex, game })
    return true
  }

  /** The nearest enemy unit on land that the side sees and the unit can get to, or null. */
  const enemyFor = (unit: Unit): Unit | null => {
    const mobility = mobilityOf(unit)
    if (mobility === null) return null
    const sight = sightOf(ground, game, nation)
    const seen = game.units
      .filter((other) => foe(other.owner) && !isWater(ground, other.hex) && seesUnit(ground, sight, other))
      .sort((a, b) => gridDistance(ground.map, unit.hex, a.hex) - gridDistance(ground.map, unit.hex, b.hex) || a.id - b.id)
    for (const other of seen.slice(0, 3)) if (costFor(unit, costTo(other.hex, mobility)) < Infinity) return other
    return null
  }

  // -- The sea ---------------------------------------------------------------

  /** The cities, free or an enemy's, nearest a hex first. */
  const prizes = (from: number): number[] =>
    ground.development.cities
      .map((city) => city.hex)
      .filter((hex) => {
        const holder = holderOf(game, hex)
        return holder < 0 || foe(holder)
      })
      .sort((a, b) => gridDistance(ground.map, from, a) - gridDistance(ground.map, from, b) || a - b)

  /**
   * Do all the cities the nation could take lie over the sea from its first
   * city? Then its hunters wait for a ship. Worked out once a turn.
   */
  let overseasKnown: boolean | null = null
  const overseas = (): boolean => {
    if (overseasKnown === null) {
      const from = ownsCity(game, nation, game.home[nation]) ? game.home[nation] : (game.cities[nation]?.[0] ?? -1)
      const all = from >= 0 ? prizes(from) : []
      overseasKnown = all.length > 0 && all.every((hex) => costTo(hex, 'foot')[from] === Infinity)
    }
    return overseasKnown
  }

  /** The water beside a hex that a ship can get to soonest, or -1. `sea` is what it costs the ship to sail everywhere. */
  const berthBeside = (hex: number, sea: Float64Array): number => {
    let best = -1
    for (let d = 0; d < 6; d++) {
      const beside = ground.neighbors[hex * 6 + d]
      if (beside < 0 || !isWater(ground, beside) || sea[beside] === Infinity) continue
      if (best < 0 || sea[beside] < sea[best]) best = beside
    }
    return best
  }

  /** Field units that wait near a hex for a ship: those on land within two hexes, beyond what the cities there keep. */
  const waitingNear = (hex: number): number => {
    let count = 0
    forEachWithin(ground.neighbors, hex, BOARDING_REACH, (near) => {
      if (isWater(ground, near)) return
      const here = game.units.filter(
        (unit) => unit.owner === nation && unit.hex === near && isLandUnit(unit) && !isUnarmed(unit) && !guards.includes(unit.id),
      ).length
      count += ownsCity(game, nation, near) ? Math.max(0, here - personality.garrison) : here
    })
    return count
  }

  /** The ports of the nation on open sea. */
  const ports = (): number[] => seaPorts(ground, game, nation)

  /** The port a land unit that is to go aboard walks to: the nearest it can get to, or -1. */
  const portFor = (unit: Unit): number => {
    const mobility = mobilityOf(unit)
    if (mobility === null) return -1
    const near = ports().sort((a, b) => gridDistance(ground.map, unit.hex, a) - gridDistance(ground.map, unit.hex, b) || a - b)
    for (const hex of near.slice(0, 3)) if (hex === unit.hex || costTo(hex, mobility)[unit.hex] < Infinity) return hex
    return -1
  }

  /** The places over the sea where it could found a city. Worked out once a turn. */
  let coloniesKnown: number[] | null = null
  const colonies = (): number[] => (coloniesKnown ??= coloniesFor(ground, game, nation))

  /** Where a ferry sets its Settlers down: the water beside the place over the sea it can get to soonest, or -1. */
  const colonyBerth = (sea: Float64Array): number => {
    let best = -1
    for (const site of colonies()) {
      if (game.units.some((other) => other.hex === site && other.owner !== nation)) continue
      const berth = berthBeside(site, sea)
      if (berth >= 0 && (best < 0 || sea[berth] < sea[best])) best = berth
    }
    return best
  }

  /** Send a ship to the nearest port of its nation with room for it. */
  const makePort = (unit: Unit, sea: Float64Array): void => {
    if (ownsCity(game, nation, unit.hex)) return
    let best = -1
    for (const hex of ports()) {
      if (sea[hex] === Infinity || game.units.filter((other) => other.hex === hex && isShip(other)).length >= STACK_LIMIT) continue
      if (best < 0 || sea[hex] < sea[best]) best = hex
    }
    if (best >= 0) approach(unit, best, false)
  }

  /**
   * Where a warship goes: beside the nearest enemy it sees and can fire on
   * (`chase`), or off the nearest enemy city on the coast. -1 for nowhere.
   */
  const stationFor = (unit: Unit, sea: Float64Array): { hex: number; chase: boolean } => {
    const submarine = unitWeapon(unit)?.key === 'submarine'
    const sight = sightOf(ground, game, nation)
    const seen = game.units
      .filter((other) => foe(other.owner) && seesUnit(ground, sight, other) && (!submarine || isShip(other)))
      .sort((a, b) => gridDistance(ground.map, unit.hex, a.hex) - gridDistance(ground.map, unit.hex, b.hex) || a.id - b.id)
    for (const other of seen.slice(0, 4)) {
      const berth = berthBeside(other.hex, sea)
      if (berth >= 0 && berth !== unit.hex) return { hex: berth, chase: true }
    }
    for (const hex of prizes(unit.hex).filter((city) => holderOf(game, city) >= 0).slice(0, 3)) {
      const berth = berthBeside(hex, sea)
      if (berth === unit.hex) break
      if (berth >= 0) return { hex: berth, chase: false }
    }
    return { hex: -1, chase: false }
  }

  /** A warship's turn. */
  const cruise = (id: number): void => {
    for (let order = 0; order < MOST_ORDERS; order++) {
      const unit = unitById(game, id)
      const mobility = unit ? mobilityOf(unit) : null
      if (!unit || mobility === null || winnerOf(game) !== null) return
      let best: Odds | null = null
      for (const hex of targetsOf(ground, game, unit)) {
        const odds = oddsAgainst(ground, game, unit, hex)
        if (odds && foe(odds.defender.owner) && (!best || odds.chance > best.chance)) best = odds
      }
      if (best && dares(will(best.chance, personality.fairChance))) {
        const battle = attackHex(ground, game, id, best.defender.hex)
        if (!battle) return
        steps.push({ kind: 'fight', report: battle.report, game: battle.game })
        game = battle.game
        continue
      }
      if (best || unit.movesLeft < SPENT) return
      const sea = costTo(unit.hex, mobility)
      const station = stationFor(unit, sea)
      if (station.hex < 0) {
        // Nobody to fight: at peace it goes home, at war it holds its station.
        if (!game.nations.some((_, other) => foe(other) && inPlay(game, other))) makePort(unit, sea)
        return
      }
      // On its way to a station it halts when an enemy comes in sight, and thinks again.
      if (!approach(unit, station.hex, !station.chase)) return
    }
  }

  /** Where a ferry lands the soldiers it carries: the shore nearest a city they can take, or -1. */
  const landingFor = (unit: Unit, sea: Float64Array): number => {
    const held = new Set(game.units.filter((other) => other.owner !== nation).map((other) => other.hex))
    let best = -1
    let least = Infinity
    for (const city of prizes(unit.hex).slice(0, 4)) {
      const walk = costTo(city, 'foot')
      forEachWithin(ground.neighbors, city, LANDING_REACH, (land) => {
        if (isWater(ground, land) || walk[land] === Infinity || ground.development.cityAt[land] >= 0 || held.has(land)) return
        const berth = berthBeside(land, sea)
        if (berth < 0) return
        const cost = sea[berth] + 3 * walk[land]
        if (cost < least) {
          least = cost
          best = berth
        }
      })
      if (best >= 0) break
    }
    return best
  }

  /** A ferry's turn. */
  const ferry = (id: number): void => {
    const unit = unitById(game, id)
    const mobility = unit ? mobilityOf(unit) : null
    if (!unit || mobility === null || unit.movesLeft < SPENT || winnerOf(game) !== null) return
    const sea = costTo(unit.hex, mobility)
    const riders = isWater(ground, unit.hex)
      ? game.units.filter((other) => other.owner === nation && other.hex === unit.hex && isLandUnit(other))
      : []
    const aboard = riders.filter((other) => !isSettlers(other)).length
    if (aboard > 0) {
      const landing = overseas() ? landingFor(unit, sea) : -1
      // Nowhere to land them: back to port, where they step off.
      if (landing < 0) return makePort(unit, sea)
      // There already: they land this turn.
      if (landing === unit.hex) return
      // Beside its own shore with room to spare, it waits for those still on their way, but not for ever.
      const atHome = ports().some((hex) => gridDistance(ground.map, unit.hex, hex) === 1)
      const waits =
        atHome && roomAboard(game, nation, unit.hex) > 0 && waitingNear(unit.hex) > 0 && (game.turn + unit.id) % FERRY_PATIENCE !== 0
      if (!waits) approach(unit, landing, false)
      return
    }
    // Settlers aboard: to the place over the sea where they will found a city.
    if (riders.length > 0) {
      const berth = colonyBerth(sea)
      if (berth < 0) return makePort(unit, sea)
      if (berth !== unit.hex) approach(unit, berth, false)
      return
    }
    // Empty. To the port where the most hunters wait, if any do.
    if (overseas()) {
      let muster = -1
      let most = 0
      for (const hex of ports()) {
        const waiting = waitingNear(hex)
        const berth = waiting > most ? berthBeside(hex, sea) : -1
        if (berth >= 0) {
          most = waiting
          muster = berth
        }
      }
      if (muster >= 0) {
        if (unit.hex !== muster) approach(unit, muster, false)
        return
      }
    }
    // Settlers are on their way to go over the sea: it waits for them off their port.
    const settlers = colonist >= 0 ? unitById(game, colonist) : null
    if (settlers && !isWater(ground, settlers.hex)) {
      const port = portFor(settlers)
      const berth = port >= 0 ? berthBeside(port, sea) : -1
      if (berth >= 0) {
        if (unit.hex !== berth) approach(unit, berth, false)
        return
      }
    }
    // Nobody to carry: to the coast of the nearest nation it has not met.
    const strangers = ground.development.cities
      .map((city) => city.hex)
      .filter((hex) => {
        const holder = holderOf(game, hex)
        return holder >= 0 && holder !== nation && inPlay(game, holder) && !hasMet(game, nation, holder)
      })
      .sort((a, b) => gridDistance(ground.map, unit.hex, a) - gridDistance(ground.map, unit.hex, b) || a - b)
    for (const hex of strangers.slice(0, 4)) {
      const berth = berthBeside(hex, sea)
      if (berth >= 0) {
        approach(unit, berth, false)
        return
      }
    }
    makePort(unit, sea)
  }

  /** Put a hunter that waits for a ship aboard one beside it, or send it toward the nearest port it can walk to. */
  const embark = (unit: Unit): void => {
    for (let d = 0; d < 6; d++) {
      const beside = ground.neighbors[unit.hex * 6 + d]
      if (beside < 0 || !isWater(ground, beside) || roomAboard(game, nation, beside) <= 0) continue
      const move = moveUnit(ground, game, unit.id, beside)
      if (!move || move.path.length < 2) continue
      game = move.game
      steps.push({ kind: 'move', unit, path: move.path, captured: move.captured, game })
      return
    }
    const port = portFor(unit)
    if (port >= 0 && port !== unit.hex) approach(unit, port, false)
  }

  /**
   * An aircraft carrier's turn. While its nation wants one, it takes on
   * bombers off the port nearest them, and sails when it is full, when no
   * more are coming, or every sixth turn regardless, to lie off the nearest
   * enemy city on the coast. Once away from its ports it does not turn back
   * for more. When its nation wants none, it stays in port.
   */
  const carry = (id: number): void => {
    const unit = unitById(game, id)
    const mobility = unit ? mobilityOf(unit) : null
    if (!unit || mobility === null || unit.movesLeft < SPENT || winnerOf(game) !== null) return
    const sea = costTo(unit.hex, mobility)
    if (!wantsCarrier(ground, game, nation)) return makePort(unit, sea)
    const bombers = game.units.filter((other) => other.owner === nation && isAircraft(other) && !isFighter(other))
    const aboard = isWater(ground, unit.hex) ? bombers.filter((other) => other.hex === unit.hex).length : 0
    const ashore = bombers.filter((other) => ownsCity(game, nation, other.hex))
    const full = aboard >= hangarOf(unit)
    const atHome = ports().some((hex) => gridDistance(ground.map, unit.hex, hex) <= 1)
    if (aboard > 0 && (full || ashore.length === 0 || !atHome || (game.turn + unit.id) % FERRY_PATIENCE === 0)) {
      for (const city of prizes(unit.hex).filter((hex) => holderOf(game, hex) >= 0).slice(0, 3)) {
        const berth = berthBeside(city, sea)
        if (berth === unit.hex) return
        if (berth >= 0) {
          approach(unit, berth, true)
          return
        }
      }
      return
    }
    // It waits on the water off the port nearest a bomber that is still ashore.
    if (ashore.length === 0) return
    let wait = -1
    let least = Infinity
    for (const port of ports()) {
      const berth = berthBeside(port, sea)
      const far = gridDistance(ground.map, port, ashore[0].hex)
      if (berth >= 0 && far < least) {
        least = far
        wait = berth
      }
    }
    if (wait >= 0 && wait !== unit.hex) approach(unit, wait, false)
  }

  // -- The air ---------------------------------------------------------------

  // The aircraft fly first, the hardest hitters ahead, so that the ships and the army find the way cleared.
  const wing = game.units
    .filter((unit) => unit.owner === nation && isAircraft(unit))
    .sort((a, b) => numbersOf(b).attack - numbersOf(a).attack || a.id - b.id)
    .map((unit) => unit.id)
  for (const id of wing) {
    const unit = unitById(game, id)
    if (!unit || !canFly(unit) || winnerOf(game) !== null) continue
    const seen = sightOf(ground, game, nation)
    // A bomber bombs a city when its army is not there to follow up, and leaves the city its last citizen.
    // Of a city it cannot see into it does not know the odds: it takes them for even.
    const bombs = new Map<number, number>()
    if (!isFighter(unit)) {
      for (const hex of bombTargets(ground, game, unit)) {
        if (!foe(holderOf(game, hex)) || (townAt(game, hex)?.citizens ?? 0) < 2) continue
        const army = game.units.some(
          (other) => other.owner === nation && isLandUnit(other) && !isUnarmed(other) && gridDistance(ground.map, other.hex, hex) <= FOLLOW_UP,
        )
        if (army) continue
        bombs.set(hex, seesHex(ground, seen, hex) ? (defenseOf(ground, game, unit, hex)?.chance ?? 1) : BLIND_ODDS)
      }
    }
    // Attack the hex it is likeliest to win at, if the odds are good enough.
    let best: Odds | null = null
    let at = -1
    for (const hex of targetsOf(ground, game, unit)) {
      if (bombs.has(hex)) continue
      const odds = oddsAgainst(ground, game, unit, hex, seen)
      if (odds && foe(odds.defender.owner) && (!best || odds.chance > best.chance)) {
        best = odds
        at = hex
      }
    }
    let city = -1
    for (const [hex, chance] of bombs) if (city < 0 || chance > (bombs.get(city) as number)) city = hex
    const raid = city >= 0 ? (bombs.get(city) as number) : 0
    if (best && best.chance >= (isFighter(unit) ? FIGHTER_DARES : BOMBER_DARES) && best.chance >= raid) {
      const battle = attackHex(ground, game, id, at)
      if (battle) {
        steps.push({ kind: 'fight', report: battle.report, game: battle.game })
        game = battle.game
        continue
      }
    }
    if (city >= 0 && raid >= BOMBER_DARES) {
      const bombing = bombCity(ground, game, id, city)
      if (bombing) {
        steps.push({ kind: 'bomb', report: bombing.report, game: bombing.game })
        game = bombing.game
        continue
      }
    }
    // Nothing to attack. A bomber its nation wants at sea goes aboard a carrier in its range, and stays aboard.
    const atSea = !isFighter(unit) && wantsCarrier(ground, game, nation)
    if (atSea && isWater(ground, unit.hex)) continue
    const deck = atSea ? basesFor(ground, game, unit).find((hex) => isWater(ground, hex)) : undefined
    if (deck !== undefined) {
      game = flyTo(ground, game, id, deck) ?? game
      continue
    }
    // Otherwise to the base of its side nearest an enemy city, if that is nearer than where it is.
    let base = -1
    let least = isWater(ground, unit.hex) ? Infinity : frontDistance(ground, game, nation, unit.hex)
    for (const hex of basesFor(ground, game, unit)) {
      if (!ownsCity(game, nation, hex)) continue
      const far = frontDistance(ground, game, nation, hex)
      if (far < least) {
        least = far
        base = hex
      }
    }
    if (base >= 0) game = flyTo(ground, game, id, base) ?? game
  }

  const fleet = game.units.filter((unit) => unit.owner === nation && isShip(unit))
  // The warships first, the hardest hitters ahead, so that the ferries find the way cleared.
  for (const ship of fleet.filter((unit) => !isFerry(unit) && !isCarrier(unit)).sort((a, b) => numbersOf(b).attack - numbersOf(a).attack || a.id - b.id)) cruise(ship.id)
  for (const ship of fleet.filter(isCarrier)) carry(ship.id)
  for (const ship of fleet.filter(isFerry)) ferry(ship.id)
  const hasFerry = fleet.some(isFerry)

  // -- The land --------------------------------------------------------------

  const hunters = game.units
    // An anti-aircraft gun stays in the city it was built for.
    .filter((unit) => unit.owner === nation && !guards.includes(unit.id) && !isUnarmed(unit) && isLandUnit(unit))
    .filter((unit) => unitWeapon(unit)?.key !== 'anti-aircraft-gun' || !ownsCity(game, nation, unit.hex))
    // The hardest hitters go first, so the others find the way cleared.
    .sort((a, b) => numbersOf(b).attack - numbersOf(a).attack || a.id - b.id)
    .map((unit) => unit.id)

  for (const id of hunters) {
    for (let order = 0; order < MOST_ORDERS; order++) {
      const unit = unitById(game, id)
      if (!unit || winnerOf(game) !== null) break

      // Attack the unit beside it that it is likeliest to beat, if it has the will to.
      let best: Odds | null = null
      for (const hex of targetsOf(ground, game, unit)) {
        const odds = oddsAgainst(ground, game, unit, hex)
        if (odds && foe(odds.defender.owner) && (!best || odds.chance > best.chance)) best = odds
      }
      if (best && dares(will(best.chance, personality.fairChance))) {
        const battle = attackHex(ground, game, id, best.defender.hex)
        if (!battle) break
        steps.push({ kind: 'fight', report: battle.report, game: battle.game })
        game = battle.game
        continue
      }
      // Beside an enemy it will not attack this turn: hold, and lay waste to the land underfoot.
      if (best) {
        raid(unit)
        break
      }
      // Aboard a ship it holds nothing, and goes where the ship goes until there is somewhere to land.
      const afloat = isWater(ground, unit.hex)
      if (!afloat && garrisons(unit)) break

      // A vehicle that will soon be lost for want of supply turns for home.
      const left = turnsFromLoss(unit)
      if (left !== null && !afloat && !ownsCity(game, nation, unit.hex)) {
        const quarters = quartersFor(unit)
        const mobility = mobilityOf(unit)
        const far = quarters >= 0 && mobility !== null ? costTo(quarters, mobility)[unit.hex] / Math.max(1, numbersOf(unit).movement) : Infinity
        if (quarters >= 0 && left <= Math.ceil(far) + 1) {
          approach(unit, quarters, false)
          break
        }
      }

      const enemy = enemyFor(unit)
      const target = enemy ? enemy.hex : cityFor(unit)
      if (target < 0) {
        // Everything it could take lies over the sea: it waits for a ship, or stays aboard the one it is on.
        if (hasFerry && overseas()) {
          if (!afloat) embark(unit)
          break
        }
        // Nothing to hunt: off the roads and into the nearest city of its side with room for it.
        const quarters = quartersFor(unit)
        if (quarters >= 0) approach(unit, quarters, false)
        break
      }
      if (!approach(unit, target, !enemy)) {
        // The way is blocked, and it has not moved all turn: it gives way, back toward a city of its side,
        // so that two columns that have met head-on in a narrow place can get past one another.
        if (!afloat && order === 0 && unit.movesLeft >= numbersOf(unit).movement) {
          const quarters = quartersFor(unit)
          if (quarters >= 0) approach(unit, quarters, false)
        }
        break
      }
    }
  }

  for (const id of guards) {
    const unit = unitById(game, id)
    if (unit && winnerOf(game) === null) approach(unit, game.home[nation], false)
  }

  // The Settlers that are to go over the sea walk to their port, and board the ferry there.
  const settler = colonist >= 0 ? unitById(game, colonist) : null
  if (settler && !isWater(ground, settler.hex) && settler.movesLeft >= SPENT && winnerOf(game) === null) embark(settler)

  // -- Caravans and envoys ---------------------------------------------------

  /** Send a unit on an errand, if it can do it from where it stands. */
  const act = (id: number, errand: Errand, city: number): boolean => {
    const unit = unitById(game, id)
    const done = runErrand(ground, game, id, errand, city)
    if (done) game = done.game
    // The nation stolen from is told of it.
    if (done && unit && errand === 'steal') steps.push({ kind: 'theft', unit, city, stolen: done.stolen, game })
    return done !== null
  }
  /** Do the first errand of a kind the unit can do here, to a city that will do. */
  const actHere = (id: number, errand: Errand, fits: (city: number) => boolean): boolean => {
    const unit = unitById(game, id)
    const choice = unit ? errandsOf(ground, game, unit).find((one) => one.errand === errand && one.bar === '' && fits(one.city)) : undefined
    return choice !== undefined && act(id, errand, choice.city)
  }
  /** Go toward a city and do an errand there on arriving. A unit that can get no nearer is disbanded, to save its upkeep. */
  const goAndDo = (id: number, city: number, errand: Errand): void => {
    const unit = unitById(game, id)
    if (!unit || actHere(id, errand, (one) => one === city)) return
    // A city of another nation is closed to it: it makes for the land beside it.
    let target = city
    if (!ownsCity(game, nation, city)) {
      let least = Infinity
      for (let d = 0; d < 6; d++) {
        const beside = ground.neighbors[city * 6 + d]
        if (beside < 0 || isWater(ground, beside) || ground.development.cityAt[beside] >= 0) continue
        const far = costFor(unit, costTo(beside, 'foot'))
        if (far < least) {
          least = far
          target = beside
        }
      }
      if (target === city) {
        game = disband(game, nation, id)
        return
      }
    }
    if (approach(unit, target, false)) actHere(id, errand, (one) => one === city)
    else if (unit.movesLeft >= numbersOf(unit).movement) game = disband(game, nation, id)
  }
  const errands = game.units.filter((unit) => unit.owner === nation && (isCaravan(unit) || isEnvoy(unit))).map((unit) => unit.id)
  for (const id of errands) {
    const unit = unitById(game, id)
    if (!unit || winnerOf(game) !== null || unit.movesLeft < SPENT || isWater(ground, unit.hex)) continue
    if (isEnvoy(unit)) {
      const target = envoyTarget(game, nation)
      const city = target < 0 ? -1 : nearestCityOf(ground, game, target, unit.hex)
      if (city < 0) game = disband(game, nation, id)
      else if (!actHere(id, 'steal', (one) => holderOf(game, one) === target)) goAndDo(id, city, 'steal')
      continue
    }
    // A caravan helps the wonder its nation is building; with none in work it opens a trade route.
    const site = townsOf(game, nation).find((town) => town.build?.kind === 'wonder')
    if (site) {
      goAndDo(id, site.hex, 'help')
      continue
    }
    if (actHere(id, 'route', (one) => ownsCity(game, nation, one))) continue
    const partner = routePartner(ground, game, unit)
    if (partner >= 0) goAndDo(id, partner, 'route')
    else if (peacePlan(ground, game, nation).wonderCity < 0) game = disband(game, nation, id)
  }
  return { game, ground, steps }
}

export interface TurnEnd {
  /** The game as the player's turn ends, before the computer moves. */
  readonly rested: GameState
  /** What the computer did, in order. */
  readonly steps: readonly TurnStep[]
  /** The game at the start of the player's next turn. */
  readonly game: GameState
  /** The land as it stands at the start of the player's next turn. */
  readonly ground: Ground
  /** What happened to the player's nation as its next turn began. */
  readonly events: readonly TurnEvent[]
  /** The tax the player's cities paid as the turn began, and the upkeep its units took. */
  readonly income: number
  readonly upkeep: number
}

/**
 * End the player's turn: the player's units rest; every other nation has
 * the start of its turn (tax, upkeep, cities, Settlers, new units), plays,
 * and rests; the count of turns goes up by one; and the player's next turn
 * starts the same way. Nobody moves once the game is won, and the count of
 * turns stops there. When turn 600 ends the count goes up for the last
 * time and no turn begins: the scores decide it.
 */
export function endPlayerTurn(land: Ground, start: GameState): TurnEnd {
  const rested = restSide(start, start.player)
  let ground = land
  // Whoever the player's units have come upon this turn, the player has met.
  let game = settleMeetings(ground, rested)
  const steps: TurnStep[] = []
  for (let nation = 0; nation < game.nations.length; nation++) {
    if (nation === game.player) continue
    if (winnerOf(game) === null) {
      const began = startSide(ground, game, nation)
      const turn = playSide(began.ground, began.game, nation)
      steps.push(...turn.steps)
      game = turn.game
      ground = turn.ground
    }
    game = restSide(game, nation)
  }
  // A game that has just ended stays on the turn it ended in.
  if (winnerOf(game) !== null) return { rested, steps, game, ground, events: [], income: 0, upkeep: 0 }
  // Turn 600 has ended: the scores are counted, and no turn begins.
  if (start.turn + 1 >= END_TURN) {
    return { rested, steps, game: { ...game, turn: start.turn + 1 }, ground, events: [], income: 0, upkeep: 0 }
  }
  const began = startSide(ground, { ...game, turn: start.turn + 1 }, start.player)
  const met = settleMeetings(began.ground, began.game)
  return { rested, steps, game: met, ground: began.ground, events: began.events, income: began.income, upkeep: began.upkeep }
}
