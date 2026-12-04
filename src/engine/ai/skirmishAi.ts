/**
 * The computer's nation: a simple opponent.
 *
 * - It spends its money and uses its Settlers as economy.ts says.
 * - The two units with the best Defense are its guard. They go to the city
 *   the army started from and stay there, dug in. They never attack. If that
 *   city is lost, there is no guard: everyone hunts.
 * - Every other unit is a hunter. It goes for the nearest of your units its
 *   side can see. When it sees none it goes for the nearest city it can get
 *   to that is not its own, free or yours, and takes it by walking in. It
 *   halts on the way as soon as one of your units comes into sight. A hunter
 *   alone in a city its side took lately stays there while the city is still
 *   unsettled, to keep it calm. Beside one of your units, it
 *   attacks for certain at an even chance or better. At a worse chance it may
 *   still attack: the worse the chance, the less likely (see `attackWill`).
 *   When it does not, it holds where it stands and thinks again next turn.
 *   While it holds it wrecks the farmland, mine or lumber camp it stands on,
 *   if that land feeds a city of another nation. It leaves forts and roads
 *   alone: it shelters in the one and marches on the other.
 *
 * It plays by the same rules through the same actions as the player. It
 * knows the land from the start, but sees your units only by sight.
 */

import { Improvement } from '../../data/improvements.ts'
import { terrainDef } from '../../data/terrain.ts'
import type { MobilityClass } from '../../data/terrain.ts'
import { nextUint32 } from '../core/rng.ts'
import { startSide } from '../city/turn.ts'
import type { TurnEvent } from '../city/turn.ts'
import { freshlyTaken, groundAfter, holderOf, ownsCity, restSide, townAt, unitById, winnerOf } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { nearestSeen, sightOf, wouldSeeEnemy } from '../game/sight.ts'
import { gridDistance } from '../hex/grid.ts'
import { HexPathfinder } from '../hex/path.ts'
import { attackHex, oddsAgainst, targetsOf } from '../units/battle.ts'
import type { BattleReport, Odds } from '../units/battle.ts'
import { knowledgeOf, moveUnit, pathTo, reachOf, SPENT, stepCost } from '../units/movement.ts'
import { isSettlers, mobilityOf, numbersOf } from '../units/unit.ts'
import { wreck } from '../units/wreck.ts'
import { runEconomy, runSettlers } from './economy.ts'
import type { Unit } from '../units/unit.ts'

/** A hunter always attacks when its chance to win is at least this. */
export const FAIR_CHANCE = 0.5

/**
 * How likely a hunter is to attack, from 0 to 1, given its chance to win.
 * At an even chance or better it always does. Below that its will falls
 * away faster than the chance does: 64% at a 40% chance, 36% at 30%, 16% at
 * 20%, 4% at 10%. It thinks again every turn, so a standoff does not last.
 */
export function attackWill(chance: number): number {
  const part = Math.min(1, Math.max(0, chance) / FAIR_CHANCE)
  return part * part
}

/** How likely a hunter is to attack at a given chance to win: `attackWill`, or another rule to try out. */
export type Will = (chance: number) => number
/** How many units stay to guard the city the army started from. */
export const HOME_GUARDS = 2
/** No unit is given more orders than this in one turn. */
const MOST_ORDERS = 12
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
    .filter((unit) => unit.owner === nation && !isSettlers(unit))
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
  let game = runEconomy(ground, start, nation)
  const settled = runSettlers(ground, game, nation)
  game = settled.game
  ground = settled.ground
  const steps: TurnStep[] = []
  const finder = new HexPathfinder(ground.map, ground.neighbors)
  /** What it costs each kind of unit to get to a hex from everywhere else, worked out once a turn. */
  const costs = new Map<string, Float64Array>()
  const costTo = (target: number, mobility: MobilityClass): Float64Array => {
    const key = `${mobility} ${target}`
    let cost = costs.get(key)
    if (!cost) {
      cost = finder.spread(target, (from, to, direction) => stepCost(ground, mobility, from, to, direction))
      costs.set(key, cost)
    }
    return cost
  }

  /**
   * Move a unit as near a hex as it can get this turn. Says whether it
   * moved. A `wary` unit halts at the first hex from which it sees an enemy.
   */
  const approach = (unit: Unit, target: number, wary: boolean): boolean => {
    const mobility = mobilityOf(unit)
    if (mobility === null || unit.movesLeft < SPENT || unit.hex === target) return false
    const cost = costTo(target, mobility)
    const reach = reachOf(ground, game, unit, knowledgeOf(ground, game, nation))
    let best = -1
    for (let hex = 0; hex < reach.canStop.length; hex++) {
      if (reach.canStop[hex] !== 1 || !(cost[hex] < cost[unit.hex])) continue
      if (best < 0 || better(hex, best)) best = hex
    }
    if (best < 0) return false
    if (wary) {
      const halt = pathTo(reach, best).find(
        (hex) => hex !== unit.hex && reach.canStop[hex] === 1 && wouldSeeEnemy(ground, game, nation, hex),
      )
      if (halt !== undefined) best = halt
    }
    const move = moveUnit(ground, game, unit.id, best)
    if (!move || move.path.length < 2) return false
    steps.push({ kind: 'move', unit, path: move.path, captured: move.captured, game: move.game })
    game = move.game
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
   * The nearest city that is not this side's own and that the unit can get
   * to, or -1. Nearest as the crow flies; the way there is checked.
   */
  const cityFor = (unit: Unit): number => {
    const mobility = mobilityOf(unit)
    if (mobility === null) return -1
    const others = ground.development.cities
      .map((city) => city.hex)
      .filter((hex) => !ownsCity(game, nation, hex))
      .sort((a, b) => gridDistance(ground.map, unit.hex, a) - gridDistance(ground.map, unit.hex, b) || a - b)
    for (const hex of others) if (costTo(hex, mobility)[unit.hex] < Infinity) return hex
    return -1
  }

  const guards = guardsOf(game, nation)
  /** Is the unit the only one keeping a lately taken city of its side calm? Then it stays. */
  const garrisons = (unit: Unit): boolean => {
    const town = ownsCity(game, nation, unit.hex) ? townAt(game, unit.hex) : null
    if (!town || !freshlyTaken(game, town)) return false
    return !game.units.some(
      (other) => other.id !== unit.id && other.hex === unit.hex && other.owner === nation && numbersOf(other).attack > 0,
    )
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
    if (holder < 0 || holder === nation) return false
    const wrecked = wreck(ground, game, unit.id)
    if (!wrecked) return false
    game = wrecked
    ground = groundAfter(ground, { kind: 'wreck', hex: unit.hex })
    steps.push({ kind: 'wreck', unit, improvement, city: city.hex, game })
    return true
  }

  const hunters = game.units
    .filter((unit) => unit.owner === nation && !guards.includes(unit.id) && !isSettlers(unit))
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
        if (odds && (!best || odds.chance > best.chance)) best = odds
      }
      if (best && dares(will(best.chance))) {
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
      if (garrisons(unit)) break

      const enemy = nearestSeen(ground, game, sightOf(ground, game, nation), unit.hex)
      const target = enemy ? enemy.hex : cityFor(unit)
      if (target < 0 || !approach(unit, target, !enemy)) break
    }
  }

  for (const id of guards) {
    const unit = unitById(game, id)
    if (unit && winnerOf(game) === null) approach(unit, game.home[nation], false)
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
 * turns stops there.
 */
export function endPlayerTurn(land: Ground, start: GameState): TurnEnd {
  const rested = restSide(start, start.player)
  let ground = land
  let game = rested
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
  const began = startSide(ground, { ...game, turn: start.turn + 1 }, start.player)
  return { rested, steps, game: began.game, ground: began.ground, events: began.events, income: began.income, upkeep: began.upkeep }
}
