/**
 * Rivers as a network: which way each stretch flows and how much water it
 * carries.
 *
 * A map only records which hex sides have a river along them. Here those
 * sides are joined up into streams that run from their springs to the sea,
 * growing as others join them.
 *
 * Rivers run from corner to corner. Every hex "owns" two corners: its north
 * tip (corner number = hex index x 2) and its south tip (x 2, plus 1). A
 * corner touches three hexes.
 */

import { TERRAIN, Terrain } from '../../data/terrain.ts'
import { buildNeighborTable } from '../hex/grid.ts'
import { DIR_E, DIR_NE, DIR_NW, DIR_SE, DIR_SW, DIR_W } from '../hex/hex.ts'
import type { GameMap } from './types.ts'

/** One stretch of river: a single hex side. */
export interface RiverStretch {
  /** A hex beside the stretch, and which side of that hex it runs along. */
  readonly hex: number
  readonly direction: number
  /** The corner the water comes from and the corner it runs to. */
  readonly from: number
  readonly to: number
  /** How many stretches drain through this one, itself included. 1 at a spring. */
  readonly flow: number
  /** The next stretch downstream (a position in `stretches`), or -1 at the mouth. */
  readonly next: number
}

export interface RiverNetwork {
  readonly stretches: readonly RiverStretch[]
  /** The flow along each hex side, at [hex * 6 + direction]. 0 where no river runs. */
  readonly flowBySide: Uint16Array
}

/** The two corners at the ends of a hex side, or -1 for one that is off the map. */
export function sideCorners(neighbors: Int32Array, hex: number, direction: number): [number, number] {
  const northTip = (index: number): number => (index < 0 ? -1 : index * 2)
  const southTip = (index: number): number => (index < 0 ? -1 : index * 2 + 1)
  const ne = neighbors[hex * 6 + DIR_NE]
  const nw = neighbors[hex * 6 + DIR_NW]
  const sw = neighbors[hex * 6 + DIR_SW]
  const se = neighbors[hex * 6 + DIR_SE]
  switch (direction) {
    case DIR_E:
      return [southTip(ne), northTip(se)]
    case DIR_NE:
      return [northTip(hex), southTip(ne)]
    case DIR_NW:
      return [northTip(hex), southTip(nw)]
    case DIR_W:
      return [southTip(nw), northTip(sw)]
    case DIR_SW:
      return [southTip(hex), northTip(sw)]
    default:
      return [southTip(hex), northTip(se)]
  }
}

/** The three hexes around a corner. -1 stands for one that is off the map. */
export function cornerHexes(neighbors: Int32Array, corner: number): [number, number, number] {
  const hex = corner >> 1
  if ((corner & 1) === 0) return [hex, neighbors[hex * 6 + DIR_NW], neighbors[hex * 6 + DIR_NE]]
  return [hex, neighbors[hex * 6 + DIR_SW], neighbors[hex * 6 + DIR_SE]]
}

export function riverNetwork(map: GameMap, neighborTable?: Int32Array): RiverNetwork {
  const n = map.width * map.height
  const neighbors = neighborTable ?? buildNeighborTable(map)
  const cornerCount = n * 2

  // --- Every river side once, with the corners at its ends --------------------
  const sideHex: number[] = []
  const sideDir: number[] = []
  const endA: number[] = []
  const endB: number[] = []
  for (let hex = 0; hex < n; hex++) {
    const bits = map.rivers[hex]
    if (bits === 0) continue
    // East, north-east and north-west only: the other three sides belong to neighbors.
    for (let d = 0; d < 3; d++) {
      if ((bits & (1 << d)) === 0) continue
      const [a, b] = sideCorners(neighbors, hex, d)
      if (a < 0 || b < 0) continue
      sideHex.push(hex)
      sideDir.push(d)
      endA.push(a)
      endB.push(b)
    }
  }
  const sideCount = sideHex.length

  // The sides that meet at each corner (three at most).
  const atCorner = new Int32Array(cornerCount * 3).fill(-1)
  const attach = (corner: number, side: number): void => {
    for (let k = 0; k < 3; k++) {
      if (atCorner[corner * 3 + k] < 0) {
        atCorner[corner * 3 + k] = side
        return
      }
    }
  }
  for (let s = 0; s < sideCount; s++) {
    attach(endA[s], s)
    attach(endB[s], s)
  }

  // --- Which way the water runs ------------------------------------------------
  // Work upstream from every corner that touches water. Each corner reached
  // learns which side leads down to the sea.
  const touches = (corner: number, test: (hex: number) => boolean): boolean => {
    const [a, b, c] = cornerHexes(neighbors, corner)
    return test(a) || test(b) || test(c)
  }
  const isWater = (hex: number): boolean => hex < 0 || TERRAIN[map.terrain[hex]].water
  const isIce = (hex: number): boolean => hex >= 0 && map.terrain[hex] === Terrain.Snow
  const height = (corner: number): number => {
    const [a, b, c] = cornerHexes(neighbors, corner)
    let sum = 0
    for (const hex of [a, b, c]) sum += hex < 0 ? 0 : map.elevation[hex]
    return sum
  }

  const depth = new Int32Array(cornerCount).fill(-1)
  const downSide = new Int32Array(cornerCount).fill(-1)
  const order: number[] = []
  const flood = (roots: readonly number[]): void => {
    let head = order.length
    for (const root of roots) {
      if (depth[root] >= 0) continue
      depth[root] = 0
      order.push(root)
    }
    while (head < order.length) {
      const corner = order[head++]
      for (let k = 0; k < 3; k++) {
        const side = atCorner[corner * 3 + k]
        if (side < 0) continue
        const other = endA[side] === corner ? endB[side] : endA[side]
        if (depth[other] >= 0) continue
        depth[other] = depth[corner] + 1
        downSide[other] = side
        order.push(other)
      }
    }
  }

  const onRiver: number[] = []
  for (let corner = 0; corner < cornerCount; corner++) {
    if (atCorner[corner * 3] >= 0) onRiver.push(corner)
  }
  flood(onRiver.filter((corner) => touches(corner, isWater)))
  // A river that never reaches water ends at the ice, or failing that at its lowest point.
  flood(onRiver.filter((corner) => depth[corner] < 0 && touches(corner, isIce)))
  for (const corner of onRiver) {
    if (depth[corner] >= 0) continue
    // Gather this stranded river, then drain it toward its lowest corner.
    const group = [corner]
    const seen = new Set(group)
    for (let k = 0; k < group.length; k++) {
      for (let j = 0; j < 3; j++) {
        const side = atCorner[group[k] * 3 + j]
        if (side < 0) continue
        const other = endA[side] === group[k] ? endB[side] : endA[side]
        if (!seen.has(other)) {
          seen.add(other)
          group.push(other)
        }
      }
    }
    let lowest = group[0]
    for (const c of group) {
      const dh = height(c) - height(lowest)
      if (dh < 0 || (dh === 0 && c < lowest)) lowest = c
    }
    flood([lowest])
  }

  // --- How much water each stretch carries --------------------------------------
  // Corners furthest from the sea first, so every stretch is counted after
  // all the stretches that drain into it.
  const flow = new Int32Array(sideCount)
  const gathered = new Int32Array(cornerCount)
  for (let k = order.length - 1; k >= 0; k--) {
    const corner = order[k]
    const side = downSide[corner]
    if (side < 0) continue
    flow[side] = gathered[corner] + 1
    const lower = endA[side] === corner ? endB[side] : endA[side]
    gathered[lower] += flow[side]
  }

  const stretches: RiverStretch[] = []
  const flowBySide = new Uint16Array(n * 6)
  for (let s = 0; s < sideCount; s++) {
    // The upstream end is the corner whose way down is this side.
    let from = endA[s]
    let to = endB[s]
    if (downSide[endB[s]] === s) {
      from = endB[s]
      to = endA[s]
    } else if (downSide[endA[s]] !== s) {
      // A side that closes a loop: no corner drains down it. Treat it as a short spring.
      flow[s] = 1
      if (depth[from] < depth[to]) {
        from = endB[s]
        to = endA[s]
      }
    }
    stretches.push({
      hex: sideHex[s],
      direction: sideDir[s],
      from,
      to,
      flow: flow[s],
      next: downSide[to],
    })
    const amount = Math.min(flow[s], 0xffff)
    flowBySide[sideHex[s] * 6 + sideDir[s]] = amount
    const across = neighbors[sideHex[s] * 6 + sideDir[s]]
    if (across >= 0) flowBySide[across * 6 + ((sideDir[s] + 3) % 6)] = amount
  }
  return { stretches, flowBySide }
}
