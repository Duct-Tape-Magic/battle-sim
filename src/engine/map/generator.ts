/**
 * World generator: turns a seed into a hex map.
 *
 * Steps:
 *   1. Height    layered noise gives continents and ocean basins.
 *   2. Sea level chosen so the requested share of the map is land; polar ice.
 *   3. Water     oceans, shallow coasts and lakes.
 *   4. Relief    ridged noise raises mountain chains with hills around them.
 *   5. Climate   colder toward the poles and on high ground; moisture from
 *                noise and from nearness to water.
 *   6. Rivers    flow downhill from hex to hex, from wet highlands to water.
 *   7. Biomes    climate and moisture pick the land type of each hex.
 *
 * The same settings always produce exactly the same map, in every browser.
 * That is why this file avoids Math.random, Math.sin, Math.pow and friends
 * (see src/engine/core/math.ts).
 */

import { Terrain } from '../../data/terrain.ts'
import { MinHeap } from '../core/heap.ts'
import { clamp, dcos, dsin, smoothstep, TWO_PI } from '../core/math.ts'
import { Rng } from '../core/rng.ts'
import { buildNeighborTable } from '../hex/grid.ts'
import type { GridSpec } from '../hex/grid.ts'
import { distanceField, forEachWithin, labelRegions } from '../hex/regions.ts'
import { fbm, ridged, Simplex3 } from './noise.ts'
import { SPECIAL_GOLD, SPECIAL_RESOURCE, SPECIAL_SHIELD } from './types.ts'
import type { GameMap } from './types.ts'

export interface MapSettings {
  readonly seed: string
  readonly width: number
  readonly height: number
  /** East-west wraparound. */
  readonly wrap: boolean
  /** Share of the map that is land before polar ice is added, 0 to 1. */
  readonly landFraction: number
}

/**
 * The standard world is 84 x 60 = 5,040 hexes: about 25% more tiles than the
 * 80 x 50 world of Civ 1, with roughly the same shape on screen. The large
 * world is 104 x 74 = 7,696 hexes, which comes to half as much land again
 * as the standard world (about 3,230 hexes of land against 2,160, over
 * forty worlds; PLAN.md, decision 181).
 */
export const WORLD_SIZES = {
  standard: { label: 'Standard world', width: 84, height: 60 },
  small: { label: 'Small world', width: 56, height: 40 },
  large: { label: 'Large world', width: 104, height: 74 },
} as const

export type WorldSizeKey = keyof typeof WORLD_SIZES

export function mapSettings(seed: string, size: WorldSizeKey = 'standard'): MapSettings {
  const { width, height } = WORLD_SIZES[size]
  return { seed, width, height, wrap: true, landFraction: TUNING.landFraction }
}

/** Every knob of the generator in one place. Distances are in hex widths. */
const TUNING = {
  landFraction: 0.38,

  continentSize: 26, // typical distance between continent centres
  continentOctaves: 4,
  detailSize: 7,
  detailWeight: 0.3,

  polarOceanStart: 0.84, // latitude (0 equator, 1 pole) where open water takes over
  polarOceanStrength: 0.9,
  // Ice caps: how much noise a water hex needs to freeze over, for the row at
  // the map edge, the next row in, and so on. The edge row is always ice.
  iceRows: [-9, 0.15, 0.5],

  lakeMaxSize: 24, // enclosed water this small is a lake
  shelfDepth: 0.06, // how far below sea level still counts as shallows

  ridgeSize: 16,
  mountainShare: 0.06, // share of land
  hillShare: 0.07,
  hillGold: 5, // one hill in so many is rolled for gold
  foothillReach: 0.35, // how readily hills form next to mountains (0 to 1)

  moistureSize: 11,
  coastalMoisture: 0.35,
  riverMoisture: 0.18,

  riverSourcesPerLandHex: 1 / 40,
  riverMinLength: 3, // hexes
  riverSourceSpacing: 3.5,

  // Climate bands by "cold" (0 at the equator, 1 at the poles).
  snowLine: 0.92,
  tundraLine: 0.8,
  coolLine: 0.62,
  temperateLine: 0.38,
  subtropicalLine: 0.22,
} as const

const ROW_SPACING = Math.sqrt(3) / 2

export function generateMap(settings: MapSettings): GameMap {
  const { seed, width, height, wrap } = settings
  const grid: GridSpec = { width, height, wrap }
  const n = width * height
  const neighbors = buildNeighborTable(grid)
  const stream = (label: string): Rng => new Rng(`${seed}/${label}`)

  // --- Where each hex sits, so noise can be sampled evenly -----------------
  // On a wrapping map the samples lie on a cylinder, which makes the east
  // and west edges match.
  const sx = new Float64Array(n)
  const sy = new Float64Array(n)
  const sz = new Float64Array(n)
  const latitude = new Float64Array(n) // 0 at the equator, 1 at either pole
  const radius = width / TWO_PI
  for (let row = 0; row < height; row++) {
    const lat = Math.abs(((row + 0.5) / height) * 2 - 1)
    for (let col = 0; col < width; col++) {
      const i = row * width + col
      const x = col + (row & 1 ? 0.5 : 0)
      if (wrap) {
        const angle = (TWO_PI * x) / width
        sx[i] = radius * dcos(angle)
        sy[i] = radius * dsin(angle)
      } else {
        sx[i] = x
        sy[i] = 0
      }
      sz[i] = row * ROW_SPACING
      latitude[i] = lat
    }
  }

  const sampleFbm = (label: string, featureSize: number, octaves: number): Float64Array => {
    const noise = new Simplex3(stream(label))
    const f = 1 / featureSize
    const out = new Float64Array(n)
    for (let i = 0; i < n; i++) out[i] = fbm(noise, sx[i]! * f, sy[i]! * f, sz[i]! * f, octaves)
    return out
  }
  const sampleRidged = (label: string, featureSize: number, octaves: number): Float64Array => {
    const noise = new Simplex3(stream(label))
    const f = 1 / featureSize
    const out = new Float64Array(n)
    for (let i = 0; i < n; i++) out[i] = ridged(noise, sx[i]! * f, sy[i]! * f, sz[i]! * f, octaves)
    return out
  }

  // --- 1. Height ------------------------------------------------------------
  const continents = sampleFbm('continents', TUNING.continentSize, TUNING.continentOctaves)
  const detail = sampleFbm('detail', TUNING.detailSize, 3)
  const rawHeight = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    rawHeight[i] =
      continents[i]! +
      TUNING.detailWeight * detail[i]! -
      TUNING.polarOceanStrength * smoothstep(TUNING.polarOceanStart, 1, latitude[i]!)
  }

  // --- 2. Sea level, land and polar ice ------------------------------------
  const seaLevel = quantile(rawHeight, 1 - settings.landFraction)
  const land = new Uint8Array(n)
  for (let i = 0; i < n; i++) land[i] = rawHeight[i]! > seaLevel ? 1 : 0

  // Fill pinholes: a water hex almost surrounded by land becomes land.
  const pinholes: number[] = []
  for (let i = 0; i < n; i++) {
    if (land[i]) continue
    let around = 0
    for (let d = 0; d < 6; d++) {
      const j = neighbors[i * 6 + d]!
      if (j >= 0 && land[j]) around++
    }
    if (around >= 5) pinholes.push(i)
  }
  for (const i of pinholes) land[i] = 1

  // Polar ice caps: solid along the top and bottom rows, ragged beyond them.
  const ice = new Uint8Array(n)
  const iceNoise = sampleFbm('ice', 4, 2)
  for (let i = 0; i < n; i++) {
    if (land[i]) continue
    const row = Math.floor(i / width)
    const rowsFromEdge = Math.min(row, height - 1 - row)
    if (rowsFromEdge >= TUNING.iceRows.length) continue
    if (iceNoise[i]! > TUNING.iceRows[rowsFromEdge]!) {
      land[i] = 1
      ice[i] = 1
    }
  }

  // Open land is everything that is not water and not ice cap.
  const openLand = new Uint8Array(n)
  let openLandCount = 0
  for (let i = 0; i < n; i++) {
    if (land[i] && !ice[i]) {
      openLand[i] = 1
      openLandCount++
    }
  }

  const toLand = distanceField(n, neighbors, (i) => land[i] === 1)
  const toWater = distanceField(n, neighbors, (i) => land[i] === 0)

  // --- 3. Water: oceans, shallows and lakes ---------------------------------
  const terrain = new Uint8Array(n)
  const water = labelRegions(n, neighbors, (i) => land[i] === 0)
  let mainOcean = -1
  for (let b = 0; b < water.sizes.length; b++) {
    if (mainOcean < 0 || water.sizes[b]! > water.sizes[mainOcean]!) mainOcean = b
  }
  for (let i = 0; i < n; i++) {
    if (land[i]) continue
    const body = water.label[i]!
    const isLake = body !== mainOcean && water.sizes[body]! <= TUNING.lakeMaxSize
    const d = toLand[i]!
    const depth = seaLevel - rawHeight[i]!
    const shallow =
      isLake || d === 1 || (d === 2 && depth < TUNING.shelfDepth * 2) || depth < TUNING.shelfDepth * 0.5
    terrain[i] = shallow ? Terrain.Coast : Terrain.Ocean
  }
  // Tidy up: no lone shoals far out at sea, no lone deep hexes in the shallows.
  const untidy = terrain.slice()
  for (let i = 0; i < n; i++) {
    if (land[i]) continue
    let shallowAround = 0
    let deepAround = 0
    for (let d = 0; d < 6; d++) {
      const j = neighbors[i * 6 + d]!
      if (j < 0 || land[j]) continue
      if (untidy[j] === Terrain.Coast) shallowAround++
      else deepAround++
    }
    if (untidy[i] === Terrain.Ocean) {
      if (deepAround <= 1) terrain[i] = Terrain.Coast
    } else if (toLand[i]! >= 2 && shallowAround <= 1) {
      terrain[i] = Terrain.Ocean
    }
  }

  // Land height from 0 (shore) to 1 (highest point of the world).
  let highest = seaLevel
  let lowest = seaLevel
  for (let i = 0; i < n; i++) {
    const h = rawHeight[i]!
    if (land[i] && !ice[i] && h > highest) highest = h
    if (!land[i] && h < lowest) lowest = h
  }
  const landSpan = highest - seaLevel || 1
  const seaSpan = seaLevel - lowest || 1
  const landHeight = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    if (land[i] && !ice[i]) landHeight[i] = clamp((rawHeight[i]! - seaLevel) / landSpan, 0, 1)
  }

  // --- 4. Relief: mountains and hills ---------------------------------------
  // Mountains follow the crests of ridged noise, which run in long winding
  // lines, so they form chains with passes rather than solid blocks. Hills
  // gather beside the chains and in separate patches of rough country.
  const ridges = sampleRidged('ridges', TUNING.ridgeSize, 2)
  const rough = sampleFbm('rough', 5, 2)
  const relief = new Float64Array(n) // how mountainous
  const rolling = new Float64Array(n) // how hilly
  const reliefValues: number[] = []
  const rollingValues: number[] = []
  for (let i = 0; i < n; i++) {
    if (!openLand[i]) continue
    const bumpy = 0.5 + 0.5 * rough[i]!
    relief[i] = 0.78 * ridges[i]! + 0.12 * landHeight[i]! + 0.1 * bumpy
    rolling[i] = 0.5 * relief[i]! + 0.5 * bumpy
    reliefValues.push(relief[i]!)
    rollingValues.push(rolling[i]!)
  }
  const mountainCut = quantile(reliefValues, 1 - TUNING.mountainShare)
  const hillCut = quantile(rollingValues, 1 - TUNING.hillShare)
  const foothillCut = quantile(reliefValues, 1 - TUNING.foothillReach)
  const mountain = new Uint8Array(n)
  const hill = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    if (!openLand[i]) continue
    if (relief[i]! >= mountainCut) mountain[i] = 1
    else if (rolling[i]! >= hillCut) hill[i] = 1
  }
  // Foothills: fairly rugged ground next to a mountain becomes hills.
  for (let i = 0; i < n; i++) {
    if (!land[i] || ice[i] || mountain[i] || hill[i] || relief[i]! < foothillCut) continue
    for (let d = 0; d < 6; d++) {
      const j = neighbors[i * 6 + d]!
      if (j >= 0 && mountain[j]) {
        hill[i] = 1
        break
      }
    }
  }

  // --- 5. Climate -----------------------------------------------------------
  // "cold" runs from 0 at the equator to 1 at the poles, nudged by noise and
  // by height so the bands are not ruler-straight.
  const warmth = sampleFbm('temperature', 14, 2)
  const cold = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    cold[i] = latitude[i]! + 0.07 * warmth[i]! + (land[i] ? 0.12 * landHeight[i]! : 0)
  }

  const wetness = sampleFbm('moisture', TUNING.moistureSize, 3)
  const rawMoisture = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    if (!land[i]) continue
    const distance = toWater[i]! > 0 ? toWater[i]! : 99
    rawMoisture[i] = wetness[i]! + TUNING.coastalMoisture / distance
  }
  // Rank moisture so it is spread evenly from 0 (driest land) to 1 (wettest).
  // That gives direct control over how much desert, forest and so on appears.
  const moisture = rankNormalize(rawMoisture, land)

  // --- 6. Rivers ------------------------------------------------------------
  // Rivers cross open land only; one that reaches the ice ends there.
  const flowHeight = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    flowHeight[i] = openLand[i]
      ? landHeight[i]! + (mountain[i] ? 0.6 : hill[i] ? 0.3 : 0) + 0.02 * rough[i]!
      : -1
  }
  const rivers = carveRivers({
    grid,
    neighbors,
    land: openLand,
    water: land.map((solid) => (solid ? 0 : 1)),
    flowHeight,
    moisture,
    cold,
    mountain,
    hill,
    landCount: openLandCount,
    rng: stream('rivers'),
  })

  // --- 7. Biomes ------------------------------------------------------------
  const biomeRng = stream('biomes')
  for (let i = 0; i < n; i++) {
    if (!land[i]) continue
    if (ice[i]) {
      terrain[i] = Terrain.Snow
      continue
    }
    const c = cold[i]!
    if (mountain[i]) {
      terrain[i] = Terrain.Mountain
      continue
    }
    if (hill[i]) {
      terrain[i] = c >= TUNING.snowLine + 0.03 ? Terrain.Snow : Terrain.Hills
      continue
    }
    const onRiver = rivers[i] !== 0
    const m = clamp(moisture[i]! + (onRiver ? TUNING.riverMoisture : 0), 0, 1)
    const lowAndWet = landHeight[i]! < 0.12 && (onRiver || toWater[i] === 1)
    // The roll is always taken so that one hex's result never shifts another's.
    const roll = biomeRng.float()
    terrain[i] = pickBiome(c, m, lowAndWet, roll)
  }
  smoothBiomes(terrain, neighbors, n)

  // --- Output ---------------------------------------------------------------
  const elevation = new Float32Array(n)
  const temperature = new Float32Array(n)
  const moistureOut = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    if (land[i]) {
      // Hills and mountains stand above the ground they rise from.
      const rise = mountain[i] ? 0.5 : hill[i] ? 0.2 : 0
      elevation[i] = clamp(0.5 * landHeight[i]! + rise, 0, 1)
      moistureOut[i] = moisture[i]!
    } else {
      elevation[i] = -clamp((seaLevel - rawHeight[i]!) / seaSpan, 0, 1)
      moistureOut[i] = 1
    }
    temperature[i] = clamp(1 - cold[i]!, 0, 1)
  }

  return {
    seed,
    width,
    height,
    wrap,
    terrain,
    rivers,
    specials: placeSpecials(grid, neighbors, stream('specials'), stream('shields'), terrain, stream('gold')),
    elevation,
    temperature,
    moisture: moistureOut,
  }
}

/** Land type for flat ground, from how cold and how wet it is. */
function pickBiome(cold: number, moisture: number, lowAndWet: boolean, roll: number): number {
  if (cold >= TUNING.snowLine) return Terrain.Snow
  if (cold >= TUNING.tundraLine) return Terrain.Tundra

  if (cold >= TUNING.coolLine) {
    // Cool: northern forest with open steppe where it is dry.
    if (lowAndWet && moisture > 0.72 && roll < 0.5) return Terrain.Wetland
    if (moisture < 0.19) return Terrain.Plains
    return moisture < 0.38 ? Terrain.Grassland : Terrain.Forest
  }
  if (cold >= TUNING.temperateLine) {
    // Temperate: farmland and woods.
    if (lowAndWet && moisture > 0.62 && roll < 0.55) return Terrain.Wetland
    if (moisture < 0.05) return Terrain.Desert
    if (moisture < 0.32) return Terrain.Plains
    if (moisture < 0.62) return Terrain.Grassland
    return Terrain.Forest
  }
  if (cold >= TUNING.subtropicalLine) {
    // Subtropical: the dry belt.
    if (lowAndWet && moisture > 0.7 && roll < 0.5) return Terrain.Wetland
    if (moisture < 0.42) return Terrain.Desert
    if (moisture < 0.58) return Terrain.Plains
    if (moisture < 0.74) return Terrain.Grassland
    if (moisture < 0.88) return Terrain.Forest
    return Terrain.Jungle
  }
  // Tropical: savanna, then rainforest.
  if (lowAndWet && moisture > 0.66 && roll < 0.5) return Terrain.Wetland
  if (moisture < 0.12) return Terrain.Desert
  if (moisture < 0.28) return Terrain.Plains
  if (moisture < 0.44) return Terrain.Grassland
  if (moisture < 0.53) return Terrain.Forest
  return Terrain.Jungle
}

/** Remove single-hex specks: a lone hex surrounded by another land type joins it. */
function smoothBiomes(terrain: Uint8Array, neighbors: Int32Array, n: number): void {
  const smoothable = (t: number): boolean =>
    t === Terrain.Grassland ||
    t === Terrain.Plains ||
    t === Terrain.Forest ||
    t === Terrain.Jungle ||
    t === Terrain.Desert ||
    t === Terrain.Tundra ||
    t === Terrain.Snow
  const before = terrain.slice()
  const counts = new Uint8Array(16)
  for (let i = 0; i < n; i++) {
    const own = before[i]!
    if (!smoothable(own)) continue
    counts.fill(0)
    for (let d = 0; d < 6; d++) {
      const j = neighbors[i * 6 + d]!
      if (j >= 0) counts[before[j]!]!++
    }
    if (counts[own]! > 1) continue
    let best = -1
    for (let t = 0; t < counts.length; t++) {
      if (t !== own && smoothable(t) && counts[t]! >= 4 && (best < 0 || counts[t]! > counts[best]!)) {
        best = t
      }
    }
    if (best >= 0) terrain[i] = best
  }
}

interface RiverInput {
  grid: GridSpec
  neighbors: Int32Array
  /** Open land: where a river may run. */
  land: Uint8Array
  /** Sea and lakes: where a river ends. */
  water: Uint8Array
  flowHeight: Float64Array
  moisture: Float64Array
  cold: Float64Array
  mountain: Uint8Array
  hill: Uint8Array
  landCount: number
  rng: Rng
}

/**
 * Rivers run through the middle of hexes, from one hex to the next.
 *
 * Which way the water runs comes from a priority flood: starting at every
 * hex of open land beside water or ice and working uphill, each hex learns
 * which neighbor leads down. That guarantees every river reaches the sea, a
 * lake or the ice instead of getting stuck in a hollow.
 */
function carveRivers(input: RiverInput): Uint8Array {
  const { grid, neighbors, land, water, flowHeight, moisture, cold, mountain, hill, landCount, rng } = input
  const { width, wrap } = grid
  const n = grid.width * grid.height
  const rivers = new Uint8Array(n)

  // Where a hex at the edge of the open land drains to: water for choice, or else the ice. -1 inland.
  const end = new Int8Array(n).fill(-1)
  const down = new Int8Array(n).fill(-1)
  const level = new Float64Array(n).fill(Infinity)
  const settled = new Uint8Array(n)
  const heap = new MinHeap()
  for (let i = 0; i < n; i++) {
    if (!land[i]) continue
    for (let d = 0; d < 6; d++) {
      const j = neighbors[i * 6 + d]!
      if (j < 0 || land[j]) continue
      if (water[j]) {
        end[i] = d
        break
      }
      if (end[i] < 0) end[i] = d
    }
    if (end[i]! >= 0) {
      level[i] = 0
      heap.push(0, i)
    }
  }
  while (heap.size > 0) {
    const v = heap.pop()
    if (settled[v]) continue
    settled[v] = 1
    for (let d = 0; d < 6; d++) {
      const w = neighbors[v * 6 + d]!
      if (w < 0 || !land[w] || end[w]! >= 0 || settled[w]) continue
      const candidate = Math.max(flowHeight[w]!, level[v]! + 1e-7)
      if (candidate < level[w]!) {
        level[w] = candidate
        down[w] = (d + 3) % 6
        heap.push(candidate, w)
      }
    }
  }

  // Springs: on high ground, more likely where it is wet.
  const candidates: number[] = []
  const weight = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    if (!land[i] || down[i]! < 0) continue
    if (!mountain[i] && !hill[i] && flowHeight[i]! <= 0.45) continue
    if (cold[i]! > 0.88) continue // frozen
    weight[i] = moisture[i]! * moisture[i]! + 0.02
    candidates.push(i)
  }

  const hexX = (i: number): number => (i % width) + (Math.floor(i / width) & 1 ? 0.5 : 0)
  const hexY = (i: number): number => Math.floor(i / width) * ROW_SPACING
  const tooClose = (a: number, b: number): boolean => {
    let dx = Math.abs(hexX(a) - hexX(b))
    if (wrap && dx > width / 2) dx = width - dx
    const dy = hexY(a) - hexY(b)
    return dx * dx + dy * dy < TUNING.riverSourceSpacing * TUNING.riverSourceSpacing
  }

  const wanted = Math.round(landCount * TUNING.riverSourcesPerLandHex)
  let made = 0
  for (let attempt = 0; made < wanted && attempt < wanted * 4; attempt++) {
    let total = 0
    for (const v of candidates) total += weight[v]!
    if (total <= 0) break

    // Weighted pick.
    let target = rng.float() * total
    let source = -1
    for (const v of candidates) {
      const w = weight[v]!
      if (w <= 0) continue
      source = v
      target -= w
      if (target <= 0) break
    }
    if (source < 0) break

    // Whatever happens, no other river starts right next to this spot.
    for (const v of candidates) {
      if (weight[v]! > 0 && tooClose(v, source)) weight[v] = 0
    }
    if (rivers[source] !== 0) continue

    // Follow the flow down to the edge of the land or into an existing river.
    const path = [source]
    let current = source
    while (end[current]! < 0 && rivers[current] === 0) {
      const next = neighbors[current * 6 + down[current]!]!
      if (next < 0 || path.length > 4000) break
      path.push(next)
      current = next
    }
    if (path.length < TUNING.riverMinLength) continue
    if (end[current]! < 0 && rivers[current] === 0) continue

    for (let p = 0; p + 1 < path.length; p++) {
      const from = path[p]!
      const d = down[from]!
      rivers[from] = rivers[from]! | (1 << d)
      rivers[path[p + 1]!] = rivers[path[p + 1]!]! | (1 << ((d + 3) % 6))
    }
    // The mouth: on into the water it ends in, or under the ice.
    const last = path[path.length - 1]!
    const out = end[last]!
    if (out >= 0) rivers[last] = rivers[last]! | (1 << out)
    made++
  }

  return rivers
}

/**
 * Where the land holds something special. One hex in every block of four by
 * four is a candidate, wherever in the block the seed puts it; it is dropped
 * if another lies within two hexes, so that no two are ever side by side.
 * What it holds depends on the land (see src/data/land.ts). The second bit
 * marks about half of all hexes: on grassland it is worth 1 Production.
 * Last, gold is put in some hills that hold nothing and have nothing within
 * two hexes, with rolls of their own, so the rest of the world is as it was
 * without it (PLAN.md, decision 170).
 */
function placeSpecials(grid: GridSpec, neighbors: Int32Array, rng: Rng, shields: Rng, terrain: Uint8Array, gold: Rng): Uint8Array {
  const { width, height } = grid
  const specials = new Uint8Array(width * height)
  for (let top = 0; top < height; top += 4) {
    for (let left = 0; left < width; left += 4) {
      // The rolls are always taken, so that one block never shifts another.
      const col = left + rng.int(4)
      const row = top + rng.int(4)
      if (col >= width || row >= height) continue
      const hex = row * width + col
      let crowded = false
      forEachWithin(neighbors, hex, 2, (other) => {
        if (other !== hex && (specials[other]! & SPECIAL_RESOURCE) !== 0) crowded = true
      })
      if (!crowded) specials[hex] = SPECIAL_RESOURCE
    }
  }
  for (let i = 0; i < specials.length; i++) {
    if (shields.int(2) === 1) specials[i] = specials[i]! | SPECIAL_SHIELD
  }
  for (let hex = 0; hex < specials.length; hex++) {
    if (gold.int(TUNING.hillGold) !== 0 || terrain[hex] !== Terrain.Hills || (specials[hex]! & SPECIAL_RESOURCE) !== 0) continue
    let crowded = false
    forEachWithin(neighbors, hex, 2, (other) => {
      if (other !== hex && (specials[other]! & SPECIAL_RESOURCE) !== 0) crowded = true
    })
    if (!crowded) specials[hex] = specials[hex]! | SPECIAL_RESOURCE | SPECIAL_GOLD
  }
  return specials
}

/** The value below which the given share of the list falls. */
function quantile(values: ArrayLike<number>, share: number): number {
  const sorted = Float64Array.from(values).sort()
  if (sorted.length === 0) return 0
  const k = clamp(Math.floor(share * sorted.length), 0, sorted.length - 1)
  return sorted[k]!
}

/** Replace values by their rank among the included cells, scaled to 0..1. */
function rankNormalize(values: Float64Array, include: Uint8Array): Float64Array {
  const order: number[] = []
  for (let i = 0; i < values.length; i++) if (include[i]) order.push(i)
  order.sort((a, b) => values[a]! - values[b]! || a - b)
  const out = new Float64Array(values.length)
  const last = order.length - 1
  for (let k = 0; k < order.length; k++) out[order[k]!] = last > 0 ? k / last : 0.5
  return out
}
