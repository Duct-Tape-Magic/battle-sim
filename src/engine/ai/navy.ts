/**
 * What a nation the computer plays knows about ships: which to build, and
 * which of its cities can use one.
 *
 * - It builds ships only in a city on open sea: water of thirty hexes or
 *   more. A ship built on a lake would never leave it.
 * - A ship that carries soldiers is a ferry to it, and any other is a
 *   warship. For a ferry it builds the ship that carries most. Its warships
 *   are built in turn: the one that attacks best, then the best it can make
 *   for 100 Production or less, then a submarine.
 * - It keeps one warship for every two such cities, three at most, and one
 *   more while it is at war. It keeps one ferry while there is a nation it
 *   has not met, or one it is at war with and cannot march to.
 */

import { terrainDef } from '../../data/terrain.ts'
import type { WeaponDef } from '../../data/weapons.ts'
import type { GameState, Ground } from '../game/game.ts'
import type { GameMap } from '../map/types.ts'
import { labelRegions } from '../hex/regions.ts'
import { weaponsOf } from '../science/science.ts'
import { carriesOf, isShip, unitWeapon } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'

/** Water of fewer hexes than this is a lake: no ships are built on it. */
export const SEA_SIZE = 30
/** A nation keeps no more warships than this in peace. */
export const MOST_WARSHIPS = 3
/** A warship that costs no more than this is cheap enough to build in numbers. */
const CHEAP_WARSHIP = 100

interface Seas {
  /** For each hex, the water it is part of, or -1 for land. */
  readonly label: Int32Array
  /** The hexes of each water. */
  readonly sizes: readonly number[]
}

const seas = new WeakMap<GameMap, Seas>()

/** The waters of the map, worked out once: the land does not move. */
export function seasOf(ground: Ground): Seas {
  let found = seas.get(ground.map)
  if (!found) {
    const { map } = ground
    found = labelRegions(map.width * map.height, ground.neighbors, (hex) => terrainDef(map.terrain[hex]).water)
    seas.set(map, found)
  }
  return found
}

/** Does a hex stand beside open sea? */
export function onOpenSea(ground: Ground, hex: number): boolean {
  const { label, sizes } = seasOf(ground)
  for (let d = 0; d < 6; d++) {
    const other = ground.neighbors[hex * 6 + d]
    if (other >= 0 && label[other] >= 0 && sizes[label[other]] >= SEA_SIZE) return true
  }
  return false
}

/** Is this ship a ferry to the computer: one that carries soldiers? */
export function isFerry(unit: Unit): boolean {
  return isShip(unit) && carriesOf(unit) > 0
}

/** Is this ship a warship to the computer: one that carries nobody? */
export function isWarship(unit: Unit): boolean {
  return isShip(unit) && carriesOf(unit) === 0
}

/** The ship a nation would build to carry soldiers: the one that carries most, the faster between equals. Null if it can build none. */
export function ferryFor(game: GameState, nation: number): WeaponDef | null {
  let best: WeaponDef | null = null
  for (const weapon of weaponsOf(game, nation)) {
    if (weapon.travel !== 'sea' || weapon.carries === 0) continue
    if (!best || weapon.carries > best.carries || (weapon.carries === best.carries && weapon.movement > best.movement)) best = weapon
  }
  return best
}

/**
 * The warship a nation would build next, when it has `built` of them
 * already: its best, a cheaper one, and a submarine, in turn. Null if it
 * can build none.
 */
export function warshipFor(game: GameState, nation: number, built = 0): WeaponDef | null {
  // An aircraft carrier is no warship to it: it builds none.
  const ships = weaponsOf(game, nation).filter((weapon) => weapon.travel === 'sea' && weapon.carries === 0 && weapon.key !== 'aircraft-carrier')
  const best = (list: readonly WeaponDef[]): WeaponDef | null =>
    list.reduce<WeaponDef | null>((top, weapon) => (!top || weapon.attack > top.attack ? weapon : top), null)
  const surface = ships.filter((weapon) => weapon.key !== 'submarine')
  const submarine = ships.find((weapon) => weapon.key === 'submarine') ?? null
  const cheap = best(surface.filter((weapon) => weapon.cost <= CHEAP_WARSHIP))
  const turn = built % 3
  if (turn === 2 && submarine) return submarine
  if (turn >= 1 && cheap) return cheap
  return best(surface) ?? submarine
}

/**
 * The newer ship a nation would turn one of its ships into, or null: a
 * ferry into one that carries more, a warship into one of its own sort
 * that attacks better.
 */
export function betterShip(game: GameState, nation: number, unit: Unit): WeaponDef | null {
  const now = unitWeapon(unit)
  if (!now || now.travel !== 'sea') return null
  if (now.carries > 0) {
    const ferry = ferryFor(game, nation)
    return ferry && ferry.carries > now.carries ? ferry : null
  }
  if (now.key === 'submarine') return null
  const cheaper = weaponsOf(game, nation)
    .filter((weapon) => weapon.travel === 'sea' && weapon.carries === 0 && weapon.key !== 'submarine' && weapon.key !== 'aircraft-carrier')
    .filter((weapon) => weapon.attack > now.attack && weapon.cost <= Math.max(CHEAP_WARSHIP, now.cost))
    .sort((a, b) => b.attack - a.attack)[0]
  return cheaper ?? null
}
