import { describe, expect, it } from 'vitest'
import { TERRAIN, Terrain } from '../src/data/terrain.ts'
import { buildNeighborTable } from '../src/engine/hex/grid.ts'
import { forEachWithin } from '../src/engine/hex/regions.ts'
import { generateMap, mapSettings, WORLD_SIZES } from '../src/engine/map/generator.ts'
import { SPECIAL_GOLD, SPECIAL_RESOURCE, SPECIAL_SHIELD } from '../src/engine/map/types.ts'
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
  for (const array of [map.terrain, map.rivers, map.specials]) {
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
    expect(again.specials).toEqual(maps[0].specials)
    expect(again.elevation).toEqual(maps[0].elevation)
    expect(again.temperature).toEqual(maps[0].temperature)
    expect(again.moisture).toEqual(maps[0].moisture)
  })

  it('still makes the two reference worlds exactly', () => {
    // These fingerprints change only when the generator is changed on purpose;
    // update them then. A failure at any other time, or on one machine but not
    // another, means world generation has stopped being repeatable.
    // Retaken when rivers moved off the hex sides into the hexes, and Plains and
    // special resources came; what the land holds (`specials`) is part of the print now.
    // Retaken when gold came to the hills (PLAN.md, decision 170).
    expect(fingerprint(maps[0])).toBe('2177d511')
    expect(fingerprint(generateMap(mapSettings('battle-sim', 'small')))).toBe('18e36824')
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
      expect(map.specials.length).toBe(n)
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

  it('runs every river through land hexes, joined from both ends, and out into water', () => {
    for (const map of maps) {
      const neighbors = buildNeighborTable(map)
      let mouths = 0
      for (let i = 0; i < map.rivers.length; i++) {
        const bits = map.rivers[i]
        if (bits === 0) continue
        // A river hex is land.
        expect(isWater(map, i)).toBe(false)
        // Only the six sides of a hex can be marked.
        expect(bits).toBeLessThan(1 << 6)
        for (let d = 0; d < 6; d++) {
          if ((bits & (1 << d)) === 0) continue
          const j = neighbors[i * 6 + d]
          expect(j).toBeGreaterThanOrEqual(0)
          if (map.rivers[j] !== 0) {
            // On to another river hex, which carries the link back.
            expect(map.rivers[j] & (1 << ((d + 3) % 6))).not.toBe(0)
          } else {
            // On to a hex with no river: that is the water the river ends in.
            expect(isWater(map, j)).toBe(true)
            mouths++
          }
        }
      }
      // Measured on these six worlds: 21 to 30 rivers reach the sea or a lake.
      expect(mouths).toBeGreaterThanOrEqual(15)
    }
  })

  it('gives every world a good number of rivers', () => {
    for (const map of maps) {
      let land = 0
      let rivers = 0
      for (let i = 0; i < map.terrain.length; i++) {
        if (isWater(map, i)) continue
        land++
        if (map.rivers[i] !== 0) rivers++
      }
      // A river now takes whole hexes, not the sides between them. Measured on
      // these six worlds: 5.2% to 9.4% of the land hexes have a river (113 to 202 hexes).
      expect(rivers / land).toBeGreaterThan(0.04)
      expect(rivers / land).toBeLessThan(0.13)
    }
  })

  it('gives every world both grassland and plains', () => {
    for (const map of maps) {
      let grassland = 0
      let plains = 0
      let land = 0
      for (let i = 0; i < map.terrain.length; i++) {
        if (!isWater(map, i)) land++
        if (map.terrain[i] === Terrain.Grassland) grassland++
        else if (map.terrain[i] === Terrain.Plains) plains++
      }
      // Plains are the drier half of what used to be grassland. Measured on these
      // six worlds: 235 to 367 hexes of grassland and 241 to 302 of plains, of about 2,150 of land.
      expect(grassland / land).toBeGreaterThan(0.07)
      expect(plains / land).toBeGreaterThan(0.07)
      expect(plains).toBeGreaterThan(grassland / 2)
      expect(plains).toBeLessThan(grassland * 2)
    }
  })

  it('spreads special resources over land and sea, never two close together', () => {
    for (const map of maps) {
      const n = map.width * map.height
      const neighbors = buildNeighborTable(map)
      let onLand = 0
      let atSea = 0
      let crowded = 0
      let gold = 0
      for (let i = 0; i < n; i++) {
        // Nothing but the three known marks is ever set, and gold only in hills, as their special resource.
        expect(map.specials[i] & ~(SPECIAL_RESOURCE | SPECIAL_SHIELD | SPECIAL_GOLD)).toBe(0)
        if ((map.specials[i] & SPECIAL_GOLD) !== 0) {
          expect(map.terrain[i]).toBe(Terrain.Hills)
          expect(map.specials[i] & SPECIAL_RESOURCE).toBe(SPECIAL_RESOURCE)
          gold++
        }
        if ((map.specials[i] & SPECIAL_RESOURCE) === 0) continue
        if (isWater(map, i)) atSea++
        else onLand++
        forEachWithin(neighbors, i, 2, (other) => {
          if (other !== i && (map.specials[other] & SPECIAL_RESOURCE) !== 0) crowded++
        })
      }
      expect(crowded).toBe(0)
      // Gold in hills: measured, 6 to 12 on each of these worlds.
      expect(gold).toBeGreaterThanOrEqual(3)
      expect(gold).toBeLessThan(20)
      const resources = onLand + atSea
      // At most one to every block of four hexes by four, so never more than one hex in 16;
      // those too near another are dropped. Measured on these six worlds: one hex in 19.3 to 20.1, gold in hills included.
      expect(n / resources).toBeGreaterThanOrEqual(16)
      expect(n / resources).toBeLessThan(23)
      // They fall without regard to the land, so land gets about its share of them (some 43%
      // of a world is land). Measured: 40% to 44% of them are on land.
      expect(onLand / resources).toBeGreaterThan(0.3)
      expect(atSea / resources).toBeGreaterThan(0.45)
    }
  })

  it('marks about half the hexes as rich soil', () => {
    for (const map of maps) {
      let rich = 0
      let richGrassland = 0
      let grassland = 0
      for (let i = 0; i < map.specials.length; i++) {
        const marked = (map.specials[i] & SPECIAL_SHIELD) !== 0
        if (marked) rich++
        if (map.terrain[i] !== Terrain.Grassland) continue
        grassland++
        if (marked) richGrassland++
      }
      // A coin is tossed for every hex. Measured on these six worlds: 49.1% to 50.0%.
      expect(rich / map.specials.length).toBeGreaterThan(0.45)
      expect(rich / map.specials.length).toBeLessThan(0.55)
      // The mark only counts on grassland, and there too it is about half.
      expect(richGrassland / grassland).toBeGreaterThan(0.4)
      expect(richGrassland / grassland).toBeLessThan(0.6)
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

  it('builds a large world with half as much land again as the standard one', () => {
    const land = (map: ReturnType<typeof generateMap>): number => Math.round(landShare(map) * map.terrain.length)
    let standard = 0
    let large = 0
    for (const seed of ['large-1', 'large-2', 'large-3', 'large-4']) {
      standard += land(generateMap(mapSettings(seed, 'standard')))
      const world = generateMap(mapSettings(seed, 'large'))
      expect(world.terrain.length).toBe(WORLD_SIZES.large.width * WORLD_SIZES.large.height)
      large += land(world)
    }
    expect(large / standard).toBeGreaterThan(1.4)
    expect(large / standard).toBeLessThan(1.6)
  })
})
