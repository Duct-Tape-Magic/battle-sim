import { describe, expect, it } from 'vitest'
import {
  ALL_DIRECTIONS,
  DIRECTION_VECTORS,
  hex,
  hexAdd,
  hexDistance,
  hexEquals,
  hexesWithin,
  hexKey,
  hexLine,
  hexNeighbor,
  hexNeighbors,
  hexRing,
  hexRound,
  oppositeDirection,
} from '../src/engine/hex/hex.ts'
import { hexCorners, hexToPoint, pointToHex } from '../src/engine/hex/layout.ts'

describe('hex directions', () => {
  it('has six directions that cancel out', () => {
    expect(DIRECTION_VECTORS).toHaveLength(6)
    const sum = DIRECTION_VECTORS.reduce((acc, v) => hexAdd(acc, v), hex(0, 0))
    expect(sum).toEqual({ q: 0, r: 0 })
  })

  it('pairs each direction with its opposite', () => {
    for (const d of ALL_DIRECTIONS) {
      const there = hexNeighbor(hex(4, -7), d)
      const back = hexNeighbor(there, oppositeDirection(d))
      expect(back).toEqual({ q: 4, r: -7 })
    }
  })

  it('gives six distinct neighbors, each one step away', () => {
    const center = hex(2, 3)
    const neighbors = hexNeighbors(center)
    expect(new Set(neighbors.map(hexKey)).size).toBe(6)
    for (const n of neighbors) expect(hexDistance(center, n)).toBe(1)
  })
})

describe('hex distance', () => {
  it('matches known cases', () => {
    expect(hexDistance(hex(0, 0), hex(0, 0))).toBe(0)
    expect(hexDistance(hex(0, 0), hex(3, -1))).toBe(3)
    expect(hexDistance(hex(0, 0), hex(2, 2))).toBe(4)
    expect(hexDistance(hex(-2, 5), hex(4, -3))).toBe(8)
  })

  it('is symmetric', () => {
    const a = hex(-3, 7)
    const b = hex(5, 1)
    expect(hexDistance(a, b)).toBe(hexDistance(b, a))
  })
})

describe('hexRound', () => {
  it('leaves whole coordinates alone', () => {
    expect(hexRound(3, -2)).toEqual({ q: 3, r: -2 })
  })

  it('snaps to the nearest hex', () => {
    expect(hexRound(0.4, 0.1)).toEqual({ q: 0, r: 0 })
    expect(hexRound(0.6, 0.1)).toEqual({ q: 1, r: 0 })
    expect(hexRound(-0.2, -0.7)).toEqual({ q: 0, r: -1 })
  })

  it('never returns negative zero', () => {
    const h = hexRound(-0.1, -0.1)
    expect(Object.is(h.q, -0)).toBe(false)
    expect(Object.is(h.r, -0)).toBe(false)
  })
})

describe('hexLine', () => {
  it('runs from start to end in single steps', () => {
    const a = hex(-4, 1)
    const b = hex(5, -3)
    const line = hexLine(a, b)
    expect(line).toHaveLength(hexDistance(a, b) + 1)
    expect(hexEquals(line[0]!, a)).toBe(true)
    expect(hexEquals(line[line.length - 1]!, b)).toBe(true)
    for (let i = 1; i < line.length; i++) {
      expect(hexDistance(line[i - 1]!, line[i]!)).toBe(1)
    }
  })

  it('handles a line of length zero', () => {
    expect(hexLine(hex(2, 2), hex(2, 2))).toEqual([{ q: 2, r: 2 }])
  })
})

describe('rings and areas', () => {
  it('builds rings of 6 x radius hexes at the right distance', () => {
    const center = hex(1, -2)
    expect(hexRing(center, 0)).toEqual([{ q: 1, r: -2 }])
    for (const radius of [1, 2, 3, 5]) {
      const ring = hexRing(center, radius)
      expect(ring).toHaveLength(6 * radius)
      expect(new Set(ring.map(hexKey)).size).toBe(6 * radius)
      for (const h of ring) expect(hexDistance(center, h)).toBe(radius)
    }
  })

  it('counts 1 + 3r(r+1) hexes within a radius', () => {
    for (const radius of [0, 1, 2, 4]) {
      const area = hexesWithin(hex(0, 0), radius)
      expect(area).toHaveLength(1 + 3 * radius * (radius + 1))
      expect(new Set(area.map(hexKey)).size).toBe(area.length)
    }
  })
})

describe('hex layout', () => {
  it('maps a hex center back to the same hex', () => {
    for (const size of [1, 16, 37.5]) {
      for (let q = -6; q <= 6; q++) {
        for (let r = -6; r <= 6; r++) {
          expect(pointToHex(hexToPoint(hex(q, r), size), size)).toEqual({ q, r })
        }
      }
    }
  })

  it('maps points near a center to that hex', () => {
    const size = 10
    const c = hexToPoint(hex(3, -2), size)
    for (const [dx, dy] of [
      [4, 0],
      [-4, 3],
      [0, -7],
      [3, 6],
    ] as const) {
      expect(pointToHex({ x: c.x + dx, y: c.y + dy }, size)).toEqual({ q: 3, r: -2 })
    }
  })

  it('puts neighbors one hex-width apart and corners one size away', () => {
    const size = 5
    const a = hexToPoint(hex(0, 0), size)
    const b = hexToPoint(hex(1, 0), size)
    expect(b.x - a.x).toBeCloseTo(Math.sqrt(3) * size, 12)
    expect(b.y).toBe(a.y)
    const corners = hexCorners(a, size)
    expect(corners).toHaveLength(6)
    for (const c of corners) {
      expect(Math.hypot(c.x - a.x, c.y - a.y)).toBeCloseTo(size, 12)
    }
  })
})
