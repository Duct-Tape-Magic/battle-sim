/**
 * The shape of a hex in pixel art.
 *
 * The map is drawn in "art pixels": small squares that are later scaled up by
 * a whole number so every one stays crisp. Each hex fits a box 28 art pixels
 * wide and 32 tall, with its points at the top and bottom:
 *
 *            ____                 rows 1-7    widen by 4 pixels per row
 *        ___/    \___
 *       |            |            rows 7-24   full width (28 pixels)
 *       |            |
 *        ---\____/---             rows 24-30  narrow by 4 pixels per row
 *
 * Rows of hexes are 24 pixels apart and odd rows sit half a hex (14 pixels)
 * to the right, so the hexes lock together with no gaps and no overlaps.
 */

import { mod } from '../engine/core/math.ts'
import type { GridSpec } from '../engine/hex/grid.ts'

export const HEX_W = 28
export const HEX_H = 32
export const HALF_W = 14
/** Vertical distance from one row of hexes to the next. */
export const ROW_STEP = 24
/** Rows in each pointed end. */
export const TAPER = 8
export const HEX_PIXELS = HEX_W * HEX_H

/** Half the width of the hex at row y of its box (0 at the very top and bottom). */
export function hexHalfWidth(y: number): number {
  if (y < 0 || y >= HEX_H) return 0
  if (y < TAPER) return 2 * y
  if (y < ROW_STEP) return HALF_W
  return 2 * (HEX_H - 1 - y)
}

/** Is pixel (x, y) of the box part of the hex? */
export function inHex(x: number, y: number): boolean {
  const half = hexHalfWidth(y)
  return x >= HALF_W - half && x < HALF_W + half
}

/** Left edge of a hex's box on the map, in art pixels. */
export function hexOriginX(col: number, row: number): number {
  return col * HEX_W + (row & 1 ? HALF_W : 0)
}

/** Top edge of a hex's box on the map, in art pixels. */
export function hexOriginY(row: number): number {
  return row * ROW_STEP
}

/** Width of the whole map in art pixels. On a wrapping map the right edge joins the left. */
export function mapPixelWidth(grid: GridSpec): number {
  return grid.width * HEX_W + (grid.wrap ? 0 : HALF_W)
}

/** Height of the whole map in art pixels. */
export function mapPixelHeight(grid: GridSpec): number {
  return (grid.height - 1) * ROW_STEP + HEX_H
}

/** Which hex an art pixel belongs to: its cell index, or -1 if it is off the map. */
export function pixelToIndex(grid: GridSpec, pixelX: number, pixelY: number): number {
  const px = Math.floor(pixelX)
  const py = Math.floor(pixelY)
  const band = Math.floor(py / ROW_STEP)
  const y = py - band * ROW_STEP
  let row = band
  if (y < TAPER) {
    // This strip is shared between the top point of one row and the bottom
    // points of the row above it.
    const x = mod(px - (band & 1 ? HALF_W : 0), HEX_W)
    const half = 2 * y
    if (x < HALF_W - half || x >= HALF_W + half) row = band - 1
  }
  if (row < 0 || row >= grid.height) return -1
  let col = Math.floor((px - (row & 1 ? HALF_W : 0)) / HEX_W)
  if (grid.wrap) col = mod(col, grid.width)
  else if (col < 0 || col >= grid.width) return -1
  return row * grid.width + col
}

/**
 * Where the box of each neighbor sits relative to a hex's own box, by
 * direction (0 = E, 1 = NE, 2 = NW, 3 = W, 4 = SW, 5 = SE).
 */
export const NEIGHBOR_PIXEL_OFFSET: readonly (readonly [number, number])[] = [
  [HEX_W, 0],
  [HALF_W, -ROW_STEP],
  [-HALF_W, -ROW_STEP],
  [-HEX_W, 0],
  [-HALF_W, ROW_STEP],
  [HALF_W, ROW_STEP],
]

let cachedDistances: Uint8Array[] | null = null

/**
 * For each direction: how many pixel steps each pixel of the hex is from the
 * neighboring hex on that side (1 = touching it). Pixels outside the hex are 0.
 * Used to draw things that hug an edge, such as rivers and surf.
 */
export function edgeDistances(): readonly Uint8Array[] {
  if (cachedDistances) return cachedDistances
  const xs: number[] = []
  const ys: number[] = []
  for (let y = 0; y < HEX_H; y++) {
    for (let x = 0; x < HEX_W; x++) {
      if (inHex(x, y)) {
        xs.push(x)
        ys.push(y)
      }
    }
  }
  const result: Uint8Array[] = []
  for (let d = 0; d < 6; d++) {
    const [offsetX, offsetY] = NEIGHBOR_PIXEL_OFFSET[d]
    const distance = new Uint8Array(HEX_PIXELS)
    for (let a = 0; a < xs.length; a++) {
      let best = 255
      for (let b = 0; b < xs.length; b++) {
        const steps = Math.abs(xs[b] + offsetX - xs[a]) + Math.abs(ys[b] + offsetY - ys[a])
        if (steps < best) best = steps
      }
      distance[ys[a] * HEX_W + xs[a]] = best
    }
    result.push(distance)
  }
  cachedDistances = result
  return result
}

/** A list of pixels inside the hex box, stored as x, y, x, y, ... */
export type PixelList = Int8Array

let cachedBands: PixelList[][] | null = null

/**
 * edgeBands()[direction][k] lists the pixels exactly k + 1 steps from the
 * neighbor in that direction, for k = 0, 1, 2. Band 0 is the row of pixels
 * that touches the neighbor.
 */
export function edgeBands(): readonly (readonly PixelList[])[] {
  if (cachedBands) return cachedBands
  const distances = edgeDistances()
  const result: PixelList[][] = []
  for (let d = 0; d < 6; d++) {
    const lists: number[][] = [[], [], []]
    for (let y = 0; y < HEX_H; y++) {
      for (let x = 0; x < HEX_W; x++) {
        const steps = distances[d][y * HEX_W + x]
        if (steps >= 1 && steps <= 3) lists[steps - 1].push(x, y)
      }
    }
    result.push(lists.map((list) => Int8Array.from(list)))
  }
  cachedBands = result
  return result
}

/** The pixels of a hex that lie near one of its edges. */
export interface EdgeZone {
  /** x, y, x, y, ... inside the hex box. */
  readonly pixels: PixelList
  /**
   * For each pixel, how far inside the hex it is, measured in pixels from
   * the edge line: 0.5 for a pixel that touches the neighbor.
   */
  readonly depth: Float32Array
}

/** How far in from an edge an edge zone reaches, in pixels. */
export const EDGE_ZONE_REACH = 7

let cachedZones: EdgeZone[] | null = null

/**
 * edgeZones()[direction] lists the pixels within EDGE_ZONE_REACH of the edge
 * shared with the neighbor in that direction. Used to let one kind of ground
 * run a little way into the next.
 */
export function edgeZones(): readonly EdgeZone[] {
  if (cachedZones) return cachedZones
  const bands = edgeBands()
  const zones: EdgeZone[] = []
  for (let d = 0; d < 6; d++) {
    // The neighbor's pixels that touch this hex, in this hex's own coordinates.
    const [offsetX, offsetY] = NEIGHBOR_PIXEL_OFFSET[d]
    const facing = bands[(d + 3) % 6][0]
    const pixels: number[] = []
    const depths: number[] = []
    for (let y = 0; y < HEX_H; y++) {
      for (let x = 0; x < HEX_W; x++) {
        if (!inHex(x, y)) continue
        let best = Infinity
        for (let k = 0; k < facing.length; k += 2) {
          const dx = facing[k] + offsetX - x
          const dy = facing[k + 1] + offsetY - y
          const squared = dx * dx + dy * dy
          if (squared < best) best = squared
        }
        const depth = Math.sqrt(best) - 0.5
        if (depth < EDGE_ZONE_REACH) {
          pixels.push(x, y)
          depths.push(depth)
        }
      }
    }
    zones.push({ pixels: Int8Array.from(pixels), depth: Float32Array.from(depths) })
  }
  cachedZones = zones
  return zones
}

let cachedOutline: PixelList[] | null = null

/**
 * hexOutline()[k] lists the pixels k + 1 steps in from the edge of the hex,
 * for k = 0, 1: the outermost ring of pixels and the ring just inside it.
 */
export function hexOutline(): readonly PixelList[] {
  if (cachedOutline) return cachedOutline
  const distances = edgeDistances()
  const rings: number[][] = [[], []]
  for (let y = 0; y < HEX_H; y++) {
    for (let x = 0; x < HEX_W; x++) {
      if (!inHex(x, y)) continue
      let nearest = 255
      for (let d = 0; d < 6; d++) nearest = Math.min(nearest, distances[d][y * HEX_W + x])
      if (nearest === 1) rings[0].push(x, y)
      else if (nearest === 2) rings[1].push(x, y)
    }
  }
  cachedOutline = rings.map((ring) => Int8Array.from(ring))
  return cachedOutline
}
