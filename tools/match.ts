/**
 * One game of the computer against itself, for the trainer: every nation
 * plays by the playbook it is given, and all that comes back is who won
 * and who held what at the end.
 */

import { FIRST_DIFFICULTY, NATIONS } from '../src/data/nations.ts'
import type { Playbook } from '../src/engine/ai/playbook.ts'
import { isBotTable, wholeTable } from '../src/engine/bots/table.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { playSide } from '../src/engine/ai/skirmishAi.ts'
import { startSide } from '../src/engine/city/turn.ts'
import { groundOf, inPlay, restSide, scoreOf, winnerOf } from '../src/engine/game/game.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { startGame } from '../src/engine/game/start.ts'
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
  let game: GameState = {
    ...started,
    playbooks: job.books.map((book) => (isBotTable(book) ? null : book)),
    bots: job.books.map((book) => (isBotTable(book) ? wholeTable(book) : null)),
  }
  let turn = 0
  for (; turn < job.maxTurns && winnerOf(game) === null; turn++) {
    game = { ...game, turn }
    for (let nation = 0; nation < game.nations.length && winnerOf(game) === null; nation++) {
      if (!inPlay(game, nation)) continue
      if (turn > 0 || nation > 0) {
        const began = startSide(ground, game, nation)
        game = began.game
        ground = began.ground
      }
      const side = playSide(ground, game, nation)
      ground = side.ground
      game = restSide(side.game, nation)
    }
  }
  return {
    winner: winnerOf(game) ?? -1,
    turns: turn,
    cities: game.nations.map((_, nation) => game.cities[nation]?.length ?? 0),
    scores: game.nations.map((_, nation) => (inPlay(game, nation) ? scoreOf(game, nation) : 0)),
    played: true,
  }
}

/**
 * How a game went for the seats in `mine`, from 0 to 1: 1 if one of them
 * won, 0 if another seat did, and in a game that reached turn 600 with
 * neither, their share of the score of all the nations: the game itself
 * gives such a game to the highest score. (Until 7 December 2026 it was
 * their share of the cities held, which a nation that founds no more
 * cities than it rules well could never win.)
 */
export function sideScore(result: MatchResult, mine: readonly number[]): number {
  if (result.winner >= 0) return mine.includes(result.winner) ? 1 : 0
  const all = result.scores.reduce((sum, count) => sum + count, 0)
  if (all === 0) return 0.5
  return mine.reduce((sum, seat) => sum + (result.scores[seat] ?? 0), 0) / all
}
