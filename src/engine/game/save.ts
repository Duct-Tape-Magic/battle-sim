/**
 * Saving a game: turning its state into plain text and back (PLAN.md,
 * section 4.6).
 *
 * A save holds the state of the game and the name of its world. The land is
 * not saved: the same seed and size always make the same world, and what
 * the game has done to it is in the state's list of changes. Every save
 * carries a version number, so that old saves can be told apart when the
 * rules change.
 */

import { NORMAL_STOCK } from '../../data/economy.ts'
import { EVEN_DIFFICULTY, Personality } from '../../data/nations.ts'
import { startingWeapons } from '../../data/weapons.ts'
import { EMPTY_CABINET } from '../cabinet/cabinet.ts'
import { FRESH } from '../units/unit.ts'
import { allRelations, EMPTY_MARKET, Relation } from './game.ts'
import type { GameState } from './game.ts'

/**
 * The version of the save format. Raise it whenever the shape of a game
 * changes. Version 2 added the War Cabinet, version 3 the markets and
 * version 4 rival nations and their war and peace; an older save is brought
 * up to date as it is read (see `loadGame`).
 */
export const SAVE_VERSION = 4

/** A game as it is written down: everything in it is plain JSON. */
export interface SavedGame {
  readonly app: 'battle-sim'
  readonly version: number
  /** The world it is played on. */
  readonly seed: string
  readonly size: string
  /** The game, with each nation's seen land packed into runs (see `pack`). */
  readonly game: Omit<GameState, 'explored'> & { readonly explored: readonly (readonly number[])[] }
}

/**
 * Pack a list of 0s and 1s into the lengths of its runs, starting with a
 * run of 0s (which may be empty): 0 0 0 1 1 0 becomes 3, 2, 1.
 */
export function pack(bits: Uint8Array): number[] {
  const runs: number[] = []
  let value = 0
  let run = 0
  for (const bit of bits) {
    if ((bit === 0 ? 0 : 1) === value) {
      run++
    } else {
      runs.push(run)
      value = 1 - value
      run = 1
    }
  }
  runs.push(run)
  return runs
}

/** The list of 0s and 1s that `pack` made these runs from. */
export function unpack(runs: readonly number[]): Uint8Array {
  let length = 0
  for (const run of runs) length += run
  const bits = new Uint8Array(length)
  let at = 0
  let value = 0
  for (const run of runs) {
    if (value === 1) bits.fill(1, at, at + run)
    at += run
    value = 1 - value
  }
  return bits
}

/**
 * A game saved before there was a War Cabinet, as a game of today: its
 * nations have empty cabinets, to which candidates come forward at the start
 * of their next turn, and its units have no commanders.
 */
function fromVersion1(old: SavedGame['game']): SavedGame['game'] {
  const nations = Array.isArray(old.nations) ? old.nations : []
  return {
    ...old,
    units: (Array.isArray(old.units) ? old.units : []).map((unit) => ({ ...FRESH, ...unit })),
    orders: (Array.isArray(old.orders) ? old.orders : []).map((order) => ({ ...order, quirk: 0, commander: -1, inPerson: false })),
    cabinets: nations.map(() => EMPTY_CABINET),
    nextOfficial: 0,
  }
}

/**
 * A game saved before there were markets, as a game of today: every city
 * has as many recruits as citizens, a few of each weapon every nation
 * starts with in its market, and an empty depot. Weapons a nation has
 * invented since come into its markets as its cities make them.
 */
function fromVersion2(old: SavedGame['game']): SavedGame['game'] {
  const stock = startingWeapons()
    .filter((weapon) => weapon.travel !== 'sea' && weapon.travel !== 'air')
    .map((weapon) => ({ weapon: weapon.id, quirk: 0, count: NORMAL_STOCK }))
  return {
    ...old,
    towns: (Array.isArray(old.towns) ? old.towns : []).map((town) => ({ ...EMPTY_MARKET, recruits: town.citizens, stock, ...town })),
    offers: [],
  }
}

/**
 * A game saved before there were rival nations, as a game of today: its two
 * nations have met and are at war, as they always were, and the computer
 * has neither help nor handicap.
 */
function fromVersion3(old: SavedGame['game']): SavedGame['game'] {
  const nations = (Array.isArray(old.nations) ? old.nations : []).map((nation) => ({
    leader: '',
    personality: Personality.Trader,
    ...nation,
  }))
  return {
    ...old,
    nations,
    relations: allRelations(nations.length, Relation.War),
    spoke: allRelations(nations.length, 0),
    talks: [],
    difficulty: EVEN_DIFFICULTY,
  }
}

/** A game as it is written down. */
export function saveGame(game: GameState, seed: string, size: string): SavedGame {
  return { app: 'battle-sim', version: SAVE_VERSION, seed, size, game: { ...game, explored: game.explored.map(pack) } }
}

/**
 * The game a save holds, or null if this is not a save this version of the
 * game can read. `hexes` is the number of hexes in the save's world, if it
 * is known: a save whose seen land does not fit it is turned away.
 */
export function loadGame(saved: unknown, hexes?: number): GameState | null {
  if (typeof saved !== 'object' || saved === null) return null
  const file = saved as Partial<SavedGame>
  if (file.app !== 'battle-sim' || typeof file.game !== 'object' || file.game === null) return null
  if (file.version !== SAVE_VERSION && file.version !== 3 && file.version !== 2 && file.version !== 1) return null
  let game = file.game
  if (file.version === 1) game = fromVersion1(game)
  if (file.version <= 2) game = fromVersion2(game)
  if (file.version <= 3) game = fromVersion3(game)
  const lists: unknown[] = [
    game.nations,
    game.units,
    game.explored,
    game.home,
    game.cities,
    game.towns,
    game.treasury,
    game.tax,
    game.orders,
    game.changes,
    game.cabinets,
    game.offers,
    game.relations,
    game.spoke,
    game.talks,
  ]
  if (!lists.every(Array.isArray) || typeof game.turn !== 'number' || typeof game.rng !== 'object') return null
  const explored = game.explored.map((runs) => unpack(runs))
  if (hexes !== undefined && explored.some((seen) => seen.length !== hexes)) return null
  return { ...game, explored }
}
