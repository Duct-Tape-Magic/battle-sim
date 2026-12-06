/**
 * Saved games, kept in this browser (PLAN.md, section 4.6).
 *
 * The game saves itself at the start of every turn and keeps the last few
 * of those. The player can also save under a name, write a save out as a
 * file, and read one back in: the file is the real safety net, and the way
 * to move a game to another device.
 */

import { turnName } from '../data/economy.ts'
import type { GameState } from '../engine/game/game.ts'
import { loadGame, saveGame } from '../engine/game/save.ts'
import type { SavedGame } from '../engine/game/save.ts'
import { isWorldSize } from './world.ts'
import type { WorldChoice } from './world.ts'

const KEY = 'battle-sim/saves/1'
/** How many of the game's own saves are kept. */
export const AUTOSAVES_KEPT = 3

/** One saved game on the shelf. */
export interface SaveEntry {
  readonly id: string
  /** The name the player gave it, or '' for one of the game's own saves. */
  readonly name: string
  /** When it was saved, in milliseconds since 1970. */
  readonly when: number
  /** The turn of the game: "Turn 37". */
  readonly date: string
  readonly saved: SavedGame
}

function read(): SaveEntry[] {
  try {
    const text = window.localStorage.getItem(KEY)
    const list: unknown = text ? JSON.parse(text) : []
    return Array.isArray(list) ? (list as SaveEntry[]) : []
  } catch {
    return []
  }
}

/** Write the shelf back. Says whether the browser took it: it may be full, or storage may be switched off. */
function write(list: readonly SaveEntry[]): boolean {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list))
    return true
  } catch {
    return false
  }
}

/** Every saved game, the newest first. */
export function listSaves(): SaveEntry[] {
  return read().sort((a, b) => b.when - a.when)
}

function entry(name: string, world: WorldChoice, game: GameState): SaveEntry {
  const when = Date.now()
  return {
    id: `${when}-${Math.floor(Math.random() * 1e6)}`,
    name,
    when,
    date: turnName(game.turn),
    saved: saveGame(game, world.seed, world.size),
  }
}

/** The game's own save at the start of a turn. Only the last few are kept. */
export function autosave(world: WorldChoice, game: GameState): boolean {
  const list = listSaves()
  const own = list.filter((one) => one.name === '')
  const drop = new Set(own.slice(AUTOSAVES_KEPT - 1).map((one) => one.id))
  return write([entry('', world, game), ...list.filter((one) => !drop.has(one.id))])
}

/** Save under a name. A save of the same name is replaced. */
export function saveAs(name: string, world: WorldChoice, game: GameState): boolean {
  const clean = name.trim().slice(0, 40) || 'Saved game'
  return write([entry(clean, world, game), ...listSaves().filter((one) => one.name !== clean)])
}

export function deleteSave(id: string): void {
  write(listSaves().filter((one) => one.id !== id))
}

/** Forget the game's own saves of a world: it is being started again. */
export function forgetAutosaves(world: WorldChoice): void {
  write(listSaves().filter((one) => one.name !== '' || one.saved.seed !== world.seed || one.saved.size !== world.size))
}

/** The world a save was played on, or null if it names none this game knows. */
export function worldOf(saved: SavedGame): WorldChoice | null {
  return typeof saved.seed === 'string' && isWorldSize(saved.size) ? { seed: saved.seed, size: saved.size } : null
}

/** The newest of the game's own saves, of any world: what to carry on with when the page opens with no world named. */
export function latestAutosave(): SaveEntry | null {
  return listSaves().find((one) => one.name === '' && worldOf(one.saved) !== null) ?? null
}

/** The game the newest own save of this world holds, or null. `hexes` is the size of the world, to check it fits. */
export function resume(world: WorldChoice, hexes: number): GameState | null {
  for (const one of listSaves()) {
    if (one.name !== '' || one.saved.seed !== world.seed || one.saved.size !== world.size) continue
    const game = loadGame(one.saved, hexes)
    if (game) return game
  }
  return null
}

/** The text of a save file. */
export function exportText(world: WorldChoice, game: GameState): string {
  return JSON.stringify(saveGame(game, world.seed, world.size))
}

/** Hand the player a save as a file to keep. */
export function downloadSave(world: WorldChoice, game: GameState): void {
  const blob = new Blob([exportText(world, game)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `battle-sim-${world.seed}-${turnName(game.turn).toLowerCase().replace(' ', '-')}.json`
  link.click()
  URL.revokeObjectURL(url)
}

/** The save a file's text holds, or null if it is not a save this version of the game can read. */
export function importText(text: string): { world: WorldChoice; game: GameState } | null {
  try {
    const saved = JSON.parse(text) as SavedGame
    const game = loadGame(saved)
    const world = game ? worldOf(saved) : null
    return game && world ? { world, game } : null
  } catch {
    return null
  }
}
