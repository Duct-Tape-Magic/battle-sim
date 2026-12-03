/**
 * The rectangular map made of hexes.
 *
 * Hexes are stored row by row ("odd-r" layout: odd rows sit half a hex to the
 * right). A cell is addressed by (col, row) or by a single index
 * row * width + col. When `wrap` is on, the map is a cylinder: walking off
 * the east edge brings you back on the west edge.
 */

import { DIRECTION_VECTORS, hexDistance } from './hex.ts'
import type { Direction, Hex } from './hex.ts'

export interface GridSpec {
  readonly width: number
  readonly height: number
  readonly wrap: boolean
}

export interface Offset {
  readonly col: number
  readonly row: number
}

export function cellCount(grid: GridSpec): number {
  return grid.width * grid.height
}

export function axialToOffset(h: Hex): Offset {
  return { col: h.q + (h.r - (h.r & 1)) / 2, row: h.r }
}

export function offsetToAxial(col: number, row: number): Hex {
  return { q: col - (row - (row & 1)) / 2, r: row }
}

/** Bring a column back into 0..width-1 on a wrapping map. */
export function wrapColumn(grid: GridSpec, col: number): number {
  if (!grid.wrap) return col
  const m = col % grid.width
  return m < 0 ? m + grid.width : m
}

/** Index of the cell at (col, row), or -1 if it is off the map. */
export function cellIndex(grid: GridSpec, col: number, row: number): number {
  if (row < 0 || row >= grid.height) return -1
  if (grid.wrap) {
    col = wrapColumn(grid, col)
  } else if (col < 0 || col >= grid.width) {
    return -1
  }
  return row * grid.width + col
}

/** Index of the cell holding an axial hex, or -1 if it is off the map. */
export function hexIndex(grid: GridSpec, h: Hex): number {
  return cellIndex(grid, h.q + (h.r - (h.r & 1)) / 2, h.r)
}

export function indexToOffset(grid: GridSpec, index: number): Offset {
  return { col: index % grid.width, row: Math.floor(index / grid.width) }
}

export function indexToHex(grid: GridSpec, index: number): Hex {
  const row = Math.floor(index / grid.width)
  return offsetToAxial(index % grid.width, row)
}

/** Index of the neighbor in a direction, or -1 if that would leave the map. */
export function neighborIndex(grid: GridSpec, index: number, d: Direction): number {
  const h = indexToHex(grid, index)
  const v = DIRECTION_VECTORS[d] as Hex
  return hexIndex(grid, { q: h.q + v.q, r: h.r + v.r })
}

/**
 * Every cell's six neighbors in one flat table: entry [index * 6 + direction]
 * is the neighbor's index, or -1. Build it once and reuse it in hot loops.
 */
export function buildNeighborTable(grid: GridSpec): Int32Array {
  const n = cellCount(grid)
  const table = new Int32Array(n * 6)
  for (let i = 0; i < n; i++) {
    const h = indexToHex(grid, i)
    for (let d = 0; d < 6; d++) {
      const v = DIRECTION_VECTORS[d] as Hex
      table[i * 6 + d] = hexIndex(grid, { q: h.q + v.q, r: h.r + v.r })
    }
  }
  return table
}

/** Hex steps between two cells, taking the shorter way round on a wrapping map. */
export function gridDistance(grid: GridSpec, a: number, b: number): number {
  const ha = indexToHex(grid, a)
  const hb = indexToHex(grid, b)
  let best = hexDistance(ha, hb)
  if (grid.wrap) {
    const east = hexDistance(ha, { q: hb.q + grid.width, r: hb.r })
    const west = hexDistance(ha, { q: hb.q - grid.width, r: hb.r })
    if (east < best) best = east
    if (west < best) best = west
  }
  return best
}
