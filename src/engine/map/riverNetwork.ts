/**
 * Rivers as courses: which way the water runs through each river hex and
 * how much of it there is.
 *
 * A map only records which river hexes are joined (see `GameMap.rivers`).
 * Here they are followed up from their mouths to their springs, so that a
 * river can be drawn widening as others join it.
 */

import { buildNeighborTable } from '../hex/grid.ts'
import type { GameMap } from './types.ts'

export interface RiverCourses {
  /** The direction the water leaves each river hex by, or -1 where no river runs or a river ends on the hex. */
  readonly down: Int8Array
  /** How many river hexes drain through each hex, itself included: 1 at a spring. 0 where no river runs. */
  readonly flow: Uint16Array
}

export function riverCourses(map: GameMap, neighborTable?: Int32Array): RiverCourses {
  const n = map.width * map.height
  const neighbors = neighborTable ?? buildNeighborTable(map)
  const down = new Int8Array(n).fill(-1)
  const flow = new Uint16Array(n)
  const reached = new Uint8Array(n)
  const order: number[] = []

  /** Work upstream from some hexes: every river hex joined to them learns which way is down. */
  const flood = (roots: readonly number[]): void => {
    let head = order.length
    for (const root of roots) {
      if (reached[root]) continue
      reached[root] = 1
      order.push(root)
    }
    while (head < order.length) {
      const hex = order[head++]
      for (let d = 0; d < 6; d++) {
        if ((map.rivers[hex] & (1 << d)) === 0) continue
        const other = neighbors[hex * 6 + d]
        if (other < 0 || reached[other] || map.rivers[other] === 0) continue
        reached[other] = 1
        down[other] = (d + 3) % 6
        order.push(other)
      }
    }
  }

  // The mouths: river hexes that run on into water, or under the ice.
  const mouths: number[] = []
  for (let hex = 0; hex < n; hex++) {
    if (map.rivers[hex] === 0) continue
    for (let d = 0; d < 6; d++) {
      if ((map.rivers[hex] & (1 << d)) === 0) continue
      const other = neighbors[hex * 6 + d]
      if (other >= 0 && map.rivers[other] === 0) {
        down[hex] = d
        mouths.push(hex)
        break
      }
    }
  }
  flood(mouths)
  // A river that reaches no water ends at its lowest hex.
  for (let hex = 0; hex < n; hex++) {
    if (map.rivers[hex] === 0 || reached[hex]) continue
    const group = [hex]
    const seen = new Set(group)
    for (let k = 0; k < group.length; k++) {
      for (let d = 0; d < 6; d++) {
        if ((map.rivers[group[k]] & (1 << d)) === 0) continue
        const other = neighbors[group[k] * 6 + d]
        if (other >= 0 && map.rivers[other] !== 0 && !seen.has(other)) {
          seen.add(other)
          group.push(other)
        }
      }
    }
    let lowest = group[0]
    for (const one of group) {
      const drop = map.elevation[one] - map.elevation[lowest]
      if (drop < 0 || (drop === 0 && one < lowest)) lowest = one
    }
    flood([lowest])
  }

  // Furthest from the mouth first, so every hex is counted after all that drain into it.
  for (let k = order.length - 1; k >= 0; k--) {
    const hex = order[k]
    flow[hex] = Math.min(0xffff, flow[hex] + 1)
    if (down[hex] < 0) continue
    const next = neighbors[hex * 6 + down[hex]]
    if (next >= 0 && map.rivers[next] !== 0) flow[next] = Math.min(0xffff, flow[next] + flow[hex])
  }
  return { down, flow }
}
