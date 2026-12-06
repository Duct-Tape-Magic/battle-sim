/**
 * Where a unit can go.
 *
 * Movement is spent hex by hex. Entering a hex costs what its land costs
 * that kind of unit (src/data/terrain.ts); following a road costs the road's
 * price whatever the land; crossing a river with no bridge costs extra.
 * Every land unit may enter a city: where the land under it would stop
 * wheels, they go in at the price of going in on foot.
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
 * Ships and the sea:
 * - A ship keeps to the water and may put in at a city of its own nation
 *   that stands beside it. A galley keeps to coastal water. Up to three
 *   ships share a hex, counted apart from the land units there.
 * - A land unit steps onto water only to board a ship of its side that has
 *   room for it, which ends its move. Aboard, it goes wherever the ship
 *   goes, and steps off onto land as it would step anywhere.
 * - A ship that sails from water takes the land units there with it, as many
 *   as it carries. It may put in at a city only if the city has room for
 *   them.
 * - Ships hold no zone of control, and mind none.
 * - An aircraft does not move over the map: it flies from base to base (see
 *   air.ts). Three aircraft share a base, counted apart from the land units
 *   and the ships. A carrier that sails from water takes its aircraft along.
 *
 * And fog of war shapes it too (see sight.ts). A unit is sent only over
 * land its side has seen, and the way is planned round the enemy units its
 * side can see. If an enemy it could not see turns out to bar the way, the
 * unit stops where it met it and keeps the Movement it had not yet spent.
 */

import { Route, routeDef } from '../../data/routes.ts'
import { RIVER_CROSSING_COST, Terrain, terrainDef } from '../../data/terrain.ts'
import { MinHeap } from '../core/heap.ts'
import { HexPathfinder } from '../hex/path.ts'
import { atWar, ownsCity, peacefulCities, STACK_LIMIT, takeCity, unitById } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { routeAt } from '../map/development.ts'
import { explore, seesUnit, sightOf } from '../game/sight.ts'
import type { Sight } from '../game/sight.ts'
import { hasRiver } from '../map/types.ts'
import { HANGAR } from '../../data/weapons.ts'
import { carriesOf, hangarOf, isAircraft, isLandUnit, isShip, mobilityOf, numbersOf, standsAs } from './unit.ts'
import type { Mobility, Unit } from './unit.ts'

/** Movement smaller than this counts as none: road costs do not add up to round numbers. */
export const SPENT = 0.01

/** Is a hex water? */
export function isWater(ground: Ground, hex: number): boolean {
  return terrainDef(ground.map.terrain[hex]).water
}

/**
 * What it costs a kind of unit to step from a hex to its neighbor in a
 * direction, or Infinity if it cannot. A ship steps from water to water, and
 * in and out of a city beside the water (whose city, the caller must mind).
 */
export function stepCost(ground: Ground, mobility: Mobility, from: number, to: number, direction: number): number {
  const { map, development } = ground
  if (mobility === 'sea' || mobility === 'coast') {
    if (development.cityAt[to] >= 0) return isWater(ground, from) ? 1 : Infinity
    if (!isWater(ground, to)) return Infinity
    return mobility === 'coast' && map.terrain[to] === Terrain.Ocean ? Infinity : 1
  }
  // A road goes where the land alone would not let wheels or hooves pass, and
  // bridges any river. A railroad does the same, and costs far less.
  const route = routeAt(development, from, direction)
  if (route !== Route.None) return routeDef(route).moveCost[mobility]
  const land = terrainDef(map.terrain[to]).moveCost
  // A city has streets: a unit the land under it would stop goes in at the price of going in on foot.
  const cost = land[mobility] ?? (development.cityAt[to] >= 0 ? land.foot : null)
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

/** Who stands where, as it matters to one unit's move. Arrays have one entry per hex. */
interface Standing {
  /** Units of its own side of its own kind: ships for a ship, land units for a land unit. Three fill a hex. */
  readonly friends: Uint8Array
  /** Land units of its own side, whatever it is itself. */
  readonly ashore: Uint8Array
  /** How many more land units its side's ships there can take aboard. */
  readonly room: Int16Array
  /** 1 where units of a nation at peace stand: the unit may pass, and may not stop. */
  readonly guests: Uint8Array
  /** 1 where it may not go at all: an enemy unit stands there, or it is a city of a nation at peace. */
  readonly closed: Uint8Array
  /** 1 where an enemy land unit stands on a neighboring hex: its zone of control. */
  readonly zone: Uint8Array
  /** The land units a ship takes with it when it sails. */
  readonly cargo: number
  /** Aircraft of its own side based there. */
  readonly aloft: Uint8Array
  /** The aircraft a carrier takes with it when it sails. */
  readonly planes: number
}

function standingFor(ground: Ground, game: GameState, unit: Unit, known?: Knowledge): Standing {
  const { neighbors } = ground
  const n = ground.map.width * ground.map.height
  const friends = new Uint8Array(n)
  const ashore = new Uint8Array(n)
  const room = new Int16Array(n)
  const guests = new Uint8Array(n)
  const closed = new Uint8Array(n)
  const zone = new Uint8Array(n)
  const aloft = new Uint8Array(n)
  const ship = isShip(unit)
  const kind = standsAs(unit)
  for (const other of game.units) {
    if (other.owner === unit.owner) {
      const as = standsAs(other)
      if (as === 'ship') room[other.hex] += carriesOf(other)
      else if (as === 'aircraft') aloft[other.hex]++
      else {
        room[other.hex]--
        if (other.id !== unit.id) ashore[other.hex]++
      }
      if (other.id !== unit.id && as === kind) friends[other.hex]++
      continue
    }
    if (known && !seesUnit(ground, known.sight, other)) continue
    if (!atWar(game, unit.owner, other.owner)) {
      // A unit of a nation at peace holds no ground: it may be passed, though not stopped beside on its hex.
      guests[other.hex] = 1
    } else {
      closed[other.hex] = 1
      // Only land units hold a zone of control, and only land units mind one.
      if (kind !== 'land' || !isLandUnit(other)) continue
      for (let d = 0; d < 6; d++) {
        const beside = neighbors[other.hex * 6 + d]
        if (beside >= 0) zone[beside] = 1
      }
    }
  }
  // The cities of a nation at peace are closed to it.
  for (const hex of peacefulCities(game, unit.owner)) closed[hex] = 1
  // A land unit that is aboard already takes up no more room where it stands.
  if (!ship) room[unit.hex]++
  const atSea = ship && isWater(ground, unit.hex)
  const cargo = atSea ? Math.min(carriesOf(unit), ashore[unit.hex]) : 0
  const planes = atSea ? Math.min(hangarOf(unit), aloft[unit.hex]) : 0
  return { friends, ashore, room, guests, closed, zone, cargo, aloft, planes }
}

/** May the unit end its move on a hex it can get to? */
function mayStop(ground: Ground, standing: Standing, unit: Unit, hex: number): boolean {
  if (standing.guests[hex] === 1) return false
  const water = isWater(ground, hex)
  if (isShip(unit)) {
    if (standing.friends[hex] >= STACK_LIMIT) return false
    // Putting in at a city, it needs room there for the soldiers and the aircraft it brings.
    return water || (standing.ashore[hex] + standing.cargo <= STACK_LIMIT && standing.aloft[hex] + standing.planes <= HANGAR)
  }
  return water ? standing.room[hex] > 0 : standing.friends[hex] < STACK_LIMIT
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
  const ship = isShip(unit)
  const standing = standingFor(ground, game, unit, known)
  const { friends, closed, zone } = standing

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
      let cost: number
      if (ship) {
        // A ship puts in only at a city of its own.
        if (!isWater(ground, next) && !ownsCity(game, unit.owner, next)) continue
        cost = stepCost(ground, mobility, here, next, d)
      } else if (isWater(ground, next)) {
        // Onto a ship of its side that has room: boarding takes whatever Movement it had left.
        if (standing.room[next] <= 0) continue
        cost = have
      } else {
        // Out of one enemy zone straight into another: only to join its own side, or into a city of its own.
        if (zone[here] === 1 && zone[next] === 1 && friends[next] === 0 && !ownsCity(game, unit.owner, next)) continue
        cost = stepCost(ground, mobility, here, next, d)
      }
      if (cost === Infinity) continue
      const remaining = Math.max(0, have - cost)
      // Arriving spent on a hex it may not stop on would mean stopping there.
      if (remaining < SPENT && !mayStop(ground, standing, unit, next)) continue
      if (remaining > left[next]) {
        left[next] = remaining
        from[next] = here
        heap.push(unit.movesLeft - remaining, next)
      }
    }
  }
  for (let hex = 0; hex < n; hex++) {
    if (hex !== unit.hex && left[hex] >= 0 && mayStop(ground, standing, unit, hex)) canStop[hex] = 1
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
  const standing = standingFor(ground, game, unit)
  const { friends, closed, zone } = standing
  const ship = isShip(unit)
  let reached = 0
  for (let k = 1; k < planned.length; k++) {
    const here = planned[k - 1]
    const next = planned[k]
    if (closed[next] === 1) break
    if (!ship && zone[here] === 1 && zone[next] === 1 && friends[next] === 0 && !ownsCity(game, unit.owner, next)) break
    reached = k
  }
  // Stopped short on a hex it may not stop on: back to the last one where it may.
  while (reached > 0 && !mayStop(ground, standing, unit, planned[reached])) reached--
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
  // A ship that sails from water takes the land units there with it, as many as it carries,
  // and a carrier the aircraft, as many as it is a base for.
  const aboard = new Set<number>()
  if (ship && isWater(ground, unit.hex)) {
    let soldiers = carriesOf(unit)
    let planes = hangarOf(unit)
    for (const other of game.units) {
      if (other.owner !== unit.owner || other.hex !== unit.hex || isShip(other)) continue
      if (isAircraft(other) ? planes-- > 0 : soldiers-- > 0) aboard.add(other.id)
    }
  }
  const seen = explore(ground, game.explored[unit.owner], path)
  return {
    game: {
      ...after,
      units: after.units.map((other) =>
        other.id === unitId ? moved : aboard.has(other.id) ? { ...other, hex: moved.hex, dugIn: false, job: null } : other,
      ),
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
