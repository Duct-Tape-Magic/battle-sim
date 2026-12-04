/**
 * Where a unit can go.
 *
 * Movement is spent hex by hex. Entering a hex costs what its land costs
 * that kind of unit (src/data/terrain.ts); following a road costs the road's
 * price whatever the land; crossing a river with no bridge costs extra.
 *
 * Four rules shape a move:
 * - A unit with any Movement left can always make one more step, even one
 *   that costs more than it has. The step uses up whatever was left.
 * - Up to three units of one nation share a hex. A unit may march through a
 *   full hex of its own side but not stop on it.
 * - A unit cannot enter a hex held by another nation. It attacks it instead
 *   (see battle.ts).
 * - Zones of control, as in Civilization: a unit may not step straight from
 *   one hex beside an enemy unit to another hex beside an enemy unit, unless
 *   its own side already stands on the hex it steps to.
 */

import { Route, routeDef } from '../../data/routes.ts'
import { RIVER_CROSSING_COST, terrainDef } from '../../data/terrain.ts'
import type { MobilityClass } from '../../data/terrain.ts'
import { MinHeap } from '../core/heap.ts'
import { STACK_LIMIT, unitById } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { routeAt } from '../map/development.ts'
import { hasRiver } from '../map/types.ts'
import { mobilityOf } from './unit.ts'
import type { Unit } from './unit.ts'

/** Movement smaller than this counts as none: road costs do not add up to round numbers. */
export const SPENT = 0.01

/**
 * What it costs a kind of unit to step from a hex to its neighbor in a
 * direction, or Infinity if it cannot.
 */
export function stepCost(ground: Ground, mobility: MobilityClass, from: number, to: number, direction: number): number {
  const { map, development } = ground
  // A road goes where the land alone would not let wheels or hooves pass, and
  // bridges any river. Until someone invents the military railway, a railroad
  // is only a road.
  if (routeAt(development, from, direction) !== Route.None) return routeDef(Route.Road).moveCost[mobility]
  const cost = terrainDef(map.terrain[to]).moveCost[mobility]
  if (cost === null) return Infinity
  return cost + (hasRiver(map, from, direction) ? RIVER_CROSSING_COST : 0)
}

/** Everywhere a unit can get to this turn. Arrays have one entry per hex. */
export interface Reach {
  readonly unit: Unit
  /** Movement the unit would have left on arriving, or -1 where it cannot go. */
  readonly left: Float32Array
  /** The hex it would arrive from, or -1. */
  readonly from: Int32Array
  /** 1 where the unit may end its move. */
  readonly canStop: Uint8Array
}

export function reachOf(ground: Ground, game: GameState, unit: Unit): Reach {
  const { neighbors } = ground
  const n = ground.map.width * ground.map.height
  const left = new Float32Array(n).fill(-1)
  const from = new Int32Array(n).fill(-1)
  const canStop = new Uint8Array(n)
  const mobility = mobilityOf(unit)
  if (mobility === null || unit.movesLeft < SPENT) return { unit, left, from, canStop }

  // Who stands where: enemies close a hex, and three friends fill it.
  const friends = new Uint8Array(n)
  const closed = new Uint8Array(n)
  /** 1 where an enemy unit stands on a neighboring hex: its zone of control. */
  const zone = new Uint8Array(n)
  for (const other of game.units) {
    if (other.id === unit.id) continue
    if (other.owner === unit.owner) {
      friends[other.hex]++
    } else if (closed[other.hex] === 0) {
      closed[other.hex] = 1
      for (let d = 0; d < 6; d++) {
        const beside = neighbors[other.hex * 6 + d]
        if (beside >= 0) zone[beside] = 1
      }
    }
  }

  // Cheapest first: the hex reached with the most Movement left is settled next.
  const done = new Uint8Array(n)
  const heap = new MinHeap()
  left[unit.hex] = unit.movesLeft
  heap.push(0, unit.hex)
  while (heap.size > 0) {
    const here = heap.pop()
    if (done[here] === 1) continue
    done[here] = 1
    const have = left[here]
    if (have < SPENT) continue
    for (let d = 0; d < 6; d++) {
      const next = neighbors[here * 6 + d]
      if (next < 0 || done[next] === 1 || closed[next] === 1) continue
      // Out of one enemy zone straight into another: only to join its own side.
      if (zone[here] === 1 && zone[next] === 1 && friends[next] === 0) continue
      const cost = stepCost(ground, mobility, here, next, d)
      if (cost === Infinity) continue
      const remaining = Math.max(0, have - cost)
      const full = friends[next] >= STACK_LIMIT
      // Arriving spent on a full hex would mean stopping there.
      if (full && remaining < SPENT) continue
      if (remaining > left[next]) {
        left[next] = remaining
        from[next] = here
        heap.push(unit.movesLeft - remaining, next)
      }
    }
  }
  for (let hex = 0; hex < n; hex++) {
    if (hex !== unit.hex && left[hex] >= 0 && friends[hex] < STACK_LIMIT) canStop[hex] = 1
  }
  return { unit, left, from, canStop }
}

/** The hexes where the unit may end its move. */
export function destinations(reach: Reach): number[] {
  const list: number[] = []
  for (let hex = 0; hex < reach.canStop.length; hex++) if (reach.canStop[hex] === 1) list.push(hex)
  return list
}

/** The way to a hex the unit can reach: every hex from where it stands to there, both included. */
export function pathTo(reach: Reach, hex: number): number[] {
  const path: number[] = []
  for (let at = hex; at >= 0; at = reach.from[at]) path.push(at)
  path.reverse()
  return path
}

export interface Move {
  readonly game: GameState
  /** The hexes the unit passed through, from where it stood to where it stopped. */
  readonly path: readonly number[]
}

/** Move a unit to a hex. Returns null, and changes nothing, if it is not allowed to go there. */
export function moveUnit(ground: Ground, game: GameState, unitId: number, hex: number): Move | null {
  const unit = unitById(game, unitId)
  if (!unit || hex < 0 || hex >= ground.map.width * ground.map.height) return null
  const reach = reachOf(ground, game, unit)
  if (reach.canStop[hex] !== 1) return null
  const remaining = reach.left[hex]
  const moved: Unit = { ...unit, hex, movesLeft: remaining < SPENT ? 0 : remaining, dugIn: false }
  return {
    game: { ...game, units: game.units.map((other) => (other.id === unitId ? moved : other)) },
    path: pathTo(reach, hex),
  }
}
