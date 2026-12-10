/**
 * Where a nation the computer plays founds cities over the sea.
 *
 * - A place over the sea is a good site for a city on a shore its ferries
 *   can sail to, on a landmass other than the one its first city stands on.
 *   A nation with one city, with no port on open sea or with no ship that
 *   carries soldiers has none.
 * - While there is such a place it keeps one ferry and one unit of Settlers
 *   more, and one unit of Settlers at a time is its colonist: of those at
 *   no work, on land that has a port, the one nearest the port. Settlers
 *   with a site they can walk to found the city there instead.
 * - The colonist walks to the port and boards the ferry, which carries it
 *   to the place nearest by sea. It steps off and founds the city.
 */

import { RIVAL_CITY_GAP } from '../../data/cities.ts'
import { canFound, hasRoom } from '../map/development.ts'
import type { GameMap } from '../map/types.ts'
import type { GameState, Ground } from '../game/game.ts'
import { siteWorth } from '../game/start.ts'
import { gridDistance } from '../hex/grid.ts'
import { SPENT } from '../units/movement.ts'
import { isSettlers } from '../units/unit.ts'
import { landsOf, onReach, seaPorts, seaReach } from './navy.ts'

/** A site must be at least this good: the sum of the land on it and around it. */
export const SITE_WORTH = 6

const shores = new WeakMap<GameMap, readonly number[]>()

/** The good sites for a city that stand beside water. Worked out once: the land does not move. */
function shoreSites(ground: Ground): readonly number[] {
  let found = shores.get(ground.map)
  if (!found) {
    const { map, neighbors } = ground
    const lands = landsOf(ground)
    const list: number[] = []
    for (let hex = 0; hex < lands.label.length; hex++) {
      if (lands.label[hex] < 0) continue
      let wet = false
      for (let d = 0; d < 6; d++) {
        const beside = neighbors[hex * 6 + d]
        if (beside >= 0 && lands.label[beside] < 0) wet = true
      }
      if (wet && siteWorth(ground, hex) >= SITE_WORTH) list.push(hex)
    }
    found = list
    shores.set(map, found)
  }
  return found
}

/** The places over the sea where a nation could found a city now. */
export function coloniesFor(ground: Ground, game: GameState, nation: number): number[] {
  const cities = game.cities[nation] ?? []
  if (cities.length < 2) return []
  const reach = seaReach(ground, game, nation)
  if (!reach) return []
  const lands = landsOf(ground)
  const home = lands.label[cities.includes(game.home[nation]) ? game.home[nation] : cities[0]]
  const closed = new Set(game.units.filter((unit) => unit.owner !== nation).map((unit) => unit.hex))
  return shoreSites(ground).filter(
    (hex) =>
      lands.label[hex] !== home && !closed.has(hex) && onReach(ground, reach, hex) && canFound(ground.map, ground.development, hex) && hasRoom(ground.map, ground.development, hex, RIVAL_CITY_GAP),
  )
}

/**
 * The Settlers a nation sends over the sea this turn, or -1: those already
 * aboard a ship; otherwise, of its Settlers at no work on land that has one
 * of its ports, the unit nearest the port.
 */
export function colonistOf(ground: Ground, game: GameState, nation: number): number {
  const lands = landsOf(ground)
  const settlers = game.units.filter((unit) => unit.owner === nation && isSettlers(unit))
  const afloat = settlers.find((unit) => lands.label[unit.hex] < 0)
  if (afloat) return afloat.id
  const ports = seaPorts(ground, game, nation)
  let best = -1
  let least = Infinity
  for (const unit of settlers) {
    if (unit.job || unit.movesLeft < SPENT) continue
    for (const port of ports) {
      if (lands.label[port] !== lands.label[unit.hex]) continue
      const far = gridDistance(ground.map, unit.hex, port)
      if (far < least) {
        least = far
        best = unit.id
      }
    }
  }
  return best
}
