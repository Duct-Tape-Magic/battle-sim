/**
 * The share of a nation's Production that goes to its military, as the
 * government bot sets it turn by turn (see table.ts for the three bots).
 *
 * - **By the age.** The table names a share for each of the six ages of
 *   the tree of discoveries. A nation is in the age of the newest
 *   discovery it has.
 * - **While it is being taken.** For each city the nation has lost in the
 *   last twenty turns, taken or destroyed, so many points are added
 *   (`shareLost`).
 */

import { discoveryDef } from '../../data/discoveries.ts'
import { lossesOf } from '../game/game.ts'
import type { GameState } from '../game/game.ts'
import { scienceOf } from '../science/science.ts'
import type { BotTable } from './table.ts'

/** The age a nation is in: that of the newest discovery it has, 1 to 6. */
export function ageOf(game: GameState, nation: number): number {
  let age = 1
  for (const key of scienceOf(game, nation).known) age = Math.max(age, discoveryDef(key).age)
  return age
}

/** The share its table names for an age, in percent. */
export function shareInAge(table: BotTable, age: number): number {
  const rule = table.government
  return [rule.share, rule.share2, rule.share3, rule.share4, rule.share5, rule.share6][Math.max(1, Math.min(6, age)) - 1]
}

/** The share of its Production a nation gives its military this turn, in percent. */
export function shareNow(game: GameState, nation: number, table: BotTable): number {
  const share = shareInAge(table, ageOf(game, nation)) + table.government.shareLost * lossesOf(game, nation)
  return Math.max(0, Math.min(100, share))
}
