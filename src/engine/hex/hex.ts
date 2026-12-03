/**
 * Hexagon math for pointy-top hexes in axial coordinates.
 *
 * q grows to the east and r grows to the south-east, so each row of the map
 * has a constant r. Reference: https://www.redblobgames.com/grids/hexagons/
 */

export interface Hex {
  readonly q: number
  readonly r: number
}

/** The six neighbor directions, counter-clockwise starting from east. */
export type Direction = 0 | 1 | 2 | 3 | 4 | 5

export const DIR_E: Direction = 0
export const DIR_NE: Direction = 1
export const DIR_NW: Direction = 2
export const DIR_W: Direction = 3
export const DIR_SW: Direction = 4
export const DIR_SE: Direction = 5

export const ALL_DIRECTIONS: readonly Direction[] = [0, 1, 2, 3, 4, 5]

export const DIRECTION_VECTORS: readonly Hex[] = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
]

export const DIRECTION_NAMES: readonly string[] = ['E', 'NE', 'NW', 'W', 'SW', 'SE']

export const DIRECTION_LABELS: readonly string[] = [
  'east',
  'north-east',
  'north-west',
  'west',
  'south-west',
  'south-east',
]

export function oppositeDirection(d: Direction): Direction {
  return ((d + 3) % 6) as Direction
}

export function hex(q: number, r: number): Hex {
  return { q, r }
}

export function hexEquals(a: Hex, b: Hex): boolean {
  return a.q === b.q && a.r === b.r
}

export function hexAdd(a: Hex, b: Hex): Hex {
  return { q: a.q + b.q, r: a.r + b.r }
}

export function hexSubtract(a: Hex, b: Hex): Hex {
  return { q: a.q - b.q, r: a.r - b.r }
}

export function hexScale(a: Hex, k: number): Hex {
  return { q: a.q * k, r: a.r * k }
}

export function hexNeighbor(h: Hex, d: Direction): Hex {
  const v = DIRECTION_VECTORS[d] as Hex
  return { q: h.q + v.q, r: h.r + v.r }
}

/** All six neighbors, in direction order. */
export function hexNeighbors(h: Hex): Hex[] {
  return DIRECTION_VECTORS.map((v) => ({ q: h.q + v.q, r: h.r + v.r }))
}

/** Distance from the origin, in hex steps. */
export function hexLength(h: Hex): number {
  return (Math.abs(h.q) + Math.abs(h.q + h.r) + Math.abs(h.r)) / 2
}

/** Number of hex steps between two hexes on an endless grid. */
export function hexDistance(a: Hex, b: Hex): number {
  const dq = a.q - b.q
  const dr = a.r - b.r
  return (Math.abs(dq) + Math.abs(dq + dr) + Math.abs(dr)) / 2
}

/** The hex that contains a fractional axial position. */
export function hexRound(q: number, r: number): Hex {
  const s = -q - r
  let rq = Math.round(q)
  let rr = Math.round(r)
  const rs = Math.round(s)
  const dq = Math.abs(rq - q)
  const dr = Math.abs(rr - r)
  const ds = Math.abs(rs - s)
  if (dq > dr && dq > ds) rq = -rr - rs
  else if (dr > ds) rr = -rq - rs
  // "+ 0" turns a negative zero into a plain zero.
  return { q: rq + 0, r: rr + 0 }
}

/** The hexes on a straight line from a to b, both included. */
export function hexLine(a: Hex, b: Hex): Hex[] {
  const steps = hexDistance(a, b)
  if (steps === 0) return [{ q: a.q, r: a.r }]
  // A tiny nudge keeps points that fall exactly on a hex edge from rounding
  // inconsistently along the line.
  const aq = a.q + 1e-6
  const ar = a.r + 2e-6
  const bq = b.q + 1e-6
  const br = b.r + 2e-6
  const line: Hex[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    line.push(hexRound(aq + (bq - aq) * t, ar + (br - ar) * t))
  }
  return line
}

/** The hexes exactly `radius` steps from the center (6 x radius of them). */
export function hexRing(center: Hex, radius: number): Hex[] {
  if (radius <= 0) return [{ q: center.q, r: center.r }]
  const ring: Hex[] = []
  let current = hexAdd(center, hexScale(DIRECTION_VECTORS[DIR_SW] as Hex, radius))
  for (const d of ALL_DIRECTIONS) {
    for (let step = 0; step < radius; step++) {
      ring.push(current)
      current = hexNeighbor(current, d)
    }
  }
  return ring
}

/** Every hex within `radius` steps of the center, nearest first. */
export function hexesWithin(center: Hex, radius: number): Hex[] {
  const out: Hex[] = [{ q: center.q, r: center.r }]
  for (let k = 1; k <= radius; k++) out.push(...hexRing(center, k))
  return out
}

/** A text key for use in Maps and Sets. */
export function hexKey(h: Hex): string {
  return `${h.q},${h.r}`
}
