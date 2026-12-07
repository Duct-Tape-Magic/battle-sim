/**
 * Cheapest routes across the hex map.
 *
 * The caller says what each step costs, so the same code serves a road
 * surveyor now and marching armies later. Results never depend on chance:
 * between two equally cheap routes, the one through the lower-numbered hex
 * wins.
 */

import { MinHeap } from '../core/heap.ts'
import type { GridSpec } from './grid.ts'

/**
 * What it costs to step from one hex to its neighbor in a direction.
 * Infinity (or anything below zero) means the step cannot be made.
 */
export type StepCost = (from: number, to: number, direction: number) => number

export interface HexPath {
  /** Every hex on the way, from the start to the goal, both included. */
  readonly hexes: number[]
  readonly cost: number
}

export class HexPathfinder {
  private readonly grid: GridSpec
  private readonly neighbors: Int32Array
  private readonly cost: Float64Array
  private readonly cameFrom: Int32Array
  /** Which search last reached each hex, and which last finished with it. */
  private readonly reached: Uint32Array
  private readonly settled: Uint32Array
  private search = 0

  constructor(grid: GridSpec, neighbors: Int32Array) {
    const n = grid.width * grid.height
    this.grid = grid
    this.neighbors = neighbors
    this.cost = new Float64Array(n)
    this.cameFrom = new Int32Array(n)
    this.reached = new Uint32Array(n)
    this.settled = new Uint32Array(n)
  }

  /**
   * The cheapest path from `start` to `goal`, or null if there is none.
   * `minStep` is the least any single step can cost. Giving it lets the
   * search head for the goal instead of spreading in all directions; leave
   * it at 0 if unsure, which is slower but always right.
   */
  find(start: number, goal: number, stepCost: StepCost, minStep = 0): HexPath | null {
    const { neighbors, cost, cameFrom, reached, settled } = this
    const search = ++this.search
    const width = this.grid.width
    const goalRow = Math.floor(goal / width)
    const goalQ = (goal % width) - (goalRow - (goalRow & 1)) / 2
    const wrap = this.grid.wrap

    /** Least possible cost from a hex to the goal. */
    const estimate = (index: number): number => {
      if (minStep <= 0) return 0
      const row = Math.floor(index / width)
      const dq = (index % width) - (row - (row & 1)) / 2 - goalQ
      const dr = row - goalRow
      let steps = (Math.abs(dq) + Math.abs(dq + dr) + Math.abs(dr)) / 2
      if (wrap) {
        const east = (Math.abs(dq - width) + Math.abs(dq - width + dr) + Math.abs(dr)) / 2
        const west = (Math.abs(dq + width) + Math.abs(dq + width + dr) + Math.abs(dr)) / 2
        if (east < steps) steps = east
        if (west < steps) steps = west
      }
      return steps * minStep
    }

    const heap = new MinHeap()
    cost[start] = 0
    cameFrom[start] = -1
    reached[start] = search
    heap.push(estimate(start), start)
    while (heap.size > 0) {
      const here = heap.pop()
      if (settled[here] === search) continue
      settled[here] = search
      if (here === goal) break
      for (let d = 0; d < 6; d++) {
        const next = neighbors[here * 6 + d]
        if (next < 0 || settled[next] === search) continue
        const step = stepCost(here, next, d)
        if (!(step >= 0) || step === Infinity) continue
        const total = cost[here] + step
        if (reached[next] !== search || total < cost[next]) {
          reached[next] = search
          cost[next] = total
          cameFrom[next] = here
          heap.push(total + estimate(next), next)
        }
      }
    }
    if (settled[goal] !== search) return null

    const hexes: number[] = []
    for (let at = goal; at >= 0; at = cameFrom[at]) hexes.push(at)
    hexes.reverse()
    return { hexes, cost: cost[goal] }
  }

  /**
   * The cheapest cost from `start` to any hex, worked out only as far as it
   * is asked for (see `Spread`). The answers are those of `spread`.
   */
  lazy(start: number, stepCost: StepCost | Float64Array, regions?: Int32Array, closed?: Uint8Array): Spread {
    return new Spread(this.neighbors, this.cost.length, start, stepCost, regions, closed)
  }

  /**
   * The cheapest cost from `start` to every hex, Infinity where there is no
   * way. With a `limit`, hexes dearer than that are left at Infinity.
   */
  spread(start: number, stepCost: StepCost, limit = Infinity): Float64Array {
    const { neighbors } = this
    const n = this.cost.length
    const best = new Float64Array(n).fill(Infinity)
    const done = new Uint8Array(n)
    const heap = new MinHeap()
    best[start] = 0
    heap.push(0, start)
    while (heap.size > 0) {
      const here = heap.pop()
      if (done[here] === 1) continue
      done[here] = 1
      for (let d = 0; d < 6; d++) {
        const next = neighbors[here * 6 + d]
        if (next < 0 || done[next] === 1) continue
        const step = stepCost(here, next, d)
        if (!(step >= 0) || step === Infinity) continue
        const total = best[here] + step
        if (total < best[next] && total <= limit) {
          best[next] = total
          heap.push(total, next)
        }
      }
    }
    return best
  }
}

/**
 * The cheapest cost from one hex to any other, found out as it is asked
 * for. The search spreads from the start only until it has settled the hex
 * in question, and takes up where it left off for the next: asking about
 * hexes near the start costs little, and only a hex that cannot be reached
 * makes it search everything. The costs are the same as a search of the
 * whole map gives. `stepCost` is called later, as the search goes on, so
 * it must keep giving the answers it gave at first.
 *
 * With `regions`, a number for every hex such that there is no way between
 * two hexes with different numbers, a hex cut off from the start is
 * answered at once, with no search.
 */
export class Spread {
  private readonly neighbors: Int32Array
  private readonly stepCost: StepCost | null
  private readonly steps: Float64Array | null
  private readonly closed: Uint8Array | null
  private readonly best: Float64Array
  private readonly done: Uint8Array
  private readonly heap = new MinHeap()
  private readonly regions: Int32Array | undefined
  private readonly start: number

  /**
   * In place of `stepCost`, a table of step costs may be given: the cost of
   * stepping from a hex in a direction at `hex * 6 + direction`. Then
   * `closed`, if given, is 1 on every hex no way may lead through, from
   * either side. The answers are the same; the search is quicker.
   */
  constructor(neighbors: Int32Array, hexes: number, start: number, stepCost: StepCost | Float64Array, regions?: Int32Array, closed?: Uint8Array) {
    this.neighbors = neighbors
    this.stepCost = stepCost instanceof Float64Array ? null : stepCost
    this.steps = stepCost instanceof Float64Array ? stepCost : null
    this.closed = closed ?? null
    this.regions = regions
    this.start = start
    this.best = new Float64Array(hexes).fill(Infinity)
    this.done = new Uint8Array(hexes)
    this.best[start] = 0
    this.heap.push(0, start)
  }

  /** The cheapest cost from the start to this hex, or Infinity if there is no way. */
  at(hex: number): number {
    const { best, done, regions } = this
    if (done[hex] === 1) return best[hex]
    if (regions && regions[hex] !== regions[this.start]) return Infinity
    if (this.steps) this.searchByTable(hex, this.steps)
    else this.search(hex, this.stepCost as StepCost)
    return done[hex] === 1 ? best[hex] : Infinity
  }

  private search(hex: number, stepCost: StepCost): void {
    const { neighbors, best, done, heap } = this
    while (done[hex] !== 1 && heap.size > 0) {
      const here = heap.pop()
      if (done[here] === 1) continue
      done[here] = 1
      for (let d = 0; d < 6; d++) {
        const next = neighbors[here * 6 + d]
        if (next < 0 || done[next] === 1) continue
        const step = stepCost(here, next, d)
        if (!(step >= 0) || step === Infinity) continue
        const total = best[here] + step
        if (total < best[next]) {
          best[next] = total
          heap.push(total, next)
        }
      }
    }
  }

  private searchByTable(hex: number, steps: Float64Array): void {
    const { neighbors, closed, best, done, heap } = this
    while (done[hex] !== 1 && heap.size > 0) {
      const here = heap.pop()
      if (done[here] === 1) continue
      done[here] = 1
      // No way leads out of a closed hex.
      if (closed !== null && closed[here] === 1) continue
      const so = best[here]
      const at = here * 6
      for (let d = 0; d < 6; d++) {
        const next = neighbors[at + d]
        if (next < 0 || done[next] === 1 || (closed !== null && closed[next] === 1)) continue
        const step = steps[at + d]
        if (!(step >= 0) || step === Infinity) continue
        const total = so + step
        if (total < best[next]) {
          best[next] = total
          heap.push(total, next)
        }
      }
    }
  }
}
