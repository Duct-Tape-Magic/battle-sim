/**
 * Where a unit can go.
 *
 * Movement is spent hex by hex. Entering a hex costs what its land costs
 * that kind of unit (src/data/terrain.ts); following a road costs the road's
 * price whatever the land; crossing a river with no bridge costs extra.
 *
 * Five rules shape a move:
 * - A unit with any Movement left can always make one more step, even one
 *   that costs more than it has. The step uses up whatever was left.
 * - Up to three units of one nation share a hex. A unit may march through a
 *   full hex of its own side but not stop on it.
 * - A unit cannot enter a hex held by a nation it is at war with. It attacks
 *   it instead (see battle.ts).
 * - Zones of control, as in Civilization: a unit may not step straight from
 *   one hex beside an enemy unit to another hex beside an enemy unit, unless
 *   its own side already stands on the hex it steps to.
 * - Peace (see diplomacy.ts): the cities of a nation at peace with its own
 *   are closed to a unit. That nation's units hold no zone of control, and
 *   it may march through the hexes they stand on, but not stop on one.
 *
 * And fog of war shapes it too (see sight.ts). A unit is sent only over
 * land its side has seen, and the way is planned round the enemy units its
 * side can see. If an enemy it could not see turns out to bar the way, the
 * unit stops where it met it and keeps the Movement it had not yet spent.
 */

import { Route, routeDef } from '../../data/routes.ts'
import { RIVER_CROSSING_COST, terrainDef } from '../../data/terrain.ts'
import type { MobilityClass } from '../../data/terrain.ts'
import { MinHeap } from '../core/heap.ts'
import { HexPathfinder } from '../hex/path.ts'
import { atWar, ownsCity, peacefulCities, STACK_LIMIT, takeCity, unitById } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { routeAt } from '../map/development.ts'
import { explore, seesUnit, sightOf } from '../game/sight.ts'
import type { Sight } from '../game/sight.ts'
import { hasRiver } from '../map/types.ts'
import { mobilityOf, numbersOf } from './unit.ts'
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

/** What a side knows when it plans a move: the land it has seen and what it sees now. */
export interface Knowledge {
  readonly explored: Uint8Array
  readonly sight: Sight
}

/** What the owner of a unit knows. */
export function knowledgeOf(ground: Ground, game: GameState, nation: number): Knowledge {
  return { explored: game.explored[nation], sight: sightOf(ground, game, nation) }
}

/**
 * Everywhere a unit can get to this turn. With `known`, only over land its
 * side has seen, and taking account only of the units its side can see;
 * without, knowing everything.
 */
export function reachOf(ground: Ground, game: GameState, unit: Unit, known?: Knowledge): Reach {
  const { neighbors } = ground
  const n = ground.map.width * ground.map.height
  const left = new Float32Array(n).fill(-1)
  const from = new Int32Array(n).fill(-1)
  const canStop = new Uint8Array(n)
  const mobility = mobilityOf(unit)
  if (mobility === null || unit.movesLeft < SPENT) return { unit, left, from, canStop }

  // Who stands where: enemies close a hex, and three friends fill it.
  const friends = new Uint8Array(n)
  /** 1 where units of a nation at peace stand: the unit may pass, and may not stop. */
  const guests = new Uint8Array(n)
  const closed = new Uint8Array(n)
  /** 1 where an enemy unit stands on a neighboring hex: its zone of control. */
  const zone = new Uint8Array(n)
  for (const other of game.units) {
    if (other.id === unit.id) continue
    if (known && !seesUnit(ground, known.sight, other)) continue
    if (other.owner === unit.owner) {
      friends[other.hex]++
    } else if (!atWar(game, unit.owner, other.owner)) {
      // A unit of a nation at peace holds no ground: it may be marched past, though not stopped beside on its hex.
      guests[other.hex] = 1
    } else if (closed[other.hex] === 0) {
      closed[other.hex] = 1
      for (let d = 0; d < 6; d++) {
        const beside = neighbors[other.hex * 6 + d]
        if (beside >= 0) zone[beside] = 1
      }
    }
  }
  // The cities of a nation at peace are closed to it.
  for (const hex of peacefulCities(game, unit.owner)) closed[hex] = 1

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
      if (known && known.explored[next] !== 1) continue
      // Out of one enemy zone straight into another: only to join its own side, or into a city of its own.
      if (zone[here] === 1 && zone[next] === 1 && friends[next] === 0 && !ownsCity(game, unit.owner, next)) continue
      const cost = stepCost(ground, mobility, here, next, d)
      if (cost === Infinity) continue
      const remaining = Math.max(0, have - cost)
      const full = friends[next] >= STACK_LIMIT || guests[next] === 1
      // Arriving spent on a full hex, or one another nation's units stand on, would mean stopping there.
      if (full && remaining < SPENT) continue
      if (remaining > left[next]) {
        left[next] = remaining
        from[next] = here
        heap.push(unit.movesLeft - remaining, next)
      }
    }
  }
  for (let hex = 0; hex < n; hex++) {
    if (hex !== unit.hex && left[hex] >= 0 && friends[hex] < STACK_LIMIT && guests[hex] === 0) canStop[hex] = 1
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
  /**
   * The hexes the unit passed through, from where it stood to where it
   * stopped. Only where it stood, if an unseen enemy barred its first step.
   */
  readonly path: readonly number[]
  /** It stopped before the hex it was sent to: an enemy its side could not see was in the way. */
  readonly stoppedShort: boolean
  /** The hexes of the cities it took on the way, in order. */
  readonly captured: readonly number[]
}

/**
 * Can this unit take a city by walking into it? Any unit that can fight
 * can: soldiers with no Attack, such as Settlers, cannot.
 */
export function canCapture(unit: Unit): boolean {
  return numbersOf(unit).attack > 0
}

/**
 * Send a unit to a hex. Returns null, and changes nothing, if its side
 * knows of no way for it to get there this turn.
 */
export function moveUnit(ground: Ground, game: GameState, unitId: number, hex: number): Move | null {
  const unit = unitById(game, unitId)
  const n = ground.map.width * ground.map.height
  if (!unit || hex < 0 || hex >= n) return null
  const plan = reachOf(ground, game, unit, knowledgeOf(ground, game, unit.owner))
  if (plan.canStop[hex] !== 1) return null
  const planned = pathTo(plan, hex)

  // Walk it against what is really there.
  const { neighbors } = ground
  const friends = new Uint8Array(n)
  /** 1 where units of a nation at peace stand: the unit may pass, and may not stop. */
  const guests = new Uint8Array(n)
  const closed = new Uint8Array(n)
  const zone = new Uint8Array(n)
  for (const other of game.units) {
    if (other.id === unit.id) continue
    if (other.owner === unit.owner) {
      friends[other.hex]++
    } else if (!atWar(game, unit.owner, other.owner)) {
      // A unit of a nation at peace holds no ground: it may be marched past, though not stopped beside on its hex.
      guests[other.hex] = 1
    } else if (closed[other.hex] === 0) {
      closed[other.hex] = 1
      for (let d = 0; d < 6; d++) {
        const beside = neighbors[other.hex * 6 + d]
        if (beside >= 0) zone[beside] = 1
      }
    }
  }
  // The cities of a nation at peace are closed to it.
  for (const hex of peacefulCities(game, unit.owner)) closed[hex] = 1
  let reached = 0
  for (let k = 1; k < planned.length; k++) {
    const here = planned[k - 1]
    const next = planned[k]
    if (closed[next] === 1) break
    if (zone[here] === 1 && zone[next] === 1 && friends[next] === 0 && !ownsCity(game, unit.owner, next)) break
    reached = k
  }
  // Stopped short on a hex its own side has filled, or another nation's units stand on: back to the last one with room.
  while (reached > 0 && (friends[planned[reached]] >= STACK_LIMIT || guests[planned[reached]] === 1)) reached--
  const path = planned.slice(0, reached + 1)
  const stoppedShort = reached < planned.length - 1
  if (reached === 0) return { game, path, stoppedShort, captured: [] }

  // Walking into a city that is not its own takes it, as in Civilization. No enemy unit can be
  // inside, since a hex with one is closed to it.
  let after = game
  const captured: number[] = []
  if (canCapture(unit)) {
    for (let k = 1; k < path.length; k++) {
      if (ground.development.cityAt[path[k]] < 0 || ownsCity(after, unit.owner, path[k])) continue
      after = takeCity(after, unit.owner, path[k])
      captured.push(path[k])
    }
  }

  const remaining = plan.left[planned[reached]]
  const moved: Unit = {
    ...unit,
    hex: planned[reached],
    movesLeft: remaining < SPENT ? 0 : remaining,
    dugIn: false,
    // Settlers that march off leave their work unfinished.
    job: null,
    // Entering a city of its own, even on the way through, starts a vehicle's count again.
    away: path.some((step) => ownsCity(after, unit.owner, step)) ? 0 : unit.away,
  }
  const seen = explore(ground, game.explored[unit.owner], path)
  return {
    game: {
      ...after,
      units: after.units.map((other) => (other.id === unitId ? moved : other)),
      explored:
        seen === game.explored[unit.owner]
          ? game.explored
          : game.explored.map((known, nation) => (nation === unit.owner ? seen : known)),
    },
    path,
    stoppedShort,
    captured,
  }
}

/**
 * Send a unit as near a hex as it can get this turn, by the way that is
 * cheapest for its kind. Returns null, and changes nothing, if it cannot get
 * any nearer. `costTo` is what it costs to reach the hex from everywhere
 * else, if the caller has already worked it out.
 */
export function marchToward(
  ground: Ground,
  game: GameState,
  unit: Unit,
  target: number,
  costTo?: Float64Array,
): Move | null {
  const mobility = mobilityOf(unit)
  if (mobility === null || unit.movesLeft < SPENT || unit.hex === target) return null
  const cost =
    costTo ??
    new HexPathfinder(ground.map, ground.neighbors).spread(target, (from, to, direction) =>
      stepCost(ground, mobility, from, to, direction),
    )
  const reach = reachOf(ground, game, unit, knowledgeOf(ground, game, unit.owner))
  let best = -1
  for (let hex = 0; hex < reach.canStop.length; hex++) {
    if (reach.canStop[hex] !== 1 || !(cost[hex] < cost[unit.hex])) continue
    if (best < 0 || cost[hex] < cost[best] || (cost[hex] === cost[best] && reach.left[hex] > reach.left[best])) best = hex
  }
  if (best < 0) return null
  const move = moveUnit(ground, game, unit.id, best)
  return move && move.path.length >= 2 ? move : null
}
