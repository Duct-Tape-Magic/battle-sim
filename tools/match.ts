/**
 * One game of the computer against itself, for the trainer: every nation
 * plays by the playbook it is given, and all that comes back is who won
 * and who held what at the end.
 */

import { FIRST_DIFFICULTY, NATIONS } from '../src/data/nations.ts'
import type { Playbook } from '../src/engine/ai/playbook.ts'
import { playSide } from '../src/engine/ai/skirmishAi.ts'
import { startSide } from '../src/engine/city/turn.ts'
import { groundOf, inPlay, restSide, winnerOf } from '../src/engine/game/game.ts'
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
  readonly books: readonly (Playbook | null)[]
  /** The game is called off when this many turns have been played. */
  readonly maxTurns: number
}

export interface MatchResult {
  /** The seat that won, or -1 if the game was called off. */
  readonly winner: number
  readonly turns: number
  /** The cities each seat held at the end. */
  readonly cities: readonly number[]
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
    return { winner: -1, turns: 0, cities: job.books.map(() => 0), played: false }
  }
  let game: GameState = { ...started, playbooks: job.books }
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
    played: true,
  }
}

/**
 * How a game went for the seats in `mine`, from 0 to 1: 1 if one of them
 * won, 0 if another seat did, and in a game called off the share of all
 * the cities that they held.
 */
export function sideScore(result: MatchResult, mine: readonly number[]): number {
  if (result.winner >= 0) return mine.includes(result.winner) ? 1 : 0
  const all = result.cities.reduce((sum, count) => sum + count, 0)
  if (all === 0) return 0.5
  return mine.reduce((sum, seat) => sum + (result.cities[seat] ?? 0), 0) / all
}
