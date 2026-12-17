/**
 * One game of the computer against itself, for the trainer: every nation
 * plays by the playbook it is given, and all that comes back is who won
 * and who held what at the end.
 */

import { FIRST_DIFFICULTY, NATIONS } from '../src/data/nations.ts'
import type { Playbook } from '../src/engine/ai/playbook.ts'
import { withBots } from '../src/engine/bots/knows.ts'
import { isBotTable, wholeTable } from '../src/engine/bots/table.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { playSide } from '../src/engine/ai/skirmishAi.ts'
import { startSide } from '../src/engine/city/turn.ts'
import { ageOf } from '../src/engine/bots/share.ts'
import { groundOf, inPlay, restSide, scoreOf, townAt, winnerOf } from '../src/engine/game/game.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { recordPower } from '../src/engine/game/power.ts'
import { startGame } from '../src/engine/game/start.ts'
import { scienceOf } from '../src/engine/science/science.ts'
import { emptyDevelopment } from '../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../src/engine/map/generator.ts'
import type { WorldSizeKey } from '../src/engine/map/generator.ts'

export interface MatchJob {
  /** The seed of the world. */
  readonly seed: string
  readonly size: WorldSizeKey
  /** Which nation of the roster sits in the first seat. */
  readonly shift: number
  /** The playbook each seat plays by: null for the usual one. */
  readonly books: readonly (Playbook | BotTable | null)[]
  /** The game is called off when this many turns have been played. */
  readonly maxTurns: number
  /** True to have the game note what a balance round measures (`MatchRecord`). */
  readonly record?: boolean
}

/** The turns at which the size of every nation's cities is noted. */
export const SIZE_TURNS: readonly number[] = [100, 200, 300, 400, 500]
/** The discoveries that bring the musket and the bomber: a game ends before the first, between the two, or with the second. */
export const MUSKET_DISCOVERY = 'gunpowder'
export const BOMBER_DISCOVERY = 'flight'

/** What a balance round measures in one game (tools/balance.ts). */
export interface MatchRecord {
  /** Attacks on a unit in a city, and how many the attacker won, by the age the attacker was in: six of each. */
  readonly attacks: readonly number[]
  readonly attacksWon: readonly number[]
  /** The seat the game went to: the winner, or at turn 600 the highest score. */
  readonly top: number
  /** The mean citizens of a city of that seat at each of `SIZE_TURNS`, or -1 for a turn the game did not reach or at which it held no city. */
  readonly sizes: readonly number[]
  /** What that seat knew at the end: 0 no muskets yet, 1 muskets and no bombers, 2 bombers. */
  readonly stretch: number
}

export interface MatchResult {
  /** The seat that won, or -1 if the game was called off. */
  readonly winner: number
  readonly turns: number
  /** The cities each seat held at the end. */
  readonly cities: readonly number[]
  /** The score of each seat at the end, as the game counts it (`scoreOf`); 0 for a nation out of play. */
  readonly scores: readonly number[]
  /** False for a world with no room for the nations: no game was played. */
  readonly played: boolean
  readonly record?: MatchRecord
}

export function playMatch(job: MatchJob): MatchResult {
  const map = generateMap(mapSettings(job.seed, job.size))
  let ground = groundOf(map, emptyDevelopment(map))
  const roster = job.books.map((_, seat) => NATIONS[(job.shift + seat) % NATIONS.length])
  const started = startGame(ground, {
    nations: roster.map((nation) => ({ name: nation.name, color: nation.color, leader: nation.leader, personality: nation.personality })),
    player: -1,
    difficulty: FIRST_DIFFICULTY,
  })
  if (started.units.length === 0 || started.nations.length < job.books.length) {
    return { winner: -1, turns: 0, cities: job.books.map(() => 0), scores: job.books.map(() => 0), played: false }
  }
  // A table for the three bots goes to them; a playbook to the old rivals.
  // The nations the three bots play start knowing only what their units see, as in a game the app starts (knows.ts).
  let game: GameState = withBots(
    ground,
    { ...started, playbooks: job.books.map((book) => (isBotTable(book) ? null : book)) },
    job.books.map((book) => (isBotTable(book) ? wholeTable(book) : null)),
  )
  const attacks = [0, 0, 0, 0, 0, 0]
  const attacksWon = [0, 0, 0, 0, 0, 0]
  /** For each of `SIZE_TURNS`, the mean citizens of a city of every seat. */
  const sizes: number[][] = []
  let turn = 0
  for (; turn < job.maxTurns && winnerOf(game) === null; turn++) {
    game = { ...game, turn }
    if (job.record && SIZE_TURNS.includes(turn)) {
      sizes.push(
        game.nations.map((_, nation) => {
          const cities = game.cities[nation] ?? []
          return cities.length > 0 ? cities.reduce((sum, hex) => sum + (townAt(game, hex)?.citizens ?? 0), 0) / cities.length : -1
        }),
      )
    }
    for (let nation = 0; nation < game.nations.length && winnerOf(game) === null; nation++) {
      if (!inPlay(game, nation)) continue
      if (turn > 0 || nation > 0) {
        const began = startSide(ground, game, nation)
        game = began.game
        ground = began.ground
      }
      const cityAt = job.record ? ground.development.cityAt : null
      const age = job.record ? ageOf(game, nation) - 1 : 0
      const side = playSide(ground, game, nation)
      if (cityAt) {
        for (const step of side.steps) {
          if (step.kind !== 'fight' || step.report.intercepted || cityAt[step.report.hex] < 0) continue
          attacks[age]++
          if (step.report.won) attacksWon[age]++
        }
      }
      ground = side.ground
      game = restSide(side.game, nation)
    }
    // The power graphs: the rivals go by them (`leaderBy` in src/engine/bots/share.ts).
    game = recordPower(ground, game, turn)
  }
  const scores = game.nations.map((_, nation) => (inPlay(game, nation) ? scoreOf(game, nation) : 0))
  const winner = winnerOf(game) ?? -1
  let record: MatchRecord | undefined
  if (job.record) {
    const top = winner >= 0 ? winner : scores.indexOf(Math.max(...scores))
    const known = scienceOf(game, top).known
    record = {
      attacks,
      attacksWon,
      top,
      sizes: SIZE_TURNS.map((_, at) => sizes[at]?.[top] ?? -1),
      stretch: known.includes(BOMBER_DISCOVERY) ? 2 : known.includes(MUSKET_DISCOVERY) ? 1 : 0,
    }
  }
  return {
    winner,
    turns: turn,
    cities: game.nations.map((_, nation) => game.cities[nation]?.length ?? 0),
    scores,
    played: true,
    record,
  }
}

/**
 * How a game went for the seats in `mine`, from 0 to 1, by points (the
 * user's rule of 11 December 2026): 2 points to the side of a nation that
 * wins before turn 600 ends, as the last one in play or as the Dominant
 * Superpower, and 1 point to the side of the nation the game goes to when
 * turn 600 ends, the highest score (between equal scores, the seat that
 * moves first, as in the game). What is returned is the side's points less
 * the other seats' points, moved onto 0 to 1 so that 0.5 is still even:
 * 1 for a win before the end, 0.75 for a win at the end, 0.25 for a loss
 * at the end, 0 for a loss before it. Two sides' scores differ by exactly
 * their difference in points, a quarter for a point. (Until then a game
 * that reached turn 600 gave each side its share of the score of all the
 * nations, and until 7 December 2026 its share of the cities held.)
 */
export function sideScore(result: MatchResult, mine: readonly number[]): number {
  if (result.winner >= 0) return mine.includes(result.winner) ? 1 : 0
  const most = Math.max(...result.scores)
  if (!(most > 0)) return 0.5
  return mine.includes(result.scores.indexOf(most)) ? 0.75 : 0.25
}
