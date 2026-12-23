/**
 * Where a unit can go.
 *
 * Movement is spent hex by hex. Entering a hex costs what its land costs
 * that kind of unit (src/data/terrain.ts); following a road costs the road's
 * price whatever the land. A river through a hex costs nothing.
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
 *
 * Aircraft (PLAN.md, decision 176; see air.ts):
 * - An aircraft flies over land and water alike, a hex for each point of
 *   Movement, and over any unit and any city: nothing bars its way and no
 *   zone of control holds it. It may not end its move over a unit or a city
 *   of another nation.
 * - Ending its move in a city of its nation, or on water where a carrier of
 *   its nation has room for it, it lands: that is its base. Anywhere else it
 *   is in the air, and stands on no hex: other units move and fight under it
 *   as if it were not there.
 * - A carrier that sails from water takes the aircraft based on it along.
 *
 * And fog of war shapes it too (see sight.ts). A unit is sent only over
 * land its side has seen, and the way is planned round the enemy units its
 * side can see. A unit sees one hex, so it seldom sees who is in a city it
 * is sent beside: where the cheapest way runs from one hex beside such a
 * city to another, and there is a way that does not, it takes the other,
 * since a unit in the city would bar the first. If an enemy it could not
 * see bars the way all the same, it sees it then and goes on to where it
 * was sent by another way, if it has one; if not, it stops where it met the
 * enemy and keeps the Movement it had not yet spent.
 */

import { watched } from '../game/watch.ts'
import { Route, routeDef } from '../../data/routes.ts'
import { Terrain, terrainDef } from '../../data/terrain.ts'
import { MinHeap } from '../core/heap.ts'
import { Spread } from '../hex/path.ts'
import { atWar, holderOf, loseCitizen, ownsCity, peacefulCities, razeCity, refuelled, roomToLand, setDown, takeCity, townAt, unitById } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { routeAt } from '../map/development.ts'
import { explore, exploreCities, seesHex, seesUnit, sightOf } from '../game/sight.ts'
import type { Sight } from '../game/sight.ts'
import { openHut } from './huts.ts'
import { takeTower } from './towers.ts'
import { hangarOf, holdOf, isAircraft, isAloft, isLandUnit, isShip, landed, mobilityOf, numbersOf, ownSight, standsAs } from './unit.ts'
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
  // A road goes where the land alone would not let wheels or hooves pass.
  // A railroad does the same, and costs far less.
  const route = routeAt(development, from, direction)
  if (route !== Route.None) return routeDef(route).moveCost[mobility]
  const land = terrainDef(map.terrain[to]).moveCost
  // A city has streets: a unit the land under it would stop goes in at the price of going in on foot.
  const cost = land[mobility] ?? (development.cityAt[to] >= 0 ? land.foot : null)
  if (cost === null) return Infinity
  return cost
}

/**
 * What has been worked out about stepping over the land, by the roads,
 * railroads and cities it was worked out for: nothing else that changes in
 * a game decides where a unit can step, or at what cost.
 */
interface Stepping {
  readonly map: Ground['map']
  readonly neighbors: Int32Array
  readonly roads: Uint8Array
  readonly rails: Uint8Array
  readonly cityAt: Int16Array
  readonly terrain: Uint8Array
  readonly steps: Map<Mobility, Float64Array>
  readonly regions: Map<Mobility, Int32Array>
  /** The searches of `routeTo`, by kind of unit and then by where they lead and what is closed. */
  readonly routes: Map<Mobility, Map<string, Spread>>
}
const STEPPING = new WeakMap<Uint8Array, Stepping>()

function steppingOf(ground: Ground): Stepping {
  const { map, development } = ground
  let kept = STEPPING.get(development.roads)
  if (!kept || kept.rails !== development.rails || kept.cityAt !== development.cityAt || kept.terrain !== map.terrain) {
    kept = {
      map,
      neighbors: ground.neighbors,
      roads: development.roads,
      rails: development.rails,
      cityAt: development.cityAt,
      terrain: map.terrain,
      steps: new Map(),
      regions: new Map(),
      routes: new Map(),
    }
    if (latest) carryOver(ground, latest, kept)
    STEPPING.set(development.roads, kept)
  }
  // The land has changed: the ways found over it as it was are not asked for again, and in a long game they come to gigabytes.
  if (latest !== kept) latest?.routes.clear()
  latest = kept
  return kept
}

/** What was last asked about: a road more or a city more changes little of it. */
let latest: Stepping | null = null

/**
 * Fill in the step tables of the land as it is now from those of the same
 * land as it was, working out afresh only the steps out of the hexes where
 * a road, a railroad or a city has changed and out of the hexes beside
 * them: no other step can have changed. The parts of the map stay as they
 * were if no step has come or gone.
 */
function carryOver(ground: Ground, before: Stepping, now: Stepping): void {
  const { neighbors } = ground
  if (before.map !== now.map || before.terrain !== now.terrain || before.neighbors !== neighbors || before.steps.size === 0) return
  const n = now.roads.length
  const again = new Set<number>()
  let changed = 0
  for (let hex = 0; hex < n; hex++) {
    if (before.roads[hex] === now.roads[hex] && before.rails[hex] === now.rails[hex] && before.cityAt[hex] === now.cityAt[hex]) continue
    // Too much has changed for this to be worth it.
    if (++changed * 16 > n) return
    again.add(hex)
    for (let d = 0; d < 6; d++) {
      const next = neighbors[hex * 6 + d]
      if (next >= 0) again.add(next)
    }
  }
  const way = (step: number): boolean => step >= 0 && step !== Infinity
  for (const [mobility, old] of before.steps) {
    const steps = old.slice()
    let sameWays = true
    for (const hex of again) {
      for (let d = 0; d < 6; d++) {
        const next = neighbors[hex * 6 + d]
        const step = next < 0 ? Infinity : stepCost(ground, mobility, hex, next, d)
        if (way(step) !== way(steps[hex * 6 + d])) sameWays = false
        steps[hex * 6 + d] = step
      }
    }
    now.steps.set(mobility, steps)
    const regions = before.regions.get(mobility)
    if (sameWays && regions) now.regions.set(mobility, regions)
  }
}

/**
 * `stepCost` for a kind of unit, worked out once for every step on the
 * map: the cost of stepping from a hex in a direction is at
 * `hex * 6 + direction`, Infinity where there is no hex that way. Kept
 * until a road, a railroad or a city changes. Nobody may change it.
 */
export function stepsOf(ground: Ground, mobility: Mobility): Float64Array {
  const kept = steppingOf(ground)
  const known = kept.steps.get(mobility)
  if (known) return known
  const { neighbors } = ground
  const n = ground.map.width * ground.map.height
  const steps = new Float64Array(n * 6)
  for (let hex = 0; hex < n; hex++) {
    for (let d = 0; d < 6; d++) {
      const next = neighbors[hex * 6 + d]
      steps[hex * 6 + d] = next < 0 ? Infinity : stepCost(ground, mobility, hex, next, d)
    }
  }
  kept.steps.set(mobility, steps)
  return steps
}

/**
 * The map cut into the parts a kind of unit cannot get between: a number
 * for every hex, and no way by `stepCost` between two hexes whose numbers
 * differ. (Two hexes with the same number may still have no way between
 * them: whoever asks must look.) Kept until a road, a railroad or a city
 * changes.
 */
export function regionsOf(ground: Ground, mobility: Mobility): Int32Array {
  const kept = steppingOf(ground)
  const known = kept.regions.get(mobility)
  if (known) return known
  const { neighbors } = ground
  const steps = stepsOf(ground, mobility)
  const n = ground.map.width * ground.map.height
  // Join every two hexes with a step between them, either way; what is left apart is cut off.
  const parent = new Int32Array(n)
  for (let hex = 0; hex < n; hex++) parent[hex] = hex
  const root = (hex: number): number => {
    let at = hex
    while (parent[at] !== at) {
      parent[at] = parent[parent[at]]
      at = parent[at]
    }
    return at
  }
  for (let hex = 0; hex < n; hex++) {
    for (let d = 0; d < 6; d++) {
      const step = steps[hex * 6 + d]
      if (!(step >= 0) || step === Infinity) continue
      const a = root(hex)
      const b = root(neighbors[hex * 6 + d])
      if (a !== b) parent[a] = b
    }
  }
  const regions = new Int32Array(n)
  for (let hex = 0; hex < n; hex++) regions[hex] = root(hex)
  kept.regions.set(mobility, regions)
  return regions
}

/**
 * The closed hexes written out, as `routeTo` tells one search from another.
 * Whoever asks for many routes with the same hexes closed may write them
 * out once and pass that along, as long as the hexes stay as they are.
 */
export function closedKey(closed: Uint8Array): string {
  let key = ''
  for (let hex = 0; hex < closed.length; hex++) if (closed[hex] === 1) key += ` ${hex}`
  return key
}

/** How many searches `routeTo` keeps for one kind of unit before it starts afresh. */
const ROUTES_KEPT = 600

/**
 * What it costs a kind of unit to get to a hex from everywhere else, by
 * `stepsOf`, worked out only as far as it is asked for (see `Spread`).
 * `closed`, if given, is 1 on every hex no way may lead through. The search
 * is kept and taken further by whoever asks next, this turn or a later one,
 * for as long as no road, railroad or city changes: the same marches are
 * weighed turn after turn, and most of the work is in finding the way.
 */
export function routeTo(ground: Ground, mobility: Mobility, target: number, closed?: Uint8Array, written?: string): Spread {
  const stepping = steppingOf(ground)
  let routes = stepping.routes.get(mobility)
  if (!routes) {
    routes = new Map()
    stepping.routes.set(mobility, routes)
  }
  let key = String(target)
  if (closed) key += written ?? closedKey(closed)
  let route = routes.get(key)
  if (!route) {
    if (routes.size >= ROUTES_KEPT) routes.clear()
    const n = ground.map.width * ground.map.height
    // The search keeps its own copy of what is closed: the caller's may change.
    route = new Spread(ground.neighbors, n, target, stepsOf(ground, mobility), regionsOf(ground, mobility), closed?.slice())
    routes.set(key, route)
  }
  return route
}

/** `stepCost` for a kind of unit as a search wants it, read from the table of `stepsOf`. */
export function stepper(ground: Ground, mobility: Mobility): (from: number, to: number, direction: number) => number {
  const steps = stepsOf(ground, mobility)
  return (from, _to, direction) => steps[from * 6 + direction]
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
  /** The hexes where it may end its move, lowest first. */
  readonly stops: readonly number[]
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
  /** Units of its own side of its own kind: ships for a ship, land units for a land unit. Any number share a hex. */
  readonly friends: Uint16Array
  /** How many more land units its side's ships there can take aboard. */
  readonly room: Int16Array
  /** 1 where units of a nation at peace stand: the unit may pass, and may not stop. */
  readonly guests: Uint8Array
  /** 1 where it may not go at all: an enemy unit stands there, or it is a city of a nation at peace. */
  readonly closed: Uint8Array
  /** 1 where an enemy land unit stands on a neighboring hex: its zone of control. */
  readonly zone: Uint8Array
}

/**
 * The arrays of a `Standing` are made once for a size of map and used
 * again for every unit: a move is weighed many thousands of times a game,
 * and five new arrays the size of the map each time is most of its cost.
 * Before each use only the hexes written the last time are cleared. So a
 * `Standing` is good only until the next is asked for.
 */
interface Scratch {
  readonly n: number
  readonly friends: Uint16Array
  readonly room: Int16Array
  readonly guests: Uint8Array
  readonly closed: Uint8Array
  readonly zone: Uint8Array
  /** The hexes written since the arrays were last all clear. */
  dirty: number[]
}
let scratch: Scratch | null = null

/**
 * With `only`, 1 on some hexes and on every hex beside them, the standing
 * is right on those hexes and nothing is said of the rest: units anywhere
 * else are passed over. With `wary`, a city of a nation it is at war with
 * that its side cannot see into counts as held: the hexes beside it are in
 * a zone of control.
 */
function standingFor(ground: Ground, game: GameState, unit: Unit, known?: Knowledge, only?: Uint8Array, wary = false): Standing {
  const { neighbors } = ground
  const n = ground.map.width * ground.map.height
  if (!scratch || scratch.n !== n) {
    scratch = {
      n,
      friends: new Uint16Array(n),
      room: new Int16Array(n),
      guests: new Uint8Array(n),
      closed: new Uint8Array(n),
      zone: new Uint8Array(n),
      dirty: [],
    }
  }
  const { friends, room, guests, closed, zone } = scratch
  for (const hex of scratch.dirty) {
    friends[hex] = 0
    room[hex] = 0
    guests[hex] = 0
    closed[hex] = 0
    zone[hex] = 0
  }
  const dirty: number[] = []
  scratch.dirty = dirty
  const ship = isShip(unit)
  const kind = standsAs(unit)
  for (const other of game.units) {
    // An aircraft in the air stands on no hex: it is in nobody's way.
    if (isAloft(other)) continue
    if (only && only[other.hex] !== 1) continue
    dirty.push(other.hex)
    if (other.owner === unit.owner) {
      const as = standsAs(other)
      // An aircraft on the ground at sea is aboard a carrier, in a place a land unit could have had.
      if (as === 'ship') room[other.hex] += holdOf(other)
      else room[other.hex]--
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
        if (beside >= 0) {
          zone[beside] = 1
          dirty.push(beside)
        }
      }
    }
  }
  // The cities of a nation at peace are closed to it.
  for (const hex of peacefulCities(game, unit.owner)) {
    closed[hex] = 1
    dirty.push(hex)
  }
  if (wary && known && kind === 'land') {
    game.cities.forEach((held, nation) => {
      if (nation === unit.owner || !atWar(game, unit.owner, nation)) return
      for (const city of held) {
        if (seesHex(ground, known.sight, city)) continue
        for (let d = 0; d < 6; d++) {
          const beside = neighbors[city * 6 + d]
          if (beside >= 0) {
            zone[beside] = 1
            dirty.push(beside)
          }
        }
      }
    })
  }
  // A land unit that is aboard already takes up no more room where it stands.
  dirty.push(unit.hex)
  if (!ship) room[unit.hex]++
  return { friends, room, guests, closed, zone }
}

/** May the unit end its move on a hex it can get to? */
function mayStop(ground: Ground, standing: Standing, unit: Unit, hex: number): boolean {
  if (standing.guests[hex] === 1) return false
  // Any number of units may share a hex. At sea a land unit needs a place aboard a ship.
  if (isShip(unit)) return true
  return !isWater(ground, hex) || standing.room[hex] > 0
}

/**
 * Everywhere a unit can get to this turn. With `known`, only over land its
 * side has seen, and taking account only of the units its side can see;
 * without, knowing everything.
 */
export function reachOf(ground: Ground, game: GameState, unit: Unit, known?: Knowledge): Reach {
  return reachFor(ground, game, unit, known, false)
}

/**
 * `reachOf` for whoever is done with the answer before the next reach is
 * asked for, as a move weighed and made at once is: the arrays in it are
 * used again for the next, so it must not be kept.
 */
export function reachBriefly(ground: Ground, game: GameState, unit: Unit, known?: Knowledge): Reach {
  return reachFor(ground, game, unit, known, true)
}

function reachFor(ground: Ground, game: GameState, unit: Unit, known: Knowledge | undefined, brief: boolean): Reach {
  // Asked again for the same unit with nothing changed that decides it, as a move planned and then made asks, the
  // answer is the one just given. Nobody may change the arrays in it. One worked out to be used briefly is not
  // given to somebody who may keep it.
  const last = lastReach
  if (
    last &&
    (brief || !last.brief) &&
    last.unit === unit &&
    last.ground === ground &&
    last.units === game.units &&
    last.cities === game.cities &&
    last.relations === game.relations &&
    last.explored === known?.explored &&
    last.sight === known?.sight
  ) {
    return last.reach
  }
  const reach = reachNow(ground, game, unit, known, brief)
  lastReach = { unit, ground, units: game.units, cities: game.cities, relations: game.relations, explored: known?.explored, sight: known?.sight, brief, reach }
  return reach
}

/** The reach last worked out, and everything it was worked out from. */
let lastReach: {
  readonly unit: Unit
  readonly ground: Ground
  readonly units: GameState['units']
  readonly cities: GameState['cities']
  readonly relations: GameState['relations']
  readonly explored: Uint8Array | undefined
  readonly sight: Sight | undefined
  /** Its arrays are the ones used again for the next brief reach. */
  readonly brief: boolean
  readonly reach: Reach
} | null = null

/** The arrays of a reach asked for briefly, and the hexes written in them: all else is as a new reach starts. */
let briefly: { readonly left: Float32Array; readonly from: Int32Array; readonly canStop: Uint8Array; written: Int32Array | number[] } | null = null
/** The heap of the search for a reach: empty between searches. */
const reachHeap = new MinHeap()

function reachNow(ground: Ground, game: GameState, unit: Unit, known: Knowledge | undefined, brief: boolean, wary = false): Reach {
  const { neighbors } = ground
  const n = ground.map.width * ground.map.height
  let left: Float32Array
  let from: Int32Array
  let canStop: Uint8Array
  if (brief) {
    if (!briefly || briefly.left.length !== n) {
      briefly = { left: new Float32Array(n).fill(-1), from: new Int32Array(n).fill(-1), canStop: new Uint8Array(n), written: [] }
    }
    ;({ left, from, canStop } = briefly)
    const written = briefly.written
    for (let k = 0; k < written.length; k++) {
      const hex = written[k]
      left[hex] = -1
      from[hex] = -1
      canStop[hex] = 0
    }
    briefly.written = []
  } else {
    left = new Float32Array(n).fill(-1)
    from = new Int32Array(n).fill(-1)
    canStop = new Uint8Array(n)
  }
  const stops: number[] = []
  if (isAircraft(unit)) {
    const reached = flightOf(ground, game, unit, known, left, from, canStop, stops)
    if (brief && briefly) briefly.written = reached
    return { unit, left, from, canStop, stops }
  }
  const mobility = mobilityOf(unit)
  if (mobility === null || unit.movesLeft < SPENT) return { unit, left, from, canStop, stops }
  const ship = isShip(unit)
  const standing = standingFor(ground, game, unit, known, undefined, wary)
  const { friends, closed, zone } = standing
  const steps = stepsOf(ground, mobility)

  // Cheapest first: the hex reached with the most Movement left is settled next.
  if (settled.length !== n) settled = new Uint8Array(n)
  const done = settled
  /** Every hex the unit can get to, where it stands among them. */
  const reached: number[] = [unit.hex]
  if (brief && briefly) briefly.written = reached
  const heap = reachHeap
  heap.clear()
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
        cost = steps[here * 6 + d]
      } else if (isWater(ground, next)) {
        // Onto a ship of its side that has room: boarding takes whatever Movement it had left.
        if (standing.room[next] <= 0) continue
        cost = have
      } else {
        // Out of one enemy zone straight into another: only to join its own side, or into a city of its own.
        if (zone[here] === 1 && zone[next] === 1 && friends[next] === 0 && !ownsCity(game, unit.owner, next)) continue
        cost = steps[here * 6 + d]
      }
      if (cost === Infinity) continue
      const remaining = Math.max(0, have - cost)
      // Arriving spent on a hex it may not stop on would mean stopping there.
      if (remaining < SPENT && !mayStop(ground, standing, unit, next)) continue
      if (remaining > left[next]) {
        if (left[next] < 0) reached.push(next)
        left[next] = remaining
        from[next] = here
        heap.push(unit.movesLeft - remaining, next)
      }
    }
  }
  // Only what it reached was settled: that much is cleared for the next search.
  for (const hex of reached) done[hex] = 0
  const ordered = Int32Array.from(reached).sort()
  if (brief && briefly) briefly.written = ordered
  for (let k = 0; k < ordered.length; k++) {
    const hex = ordered[k]
    if (hex === unit.hex || !mayStop(ground, standing, unit, hex)) continue
    canStop[hex] = 1
    stops.push(hex)
  }
  return { unit, left, from, canStop, stops }
}

/** May an aircraft end its move over this hex? Not over a unit or a city of another nation: only over open country, water, and what is its own. */
function mayHover(ground: Ground, game: GameState, standing: Standing, unit: Unit, hex: number): boolean {
  if (standing.closed[hex] === 1 || standing.guests[hex] === 1) return false
  return ground.development.cityAt[hex] < 0 || ownsCity(game, unit.owner, hex)
}

/**
 * Everywhere an aircraft can fly to this turn, written into the arrays of a
 * reach: every hex within its Movement, over land its side has seen if
 * `known` is given. Returns the hexes it wrote, lowest first.
 */
function flightOf(
  ground: Ground,
  game: GameState,
  unit: Unit,
  known: Knowledge | undefined,
  left: Float32Array,
  from: Int32Array,
  canStop: Uint8Array,
  stops: number[],
): Int32Array {
  if (unit.movesLeft < SPENT) return new Int32Array(0)
  const { neighbors } = ground
  const standing = standingFor(ground, game, unit, known)
  // Every hex costs the same, so the hexes are reached nearest first.
  const reached: number[] = [unit.hex]
  left[unit.hex] = unit.movesLeft
  for (let k = 0; k < reached.length; k++) {
    const here = reached[k]
    const have = left[here]
    if (have < SPENT) continue
    const remaining = Math.max(0, have - 1)
    for (let d = 0; d < 6; d++) {
      const next = neighbors[here * 6 + d]
      if (next < 0 || left[next] >= 0) continue
      if (known && known.explored[next] !== 1) continue
      left[next] = remaining
      from[next] = here
      reached.push(next)
    }
  }
  const ordered = Int32Array.from(reached).sort()
  for (let k = 0; k < ordered.length; k++) {
    const hex = ordered[k]
    if (hex === unit.hex || !mayHover(ground, game, standing, unit, hex)) continue
    canStop[hex] = 1
    stops.push(hex)
  }
  return ordered
}

/**
 * One go at an aircraft's flight: the way planned by what its side sees,
 * flown against what is really there. Nothing bars its way, but it may not
 * end over a unit its side had not seen: it stops on the last hex before.
 * Ending at a base it lands, and is refuelled there if it has no attacks
 * left and its nation can pay.
 */
function flyOnce(ground: Ground, game: GameState, unit: Unit, hex: number): Move | null {
  const known = knowledgeOf(ground, game, unit.owner)
  const plan = reachBriefly(ground, game, unit, known)
  if (plan.canStop[hex] !== 1) return null
  const planned = pathTo(plan, hex)
  const standing = standingFor(ground, game, unit)
  let reached = planned.length - 1
  while (reached > 0 && !mayHover(ground, game, standing, unit, planned[reached])) reached--
  const path = planned.slice(0, reached + 1)
  const stoppedShort = reached < planned.length - 1
  if (reached === 0) return { game, path, stoppedShort, captured: [], razed: [], ground, refuel: 0 }
  const at = planned[reached]
  const remaining = plan.left[at]
  const flown: Unit = { ...unit, hex: at, movesLeft: remaining < SPENT ? 0 : remaining, fortified: false, dugIn: false, job: null }
  const moved: Unit = roomToLand(game, unit.owner, at) > 0 ? landed(flown) : { ...flown, aloft: unit.aloft ?? 0 }
  const seen = explore(ground, game.explored[unit.owner], path, ownSight(unit))
  const after: GameState = {
    ...game,
    units: game.units.map((other) => (other.id === unit.id ? moved : other)),
    explored: seen === game.explored[unit.owner] ? game.explored : game.explored.map((was, nation) => (nation === unit.owner ? seen : was)),
  }
  // A support plane that lands in a city of its own sets down the units it carries (decision 199).
  const landing = refuelled(setDown(after, unit.id), unit.id)
  return { game: landing.game, path, stoppedShort, captured: [], razed: [], ground, refuel: landing.paid }
}

/** Which hexes a search for a unit's reach has settled: all clear between searches. */
let settled = new Uint8Array(0)

/** The hexes where the unit may end its move. */
export function destinations(reach: Reach): number[] {
  return reach.stops.slice()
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
  /** The hexes of the cities it took on the way, in order. Each lost a citizen as it was taken. */
  readonly captured: readonly number[]
  /** The hexes of the cities of one citizen it took on the way: they are gone from the map. */
  readonly razed: readonly number[]
  /** The land as it is after: changed only when a city is gone, or a hut's tribe has made one. */
  readonly ground: Ground
  /** The money its nation paid to refuel it where it landed: an aircraft that came down at a base with no attacks left. 0 otherwise. */
  readonly refuel: number
}

/**
 * Can this unit take a city by walking into it? Any land unit can, Settlers,
 * Caravans included: no enemy unit can be inside, so nobody is
 * there to stop them. A ship or an aircraft must be able to fight.
 */
export function canCapture(unit: Unit): boolean {
  return isLandUnit(unit) || numbersOf(unit).attack > 0
}

/**
 * Send a unit to a hex. Returns null, and changes nothing, if its side
 * knows of no way for it to get there this turn.
 */
function moveUnitNow(ground: Ground, game: GameState, unitId: number, hex: number): Move | null {
  let move = moveOnce(ground, game, unitId, hex)
  // Stopped by an enemy its side had not seen, it sees it now: it goes on by another way while it has one.
  for (let tries = 0; move && move.stoppedShort && move.path.length >= 2 && tries < RETHINKS; tries++) {
    const next = moveOnce(move.ground, move.game, unitId, hex)
    if (!next || next.path.length < 2) break
    move = {
      game: next.game,
      path: [...move.path, ...next.path.slice(1)],
      stoppedShort: next.stoppedShort,
      captured: [...move.captured, ...next.captured],
      razed: [...move.razed, ...next.razed],
      ground: next.ground,
      refuel: move.refuel + next.refuel,
    }
  }
  return move
}

/** How many times in one move a unit stopped by an enemy it had not seen looks for another way. */
const RETHINKS = 4

/** Is the hex beside a city of a nation at war with the unit's that its side cannot see into? */
function besideUnseenCity(ground: Ground, game: GameState, unit: Unit, known: Knowledge, hex: number): boolean {
  for (let d = 0; d < 6; d++) {
    const city = ground.neighbors[hex * 6 + d]
    if (city < 0 || ground.development.cityAt[city] < 0) continue
    const holder = holderOf(game, city)
    if (holder >= 0 && holder !== unit.owner && atWar(game, unit.owner, holder) && !seesHex(ground, known.sight, city)) return true
  }
  return false
}

/** One go at the move: the way planned by what its side sees, walked against what is really there. */
function moveOnce(ground: Ground, game: GameState, unitId: number, hex: number): Move | null {
  const unit = unitById(game, unitId)
  const n = ground.map.width * ground.map.height
  if (!unit || hex < 0 || hex >= n) return null
  if (isAircraft(unit)) return flyOnce(ground, game, unit, hex)
  const known = knowledgeOf(ground, game, unit.owner)
  let plan = reachBriefly(ground, game, unit, known)
  if (plan.canStop[hex] !== 1) return null
  let planned = pathTo(plan, hex)
  // The cheapest way may run from one hex beside an enemy city to another. A unit in the city, unseen from
  // here, would bar that step: if there is a way that makes no such step, the unit takes it.
  if (isLandUnit(unit)) {
    let last = false
    let risky = false
    for (const step of planned) {
      const now = besideUnseenCity(ground, game, unit, known, step)
      if (now && last) risky = true
      last = now
    }
    if (risky) {
      const careful = reachNow(ground, game, unit, known, false, true)
      if (careful.canStop[hex] === 1) {
        plan = careful
        planned = pathTo(careful, hex)
      }
    }
  }

  // Walk it against what is really there: only who stands on the way, or beside it, matters.
  if (beside.length !== n) beside = new Uint8Array(n)
  const marked: number[] = []
  for (const step of planned) {
    beside[step] = 1
    marked.push(step)
    for (let d = 0; d < 6; d++) {
      const next = ground.neighbors[step * 6 + d]
      if (next < 0) continue
      beside[next] = 1
      marked.push(next)
    }
  }
  const standing = standingFor(ground, game, unit, undefined, beside)
  for (const step of marked) beside[step] = 0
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
  if (reached === 0) return { game, path, stoppedShort, captured: [], razed: [], ground, refuel: 0 }

  // Walking into a city that is not its own takes it, as in Civilization. No enemy unit can be
  // inside, since a hex with one is closed to it. Taking it kills one of its citizens, and a
  // city of one citizen is destroyed. (Only a land unit comes into a city that is not its own:
  // a ship puts in only at its nation's cities.)
  let after = game
  let land = ground
  const captured: number[] = []
  const razed: number[] = []
  if (canCapture(unit)) {
    for (let k = 1; k < path.length; k++) {
      const town = townAt(after, path[k])
      if (land.development.cityAt[path[k]] < 0 || ownsCity(after, unit.owner, path[k])) continue
      if (!town || town.citizens > 1) {
        after = loseCitizen(takeCity(after, unit.owner, path[k]), path[k])
        captured.push(path[k])
        continue
      }
      const gone = razeCity(land, after, path[k])
      after = gone.game
      land = gone.ground
      razed.push(path[k])
    }
  }
  // A land unit that walks onto a hut has what is in it (decision 185). A tribe's city changes the land.
  if (isLandUnit(unit) && after.huts !== undefined && after.huts.length > 0) {
    for (let k = 1; k < path.length; k++) {
      const found = openHut(land, after, unit.owner, path[k])
      after = found.game
      land = found.ground
    }
  }

  // And one that walks onto an enemy's watchtower takes it.
  if (isLandUnit(unit) && after.towers !== undefined) for (let k = 1; k < path.length; k++) after = takeTower(land, after, unit.owner, path[k])

  const remaining = plan.left[planned[reached]]
  const moved: Unit = {
    ...unit,
    hex: planned[reached],
    movesLeft: remaining < SPENT ? 0 : remaining,
    // Soldiers who go aboard a ship stand on sentry there, as in Civilization: they wait for an order to land.
    fortified: !ship && isWater(ground, planned[reached]),
    dugIn: false,
    // Settlers that march off leave their work unfinished.
    job: null,
  }
  // A ship that sails from water takes the land units there with it, as many as it carries,
  // and a carrier the aircraft, as many as it is a base for.
  const aboard = new Set<number>()
  if (ship && isWater(ground, unit.hex)) {
    // A carrier's places are shared: land units and aircraft, as many as it has places between them.
    let places = holdOf(unit)
    let planes = hangarOf(unit)
    for (const other of game.units) {
      // The aircraft in the air over it stay where they are.
      if (other.owner !== unit.owner || other.hex !== unit.hex || isShip(other) || isAloft(other)) continue
      if (places <= 0 || (isAircraft(other) && planes <= 0)) continue
      places--
      if (isAircraft(other)) planes--
      aboard.add(other.id)
    }
  }
  // What the unit saw on its way, on top of what its nation knew (a tribe's new city has looked about it already): as far as
  // it sees, which for a battleship is 2 hexes and for a carrier or a destroyer 3.
  const seen = explore(ground, after.explored[unit.owner], path, ownSight(unit))
  const went: GameState = {
    ...after,
    units: after.units.map((other) =>
      other.id === unitId ? moved : aboard.has(other.id) ? { ...other, hex: moved.hex, fortified: true, dugIn: false, job: null } : other,
    ),
    explored:
      seen === after.explored[unit.owner]
        ? after.explored
        : after.explored.map((known, nation) => (nation === unit.owner ? seen : known)),
  }
  // A vehicle with no attacks left that comes into a city of its nation, or aboard a carrier, is refilled if its nation can pay (decision 203).
  const filled = refuelled(went, unitId)
  return {
    // A city it took sees the land round it for its new holder.
    game: filled.game.cities[unit.owner] === game.cities[unit.owner] ? filled.game : exploreCities(land, filled.game, unit.owner),
    path,
    stoppedShort,
    captured,
    razed,
    ground: land,
    refuel: filled.paid,
  }
}

/** 1 on the way a unit is sent and the hexes beside it, while its move is made: all clear otherwise. */
let beside = new Uint8Array(0)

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
  costTo?: Spread,
): Move | null {
  const mobility = mobilityOf(unit)
  if (mobility === null || unit.movesLeft < SPENT || unit.hex === target) return null
  const cost = costTo ?? routeTo(ground, mobility, target)
  const reach = reachBriefly(ground, game, unit, knowledgeOf(ground, game, unit.owner))
  const here = cost.at(unit.hex)
  let best = -1
  for (const hex of reach.stops) {
    if (!(cost.at(hex) < here)) continue
    if (best < 0 || cost.at(hex) < cost.at(best) || (cost.at(hex) === cost.at(best) && reach.left[hex] > reach.left[best])) best = hex
  }
  if (best < 0) return null
  const move = moveUnit(ground, game, unit.id, best)
  return move && move.path.length >= 2 ? move : null
}

/** `moveUnit`, told to whoever watches (game/watch.ts). */
export function moveUnit(ground: Ground, game: GameState, unitId: number, hex: number): Move | null {
  return watched(ground, game, () => moveUnitNow(ground, game, unitId, hex), (done) => ({ kind: 'move', unit: unitId, path: done.path }))
}
