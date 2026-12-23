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

import { discoveryDef, priceOfDiscovery } from '../../data/discoveries.ts'
import { hasMet, holderOf, inPlay, lossesOf } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { powerShares } from '../game/power.ts'
import { discoveryCost, openDiscoveries, scienceOf } from '../science/science.ts'
import { knownCities, knownOf } from './knows.ts'
import type { BotTable } from './table.ts'

/** The age a nation is in: that of the newest discovery it has, 1 to 6. */
export function ageOf(game: GameState, nation: number): number {
  let age = 1
  for (const key of scienceOf(game, nation).known) age = Math.max(age, discoveryDef(key).age)
  return age
}

/**
 * The share of the discoveries open to a nation that two other nations know already, in percent. It is what the prices in
 * its Science window tell it: such a discovery costs a third (`discoveryCost`). 0 with nothing open.
 */
export function behindShare(game: GameState, nation: number): number {
  const open = openDiscoveries(game, nation)
  if (open.length === 0) return 0
  let cheaper = 0
  for (const one of open) if (discoveryCost(game, nation, one.key) < priceOfDiscovery(one.key)) cheaper++
  return (100 * cheaper) / open.length
}

/** The tables of nations that are catching up, by the table each plays by: made once, so the same table is the same object every turn. */
const CATCHING_UP = new WeakMap<BotTable, BotTable>()

/**
 * The table a nation plays by this turn: its own, or, for a table that catches up (`government.catchUp`) while that share of
 * its open discoveries is known to a nation it has met, its own with the tax and the worth of science it names for that.
 */
export function tableNow(game: GameState, nation: number, table: BotTable): BotTable {
  const from = table.government.catchUp ?? 0
  if (from <= 0 || behindShare(game, nation) < from) return table
  let made = CATCHING_UP.get(table)
  if (!made) {
    const tax = table.government.catchUpTax ?? 0
    made = {
      ...table,
      government: { ...table.government, tax, tax2: tax, tax3: tax, tax4: tax, tax5: tax, tax6: tax },
      cities: { ...table.cities, science: table.government.catchUpScience ?? table.cities.science },
    }
    CATCHING_UP.set(table, made)
  }
  return made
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

/**
 * Is the nation alone: has it met none of the nations still in play, so many turns into the game (`aloneFrom`; at 0 a table never
 * asks)? Such a nation has nobody to march on and nobody marching on it. Followed through games on 13 December 2026, it kept a
 * field army of 30 to 200 units at home for hundreds of turns and never learned to build a ship: its table gives the sea no worth
 * in research while it has no war over it. A table that asks keeps a smaller army while alone (`shareAlone`), makes for the first
 * ship that carries (`aloneSea`, government.ts) and sends more ships to look for the others (`aloneScouts`).
 */
export function isAlone(game: GameState, nation: number, table: BotTable): boolean {
  const from = table.government.aloneFrom ?? 0
  if (from <= 0 || game.turn < from) return false
  for (let other = 0; other < game.nations.length; other++) if (other !== nation && inPlay(game, other) && hasMet(game, nation, other)) return false
  return true
}

/** For so many turns after losing a city a nation arms: its tax is no less than its table's `taxLost`. */
const ARMS_TURNS = 10

/** The least tax its table asks while it arms after losing a city, in percent: 0 when it has lost none of late. */
export function armsTax(game: GameState, nation: number, table: BotTable): number {
  const tax = table.government.taxLost ?? 0
  if (tax <= 0) return 0
  return (game.losses?.[nation] ?? []).some((turn) => game.turn - turn < ARMS_TURNS) ? tax : 0
}

/**
 * Is there a nation still in play that it has met and has not found: it knows no city of it, or fewer than its table asks
 * (`seekKnow`, in 100 of all the nation has, as the Nations window says)? A table that asks (`seekScouts`) sends more ships to
 * look for it: it can march on no city it does not know.
 */
export function isSeeking(ground: Ground, game: GameState, nation: number, table: BotTable): boolean {
  if ((table.military.seekScouts ?? 0) < 0.5) return false
  const found = game.nations.map(() => 0)
  for (const hex of knownCities(ground, knownOf(ground, game, nation))) {
    const holder = holderOf(game, hex)
    if (holder >= 0) found[holder]++
  }
  for (let other = 0; other < game.nations.length; other++) {
    const all = (game.cities[other] ?? []).length
    if (other === nation || all === 0 || !inPlay(game, other) || !hasMet(game, nation, other)) continue
    if (found[other] === 0 || found[other] * 100 < all * (table.military.seekKnow ?? 0)) return true
  }
  return false
}

/** How many of its ships explore: what its table keeps for that, and if that is more, `aloneScouts` while the nation is alone and `seekScouts` while it seeks one it has met (`isSeeking`). */
export function seaScoutsOf(game: GameState, nation: number, table: BotTable, seeking = false): number {
  const usual = Math.max(0, Math.round(table.military.seaScouts ?? 1))
  const alone = Math.round(table.military.aloneScouts ?? 0)
  const seek = seeking ? Math.round(table.military.seekScouts ?? 0) : 0
  return Math.max(usual, seek, alone > usual && isAlone(game, nation, table) ? alone : 0)
}

/** The share of its Production a nation gives its military this turn, in percent. */
export function shareNow(game: GameState, nation: number, table: BotTable): number {
  // With an invasion on (invasion.ts), gathering or striking, the military has no less than the plan asks.
  const plan = (table.military.invade ?? 0) >= 0.5 ? game.invasions?.[nation] : null
  const war = plan && plan.phase !== 'rest' ? (table.military.invadeShare ?? 0) : 0
  const inAge = shareInAge(table, ageOf(game, nation))
  // A nation alone keeps no more than its table has for that.
  const usual = isAlone(game, nation, table) ? Math.min(inAge, table.government.shareAlone ?? 100) : inAge
  const share = Math.max(war, usual + table.government.shareLost * lossesOf(game, nation))
  return Math.max(0, Math.min(100, share))
}

/**
 * The nation that is far ahead as a rival that teams up sees it (`teamAt`), or -1: the nation in play with the most power, the
 * three graphs of the Power window taken together (`powerShares`), when that is at least its table's share of the next nation's
 * and it is not the rival itself. The Power window shows a player the same of every nation. A rival short of its first cities joins nothing, and one without the number never does.
 */
export function farAhead(game: GameState, nation: number, table: BotTable): number {
  const at = table.government.teamAt ?? 0
  if (at <= 0) return -1
  if ((game.cities[nation] ?? []).length < Math.round(table.cities.firstCities ?? 0)) return -1
  const top = leaderBy(game, at)
  return top === nation ? -1 : top
}

/** The lead a nation is far ahead at when a table names none: 130 is 30 in 100 (the user's number of 14 December 2026). */
export const FAR_AHEAD = 130

/** The nation in play whose power, the three graphs together, is at least `at` in 100 of the next nation's, or -1: with one nation in play, or before a turn has ended, nobody. */
export function leaderBy(game: GameState, at: number): number {
  const held = powerShares(game)
  let top = -1
  let most = -1
  let next = -1
  for (let one = 0; one < game.nations.length; one++) {
    if (!inPlay(game, one)) continue
    const has = held[one]
    if (has > most) {
      next = most
      most = has
      top = one
    } else if (has > next) next = has
  }
  if (top < 0 || next < 0 || most <= 0) return -1
  return most * 100 >= at * next ? top : -1
}

/**
 * For the Power window: the lead the rivals of a game team up at, in parts in 100 (0 if none of them teams up), and the nation
 * that is that far ahead of every other now, or -1.
 */
export function teamedOn(game: GameState): { readonly lead: number; readonly nation: number } {
  let at = 0
  for (const table of game.bots ?? []) {
    const one = table?.government.teamAt ?? 0
    if (one > 0 && (at === 0 || one < at)) at = one
  }
  if (at <= 0) return { lead: 0, nation: -1 }
  return { lead: Math.round(at - 100), nation: leaderBy(game, at) }
}
