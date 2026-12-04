/**
 * The computer's army in a skirmish: a simple opponent.
 *
 * - The two units with the best Defense are its guard. They go to the city
 *   the army started from and stay there, dug in. They never attack.
 * - Every other unit is a hunter. It goes for the nearest of your units its
 *   side can see, or for the city your army started from when it sees none,
 *   and halts on the way as soon as one comes into sight. It attacks a unit
 *   beside it when its chance is fair, and holds where it stands when it is
 *   not.
 *
 * It plays by the same rules through the same actions as the player. It
 * knows the land from the start, but sees your units only by sight.
 */

import { terrainDef } from '../../data/terrain.ts'
import type { MobilityClass } from '../../data/terrain.ts'
import { restSide, unitById, winnerOf } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { nearestSeen, sightOf, wouldSeeEnemy } from '../game/sight.ts'
import { HexPathfinder } from '../hex/path.ts'
import { attackHex, oddsAgainst, targetsOf } from '../units/battle.ts'
import type { BattleReport, Odds } from '../units/battle.ts'
import { knowledgeOf, moveUnit, pathTo, reachOf, SPENT, stepCost } from '../units/movement.ts'
import { mobilityOf, numbersOf } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'

/** A hunter attacks when its chance to win is at least this. */
export const FAIR_CHANCE = 0.5
/** How many units stay to guard the city the army started from. */
export const HOME_GUARDS = 2
/** No unit is given more orders than this in one turn. */
const MOST_ORDERS = 12

/** One thing the computer did, for the screen to play back. */
export type TurnStep =
  | {
      readonly kind: 'move'
      /** The unit as it was before it moved. */
      readonly unit: Unit
      readonly path: readonly number[]
      /** The game after the move. */
      readonly game: GameState
    }
  | {
      readonly kind: 'fight'
      readonly report: BattleReport
      /** The game after the fight. */
      readonly game: GameState
    }

export interface SideTurn {
  /** The game after everything the side did. */
  readonly game: GameState
  readonly steps: readonly TurnStep[]
}

/** The units that guard the home city: the best Defense first, the older unit between equals. */
export function guardsOf(game: GameState, nation: number): number[] {
  if (game.home[nation] < 0) return []
  return game.units
    .filter((unit) => unit.owner === nation)
    .sort((a, b) => numbersOf(b).defense - numbersOf(a).defense || a.id - b.id)
    .slice(0, HOME_GUARDS)
    .map((unit) => unit.id)
}

/** Play one side's whole turn. */
export function playSide(ground: Ground, start: GameState, nation: number): SideTurn {
  let game = start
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
    steps.push({ kind: 'move', unit, path: move.path, game: move.game })
    game = move.game
    return true

    // Nearer first; then with more Movement left; then on ground that defends better.
    function better(a: number, b: number): boolean {
      if (cost[a] !== cost[b]) return cost[a] < cost[b]
      if (reach.left[a] !== reach.left[b]) return reach.left[a] > reach.left[b]
      return terrainDef(ground.map.terrain[a]).defensePercent > terrainDef(ground.map.terrain[b]).defensePercent
    }
  }

  const guards = guardsOf(game, nation)
  const hunters = game.units
    .filter((unit) => unit.owner === nation && !guards.includes(unit.id))
    // The hardest hitters go first, so the others find the way cleared.
    .sort((a, b) => numbersOf(b).attack - numbersOf(a).attack || a.id - b.id)
    .map((unit) => unit.id)

  for (const id of hunters) {
    for (let order = 0; order < MOST_ORDERS; order++) {
      const unit = unitById(game, id)
      if (!unit || winnerOf(game) !== null) break

      // Attack the unit beside it that it is likeliest to beat, if the chance is fair.
      let best: Odds | null = null
      for (const hex of targetsOf(ground, game, unit)) {
        const odds = oddsAgainst(ground, game, unit, hex)
        if (odds && (!best || odds.chance > best.chance)) best = odds
      }
      if (best && best.chance >= FAIR_CHANCE) {
        const battle = attackHex(ground, game, id, best.defender.hex)
        if (!battle) break
        steps.push({ kind: 'fight', report: battle.report, game: battle.game })
        game = battle.game
        continue
      }
      // Beside an enemy it should not attack: hold.
      if (best) break

      const enemy = nearestSeen(ground, game, sightOf(ground, game, nation), unit.hex)
      const target = enemy ? enemy.hex : enemyHome(game, nation)
      if (target < 0 || !approach(unit, target, !enemy)) break
    }
  }

  for (const id of guards) {
    const unit = unitById(game, id)
    if (unit && winnerOf(game) === null) approach(unit, game.home[nation], false)
  }
  return { game, steps }
}

/** The city the other side started from, or -1. */
function enemyHome(game: GameState, nation: number): number {
  for (let other = 0; other < game.home.length; other++) {
    if (other !== nation && game.home[other] >= 0) return game.home[other]
  }
  return -1
}

export interface TurnEnd {
  /** The game as the player's turn ends, before the computer moves. */
  readonly rested: GameState
  /** What the computer did, in order. */
  readonly steps: readonly TurnStep[]
  /** The game at the start of the player's next turn. */
  readonly game: GameState
}

/**
 * End the player's turn: the player's units rest, every other side plays
 * its turn and rests, and the count of turns goes up by one. Nobody moves
 * once the game is won, and the count of turns stops there.
 */
export function endPlayerTurn(ground: Ground, start: GameState): TurnEnd {
  const rested = restSide(start, start.player)
  let game = rested
  const steps: TurnStep[] = []
  for (let nation = 0; nation < game.nations.length; nation++) {
    if (nation === game.player) continue
    if (winnerOf(game) === null) {
      const turn = playSide(ground, game, nation)
      steps.push(...turn.steps)
      game = turn.game
    }
    game = restSide(game, nation)
  }
  // A game that has just ended stays on the turn it ended in.
  return { rested, steps, game: winnerOf(game) === null ? { ...game, turn: start.turn + 1 } : game }
}
