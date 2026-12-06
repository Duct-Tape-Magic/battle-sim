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
 *   has not met or a place over the sea to found a city, and three while
 *   every city it is at war for lies over the sea.
 * - It keeps one aircraft carrier while it is at war, has two bombers, and
 *   none of its cities is in a bomber's range of an enemy city.
 * - It can get at a nation by sea when its ferries can sail from one of its
 *   ports to a shore within three hexes of a city of that nation.
 */

import { Terrain, terrainDef } from '../../data/terrain.ts'
import type { WeaponDef } from '../../data/weapons.ts'
import { townAt } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import type { GameMap } from '../map/types.ts'
import { forEachWithin, labelRegions } from '../hex/regions.ts'
import { weaponsOf } from '../science/science.ts'
import { carriesOf, isShip, unitWeapon } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'

/** Water of fewer hexes than this is a lake: no ships are built on it. */
export const SEA_SIZE = 30
/** A nation keeps no more warships than this in peace. */
export const MOST_WARSHIPS = 3
/** A warship that costs no more than this is cheap enough to build in numbers. */
const CHEAP_WARSHIP = 100
/** The ferries a nation keeps while every city it is at war for lies over the sea. */
export const WAR_FERRIES = 3
/** A ferry lands its soldiers no further than this from the city they are to take. */
export const LANDING_REACH = 3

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

/** Is this ship an aircraft carrier? */
export function isCarrier(unit: Unit): boolean {
  return unitWeapon(unit)?.key === 'aircraft-carrier'
}

/** Is this ship a warship to the computer: one that carries nobody, soldiers or aircraft? */
export function isWarship(unit: Unit): boolean {
  return isShip(unit) && carriesOf(unit) === 0 && !isCarrier(unit)
}

const coasts = new WeakMap<GameMap, Seas>()

/** The waters a ship can cross: all of them, or for one that keeps to the coast (`deep` false) all but the ocean. */
function watersFor(ground: Ground, deep: boolean): Seas {
  if (deep) return seasOf(ground)
  let found = coasts.get(ground.map)
  if (!found) {
    const { map } = ground
    found = labelRegions(map.width * map.height, ground.neighbors, (hex) => terrainDef(map.terrain[hex]).water && map.terrain[hex] !== Terrain.Ocean)
    coasts.set(map, found)
  }
  return found
}

const lands = new WeakMap<GameMap, Seas>()

/** The landmasses of the map: for each hex the land it is part of, or -1 for water. Worked out once. */
export function landsOf(ground: Ground): Seas {
  let found = lands.get(ground.map)
  if (!found) {
    const { map } = ground
    found = labelRegions(map.width * map.height, ground.neighbors, (hex) => !terrainDef(map.terrain[hex]).water)
    lands.set(map, found)
  }
  return found
}

/** The ports of a nation on open sea. */
export function seaPorts(ground: Ground, game: GameState, nation: number): number[] {
  return (game.cities[nation] ?? []).filter((hex) => townAt(game, hex)?.port && onOpenSea(ground, hex))
}

/** Where a nation's ferries can sail. */
export interface SeaReach {
  /** For each hex, the water it is part of, as its ferry counts water, or -1. */
  readonly label: Int32Array
  /** The waters its ports stand on. */
  readonly waters: ReadonlySet<number>
}

/**
 * Where the ferries of a nation can sail from its ports, or null for a
 * nation with no port on open sea or no ship that carries soldiers.
 */
export function seaReach(ground: Ground, game: GameState, nation: number): SeaReach | null {
  const ferry = ferryFor(game, nation)
  if (!ferry) return null
  const { label } = watersFor(ground, ferry.deepWater)
  const waters = new Set<number>()
  for (const port of seaPorts(ground, game, nation)) {
    for (let d = 0; d < 6; d++) {
      const beside = ground.neighbors[port * 6 + d]
      if (beside >= 0 && label[beside] >= 0) waters.add(label[beside])
    }
  }
  return waters.size > 0 ? { label, waters } : null
}

/** Does a hex stand beside water the nation's ferries can sail? */
export function onReach(ground: Ground, reach: SeaReach, hex: number): boolean {
  for (let d = 0; d < 6; d++) {
    const beside = ground.neighbors[hex * 6 + d]
    if (beside >= 0 && reach.label[beside] >= 0 && reach.waters.has(reach.label[beside])) return true
  }
  return false
}

/** Can the nation's ferries land soldiers within reach of a city? */
export function canLandNear(ground: Ground, reach: SeaReach, city: number): boolean {
  let found = false
  forEachWithin(ground.neighbors, city, LANDING_REACH + 1, (hex) => {
    if (reach.label[hex] >= 0 && reach.waters.has(reach.label[hex])) found = true
  })
  return found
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
  // An aircraft carrier is no warship to it.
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
