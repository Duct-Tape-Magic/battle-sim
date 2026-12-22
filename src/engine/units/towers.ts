/**
 * Watchtowers (22 December 2026, the user's: Sentinels "normally have
 * 2-site and they are capable of building a watchtower. A watchtower gives
 * the 7 sight... The watchtower is permanent").
 *
 * - A Sentinel builds one where it stands, at once, and is used up. Any land
 *   but a city will do, whoever works it, one to a hex. What stands on the
 *   hex, a road or a farm, goes on as before.
 * - It sees `TOWER_SIGHT` hexes every way for the nation that holds it, with
 *   nobody in it. Forest and jungle still hide units further off than the
 *   next hex.
 * - It is a base for its nation, as a city is (the user, 22 December 2026):
 *   any number of aircraft land and are refuelled there, and a vehicle that
 *   comes to it is refilled (`towerBase` in game.ts).
 * - It is never destroyed. A land unit of a nation at war with its holder
 *   that walks onto it takes it, and so does anyone's once its holder is no
 *   more.
 */

import { Soldier, TOWER_SIGHT } from '../../data/soldiers.ts'
import { terrainDef } from '../../data/terrain.ts'
import { atWar, inPlay, unitById } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { explore } from '../game/sight.ts'
import type { Unit } from './unit.ts'

export interface Tower {
  readonly hex: number
  /** The nation that sees from it: its builder, or whoever took it last. */
  readonly owner: number
}

/** The watchtower on a hex, or null. */
export function towerAt(game: GameState, hex: number): Tower | null {
  return game.towers?.find((tower) => tower.hex === hex) ?? null
}

export function isSentinel(unit: Unit): boolean {
  return unit.soldier === Soldier.Sentinel
}

/** Why this unit cannot build a watchtower where it stands, in a few words, or '' if it can. */
export function towerBar(ground: Ground, game: GameState, unit: Unit): string {
  if (!isSentinel(unit)) return 'only a Sentinel builds one'
  if (unit.movesLeft <= 0) return 'no Movement left'
  if (terrainDef(ground.map.terrain[unit.hex]).water) return 'it needs land'
  if (ground.development.cityAt[unit.hex] >= 0) return 'a city stands here'
  if (towerAt(game, unit.hex)) return 'a watchtower stands here'
  return ''
}

/** The game with what a nation sees from a hex's watchtower explored. */
function lookOut(ground: Ground, game: GameState, nation: number, hex: number): GameState {
  const seen = explore(ground, game.explored[nation], [hex], TOWER_SIGHT)
  return seen === game.explored[nation] ? game : { ...game, explored: game.explored.map((was, owner) => (owner === nation ? seen : was)) }
}

/** A Sentinel builds a watchtower where it stands, and is used up. Null, and nothing changes, if it cannot. */
export function buildTower(ground: Ground, game: GameState, unitId: number): GameState | null {
  const unit = unitById(game, unitId)
  if (!unit || towerBar(ground, game, unit) !== '') return null
  const built = { ...game, units: game.units.filter((other) => other.id !== unitId), towers: [...(game.towers ?? []), { hex: unit.hex, owner: unit.owner }] }
  return lookOut(ground, built, unit.owner, unit.hex)
}

/** A nation's land unit has walked onto a hex: an enemy's watchtower there is its nation's now. The same game if there is none to take. */
export function takeTower(ground: Ground, game: GameState, nation: number, hex: number): GameState {
  const tower = towerAt(game, hex)
  if (!tower || tower.owner === nation || (inPlay(game, tower.owner) && !atWar(game, nation, tower.owner))) return game
  const taken = { ...game, towers: (game.towers ?? []).map((one) => (one === tower ? { ...one, owner: nation } : one)) }
  return lookOut(ground, taken, nation, hex)
}
