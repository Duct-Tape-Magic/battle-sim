/**
 * The war and peace the government bot makes at the start of its nation's
 * turn (see government.ts for where it stands, and table.ts for the three
 * bots), and the science it trades.
 *
 * - At war with a nation it no longer stands for war with, and eight turns
 *   or more after the two last talked: it offers the player peace; with a
 *   nation the computer plays it makes peace if that nation stands for
 *   peace too.
 * - At peace with a nation it stands for war with, and sixteen turns or
 *   more after the two last talked: it declares war. One war a turn.
 * - At peace with a nation it does not stand for war with, for a table that
 *   trades science (`government.tradeScience`): when the two can trade
 *   (diplomacy/trade.ts) it offers the player a trade, and with a nation the
 *   computer plays it trades if that nation's table trades with it too.
 */

import { PEACE_TURNS, TALK_TURNS } from '../../data/nations.ts'
import { stanceOf } from '../ai/diplomacyAi.ts'
import { declareWar, makePeace, talkFrom, truceWait, turnsSinceTalk, withTalk, withTalked } from '../diplomacy/diplomacy.ts'
import { couldTake, tradeBar, tradeScience } from '../diplomacy/trade.ts'
import { hasMet, inPlay, Relation, relationOf } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { discoveryCost, scienceOf } from '../science/science.ts'
import { botStance } from './government.ts'
import { FAR_AHEAD, leaderBy } from './share.ts'
import { botsOf } from './table.ts'
import type { BotTable } from './table.ts'

/** Why a rival will not trade science with a nation, by its table, or '' if it will. */
function refusal(game: GameState, other: number, table: BotTable | null): string {
  const rule = Math.round(table?.government.tradeScience ?? 0)
  if (rule <= 0) return 'it does not trade'
  if (rule >= 2) {
    const at = table?.government.teamAt ?? 0
    if (leaderBy(game, at > 0 ? at : FAR_AHEAD) === other) return 'it does not trade with a nation far ahead'
  }
  return ''
}

/** Does a rival agree to trade science with a nation, by its table (`government.tradeScience`)? */
export function tradesWith(game: GameState, nation: number, other: number, table: BotTable | null): boolean {
  void nation
  return refusal(game, other, table) === ''
}

/**
 * What a rival takes from a nation in a trade: of the discoveries open to it
 * that the other knows, the one that would cost it most, and of equals the
 * one it works toward, or else the first. Null with nothing to take.
 */
export function takesInTrade(game: GameState, nation: number, other: number): string | null {
  const toward = scienceOf(game, nation).researching
  let best: string | null = null
  let most = -1
  for (const key of couldTake(game, nation, other)) {
    const cost = discoveryCost(game, nation, key)
    if (cost > most || (cost === most && key === toward)) {
      most = cost
      best = key
    }
  }
  return best
}

/** Why the player cannot trade science with a rival now, or '' if they can: the rule's reasons, and then the rival's own. */
export function askTradeBar(game: GameState, other: number): string {
  const bar = tradeBar(game, game.player, other)
  if (bar !== '') return bar
  if (talkFrom(game, other)) return 'it waits for your answer'
  return refusal(game, game.player, botsOf(game, other))
}

/**
 * The player offers a rival a trade of science and names what they take. The
 * rival takes what it likes best, and the trade is made at once. Null, and
 * nothing changes, if the player cannot trade with it now.
 */
export function askTrade(game: GameState, other: number, takes: string): GameState | null {
  if (askTradeBar(game, other) !== '') return null
  const gives = takesInTrade(game, other, game.player)
  return gives === null ? null : tradeScience(game, game.player, other, takes, gives)
}

export function runBotDiplomacy(ground: Ground, start: GameState, nation: number, table: BotTable): GameState {
  if (nation === start.player || !inPlay(start, nation)) return start
  let game = start
  for (let other = 0; other < game.nations.length; other++) {
    if (other === nation || !inPlay(game, other) || !hasMet(game, nation, other)) continue
    const human = other === game.player
    // It has said something to the player and waits for the answer.
    if (human && talkFrom(game, nation)) continue
    const stance = botStance(ground, game, nation, other, table)
    if (relationOf(game, nation, other) === Relation.War) {
      if (stance === 'war' || turnsSinceTalk(game, nation, other) < TALK_TURNS || truceWait(game, nation, other) > 0) continue
      if (human) game = withTalk(withTalked(game, nation, other), { from: nation, kind: 'peace', money: 0 })
      else if (stanceOf(ground, game, other, nation).kind === 'peace') game = makePeace(game, nation, other)
      else game = withTalked(game, nation, other)
      continue
    }
    if (stance !== 'war') {
      // At peace, and it means to stay so: a trade of science, for a table that trades.
      if (tradesWith(game, nation, other, table) && tradeBar(game, nation, other) === '') {
        const takes = takesInTrade(game, nation, other)
        if (takes !== null) {
          if (human) game = withTalk(game, { from: nation, kind: 'trade', money: 0, takes })
          else if (tradesWith(game, other, nation, botsOf(game, other))) {
            const gives = takesInTrade(game, other, nation)
            if (gives !== null) game = tradeScience(game, nation, other, takes, gives) ?? game
          }
        }
      }
      continue
    }
    if (turnsSinceTalk(game, nation, other) < PEACE_TURNS) continue
    const war = declareWar(game, nation, other)
    if (!war) continue
    // The player is told of it.
    game = human ? withTalk(war, { from: nation, kind: 'war', money: 0 }) : war
    break
  }
  return game
}
