/**
 * Exact geometry for pointy-top hexes: where a hex sits on a plane and which
 * hex contains a point. `size` is the distance from a hex's center to any
 * corner. The map drawing code uses its own whole-pixel layout (see
 * src/render/pixelHex.ts); this module is for measurements that need true
 * distances, such as sampling noise evenly across the map.
 */

import { hexRound } from './hex.ts'
import type { Hex } from './hex.ts'

export interface Point {
  readonly x: number
  readonly y: number
}

export const SQRT3 = Math.sqrt(3)

/** Center of a hex. */
export function hexToPoint(h: Hex, size = 1): Point {
  return { x: size * SQRT3 * (h.q + h.r / 2), y: size * 1.5 * h.r }
}

/** The hex containing a point. */
export function pointToHex(p: Point, size = 1): Hex {
  const q = ((SQRT3 / 3) * p.x - p.y / 3) / size
  const r = ((2 / 3) * p.y) / size
  return hexRound(q, r)
}

/** The six corners of a hex, clockwise from the top (y grows downward). */
export function hexCorners(center: Point, size = 1): Point[] {
  const w = (SQRT3 / 2) * size
  const h = size / 2
  return [
    { x: center.x, y: center.y - size },
    { x: center.x + w, y: center.y - h },
    { x: center.x + w, y: center.y + h },
    { x: center.x, y: center.y + size },
    { x: center.x - w, y: center.y + h },
    { x: center.x - w, y: center.y - h },
  ]
}
