/**
 * The three powers of a nation, and the record of them turn by turn for
 * the power graphs (PLAN.md, section 0.6; the user, 17 December 2026).
 *
 * - Military: what every unit it has is worth in battle (units/worth.ts).
 * - Tech: all the science it has made so far.
 * - Civil: what its cities put out. Three times the Production they make,
 *   before their units are paid, and the money and the science their Trade
 *   would come to at half tax and half science, so that a Library or a
 *   Market hall counts for what it adds.
 */

import { priceOfDiscovery } from '../../data/discoveries.ts'
import { outputOf } from '../city/city.ts'
import { militaryWorth } from '../units/worth.ts'
import { inPlay, timeUp } from './game.ts'
import type { GameState, Ground } from './game.ts'

/** The three graphs, in the order the Power window shows them. */
export const POWER_KINDS = ['military', 'tech', 'civil'] as const
export type PowerKind = (typeof POWER_KINDS)[number]

/** The record: for each kind and each nation, its power at the end of each turn from `from` on. */
export type PowerRecord = { readonly from: number } & Readonly<Record<PowerKind, readonly (readonly number[])[]>>

/**
 * All the science a nation has made so far. A game saved before it was
 * counted starts from the full prices of what the nation knows and what it
 * has put toward the next discovery.
 */
export function scienceMade(game: GameState, nation: number): number {
  const counted = game.scienceMade?.[nation]
  if (counted !== undefined) return counted
  const science = game.science[nation]
  return science ? science.known.reduce((sum, key) => sum + priceOfDiscovery(key), science.beakers) : 0
}

/** The game with the science a nation has just made counted. */
export function countScience(game: GameState, nation: number, made: number): GameState {
  return { ...game, scienceMade: game.nations.map((_, one) => scienceMade(game, one) + (one === nation ? Math.max(0, made) : 0)) }
}

/** Every nation's three powers as the game stands. */
export function powersNow(ground: Ground, game: GameState): Readonly<Record<PowerKind, readonly number[]>> {
  const civil = game.nations.map(() => 0)
  game.nations.forEach((_, nation) => {
    const held = new Set(game.cities[nation] ?? [])
    if (held.size > 0) for (const town of game.towns) if (held.has(town.hex)) civil[nation] += outputOf(ground, game, town).civil
  })
  return { military: militaryWorth(game.units, game.nations.length), tech: game.nations.map((_, nation) => scienceMade(game, nation)), civil }
}

/**
 * Write down every nation's powers as `turn` ends. The record begins with
 * the first turn written down: a game saved before there was one begins it
 * where it stands.
 */
export function recordPower(ground: Ground, game: GameState, turn: number): GameState {
  const before = game.powers
  const now = powersNow(ground, game)
  const longer = (kind: PowerKind): number[][] => game.nations.map((_, nation) => [...(before?.[kind][nation] ?? []), now[kind][nation]])
  return { ...game, powers: { from: before?.from ?? turn, military: longer('military'), tech: longer('tech'), civil: longer('civil') } }
}

/**
 * A game that has ended, with the powers it ended on at the end of the
 * graphs. A turn is written down as it ends, and a game won in the middle
 * of one stops before that: the graphs would show the world as it stood
 * a turn earlier, with the last rival still in it. A game that ended as
 * its turn did, or with turn 600, has them written down already.
 */
export function withFinalPower(ground: Ground, game: GameState): GameState {
  return turnWritten(game) || timeUp(game) ? game : recordPower(ground, game, game.turn)
}

/** Are the powers of the turn the game stands on written down: has that turn ended? */
export function turnWritten(game: GameState): boolean {
  return game.powers !== undefined && game.powers.from + (game.powers.military[0]?.length ?? 0) > game.turn
}

/** One nation's line on a graph: its power at the end of each turn from `from` on. */
export interface PowerLine {
  readonly nation: number
  readonly values: readonly number[]
}

/** One graph's lines, one for each nation, and the turn the record begins with. Empty before the first turn has ended. */
export function powerLines(game: GameState, kind: PowerKind): { readonly from: number; readonly lines: readonly PowerLine[] } {
  return { from: game.powers?.from ?? 0, lines: (game.powers?.[kind] ?? []).map((values, nation) => ({ nation, values })) }
}

/** What a nation's power was when the last turn ended: the end of its line. 0 before the first turn has ended. */
export function lastPower(game: GameState, kind: PowerKind, nation: number): number {
  return game.powers?.[kind][nation]?.at(-1) ?? 0
}

/** The shares of each record, worked out once: a record never changes. */
const SHARES = new WeakMap<PowerRecord, Map<string, readonly number[]>>()

/**
 * Each nation's power with the three graphs taken together, by the ends of
 * their lines: its share of all the military power in the world, its share
 * of the tech and its share of the civil, added up. A nation out of the
 * game has none. (Every mix of the three was tried for the rivals' choice
 * of the nation far ahead, 17 December 2026: no mix won more than another.)
 */
export function powerShares(game: GameState): readonly number[] {
  if (!game.powers) return game.nations.map(() => 0)
  let kept = SHARES.get(game.powers)
  if (!kept) SHARES.set(game.powers, (kept = new Map()))
  const playing = game.nations.map((_, nation) => inPlay(game, nation))
  const key = playing.map(Number).join('')
  const had = kept.get(key)
  if (had) return had
  const shares = game.nations.map(() => 0)
  for (const kind of POWER_KINDS) {
    const held = playing.map((plays, nation) => (plays ? lastPower(game, kind, nation) : 0))
    const all = held.reduce((sum, one) => sum + one, 0)
    if (all > 0) held.forEach((one, nation) => (shares[nation] += one / all))
  }
  kept.set(key, shares)
  return shares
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
