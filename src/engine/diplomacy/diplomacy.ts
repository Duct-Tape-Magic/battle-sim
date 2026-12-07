/**
 * War and peace between nations, as in Civilization (PLAN.md, section 3.11).
 *
 * - Two nations are at war until they have met and made peace. They meet
 *   when a unit of one stands next to a unit or a city of the other.
 * - At peace neither may attack the other, walk into its cities or wreck
 *   its land. Either may declare war again whenever it likes.
 * - There are no alliances.
 *
 * What a nation the computer plays chooses to do is in ai/diplomacyAi.ts.
 * This file is the rules, the same for everyone.
 */

import { CITY_POWER, LEAST_TRIBUTE, TRIBUTE_PERCENT } from '../../data/nations.ts'
import { hasMet, holderOf, inPlay, Relation, relationOf } from '../game/game.ts'
import type { GameState, Ground, Talk } from '../game/game.ts'
import { isUnarmed, numbersOf } from '../units/unit.ts'

/** The game with two nations standing a new way with one another, as of this turn. */
export function withRelation(game: GameState, a: number, b: number, relation: number): GameState {
  const set = (table: readonly (readonly number[])[], value: number): number[][] =>
    table.map((row, x) => row.map((old, y) => ((x === a && y === b) || (x === b && y === a) ? value : old)))
  return { ...game, relations: set(game.relations, relation), spoke: set(game.spoke, game.turn) }
}

/** The game with it noted that two nations talked this turn, whatever came of it. */
export function withTalked(game: GameState, a: number, b: number): GameState {
  return withRelation(game, a, b, relationOf(game, a, b))
}

/** How many turns ago two nations last made war or peace, or talked of it. */
export function turnsSinceTalk(game: GameState, a: number, b: number): number {
  return game.turn - (game.spoke[a]?.[b] ?? 0)
}

/** Why a nation cannot declare war on another, or '' if it can. */
export function warBar(game: GameState, nation: number, other: number): string {
  if (nation === other || !game.nations[other]) return 'no such nation'
  if (!inPlay(game, other)) return 'it is no more'
  if (!hasMet(game, nation, other)) return 'you have not met'
  if (relationOf(game, nation, other) !== Relation.Peace) return 'already at war'
  return ''
}

/** Declare war. It is war from this moment. Returns null, and changes nothing, if the nation cannot. */
export function declareWar(game: GameState, nation: number, other: number): GameState | null {
  if (warBar(game, nation, other) !== '') return null
  const next = withRelation(game, nation, other, Relation.War)
  // Whatever the two were talking of is off.
  const rival = nation === game.player ? other : other === game.player ? nation : -1
  return { ...next, talks: next.talks.filter((talk) => talk.from !== rival) }
}

/** Two nations make peace. */
export function makePeace(game: GameState, a: number, b: number): GameState {
  return withRelation(game, a, b, Relation.Peace)
}

/**
 * How strong a nation is: the Attack and Defense of every unit it has, and
 * something for each of its cities. Every ruler knows this much of every
 * other, as the player does from the Nations screen.
 */
export function powerOf(game: GameState, nation: number): number {
  let power = (game.cities[nation]?.length ?? 0) * CITY_POWER
  for (const unit of game.units) {
    if (unit.owner !== nation || isUnarmed(unit)) continue
    const numbers = numbersOf(unit)
    power += numbers.attack + numbers.defense
  }
  return power
}

/**
 * How strong a nation is beside another, in percent: 100 for an equal.
 */
export function strengthBeside(game: GameState, nation: number, other: number): number {
  return (100 * powerOf(game, nation)) / Math.max(1, powerOf(game, other))
}

/** What a stronger nation asks of another for peace: a quarter of its money, and never less than 50. */
export function tributeFrom(game: GameState, payer: number): number {
  const share = ((game.treasury[payer] ?? 0) * TRIBUTE_PERCENT) / 100
  return Math.max(LEAST_TRIBUTE, Math.ceil(share / 10) * 10)
}

/** What a rival has said to the player and waits to have answered, or null. */
export function talkFrom(game: GameState, from: number): Talk | null {
  return game.talks.find((talk) => talk.from === from) ?? null
}

/** A rival says something to the player. Whatever it said before is replaced. */
export function withTalk(game: GameState, talk: Talk): GameState {
  return { ...game, talks: [...game.talks.filter((other) => other.from !== talk.from), talk] }
}

/** Can the player pay what a talk asks? */
export function canPay(game: GameState, talk: Talk): boolean {
  return talk.kind !== 'tribute' || (game.treasury[game.player] ?? 0) >= talk.money
}

/**
 * The player answers what a rival said. Yes to an offer of peace makes
 * peace; yes to a price pays it, and makes or keeps the peace; no to either
 * is war. Word that it is war needs no answer: either one puts it away.
 * Returns the game unchanged if the rival said nothing, or the player says
 * yes to a price it cannot pay.
 */
export function answerTalk(game: GameState, from: number, yes: boolean): GameState {
  const talk = talkFrom(game, from)
  if (!talk) return game
  const player = game.player
  if (yes && !canPay(game, talk)) return game
  const rest: GameState = { ...game, talks: game.talks.filter((other) => other !== talk) }
  if (talk.kind === 'war') return rest
  if (!yes) return withRelation(rest, player, from, Relation.War)
  const paid: GameState =
    talk.kind === 'tribute'
      ? {
          ...rest,
          treasury: rest.treasury.map((money, nation) =>
            nation === player ? money - talk.money : nation === from ? money + talk.money : money,
          ),
        }
      : rest
  return makePeace(paid, player, from)
}

/**
 * The pairs of nations that have not met and now stand next to one another:
 * a unit of one beside a unit or a city of the other. Each pair once, the
 * lower-numbered nation first.
 */
export function meetingsOf(ground: Ground, game: GameState): [number, number][] {
  if (game.nations.length < 2) return []
  let anyUnmet = false
  for (let a = 0; a < game.nations.length && !anyUnmet; a++) {
    for (let b = a + 1; b < game.nations.length; b++) {
      if (!hasMet(game, a, b)) {
        anyUnmet = true
        break
      }
    }
  }
  if (!anyUnmet) return []
  // Only a nation with a unit or a city on the map can be met. A nation that has met all of those has nobody
  // left to meet, and its units need not be looked at: late in a game that is nearly every unit.
  const present = game.nations.map((_, nation) => (game.cities[nation]?.length ?? 0) > 0)
  for (const unit of game.units) present[unit.owner] = true
  const seeks = game.nations.map((_, a) => game.nations.some((_, b) => b !== a && present[b] && !hasMet(game, a, b)))
  if (!seeks.some((any) => any)) return []
  // Who has a unit on each hex, or -1: the last such unit in the list, where there are several.
  const unitOwner = new Int16Array(ground.map.width * ground.map.height).fill(-1)
  for (const unit of game.units) unitOwner[unit.hex] = unit.owner
  const pairs: [number, number][] = []
  const meet = (a: number, b: number): void => {
    if (a < 0 || b < 0 || a === b || hasMet(game, a, b)) return
    const low = Math.min(a, b)
    const high = Math.max(a, b)
    if (!pairs.some(([x, y]) => x === low && y === high)) pairs.push([low, high])
  }
  for (const unit of game.units) {
    if (!seeks[unit.owner]) continue
    for (let d = 0; d < 6; d++) {
      const beside = ground.neighbors[unit.hex * 6 + d]
      if (beside < 0) continue
      const other = unitOwner[beside]
      if (other >= 0) meet(unit.owner, other)
      if (ground.development.cityAt[beside] >= 0) meet(unit.owner, holderOf(game, beside))
    }
  }
  return pairs
}
