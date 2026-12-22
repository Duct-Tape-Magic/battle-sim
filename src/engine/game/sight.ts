/**
 * What each side can see: fog of war, as in Civilization.
 *
 * - The world starts unexplored. A unit sees the hexes next to it, one hex
 *   further from hills and two further from a mountain. Land once seen stays
 *   known for good.
 * - A city sees the land round it, `CITY_SIGHT` hexes every way, whether
 *   anybody stands in it or not (PLAN.md, decision 188).
 * - A watchtower sees `TOWER_SIGHT` hexes every way for whoever holds it.
 * - Another side's units show only while one of your units or cities can
 *   see the hex they stand on. Forest and jungle hide the units in them
 *   from everyone who is not on the next hex.
 */

import { TOWER_SIGHT } from '../../data/soldiers.ts'
import { terrainDef } from '../../data/terrain.ts'
import { gridDistance } from '../hex/grid.ts'
import { ownSight } from '../units/unit.ts'
import type { Tower } from '../units/towers.ts'
import type { Unit } from '../units/unit.ts'
import { atWar } from './game.ts'
import type { GameState, Ground } from './game.ts'

/** How far a unit sees from open ground, in hexes. */
export const SIGHT = 1

/** How far a city sees, in hexes, whatever land it stands on and whoever is in it. */
export const CITY_SIGHT = 4

/** How far a unit standing on a hex sees. */
export function sightFrom(ground: Ground, hex: number): number {
  return SIGHT + terrainDef(ground.map.terrain[hex]).sightBonus
}

/** Call `visit` with every hex within a distance of a hex, itself included. */
function eachHexWithin(ground: Ground, center: number, distance: number, visit: (hex: number) => void): void {
  const { neighbors } = ground
  visit(center)
  if (distance <= 0) return
  // Ring by ring: the hexes of each ring are the unvisited neighbors of the ring before.
  const seen = new Set<number>([center])
  let ring = [center]
  for (let step = 0; step < distance; step++) {
    const next: number[] = []
    for (const hex of ring) {
      for (let d = 0; d < 6; d++) {
        const beside = neighbors[hex * 6 + d]
        if (beside < 0 || seen.has(beside)) continue
        seen.add(beside)
        next.push(beside)
        visit(beside)
      }
    }
    ring = next
  }
}

/** What a side sees right now. Arrays have one entry per hex. */
export interface Sight {
  readonly nation: number
  /** 1 where one of its units or cities can see the hex. */
  readonly visible: Uint8Array
  /** 1 on the hexes its units and cities stand on and the hexes next to them. */
  readonly near: Uint8Array
}

/** The hexes a watchtower sees, kept for each tower. */
const TOWER_SIGHTS = new WeakMap<Tower, { readonly ground: Ground['map']; readonly hexes: readonly number[] }>()

function towerSight(ground: Ground, tower: Tower): readonly number[] {
  const kept = TOWER_SIGHTS.get(tower)
  if (kept && kept.ground === ground.map) return kept.hexes
  const hexes: number[] = []
  eachHexWithin(ground, tower.hex, TOWER_SIGHT, (hex) => hexes.push(hex))
  TOWER_SIGHTS.set(tower, { ground: ground.map, hexes })
  return hexes
}

/** What a list of cities sees between them, kept for the list: a nation's list is a new one whenever it gains or loses a city. */
const CITY_SIGHTS = new WeakMap<readonly number[], { readonly ground: Ground['map']; readonly visible: Uint8Array; readonly near: Uint8Array }>()

function citySight(ground: Ground, cities: readonly number[]): { readonly visible: Uint8Array; readonly near: Uint8Array } {
  const kept = CITY_SIGHTS.get(cities)
  if (kept && kept.ground === ground.map) return kept
  const n = ground.map.width * ground.map.height
  const visible = new Uint8Array(n)
  const near = new Uint8Array(n)
  for (const city of cities) {
    eachHexWithin(ground, city, CITY_SIGHT, (hex) => {
      visible[hex] = 1
    })
    eachHexWithin(ground, city, 1, (hex) => {
      near[hex] = 1
    })
  }
  const made = { ground: ground.map, visible, near }
  CITY_SIGHTS.set(cities, made)
  return made
}

/**
 * The sights already worked out for a list of units, by nation. The game
 * makes a new list whenever a unit moves, comes or goes, so a list never
 * changes under the sights kept for it.
 */
const SIGHTS = new WeakMap<readonly Unit[], { readonly ground: Ground['map']; readonly sights: (Sight | undefined)[]; readonly cities: (readonly number[] | undefined)[]; readonly towers: (GameState['towers'] | null)[] }>()

const NO_CITIES: readonly number[] = []

/** What a nation's units, cities and watchtowers can see between them. The answer is kept: nobody may change the arrays in it. */
export function sightOf(ground: Ground, game: GameState, nation: number): Sight {
  let kept = SIGHTS.get(game.units)
  if (!kept || kept.ground !== ground.map) {
    kept = { ground: ground.map, sights: [], cities: [], towers: [] }
    SIGHTS.set(game.units, kept)
  }
  const cities = game.cities[nation] ?? NO_CITIES
  const known = kept.sights[nation]
  if (known && kept.cities[nation] === cities && kept.towers[nation] === game.towers) return known

  const { neighbors } = ground
  const n = ground.map.width * ground.map.height
  // What its cities see, and then what its units add.
  const fromCities = cities.length > 0 ? citySight(ground, cities) : null
  const visible = fromCities ? fromCities.visible.slice() : new Uint8Array(n)
  const near = fromCities ? fromCities.near.slice() : new Uint8Array(n)
  for (const tower of game.towers ?? []) {
    if (tower.owner !== nation) continue
    for (const hex of towerSight(ground, tower)) visible[hex] = 1
    // From the tower itself, as from a unit, nothing hides on its own hex or the six beside it.
    near[tower.hex] = 1
    for (let d = 0; d < 6; d++) {
      const beside = neighbors[tower.hex * 6 + d]
      if (beside >= 0) near[beside] = 1
    }
  }
  const done = new Uint8Array(n)
  for (const unit of game.units) {
    if (unit.owner !== nation) continue
    // From hills or a mountain it sees further, and a few units see further than the rest wherever they are.
    const far = Math.max(sightFrom(ground, unit.hex), ownSight(unit))
    if (done[unit.hex] >= far) continue
    done[unit.hex] = far
    // The hex and the six beside it, which every unit sees.
    visible[unit.hex] = 1
    near[unit.hex] = 1
    for (let d = 0; d < 6; d++) {
      const beside = neighbors[unit.hex * 6 + d]
      if (beside < 0) continue
      visible[beside] = 1
      near[beside] = 1
    }
    if (far > 1) {
      eachHexWithin(ground, unit.hex, far, (hex) => {
        visible[hex] = 1
      })
    }
  }
  const sight: Sight = { nation, visible, near }
  kept.sights[nation] = sight
  kept.cities[nation] = cities
  kept.towers[nation] = game.towers
  return sight
}

/** Can the side see what stands on this hex? Not into forest or jungle from further off than the next hex. */
export function seesHex(ground: Ground, sight: Sight, hex: number): boolean {
  if (sight.visible[hex] !== 1) return false
  return sight.near[hex] === 1 || !terrainDef(ground.map.terrain[hex]).hidesUnits
}

/** Can the side see this unit? Its own, always. */
export function seesUnit(ground: Ground, sight: Sight, unit: Unit): boolean {
  if (unit.owner === sight.nation) return true
  return seesHex(ground, sight, unit.hex)
}

/**
 * The other sides' units a nation knows of, each as its id and the hex it
 * was seen on. A unit once seen stays known where it stands until it moves
 * (PLAN.md, decision 182): after that it is known only when seen again.
 */
export type Sightings = readonly (readonly [number, number])[]

/**
 * What a nation knows of the other sides' units now, from what it knew: the
 * units it can see, the units named in `also` (one that attacked it out of
 * the dark, one that walked into its empty city), and the units it knew of
 * that still stand where it saw them. The list given is handed back when
 * nothing has changed.
 */
export function sightingsOf(ground: Ground, game: GameState, nation: number, before: Sightings, also: readonly number[] = []): Sightings {
  const sight = sightOf(ground, game, nation)
  const was = new Map<number, number>()
  for (const [id, hex] of before) was.set(id, hex)
  const next: [number, number][] = []
  for (const unit of game.units) {
    if (unit.owner === nation) continue
    if (was.get(unit.id) === unit.hex || also.includes(unit.id) || seesUnit(ground, sight, unit)) next.push([unit.id, unit.hex])
  }
  if (next.length === before.length && next.every(([id, hex], at) => before[at][0] === id && before[at][1] === hex)) return before
  return next
}

/**
 * The land a side knows after a unit of its has stood on each of these
 * hexes: a new array if anything was added, or the same one if not.
 */
export function explore(ground: Ground, explored: Uint8Array, hexes: readonly number[], sight = 0): Uint8Array {
  let next = explored
  for (const from of hexes) {
    eachHexWithin(ground, from, Math.max(sightFrom(ground, from), sight), (hex) => {
      if (next[hex] === 1) return
      if (next === explored) next = explored.slice()
      next[hex] = 1
    })
  }
  return next
}

/**
 * The land a nation knows once its cities have looked about them: every hex
 * a city of its sees is explored. The same game comes back if they show it
 * nothing new.
 */
export function exploreCities(ground: Ground, game: GameState, nation: number): GameState {
  const cities = game.cities[nation] ?? NO_CITIES
  const known = game.explored[nation]
  if (cities.length === 0 || known === undefined) return game
  const seen = citySight(ground, cities).visible
  let next = known
  for (let hex = 0; hex < seen.length; hex++) {
    if (seen[hex] !== 1 || next[hex] === 1) continue
    if (next === known) next = known.slice()
    next[hex] = 1
  }
  if (next === known) return game
  return { ...game, explored: game.explored.map((was, owner) => (owner === nation ? next : was)) }
}

/**
 * The enemy unit nearest a hex among those a side can see, or null. An
 * enemy is a unit of a nation the side is at war with, or, with `foe`, of
 * the nations that says so.
 */
export function nearestSeen(
  ground: Ground,
  game: GameState,
  sight: Sight,
  from: number,
  foe: (owner: number) => boolean = (owner) => atWar(game, sight.nation, owner),
): Unit | null {
  let best: Unit | null = null
  let bestDistance = Infinity
  for (const unit of game.units) {
    if (unit.owner === sight.nation || !foe(unit.owner) || !seesHex(ground, sight, unit.hex)) continue
    const distance = gridDistance(ground.map, from, unit.hex)
    if (distance < bestDistance) {
      bestDistance = distance
      best = unit
    }
  }
  return best
}

/** Would a unit of this nation, standing on this hex, see an enemy unit? (An enemy as for `nearestSeen`.) */
export function wouldSeeEnemy(
  ground: Ground,
  game: GameState,
  nation: number,
  hex: number,
  foe: (owner: number) => boolean = (owner) => atWar(game, nation, owner),
): boolean {
  const range = sightFrom(ground, hex)
  for (const unit of game.units) {
    if (unit.owner === nation || !foe(unit.owner)) continue
    const distance = gridDistance(ground.map, hex, unit.hex)
    if (distance <= 1 || (distance <= range && !terrainDef(ground.map.terrain[unit.hex]).hidesUnits)) return true
  }
  return false
}
