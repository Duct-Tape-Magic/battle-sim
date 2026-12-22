/**
 * War and peace between nations, as in Civilization (PLAN.md, section 3.11).
 *
 * - Two nations are at war until they have met and made peace. They meet
 *   when a unit of one stands next to a unit or a city of the other.
 * - At peace neither may attack the other, walk into its cities or wreck
 *   its land. Either may declare war again, once it has kept the peace as
 *   long as its government holds it to: a chiefdom not at all, a kingdom 3
 *   turns, a republic 6, a democracy 15, counted from the turn the peace
 *   was made or last paid for. War one side declares is war for both.
 * - Once a peace is broken the two cannot make peace again for 5 turns,
 *   whoever broke it.
 * - There are no alliances.
 *
 * What a nation the computer plays chooses to do is in ai/diplomacyAi.ts.
 * This file is the rules, the same for everyone.
 */

import { tradeScience, withoutStaleOffers, withTraded } from './trade.ts'
import { BROKEN_PEACE_TURNS, CITY_POWER, LEAST_TRIBUTE, TRIBUTE_PERCENT } from '../../data/nations.ts'
import { governmentOf } from '../city/government.ts'
import { hasMet, holderOf, inPlay, Relation, relationOf } from '../game/game.ts'
import type { GameState, Ground, Talk } from '../game/game.ts'
import { isUnarmed, numbersOf } from '../units/unit.ts'

/** A table of nation against nation with one pair set, both ways. */
function setPair(table: readonly (readonly number[])[], a: number, b: number, value: number): number[][] {
  return table.map((row, x) => row.map((old, y) => ((x === a && y === b) || (x === b && y === a) ? value : old)))
}

/** The game with it noted that two nations made their peace this turn: each must keep it as long as its government says. */
function withPeaceFrom(game: GameState, a: number, b: number): GameState {
  const table = game.peaceFrom ?? game.nations.map(() => game.nations.map(() => NO_PEACE_TURN))
  return { ...game, peaceFrom: setPair(table, a, b, game.turn) }
}

/** No turn noted for a peace: it holds nobody. */
const NO_PEACE_TURN = -1

/** The game with it noted that the peace of two nations was broken this turn: they cannot make it again for a while. */
function withBroken(game: GameState, a: number, b: number): GameState {
  const table = game.broken ?? game.nations.map(() => game.nations.map(() => NO_PEACE_TURN))
  return { ...game, broken: setPair(table, a, b, game.turn) }
}

/** The game with two nations standing a new way with one another, as of this turn. A peace that begins is noted as made now, and one that ends as broken now. */
export function withRelation(game: GameState, a: number, b: number, relation: number): GameState {
  const was = relationOf(game, a, b)
  const begins = relation === Relation.Peace && was !== Relation.Peace
  const next: GameState = { ...game, relations: setPair(game.relations, a, b, relation), spoke: setPair(game.spoke, a, b, game.turn) }
  if (begins) return withPeaceFrom(next, a, b)
  return was === Relation.Peace && relation === Relation.War ? withBroken(next, a, b) : next
}

/** The game with it noted that two nations talked this turn, whatever came of it. */
export function withTalked(game: GameState, a: number, b: number): GameState {
  return withRelation(game, a, b, relationOf(game, a, b))
}

/** How many turns ago two nations last made war or peace, or talked of it. */
export function turnsSinceTalk(game: GameState, a: number, b: number): number {
  return game.turn - (game.spoke[a]?.[b] ?? 0)
}

/**
 * How many turns more a nation must keep its peace with another before it
 * can break it: what its government holds it to, less the turns since the
 * peace was made or last paid for. 0 when it is free to break it. A nation
 * in a revolution is a chiefdom while it lasts, here as everywhere.
 */
export function peaceWait(game: GameState, nation: number, other: number): number {
  const from = game.peaceFrom?.[nation]?.[other] ?? NO_PEACE_TURN
  if (from < 0) return 0
  return Math.max(0, governmentOf(game, nation).peaceHold - (game.turn - from))
}

/** How many turns more two nations at war must wait before they can make peace, since one of them broke the last one. 0 when they can. */
export function truceWait(game: GameState, a: number, b: number): number {
  const from = game.broken?.[a]?.[b] ?? NO_PEACE_TURN
  if (from < 0 || relationOf(game, a, b) === Relation.Peace) return 0
  return Math.max(0, BROKEN_PEACE_TURNS - (game.turn - from))
}

/** Why a nation cannot declare war on another, or '' if it can. */
export function warBar(game: GameState, nation: number, other: number): string {
  if (nation === other || !game.nations[other]) return 'no such nation'
  if (!inPlay(game, other)) return 'it is no more'
  if (!hasMet(game, nation, other)) return 'you have not met'
  if (relationOf(game, nation, other) !== Relation.Peace) return 'already at war'
  const wait = peaceWait(game, nation, other)
  if (wait > 0) {
    const rule = governmentOf(game, nation)
    return `a ${rule.name.toLowerCase()} keeps a peace ${rule.peaceHold} turns: ${wait} more`
  }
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

/**
 * Two nations make peace, or one pays the other to keep the peace they
 * have. Either way it is a peace made this turn, and each side must keep it
 * as long as its government says.
 */
export function makePeace(game: GameState, a: number, b: number): GameState {
  return withPeaceFrom(withRelation(game, a, b, Relation.Peace), a, b)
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
 * is war (a rival asks a price of a nation it is at peace with only when it
 * is free to break that peace). Word that it is war needs no answer: either one puts it away.
 * An offer to trade science: yes, with the discovery the player takes, makes the trade; no
 * changes nothing between the two, and the rival does not ask again for a while.
 * Returns the game unchanged if the rival said nothing, or the player says
 * yes to a price it cannot pay.
 */
export function answerTalk(game: GameState, from: number, yes: boolean, takes?: string): GameState {
  const talk = talkFrom(game, from)
  if (!talk) return game
  const player = game.player
  if (yes && !canPay(game, talk)) return game
  const rest: GameState = { ...game, talks: game.talks.filter((other) => other !== talk) }
  if (talk.kind === 'war') return rest
  if (talk.kind === 'trade') {
    const done = yes && takes !== undefined && talk.takes !== undefined ? tradeScience(rest, player, from, takes, talk.takes) : null
    // What the player has just learned may be all that another rival was offering.
    return withoutStaleOffers(done ?? withTraded(rest, player, from))
  }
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

/**
 * Where two nations stand next to one another, as the first of them finds
 * it: the hex of a unit of `other` beside one of its units or cities, or
 * else of a city of `other` beside one of its units. -1 if they do not.
 */
export function meetingPlace(ground: Ground, game: GameState, nation: number, other: number): number {
  const own = new Set<number>(game.cities[nation] ?? [])
  for (const unit of game.units) if (unit.owner === nation) own.add(unit.hex)
  for (const unit of game.units) {
    if (unit.owner !== other) continue
    for (let d = 0; d < 6; d++) {
      const beside = ground.neighbors[unit.hex * 6 + d]
      if (beside >= 0 && own.has(beside)) return unit.hex
    }
  }
  for (const unit of game.units) {
    if (unit.owner !== nation) continue
    for (let d = 0; d < 6; d++) {
      const beside = ground.neighbors[unit.hex * 6 + d]
      if (beside >= 0 && ground.development.cityAt[beside] >= 0 && holderOf(game, beside) === other) return beside
    }
  }
  return -1
}
