/**
 * The war and peace the government bot makes at the start of its nation's
 * turn (see government.ts for where it stands, and table.ts for the three
 * bots).
 *
 * - At war with a nation it no longer stands for war with, and eight turns
 *   or more after the two last talked: it offers the player peace; with a
 *   nation the computer plays it makes peace if that nation stands for
 *   peace too.
 * - At peace with a nation it stands for war with, and sixteen turns or
 *   more after the two last talked: it declares war. One war a turn.
 */

import { PEACE_TURNS, TALK_TURNS } from '../../data/nations.ts'
import { stanceOf } from '../ai/diplomacyAi.ts'
import { declareWar, makePeace, talkFrom, turnsSinceTalk, withTalk, withTalked } from '../diplomacy/diplomacy.ts'
import { hasMet, inPlay, Relation, relationOf } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { botStance } from './government.ts'
import type { BotTable } from './table.ts'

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
      if (stance === 'war' || turnsSinceTalk(game, nation, other) < TALK_TURNS) continue
      if (human) game = withTalk(withTalked(game, nation, other), { from: nation, kind: 'peace', money: 0 })
      else if (stanceOf(ground, game, other, nation).kind === 'peace') game = makePeace(game, nation, other)
      else game = withTalked(game, nation, other)
      continue
    }
    if (stance !== 'war' || turnsSinceTalk(game, nation, other) < PEACE_TURNS) continue
    const war = declareWar(game, nation, other)
    if (!war) continue
    // The player is told of it.
    game = human ? withTalk(war, { from: nation, kind: 'war', money: 0 }) : war
    break
  }
  return game
}
