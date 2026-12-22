/**
 * A trade of science between two nations (15 December 2026; the user: "I want
 * there to be a science trade option allowed where nations that have met can
 * offer to trade science").
 *
 * - Two nations that have met and are at peace may trade: each gives the
 *   other one discovery, one for one, as in Civilization's exchange of
 *   knowledge.
 * - Each side picks what it receives, from what the other knows and it could
 *   work toward now (`couldTake`).
 * - A pair trades once in `TRADE_TURNS` turns. An offer that is refused
 *   counts as the pair's trade for that time: nobody is asked every turn.
 *
 * Whether a rival agrees is its table's to say (bots/diplomacy.ts).
 */

import { TRADE_TURNS } from '../../data/nations.ts'
import { hasMet, inPlay, LONG_AGO, Relation, relationOf } from '../game/game.ts'
import type { GameState, Talk } from '../game/game.ts'
import { learn, openDiscoveries, scienceOf } from '../science/science.ts'

/** What a nation could take from another in a trade: the discoveries open to it that the other knows, by their keys. */
export function couldTake(game: GameState, taker: number, giver: number): string[] {
  const has = scienceOf(game, giver).known
  return openDiscoveries(game, taker)
    .filter((one) => has.includes(one.key))
    .map((one) => one.key)
}

/** How many turns ago two nations last traded science, or one refused the other. */
export function turnsSinceTrade(game: GameState, a: number, b: number): number {
  return game.turn - (game.traded?.[a]?.[b] ?? LONG_AGO)
}

/** The game with it noted that two nations traded this turn, or that one refused the other. */
export function withTraded(game: GameState, a: number, b: number): GameState {
  const traded = game.nations.map((_, one) => game.nations.map((__, other) => game.traded?.[one]?.[other] ?? LONG_AGO))
  traded[a][b] = game.turn
  traded[b][a] = game.turn
  return { ...game, traded }
}

/** Why a nation cannot trade science with another now, in words said to the first, or '' if it can. */
export function tradeBar(game: GameState, nation: number, other: number): string {
  if (other === nation || !game.nations[other] || !game.nations[nation]) return 'no such nation'
  if (!inPlay(game, other) || !inPlay(game, nation)) return 'it is no more'
  if (!hasMet(game, nation, other)) return 'you have not met'
  if (relationOf(game, nation, other) !== Relation.Peace) return 'only at peace'
  const since = turnsSinceTrade(game, nation, other)
  if (since < TRADE_TURNS) {
    const wait = TRADE_TURNS - since
    return `you talked of a trade ${since === 0 ? 'this turn' : since === 1 ? '1 turn ago' : `${since} turns ago`}: again in ${wait === 1 ? '1 turn' : `${wait} turns`}`
  }
  if (couldTake(game, nation, other).length === 0) return 'it knows nothing you could learn now'
  if (couldTake(game, other, nation).length === 0) return 'you know nothing it could learn now'
  return ''
}

/**
 * The game without the offers of a trade to the player that can no longer be made (22 December 2026). A rival offers in its
 * own turn, and the offer waits for the player: by then the player may have discovered the one thing the rival had to give,
 * or the rival what it asked for. Nothing is noted of an offer withdrawn, so the rival may offer again on its next turn.
 */
export function withoutStaleOffers(game: GameState): GameState {
  const stands = (talk: Talk): boolean =>
    talk.kind !== 'trade' ||
    (talk.takes !== undefined && tradeBar(game, game.player, talk.from) === '' && couldTake(game, talk.from, game.player).includes(talk.takes))
  return game.talks.every(stands) ? game : { ...game, talks: game.talks.filter(stands) }
}

/**
 * Two nations trade: the first learns `aTakes` from the second, and the
 * second `bTakes` from the first. Null, and nothing changes, if they cannot
 * trade now or either asks for what it could not take.
 */
export function tradeScience(game: GameState, a: number, b: number, aTakes: string, bTakes: string): GameState | null {
  if (tradeBar(game, a, b) !== '') return null
  if (!couldTake(game, a, b).includes(aTakes) || !couldTake(game, b, a).includes(bTakes)) return null
  return withTraded(learn(learn(game, a, aTakes), b, bTakes), a, b)
}
