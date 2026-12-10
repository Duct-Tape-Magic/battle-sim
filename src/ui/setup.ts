/**
 * What the player chose for a new game: which nation to play, how many
 * rivals and how hard. The choice is remembered in this browser, so the
 * next game starts the same way unless the player changes it.
 */

import { DIFFICULTIES, USUAL_DIFFICULTY, MOST_NATIONS, NATIONS, Personality, RIVALS_ARE_BOTS } from '../data/nations.ts'
import { Rng } from '../engine/core/rng.ts'
import type { Ground, Nation } from '../engine/game/game.ts'
import { mostNations } from '../engine/game/start.ts'
import type { GameSetup } from '../engine/game/start.ts'

export interface SetupChoice {
  /** The roster nation the player plays, by its place in NATIONS, or -1 for a nation of the player's own. */
  readonly nation: number
  /** The name and color of the player's own nation: the color is a place in NATIONS, whose color it takes. */
  readonly ownName: string
  readonly ownColor: number
  /** How many rivals: 1 to 7. A world with fewer capitals holds fewer. */
  readonly rivals: number
  readonly difficulty: number
}

export const DEFAULT_SETUP: SetupChoice = { nation: 0, ownName: '', ownColor: 0, rivals: 3, difficulty: USUAL_DIFFICULTY }

const KEY = 'battle-sim/setup/1'

function whole(value: unknown, least: number, most: number, otherwise: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= least && value <= most ? value : otherwise
}

/** A choice with everything in range, whatever was handed in. */
export function cleanSetup(raw: Partial<SetupChoice> | null): SetupChoice {
  return {
    nation: whole(raw?.nation, -1, NATIONS.length - 1, DEFAULT_SETUP.nation),
    ownName: typeof raw?.ownName === 'string' ? raw.ownName.trim().slice(0, 24) : '',
    ownColor: whole(raw?.ownColor, 0, NATIONS.length - 1, 0),
    rivals: whole(raw?.rivals, 1, MOST_NATIONS - 1, DEFAULT_SETUP.rivals),
    difficulty: whole(raw?.difficulty, 0, DIFFICULTIES.length - 1, USUAL_DIFFICULTY),
  }
}

/** The choice the player made last in this browser, or the usual one. */
export function readSetup(): SetupChoice {
  try {
    const text = window.localStorage.getItem(KEY)
    return cleanSetup(text ? (JSON.parse(text) as Partial<SetupChoice>) : null)
  } catch {
    return DEFAULT_SETUP
  }
}

export function writeSetup(choice: SetupChoice): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(choice))
  } catch {
    // Storage is full or switched off: the choice holds for this visit only.
  }
}

/**
 * The game a choice makes on a world: the player's nation first, then its
 * rivals. Which of the roster's other nations those are is the world's
 * doing: the same world always brings the same rivals. A nation of the
 * player's own takes the color of one roster nation, and that nation stays
 * out of the game.
 */
export function setupFor(choice: SetupChoice, ground: Ground): GameSetup {
  const own = choice.nation < 0
  const taken = own ? choice.ownColor : choice.nation
  const base = NATIONS[taken] ?? NATIONS[0]
  const player: Nation = own
    ? { name: choice.ownName === '' ? 'Your nation' : choice.ownName, color: base.color, leader: '', personality: Personality.Trader }
    : { name: base.name, color: base.color, leader: base.leader, personality: base.personality }
  const others = new Rng(`${ground.map.seed}/rivals`).shuffle(NATIONS.filter((nation) => nation !== base))
  const rivals = Math.max(1, Math.min(choice.rivals, mostNations(ground) - 1))
  return {
    nations: [
      player,
      ...others.slice(0, rivals).map((nation) => ({
        name: nation.name,
        color: nation.color,
        leader: nation.leader,
        personality: nation.personality,
      })),
    ],
    player: 0,
    difficulty: choice.difficulty,
    bots: RIVALS_ARE_BOTS,
  }
}
