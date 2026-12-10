/**
 * The share of a nation's Production that goes to its military, as the
 * government bot sets it turn by turn (see table.ts for the three bots).
 *
 * - **By the age.** The table names a share for each of the six ages of
 *   the tree of discoveries. A nation is in the age of the newest
 *   discovery it has.
 * - **The rates too.** The table names a tax and a Luxury for each age in
 *   the same way (`taxInAge`, `luxuryInAge`); the government bot sets
 *   them and puts the rest into science (government.ts).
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

/** The tax its table names for an age, in percent. A table of a game saved before the tax went by the age (decision 193) has one tax, for every age. */
export function taxInAge(table: BotTable, age: number): number {
  const rule = table.government
  return [rule.tax, rule.tax2, rule.tax3, rule.tax4, rule.tax5, rule.tax6][Math.max(1, Math.min(6, age)) - 1] ?? rule.tax
}

/** The Luxury its table names for an age, in percent, read as the tax is. */
export function luxuryInAge(table: BotTable, age: number): number {
  const rule = table.government
  return [rule.luxury, rule.luxury2, rule.luxury3, rule.luxury4, rule.luxury5, rule.luxury6][Math.max(1, Math.min(6, age)) - 1] ?? rule.luxury
}

/** The share of its Production a nation gives its military this turn, in percent. */
export function shareNow(game: GameState, nation: number, table: BotTable): number {
  const share = shareInAge(table, ageOf(game, nation)) + table.government.shareLost * lossesOf(game, nation)
  return Math.max(0, Math.min(100, share))
}
