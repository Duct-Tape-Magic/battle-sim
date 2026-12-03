import { describe, expect, it } from 'vitest'
import { TERRAIN, Terrain } from '../src/data/terrain.ts'
import { buildNeighborTable } from '../src/engine/hex/grid.ts'
import { generateMap, mapSettings, WORLD_SIZES } from '../src/engine/map/generator.ts'
import type { GameMap } from '../src/engine/map/types.ts'

const SEEDS = ['battle-sim', 'alpha', 'bravo', 'charlie', 'delta', 'echo']

function isWater(map: GameMap, index: number): boolean {
  return TERRAIN[map.terrain[index]].water
}

function landShare(map: GameMap): number {
  let land = 0
  for (let i = 0; i < map.terrain.length; i++) if (!isWater(map, i)) land++
  return land / map.terrain.length
}

/** A short fingerprint of a world, used to notice any change in generation. */
function fingerprint(map: GameMap): string {
  let h = 0x811c9dc5
  for (const array of [map.terrain, map.rivers]) {
    for (let i = 0; i < array.length; i++) {
      h ^= array[i]
      h = Math.imul(h, 0x01000193)
    }
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

describe('world size', () => {
  it('standard world has about 25% more tiles than an 80 x 50 world', () => {
    const { width, height } = WORLD_SIZES.standard
    const ratio = (width * height) / (80 * 50)
    expect(ratio).toBeGreaterThan(1.2)
    expect(ratio).toBeLessThan(1.3)
  })

  it('settings match the chosen size', () => {
    const settings = mapSettings('x', 'small')
    expect(settings.width).toBe(WORLD_SIZES.small.width)
    expect(settings.height).toBe(WORLD_SIZES.small.height)
    expect(settings.wrap).toBe(true)
  })
})

describe('world generator', () => {
  const maps = SEEDS.map((seed) => generateMap(mapSettings(seed)))

  it('gives exactly the same world for the same seed', () => {
    const again = generateMap(mapSettings('battle-sim'))
    expect(again.terrain).toEqual(maps[0].terrain)
    expect(again.rivers).toEqual(maps[0].rivers)
    expect(again.elevation).toEqual(maps[0].elevation)
    expect(again.temperature).toEqual(maps[0].temperature)
    expect(again.moisture).toEqual(maps[0].moisture)
  })

  it('still makes the two reference worlds exactly', () => {
    // These fingerprints change only when the generator is changed on purpose;
    // update them then. A failure at any other time, or on one machine but not
    // another, means world generation has stopped being repeatable.
    expect(fingerprint(maps[0])).toBe('de1c54a4')
    expect(fingerprint(generateMap(mapSettings('battle-sim', 'small')))).toBe('e9e92657')
  })

  it('gives different worlds for different seeds', () => {
    const prints = new Set(maps.map(fingerprint))
    expect(prints.size).toBe(maps.length)
  })

  it('fills every hex with a known terrain type', () => {
    for (const map of maps) {
      const n = map.width * map.height
      expect(map.terrain.length).toBe(n)
      expect(map.rivers.length).toBe(n)
      expect(map.elevation.length).toBe(n)
      for (let i = 0; i < n; i++) expect(map.terrain[i]).toBeLessThan(TERRAIN.length)
    }
  })

  it('keeps the share of land steady from world to world', () => {
    for (const map of maps) {
      const share = landShare(map)
      expect(share).toBeGreaterThan(0.38)
      expect(share).toBeLessThan(0.48)
    }
  })

  it('uses every terrain type', () => {
    const seen = new Set<number>()
    for (const map of maps) for (const t of map.terrain) seen.add(t)
    expect(seen.size).toBe(TERRAIN.length)
  })

  it('keeps climate values in range', () => {
    for (const map of maps) {
      for (let i = 0; i < map.terrain.length; i++) {
        const elevation = map.elevation[i]
        if (isWater(map, i)) {
          expect(elevation).toBeLessThanOrEqual(0)
          expect(elevation).toBeGreaterThanOrEqual(-1)
        } else {
          expect(elevation).toBeGreaterThanOrEqual(0)
          expect(elevation).toBeLessThanOrEqual(1)
        }
        expect(map.temperature[i]).toBeGreaterThanOrEqual(0)
        expect(map.temperature[i]).toBeLessThanOrEqual(1)
        expect(map.moisture[i]).toBeGreaterThanOrEqual(0)
        expect(map.moisture[i]).toBeLessThanOrEqual(1)
      }
    }
  })

  it('puts shallow water, never deep ocean, next to land', () => {
    for (const map of maps) {
      const neighbors = buildNeighborTable(map)
      for (let i = 0; i < map.terrain.length; i++) {
        if (map.terrain[i] !== Terrain.Ocean) continue
        for (let d = 0; d < 6; d++) {
          const j = neighbors[i * 6 + d]
          if (j >= 0) expect(isWater(map, j)).toBe(true)
        }
      }
    }
  })

  it('caps the top and bottom rows with ice', () => {
    for (const map of maps) {
      for (let col = 0; col < map.width; col++) {
        expect(map.terrain[col]).toBe(Terrain.Snow)
        expect(map.terrain[(map.height - 1) * map.width + col]).toBe(Terrain.Snow)
      }
    }
  })

  it('draws every river on both of its banks, and only between land hexes', () => {
    for (const map of maps) {
      const neighbors = buildNeighborTable(map)
      for (let i = 0; i < map.rivers.length; i++) {
        const bits = map.rivers[i]
        if (bits === 0) continue
        expect(isWater(map, i)).toBe(false)
        for (let d = 0; d < 6; d++) {
          if ((bits & (1 << d)) === 0) continue
          const j = neighbors[i * 6 + d]
          expect(j).toBeGreaterThanOrEqual(0)
          expect(isWater(map, j)).toBe(false)
          expect(map.rivers[j] & (1 << ((d + 3) % 6))).not.toBe(0)
        }
      }
    }
  })

  it('gives every world a good number of rivers', () => {
    for (const map of maps) {
      let land = 0
      let beside = 0
      for (let i = 0; i < map.terrain.length; i++) {
        if (isWater(map, i)) continue
        land++
        if (map.rivers[i] !== 0) beside++
      }
      expect(beside / land).toBeGreaterThan(0.06)
      expect(beside / land).toBeLessThan(0.35)
    }
  })

  it('joins the east and west edges without a seam', () => {
    for (const map of maps) {
      // Count coastline crossings between each pair of side-by-side columns.
      const crossings = (colA: number, colB: number): number => {
        let count = 0
        for (let row = 0; row < map.height; row++) {
          const a = isWater(map, row * map.width + colA)
          const b = isWater(map, row * map.width + colB)
          if (a !== b) count++
        }
        return count
      }
      let total = 0
      for (let col = 0; col + 1 < map.width; col++) total += crossings(col, col + 1)
      const typical = total / (map.width - 1)
      expect(crossings(map.width - 1, 0)).toBeLessThanOrEqual(typical * 3 + 3)
    }
  })

  it('also builds small worlds and worlds that do not wrap', () => {
    const small = generateMap(mapSettings('battle-sim', 'small'))
    expect(small.terrain.length).toBe(WORLD_SIZES.small.width * WORLD_SIZES.small.height)
    expect(landShare(small)).toBeGreaterThan(0.36)

    const flat = generateMap({ ...mapSettings('battle-sim', 'small'), wrap: false })
    expect(flat.wrap).toBe(false)
    expect(landShare(flat)).toBeGreaterThan(0.36)
    expect(fingerprint(flat)).not.toBe(fingerprint(small))
  })
})
