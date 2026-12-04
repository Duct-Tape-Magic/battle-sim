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
 * End the turn: a unit that spent no Movement, so neither moved nor
 * attacked, is dug in; every unit gets its Movement back; and the count of
 * turns goes up by one. (The other side does not act yet: the computer
 * player arrives in a later step.)
 */
export function endTurn(game: GameState): GameState {
  return {
    ...game,
    turn: game.turn + 1,
    units: game.units.map((unit) => {
      const movement = numbersOf(unit).movement
      return { ...unit, movesLeft: movement, dugIn: unit.movesLeft >= movement }
    }),
  }
}
