/**
 * War and peace put into words: what a rival's ruler says to the player.
 *
 * Kept apart from the screen so the wording can be tested by itself.
 */

import { discoveryDef } from '../data/discoveries.ts'
import { Relation, relationOf } from '../engine/game/game.ts'
import type { GameState, Talk } from '../engine/game/game.ts'

/** A nation's ruler and nation, "King Stellan Holvar of Valdmark", or just the nation for one with no ruler named. */
export function rulerOf(game: GameState, nation: number): string {
  const one = game.nations[nation]
  if (!one) return 'A rival'
  return one.leader === '' ? one.name : `${one.leader} of ${one.name}`
}

/** How the player stands with a nation, in a word or two. */
export function relationName(game: GameState, nation: number): string {
  const relation = relationOf(game, game.player, nation)
  return relation === Relation.Peace ? 'At peace' : relation === Relation.War ? 'At war' : 'Not met'
}

export interface TalkText {
  readonly title: string
  readonly text: string
  /** The button that says yes, or '' when there is nothing to say yes to. */
  readonly yes: string
  /** The button that says no, or puts the word away. */
  readonly no: string
}

/** What a rival has said, and the answers the player can give. */
export function talkText(game: GameState, talk: Talk): TalkText {
  const who = rulerOf(game, talk.from)
  const name = game.nations[talk.from]?.name ?? 'the rival'
  const atPeace = relationOf(game, game.player, talk.from) === Relation.Peace
  if (talk.kind === 'peace') {
    return {
      title: `${name} offers peace`,
      text: `${who} offers you peace. At peace neither of you may attack the other, walk into the other's cities or wreck the other's land. Either of you may declare war again.`,
      yes: 'Make peace',
      no: 'Refuse: stay at war',
    }
  }
  if (talk.kind === 'tribute') {
    return atPeace
      ? {
          title: `${name} demands tribute`,
          text: `${who} demands ${talk.money} from you. Pay, and the peace holds. Refuse, and it is war.`,
          yes: `Pay ${talk.money}`,
          no: 'Refuse: go to war',
        }
      : {
          title: `${name} names its price`,
          text: `${who} will make peace with you for ${talk.money}. Refuse, and the war goes on.`,
          yes: `Pay ${talk.money} for peace`,
          no: 'Refuse: stay at war',
        }
  }
  if (talk.kind === 'trade') {
    return {
      title: `${name} offers a trade of science`,
      text: `${who} offers to trade science with you: one discovery each. It takes ${talk.takes === undefined ? 'one of yours' : discoveryDef(talk.takes).name}.`,
      yes: 'Trade',
      no: 'Refuse',
    }
  }
  return {
    title: `${name} wants war`,
    text: `${who} wants no peace with you. You are at war.`,
    yes: '',
    no: 'So be it',
  }
}
