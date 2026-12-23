/**
 * How lucky the player has been in battle (PLAN.md, decision 211).
 *
 * Every fight the player was in is kept as the chance the player had of
 * winning it, and how many of them were won. If the same fights were all
 * fought again at the same odds, how likely would it be to win at least as
 * many? That chance is the player's luck: the lower it is, the luckier the
 * player was. It is worked out exactly, not by trying it out.
 *
 * The rules never read any of it: it is for the Battle results page.
 */

import type { GameState } from '../game/game.ts'

/** The fights the player has been in. */
export interface Fights {
  /** How many the player won. */
  readonly won: number
  /** The chances the player had, in thousandths, each with how many fights were fought at it. */
  readonly odds: readonly (readonly [number, number])[]
}

/** A chance in thousandths. Only a certain thing is written as one. */
function thousandths(chance: number): number {
  if (chance <= 0) return 0
  if (chance >= 1) return 1000
  return Math.min(999, Math.max(1, Math.round(chance * 1000)))
}

/** The game with one more fight in the player's record: `chance` is the attacker's, and `won` says whether it won. The same game comes back if the player was not in it. */
export function withFight(game: GameState, attacker: number, defender: number, chance: number, won: boolean): GameState {
  if (attacker === defender || (attacker !== game.player && defender !== game.player)) return game
  const attacking = attacker === game.player
  const mine = thousandths(attacking ? chance : 1 - chance)
  const before = game.fights ?? { won: 0, odds: [] }
  const known = before.odds.some(([one]) => one === mine)
  return {
    ...game,
    fights: {
      won: before.won + (won === attacking ? 1 : 0),
      odds: known ? before.odds.map(([one, count]) => [one, one === mine ? count + 1 : count] as const) : [...before.odds, [mine, 1]],
    },
  }
}

export interface Luck {
  readonly fought: number
  readonly won: number
  /** How many the player would win on average. */
  readonly expected: number
  /** The chance of winning at least as many as the player did, from 0 to 1. */
  readonly atLeast: number
  /** The chance of winning at most as many. */
  readonly atMost: number
}

/** The player's luck over the whole game, or null before the first fight. */
export function luckOf(fights: Fights | undefined): Luck | null {
  const fought = fights?.odds.reduce((sum, [, count]) => sum + count, 0) ?? 0
  if (!fights || fought === 0) return null
  // The chance of each number of wins, built up a fight at a time.
  const wins = new Float64Array(fought + 1)
  wins[0] = 1
  let done = 0
  let expected = 0
  for (const [thousandth, count] of fights.odds) {
    const chance = thousandth / 1000
    expected += chance * count
    for (let k = 0; k < count; k++) {
      done++
      for (let n = done; n > 0; n--) wins[n] = wins[n] * (1 - chance) + wins[n - 1] * chance
      wins[0] *= 1 - chance
    }
  }
  const { won } = fights
  let atLeast = 0
  let atMost = 0
  for (let n = 0; n <= fought; n++) {
    if (n >= won) atLeast += wins[n]
    if (n <= won) atMost += wins[n]
  }
  return { fought, won, expected, atLeast: Math.min(1, atLeast), atMost: Math.min(1, atMost) }
}
