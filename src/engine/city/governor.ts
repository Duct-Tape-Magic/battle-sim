/**
 * A city on auto for what it builds (PLAN.md, "Cities choose their own improvements", 13 December 2026): the player's
 * switch for the end of a long game, when eighty cities each ask what to build next. Such a city chooses its own city
 * improvements and nothing else: no units, no wonders, and none of the improvements that are for war (Barracks,
 * Academy, Fortress). Those stay the player's to order; a thing ordered by hand in such a city is built once, and then
 * the city chooses again.
 *
 * How it chooses: every improvement it could build is played forward in the city as the game would play it
 * (`play` in ../bots/civics.ts: the Production goes to it, the city grows, what it makes is worked out afresh at every
 * change), for `GOVERNOR_TURNS` turns and as many again as the city stands at the end. A point of Food left over, of
 * Production, of money and of science each count one, and the keep of a building is money. The city builds what brings
 * most for each turn it is at it, of the improvements that bring more than their keep costs. With none that does, or
 * none the nation's income can keep, it builds nothing and looks again next turn.
 */
import { Building, BUILDINGS } from '../../data/buildings.ts'
import { aheadOf, play } from '../bots/civics.ts'
import { FIRST_BOTS } from '../bots/table.ts'
import type { BuildOrder, GameState, Ground, Town } from '../game/game.ts'
import { ownsCity, townAt, withTown } from '../game/game.ts'
import { orderBar } from './build.ts'
import { budgetOf, townsOf } from './city.ts'

/** The turns a city looks ahead to choose an improvement. One it could not finish in them it does not start. */
export const GOVERNOR_TURNS = 50

/** What a city makes is worth to it: one a point, whatever it is. */
const WORTH = { ...FIRST_BOTS.cities, food: 1, production: 1, money: 1, science: 1 }

/** The improvements that are for war: a city on auto leaves them to the player. */
const FOR_WAR: readonly number[] = [Building.Barracks, Building.Academy, Building.Fortress]

/** Why a city on auto builds nothing: no improvement is worth its keep, or the nation's income could not keep the one that is. */
export type Idle = 'none' | 'income'

export interface Choice {
  readonly order: BuildOrder | null
  /** With no order, why. */
  readonly why: Idle
}

/**
 * The money a nation has over each turn once every improvement its cities are building stands: what a city on auto may
 * add to its keep.
 */
export function spareIncome(ground: Ground, game: GameState, nation: number): number {
  let spare = budgetOf(ground, game, nation).net
  for (const town of townsOf(game, nation)) if (town.build?.kind === 'building') spare -= BUILDINGS[town.build.building].upkeep
  return spare
}

/** The improvement a city on auto would build next, with `spare` money a turn for its keep. */
export function improvementFor(ground: Ground, game: GameState, nation: number, town: Town, spare: number): Choice {
  const ahead = aheadOf(ground, game, town, WORTH, GOVERNOR_TURNS)
  const alone = play(ahead, { kind: 'none' }).total
  let best: BuildOrder | null = null
  let most = 0
  let barred = false
  for (const building of BUILDINGS) {
    if (FOR_WAR.includes(building.id)) continue
    const order: BuildOrder = { kind: 'building', building: building.id }
    if (orderBar(game, nation, town.hex, order) !== '') continue
    const played = play(ahead, { kind: 'building', building: building.id, cost: building.cost })
    if (played.done < 0 || played.total <= alone) continue
    if (building.upkeep > spare) {
      barred = true
      continue
    }
    const score = (played.total - alone) / played.done
    if (score > most) {
      most = score
      best = order
    }
  }
  return { order: best, why: best === null && barred ? 'income' : 'none' }
}

/** Whether a city chooses its own improvements. */
export function autoBuilds(town: Town): boolean {
  return town.autoBuilds === true
}

/**
 * Put a city on auto for what it builds, or take it off. What it is building stays: put on auto, a city with no order
 * chooses one at once, and one with an order finishes it first.
 */
export function setAutoBuilds(ground: Ground, game: GameState, nation: number, hex: number, on: boolean): GameState {
  const town = townAt(game, hex)
  if (!town || !ownsCity(game, nation, hex) || autoBuilds(town) === on) return game
  if (!on) {
    const { autoBuilds: _was, ...rest } = town
    return withTown(game, rest)
  }
  const set: Town = { ...town, autoBuilds: true }
  const order = set.build === null ? improvementFor(ground, game, nation, set, spareIncome(ground, game, nation)).order : null
  return withTown(game, order ? { ...set, build: order } : set)
}

/** Every city of a nation put on auto for what it builds, or every one taken off. */
export function allAutoBuilds(ground: Ground, start: GameState, nation: number, on: boolean): GameState {
  let game = start
  for (const hex of start.cities[nation] ?? []) game = setAutoBuilds(ground, game, nation, hex, on)
  return game
}
