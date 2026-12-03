import { describe, expect, it } from 'vitest'
import {
  axialToOffset,
  buildNeighborTable,
  cellCount,
  cellIndex,
  gridDistance,
  hexIndex,
  indexToHex,
  indexToOffset,
  neighborIndex,
  offsetToAxial,
  wrapColumn,
} from '../src/engine/hex/grid.ts'
import type { GridSpec } from '../src/engine/hex/grid.ts'
import {
  ALL_DIRECTIONS,
  DIR_E,
  DIR_NE,
  DIR_NW,
  DIR_SE,
  DIR_SW,
  DIR_W,
  oppositeDirection,
} from '../src/engine/hex/hex.ts'

const wrapped: GridSpec = { width: 10, height: 6, wrap: true }
const flat: GridSpec = { width: 10, height: 6, wrap: false }

describe('offset coordinates', () => {
  it('round-trips between offset and axial, including negative rows', () => {
    for (let row = -5; row <= 6; row++) {
      for (let col = -4; col <= 7; col++) {
        expect(axialToOffset(offsetToAxial(col, row))).toEqual({ col, row })
      }
    }
  })

  it('round-trips between index and position', () => {
    for (let i = 0; i < cellCount(wrapped); i++) {
      const { col, row } = indexToOffset(wrapped, i)
      expect(cellIndex(wrapped, col, row)).toBe(i)
      expect(hexIndex(wrapped, indexToHex(wrapped, i))).toBe(i)
    }
  })
})

describe('map edges', () => {
  it('rejects rows off the top and bottom', () => {
    expect(cellIndex(wrapped, 3, -1)).toBe(-1)
    expect(cellIndex(wrapped, 3, 6)).toBe(-1)
  })

  it('wraps columns on a wrapping map only', () => {
    expect(wrapColumn(wrapped, -1)).toBe(9)
    expect(wrapColumn(wrapped, 10)).toBe(0)
    expect(wrapColumn(wrapped, 23)).toBe(3)
    expect(cellIndex(wrapped, -1, 2)).toBe(cellIndex(wrapped, 9, 2))
    expect(cellIndex(flat, -1, 2)).toBe(-1)
    expect(cellIndex(flat, 10, 2)).toBe(-1)
  })
})

describe('neighbors on the grid', () => {
  it('follows the odd-row-shifted layout', () => {
    // Even row: the two upper neighbors are (col - 1) and (col).
    const even = cellIndex(flat, 4, 2)
    expect(neighborIndex(flat, even, DIR_E)).toBe(cellIndex(flat, 5, 2))
    expect(neighborIndex(flat, even, DIR_W)).toBe(cellIndex(flat, 3, 2))
    expect(neighborIndex(flat, even, DIR_NW)).toBe(cellIndex(flat, 3, 1))
    expect(neighborIndex(flat, even, DIR_NE)).toBe(cellIndex(flat, 4, 1))
    expect(neighborIndex(flat, even, DIR_SW)).toBe(cellIndex(flat, 3, 3))
    expect(neighborIndex(flat, even, DIR_SE)).toBe(cellIndex(flat, 4, 3))
    // Odd row: the two upper neighbors are (col) and (col + 1).
    const odd = cellIndex(flat, 4, 3)
    expect(neighborIndex(flat, odd, DIR_NW)).toBe(cellIndex(flat, 4, 2))
    expect(neighborIndex(flat, odd, DIR_NE)).toBe(cellIndex(flat, 5, 2))
    expect(neighborIndex(flat, odd, DIR_SW)).toBe(cellIndex(flat, 4, 4))
    expect(neighborIndex(flat, odd, DIR_SE)).toBe(cellIndex(flat, 5, 4))
  })

  it('wraps east and west', () => {
    expect(neighborIndex(wrapped, cellIndex(wrapped, 9, 2), DIR_E)).toBe(cellIndex(wrapped, 0, 2))
    expect(neighborIndex(wrapped, cellIndex(wrapped, 0, 2), DIR_W)).toBe(cellIndex(wrapped, 9, 2))
    expect(neighborIndex(wrapped, cellIndex(wrapped, 9, 3), DIR_NE)).toBe(cellIndex(wrapped, 0, 2))
    expect(neighborIndex(flat, cellIndex(flat, 9, 2), DIR_E)).toBe(-1)
  })

  it('builds a table where every link goes both ways', () => {
    for (const grid of [wrapped, flat]) {
      const table = buildNeighborTable(grid)
      for (let i = 0; i < cellCount(grid); i++) {
        for (const d of ALL_DIRECTIONS) {
          const j = table[i * 6 + d]!
          expect(j).toBe(neighborIndex(grid, i, d))
          if (j >= 0) expect(table[j * 6 + oppositeDirection(d)]).toBe(i)
        }
      }
    }
  })

  it('gives interior cells six neighbors and corner cells fewer', () => {
    const table = buildNeighborTable(flat)
    const count = (i: number) => ALL_DIRECTIONS.filter((d) => table[i * 6 + d]! >= 0).length
    expect(count(cellIndex(flat, 4, 2))).toBe(6)
    expect(count(cellIndex(flat, 0, 0))).toBe(2)
  })
})

describe('gridDistance', () => {
  it('takes the short way round on a wrapping map', () => {
    const a = cellIndex(wrapped, 0, 2)
    const b = cellIndex(wrapped, 9, 2)
    expect(gridDistance(wrapped, a, b)).toBe(1)
    expect(gridDistance(flat, a, b)).toBe(9)
  })

  it('is zero to itself and symmetric', () => {
    const a = cellIndex(wrapped, 1, 0)
    const b = cellIndex(wrapped, 8, 5)
    expect(gridDistance(wrapped, a, a)).toBe(0)
    expect(gridDistance(wrapped, a, b)).toBe(gridDistance(wrapped, b, a))
  })
})
