/**
 * The power a nation holds, and the record of it turn by turn for the power
 * graph (PLAN.md, section 0.6).
 *
 * Power is what a nation has to show for itself: so much for each citizen
 * of its cities, and for each of its units what the unit cost to build.
 */

import { POWER_PER_CITIZEN } from '../../data/economy.ts'
import { unitCost } from '../city/build.ts'
import type { GameState } from './game.ts'

/** A nation's power now: 60 for each citizen, and the Production each of its units cost, soldiers and weapon. */
export function powerHeld(game: GameState, nation: number): number {
  const held = game.cities[nation] ?? []
  let power = 0
  for (const town of game.towns) if (held.includes(town.hex)) power += town.citizens * POWER_PER_CITIZEN
  for (const unit of game.units) if (unit.owner === nation) power += unitCost(unit.soldier, unit.weapon)
  return power
}

/**
 * Write down every nation's power as `turn` ends. The record begins with
 * the first turn written down: a game saved before there was a record
 * begins it where it stands.
 */
export function recordPower(game: GameState, turn: number): GameState {
  const before = game.power
  return {
    ...game,
    powerFrom: before ? (game.powerFrom ?? 0) : turn,
    power: game.nations.map((_, nation) => [...(before?.[nation] ?? []), powerHeld(game, nation)]),
  }
}

/** One nation's line on the graph: its power at the end of each turn from `from` on. */
export interface PowerLine {
  readonly nation: number
  readonly values: readonly number[]
}

/** The record as lines, one for each nation, and the turn the record begins with. Empty before the first turn has ended. */
export function powerLines(game: GameState): { readonly from: number; readonly lines: readonly PowerLine[] } {
  const record = game.power ?? []
  return { from: game.powerFrom ?? 0, lines: record.map((values, nation) => ({ nation, values })) }
}

/** The most lines the power graph's scale is ruled with, above the one at nothing. */
const SCALE_LINES = 8
/** The steps a scale goes by: these times a power of ten. */
const SCALE_STEPS: readonly number[] = [1, 2, 2.5, 5]

/**
 * The scale of the power graph for the most any nation has held: a line every `step`, a round number, and the top the
 * first of them at or above the most. The step is the smallest round one that rules the graph with `SCALE_LINES` lines at
 * most, so the top is never far above the highest line drawn: the graph fills four fifths of its height or more, where a
 * scale that went 20,000, 50,000, 100,000 left it under half (the user, 14 December 2026).
 */
export function powerScale(most: number): { readonly top: number; readonly step: number } {
  const high = Math.max(1, most)
  for (let power = 1; ; power *= 10) {
    for (const times of SCALE_STEPS) {
      const step = times * power
      // (Whole numbers only: a step of 2.5 is for the hundreds and above.)
      if (!Number.isInteger(step)) continue
      const lines = Math.ceil(high / step)
      if (lines <= SCALE_LINES) return { top: lines * step, step }
    }
  }
}
