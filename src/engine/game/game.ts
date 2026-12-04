/**
 * The state of a game: who is playing, every unit, and whose turn it is.
 *
 * The state is a plain value. Nothing here changes it in place: each action
 * returns a new state, which keeps the rules easy to test and, later, to
 * save, replay and hand to the computer player.
 */

import type { RngState } from '../core/rng.ts'
import { buildNeighborTable } from '../hex/grid.ts'
import type { Development } from '../map/development.ts'
import type { GameMap } from '../map/types.ts'
import { numbersOf } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'

/** How many land units may share a hex (PLAN.md, section 3.4). */
export const STACK_LIMIT = 3

export interface Nation {
  readonly name: string
  /** 0xRRGGBB: the color behind its units. */
  readonly color: number
}

export interface GameState {
  readonly nations: readonly Nation[]
  /** The nation the person at the screen plays. */
  readonly player: number
  readonly units: readonly Unit[]
  /** Turns played so far: 0 during the first turn. */
  readonly turn: number
  /** Where the game's luck comes from. Every fight moves it on. */
  readonly rng: RngState
  /** For each nation, the land it has seen: 1 on every hex one of its units has ever seen (see sight.ts). */
  readonly explored: readonly Uint8Array[]
  /** For each nation, the hex of the city it started from, or -1. */
  readonly home: readonly number[]
}

/** The land a game is played on, and what is built on it. */
export interface Ground {
  readonly map: GameMap
  readonly development: Development
  /** Every hex's six neighbors (see buildNeighborTable). */
  readonly neighbors: Int32Array
}

export function groundOf(map: GameMap, development: Development): Ground {
  return { map, development, neighbors: buildNeighborTable(map) }
}

export function unitById(game: GameState, id: number): Unit | null {
  return game.units.find((unit) => unit.id === id) ?? null
}

/** The units on a hex, in the order they arrived. */
export function unitsAt(game: GameState, hex: number): Unit[] {
  return game.units.filter((unit) => unit.hex === hex)
}

/**
 * Rest one side at the end of its turn: a unit that spent no Movement, so
 * neither moved nor attacked, is dug in, and every unit gets its Movement
 * back for the next turn.
 */
export function restSide(game: GameState, nation: number): GameState {
  return {
    ...game,
    units: game.units.map((unit) => {
      if (unit.owner !== nation) return unit
      const movement = numbersOf(unit).movement
      return { ...unit, movesLeft: movement, dugIn: unit.movesLeft >= movement }
    }),
  }
}

/** End the turn for everyone at once: every side rests, and the count of turns goes up by one. */
export function endTurn(game: GameState): GameState {
  let next = game
  for (let nation = 0; nation < game.nations.length; nation++) next = restSide(next, nation)
  return { ...next, turn: game.turn + 1 }
}

/**
 * The winner, once only one nation has any units left, or null while the
 * fight goes on. (A game with no units at all has no winner.)
 */
export function winnerOf(game: GameState): number | null {
  let last = -1
  for (const unit of game.units) {
    if (last >= 0 && unit.owner !== last) return null
    last = unit.owner
  }
  return last >= 0 ? last : null
}
