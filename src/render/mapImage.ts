/**
 * Builds the picture of the whole world.
 *
 * The map is painted once, at one art pixel per pixel, into a single image.
 * Showing it on screen is then just a matter of scaling a window of that
 * image up, which keeps moving around smooth even on phones.
 *
 * The world is painted as one piece, not hex by hex:
 *   1. Ground. Every pixel gets a kind of ground: its own hex's or, close to
 *      an edge, sometimes the neighbor's, so that grounds run into each other
 *      instead of meeting along a ruled line. Farmland is a ground of its own.
 *   2. Shores: surf on the water, a rim of wet sand on the land.
 *   3. What has been made: rivers first, then clearings, roads and
 *      railroads with their bridges and harbors, and last the towns.
 *   4. What grows and stands on the ground, far things first so near ones
 *      overlap them: tufts, dunes, trees, hills, mountains. None of it is
 *      drawn over a river, a road or a building, so those always show.
 */

import { SPECIALS } from '../data/land.ts'
import { Terrain } from '../data/terrain.ts'
import { Rng } from '../engine/core/rng.ts'
import { buildNeighborTable, gridDistance } from '../engine/hex/grid.ts'
import { emptyDevelopment } from '../engine/map/development.ts'
import type { City, Development } from '../engine/map/development.ts'
import { riverCourses } from '../engine/map/riverNetwork.ts'
import type { RiverCourses } from '../engine/map/riverNetwork.ts'
import { SPECIAL_RESOURCE, SPECIAL_SHIELD } from '../engine/map/types.ts'
import type { GameMap } from '../engine/map/types.ts'
import {
  detailFor,
  FEATURE_H,
  FEATURE_PAD,
  FEATURE_W,
  FLOES,
  landmarkFor,
  loneTreeFor,
  newFeatureBuffer,
  paintHills,
  paintMountain,
  RICH_SOIL,
  SPECIAL_SPRITES,
  treeFor,
  waveFor,
} from './featureArt.ts'
import type { Sprite } from './featureArt.ts'
import {
  blendOf,
  Ground,
  GROUND_COUNT,
  groundTone,
  hexGrounds,
  isWaterGround,
  MOTTLE,
  RAMP_BASE,
  RAMP_SIZE,
  RAMPS,
} from './groundArt.ts'
import { hash2, SmoothField } from './noise.ts'
import { BACKDROP, FOAM_BRIGHT, FOAM_SOFT, rgb, SHALLOWS } from './palette.ts'
import {
  edgeZones,
  HALF_W,
  HEX_H,
  HEX_PIXELS,
  HEX_W,
  hexHalfWidth,
  hexOriginX,
  hexOriginY,
  mapPixelHeight,
  mapPixelWidth,
} from './pixelHex.ts'
import { Built, paintRivers, paintRoutes, pixelAt, riverWander } from './routeArt.ts'
import type { Layers, RiverWander, Span } from './routeArt.ts'
import {
  fieldColor,
  paintCities,
  paintImprovements,
  paintWorkGrounds,
} from './settlementArt.ts'

/** The painted world as raw pixels. Pixels outside every hex are 0 (clear). */
export interface MapPixels {
  readonly width: number
  readonly height: number
  /** True when the right edge of the picture joins up with the left edge. */
  readonly wraps: boolean
  readonly pixels: Uint32Array
}

/** Which ground every pixel of the world shows. Pixels outside every hex are Ground.None. */
export interface GroundPixels {
  readonly width: number
  readonly height: number
  readonly grounds: Uint8Array
}

// Each pattern that runs across the world gets its own stream of numbers.
const SALT_BORDER = 11
const SALT_TONE_BROAD = 12
const SALT_TONE_FINE = 13
const SALT_GRAIN = 14
const SALT_POOLS = 15
const SALT_RIM = 16
const SALT_POOL_EDGES = 17
const SALT_SWELL_BROAD = 18
const SALT_SWELL_FINE = 19
const SALT_DETAILS = 21
const SALT_LANDMARKS = 22
const SALT_TREES = 23
const SALT_WAVES = 24
const SALT_COPSE = 25
const SALT_LONE_TREES = 26
const SALT_BLOOM = 27
const SALT_FLOES = 28
const SALT_SPECIALS = 29

const IS_WATER = (() => {
  const flags = new Uint8Array(GROUND_COUNT)
  for (let g = 0; g < GROUND_COUNT; g++) flags[g] = isWaterGround(g) ? 1 : 0
  return flags
})()

/**
 * What a world's painter keeps from one paint to the next. None of it
 * depends on what has been built, so it is worked out once for a world.
 */
interface Kit {
  readonly map: GameMap
  readonly neighbors: Int32Array
  readonly width: number
  readonly height: number
  readonly courses: RiverCourses
  readonly wander: RiverWander
  readonly border: SmoothField
  readonly toneBroad: SmoothField
  readonly toneFine: SmoothField
  readonly swellBroad: SmoothField
  readonly swellFine: SmoothField
  readonly pools: SmoothField
  readonly poolEdges: SmoothField
  readonly bloom: SmoothField
  readonly copse: SmoothField
}

function kitFor(map: GameMap): Kit {
  const neighbors = buildNeighborTable(map)
  const width = mapPixelWidth(map)
  const height = mapPixelHeight(map)
  const wrap = map.wrap
  return {
    map,
    neighbors,
    width,
    height,
    courses: riverCourses(map, neighbors),
    wander: riverWander(width, height, wrap),
    border: new SmoothField(width, height, 5.5, SALT_BORDER, wrap),
    toneBroad: new SmoothField(width, height, 11, SALT_TONE_BROAD, wrap),
    toneFine: new SmoothField(width, height, 4.4, SALT_TONE_FINE, wrap),
    swellBroad: new SmoothField(width, height, 22, SALT_SWELL_BROAD, wrap, 5),
    swellFine: new SmoothField(width, height, 9, SALT_SWELL_FINE, wrap, 2.6),
    pools: new SmoothField(width, height, 6.5, SALT_POOLS, wrap, 4.5),
    poolEdges: new SmoothField(width, height, 2.6, SALT_POOL_EDGES, wrap),
    bloom: new SmoothField(width, height, 12, SALT_BLOOM, wrap),
    copse: new SmoothField(width, height, 15, SALT_COPSE, wrap),
  }
}

// How much of each pattern goes into the tone of the ground.
const TONE_BROAD = 0.58
const TONE_FINE = 0.45
const SWELL_BROAD = 0.65
const SWELL_FINE = 0.42

/**
 * Step 1: decide the ground of every pixel.
 *
 * A pattern of slow swells runs across the world. Along an edge between two
 * different grounds, the swell decides which side pushes into the other and
 * how far, so the line between them wanders. Both hexes read the same swell,
 * so they always agree about who owns a pixel.
 */
export function paintGround(map: GameMap, development?: Development): GroundPixels {
  const kit = kitFor(map)
  const grounds = new Uint8Array(kit.width * kit.height)
  groundPixels(kit, hexGrounds(map, development), grounds, everyHex(map))
  return { width: kit.width, height: kit.height, grounds }
}

/** Every hex of a world, in index order. */
function everyHex(map: GameMap): Int32Array {
  const hexes = new Int32Array(map.width * map.height)
  for (let i = 0; i < hexes.length; i++) hexes[i] = i
  return hexes
}

/** Write the ground of every pixel of the given hexes into `grounds`. */
function groundPixels(kit: Kit, hexGround: Uint8Array, grounds: Uint8Array, hexes: Int32Array): void {
  const { map, neighbors, width, border } = kit
  const zones = edgeZones()

  /** The strongest claim a neighbor has made on each pixel of the hex being painted. */
  const claimed = new Float32Array(HEX_PIXELS)
  const touched: number[] = []

  for (let at = 0; at < hexes.length; at++) {
    const i = hexes[at]
    const own = hexGround[i]
    const col = i % map.width
    const row = (i - col) / map.width
    const ox = hexOriginX(col, row)
    const oy = hexOriginY(row)
    for (let y = 1; y < HEX_H - 1; y++) {
      const half = hexHalfWidth(y)
      const rowStart = (oy + y) * width
      for (let x = HALF_W - half; x < HALF_W + half; x++) {
        let gx = ox + x
        if (gx >= width) gx -= width
        grounds[rowStart + gx] = own
      }
    }

    for (let d = 0; d < 6; d++) {
      const j = neighbors[i * 6 + d]
      if (j < 0) continue
      const other = hexGround[j]
      if (other === own) continue
      const blend = blendOf(own, other)
      // The two hexes read the swell with opposite signs: where one gains, the other gives.
      const sign = i < j ? 1 : -1
      const zone = zones[d]
      const limit = blend.reach + blend.dither
      for (let k = 0; k < zone.depth.length; k++) {
        const depth = zone.depth[k]
        if (depth >= limit) continue
        const lx = zone.pixels[2 * k]
        const ly = zone.pixels[2 * k + 1]
        let gx = ox + lx
        if (gx >= width) gx -= width
        const gy = oy + ly
        const checker = ((gx + gy) & 1) === 0 ? 1 : -1
        const claim = sign * (blend.reach * border.at(gx, gy) + blend.dither * checker) - depth
        const p = ly * HEX_W + lx
        if (claim > claimed[p]) {
          if (claimed[p] === 0) touched.push(p)
          claimed[p] = claim
          grounds[gy * width + gx] = other
        }
      }
    }
    for (const p of touched) claimed[p] = 0
    touched.length = 0
  }
}

/**
 * The slow change of tone across the world, from about -1 to 1, that mottles
 * the ground. Land is mottled in rounded patches. Water gets long, low
 * streaks instead, so it reads as swell and not as blotches.
 */
function toneField(kit: Kit, grounds: Uint8Array): Float32Array {
  const { width, height } = kit
  const tone = new Float32Array(width * height)
  kit.toneBroad.addTo(tone, width, height, TONE_BROAD)
  kit.toneFine.addTo(tone, width, height, TONE_FINE)
  const swell = new Float32Array(width * height)
  kit.swellBroad.addTo(swell, width, height, SWELL_BROAD)
  kit.swellFine.addTo(swell, width, height, SWELL_FINE)
  for (let g = 0; g < tone.length; g++) {
    if (IS_WATER[grounds[g]] === 1) tone[g] = swell[g]
  }
  return tone
}

/**
 * The tone at one pixel: the number `toneField` gives it, worked out for
 * that pixel alone. Painting a part of the world uses this, so as not to
 * work the tone out for all of it.
 */
function toneAt(kit: Kit, x: number, y: number, water: boolean): number {
  return water
    ? Math.fround(Math.fround(kit.swellBroad.part(x, y, SWELL_BROAD)) + kit.swellFine.part(x, y, SWELL_FINE))
    : Math.fround(Math.fround(kit.toneBroad.part(x, y, TONE_BROAD)) + kit.toneFine.part(x, y, TONE_FINE))
}

/** MOTTLE's cut-off points are given on this scale: a tone of 1 is 127. */
const TONE_SCALE = 127

const POOL_WATER = rgb(0x3472a6)
const POOL_DEEP = rgb(0x2a5f92)
const POOL_GLINT = rgb(0x80b9df)

/**
 * Paint a span of the world into the layers, which must be clear there.
 * Painting the whole world gives the finished picture. Painting a part of
 * it gives that part as the whole picture has it, except near the edge of
 * the span, where what stands just outside is missing (see MapPainter).
 */
function paintSpan(kit: Kit, development: Development, layers: Layers, span: Span, whole: boolean): void {
  const { map, neighbors, width, height } = kit
  const { pixels, grounds, built } = layers
  const { hexes } = span
  const hexGround = hexGrounds(map, development)
  groundPixels(kit, hexGround, grounds, hexes)
  // The whole world's tone is quickest worked out in one go; a part's, pixel by pixel.
  const tone = whole ? toneField(kit, grounds) : null
  const toneOf = (x: number, y: number, g: number): number =>
    tone ? tone[g] : toneAt(kit, x, y, IS_WATER[grounds[g]] === 1)
  const wrap = map.wrap

  const groundAt = (x: number, y: number): number => {
    if (y < 0 || y >= height) return Ground.None
    if (x < 0) {
      if (!wrap) return Ground.None
      x += width
    } else if (x >= width) {
      if (!wrap) return Ground.None
      x -= width
    }
    return grounds[y * width + x]
  }

  // --- 1. Ground colours ---------------------------------------------------
  const low = new Int16Array(GROUND_COUNT)
  const high = new Int16Array(GROUND_COUNT)
  const darkSpeck = new Int16Array(GROUND_COUNT)
  const lightSpeck = new Int16Array(GROUND_COUNT)
  for (let g = 0; g < GROUND_COUNT; g++) {
    low[g] = MOTTLE[g].low
    high[g] = MOTTLE[g].high
    darkSpeck[g] = MOTTLE[g].darkSpeck
    lightSpeck[g] = 256 - MOTTLE[g].lightSpeck
  }
  const { pools, poolEdges } = kit
  const mud = groundTone(Ground.Marsh, RAMP_BASE - 2)
  for (let at = 0; at < hexes.length; at++) {
    const i = hexes[at]
    const col = i % map.width
    const row = (i - col) / map.width
    const ox = hexOriginX(col, row)
    const oy = hexOriginY(row)
    for (let ly = 1; ly < HEX_H - 1; ly++) {
      const half = hexHalfWidth(ly)
      const y = oy + ly
      const rowStart = y * width
      for (let lx = HALF_W - half; lx < HALF_W + half; lx++) {
        let x = ox + lx
        if (x >= width) x -= width
        const g = rowStart + x
        const ground = grounds[g]
        if (ground === Ground.Fields) {
          pixels[g] = fieldColor(x, y, width)
          continue
        }
        const h = hash2(x, y, SALT_GRAIN)
        // A little grain roughens the outlines of the light and dark patches.
        const t = (tone ? tone[g] : toneOf(x, y, g)) * TONE_SCALE + (h & 0x1f) - 16
        let step = t < low[ground] ? -1 : t > high[ground] ? 1 : 0
        const speck = (h >>> 8) & 0xff
        if (speck < darkSpeck[ground]) step = -2
        else if (speck >= lightSpeck[ground]) step = 2
        let color = RAMPS[ground * RAMP_SIZE + RAMP_BASE + step]
        if (ground === Ground.Marsh) {
          // Standing water collects in the hollows of a marsh.
          const pool = pools.at(x, y) + 0.3 * poolEdges.at(x, y)
          if (pool > 0.36) {
            color = pool > 0.6 ? POOL_DEEP : POOL_WATER
            if ((h >>> 16) % 29 === 0) color = POOL_GLINT
          } else if (pool > 0.27) {
            color = mud
          }
        }
        pixels[g] = color
      }
    }
  }

  // --- 2. Shores -------------------------------------------------------------
  const foamBright = rgb(FOAM_BRIGHT)
  const foamSoft = rgb(FOAM_SOFT)
  const shallows = rgb(SHALLOWS)
  const rim = new Uint32Array(GROUND_COUNT)
  for (let g = 1; g < GROUND_COUNT; g++) rim[g] = rgb(0xd2bc78)
  rim[Ground.Sand] = groundTone(Ground.Sand, RAMP_BASE - 1)
  rim[Ground.Tundra] = groundTone(Ground.Tundra, RAMP_BASE - 2)
  rim[Ground.Snow] = groundTone(Ground.Snow, RAMP_BASE - 1)
  rim[Ground.Marsh] = groundTone(Ground.Marsh, RAMP_BASE - 2)

  for (let at = 0; at < hexes.length; at++) {
    const i = hexes[at]
    const ownWater = IS_WATER[hexGround[i]]
    let coastal = false
    for (let d = 0; d < 6; d++) {
      const j = neighbors[i * 6 + d]
      if (j >= 0 && IS_WATER[hexGround[j]] !== ownWater) coastal = true
    }
    if (!coastal) continue
    const col = i % map.width
    const row = (i - col) / map.width
    const ox = hexOriginX(col, row)
    const oy = hexOriginY(row)
    for (let ly = 1; ly < HEX_H - 1; ly++) {
      const half = hexHalfWidth(ly)
      const y = oy + ly
      for (let lx = HALF_W - half; lx < HALF_W + half; lx++) {
        let x = ox + lx
        if (x >= width) x -= width
        const g = y * width + x
        const ground = grounds[g]
        const a = groundAt(x - 1, y)
        const b = groundAt(x + 1, y)
        const c = groundAt(x, y - 1)
        const e = groundAt(x, y + 1)
        if (IS_WATER[ground]) {
          const isLand = (k: number): boolean => k !== Ground.None && IS_WATER[k] === 0
          if (isLand(a) || isLand(b) || isLand(c) || isLand(e)) {
            // Surf where the water touches land.
            pixels[g] = (x + 2 * y) % 5 === 0 ? foamSoft : foamBright
          } else if (
            isLand(groundAt(x - 2, y)) ||
            isLand(groundAt(x + 2, y)) ||
            isLand(groundAt(x, y - 2)) ||
            isLand(groundAt(x, y + 2)) ||
            isLand(groundAt(x - 1, y - 1)) ||
            isLand(groundAt(x + 1, y - 1)) ||
            isLand(groundAt(x - 1, y + 1)) ||
            isLand(groundAt(x + 1, y + 1))
          ) {
            // Then a broken line of paler water.
            if ((x + y) % 3 !== 0) pixels[g] = shallows
          }
        } else if (IS_WATER[a] === 1 || IS_WATER[b] === 1 || IS_WATER[c] === 1 || IS_WATER[e] === 1) {
          // The land's edge: wet sand, or ice, with gaps so it is not a drawn outline.
          if (hash2(x, y, SALT_RIM) % 4 !== 0) pixels[g] = rim[ground]
        }
      }
    }
  }

  // --- 3. What has been made ---------------------------------------------------
  paintRivers(layers, map, neighbors, kit.courses, span, kit.wander)
  paintWorkGrounds(layers, map, development, hexGround, span)
  paintRoutes(layers, map, development, neighbors, span)
  paintCities(layers, map, development, span)
  paintImprovements(layers, map, development, span)

  // --- 4. What grows and stands on the ground -------------------------------------
  // Everything is filed under the row its foot stands on, then drawn from the
  // top of the map down, so that nearer things overlap farther ones.
  const spriteRows: (number[] | undefined)[] = new Array(height)
  const hexRows: (number[] | undefined)[] = new Array(height)
  const sprites: Sprite[] = []
  const spriteIds = new Map<Sprite, number>()
  const place = (s: Sprite, x: number, y: number, onWater: number): void => {
    const foot = y - s.anchorY + s.height - 1
    if (foot < 0 || foot >= height) return
    let id = spriteIds.get(s)
    if (id === undefined) {
      id = sprites.length
      sprites.push(s)
      spriteIds.set(s, id)
    }
    ;(spriteRows[foot] ??= []).push(id, x - s.anchorX, y - s.anchorY, onWater)
  }

  /**
   * Visit spots spread evenly over the world, about one per `cell` pixels
   * each way, each nudged off the grid so they do not line up. Only the
   * spots inside the span are visited.
   */
  const scatter = (cell: number, salt: number, visit: (x: number, y: number, h: number) => void): void => {
    const rows = Math.min(Math.ceil(height / cell), Math.ceil(span.bottom / cell))
    const cols = Math.ceil(width / cell)
    for (let r = Math.max(0, Math.floor(span.top / cell) - 1); r < rows; r++) {
      const shift = (r & 1) * cell * 0.5
      for (let c = 0; c < cols; c++) {
        const h = hash2(c, r, salt)
        let x = Math.floor(c * cell + shift + ((h & 0xff) / 256) * cell * 0.8)
        const y = Math.floor(r * cell + (((h >>> 8) & 0xff) / 256) * cell * 0.8)
        if (y >= height) continue
        if (x >= width) {
          if (!wrap) continue
          x -= width
        }
        if (x < span.left || x >= span.right) continue
        visit(x, y, h >>> 16)
      }
    }
  }

  scatter(9, SALT_WAVES, (x, y, h) => {
    const s = waveFor(grounds[y * width + x], h)
    if (s) place(s, x, y, 1)
  })
  const { bloom, copse } = kit
  scatter(6, SALT_DETAILS, (x, y, h) => {
    const s = detailFor(grounds[y * width + x], h, bloom.at(x, y))
    if (s) place(s, x, y, 0)
  })
  scatter(12, SALT_LANDMARKS, (x, y, h) => {
    const s = landmarkFor(grounds[y * width + x], h)
    if (s) place(s, x, y, 0)
  })
  scatter(5, SALT_TREES, (x, y, h) => {
    const g = y * width + x
    const s = treeFor(grounds[g], h, toneOf(x, y, g))
    if (s) place(s, x, y, 0)
  })
  // Out in the open the odd tree stands alone, and here and there a few gather into a copse.
  scatter(8, SALT_LONE_TREES, (x, y, h) => {
    const s = loneTreeFor(grounds[y * width + x], h, copse.at(x, y))
    if (s) place(s, x, y, 0)
  })
  for (let at = 0; at < hexes.length; at++) {
    const i = hexes[at]
    const terrain = map.terrain[i]
    if (IS_WATER[hexGround[i]] === 1 && map.temperature[i] < 0.24) {
      // Ice drifts on the coldest seas, thickest nearest the pole.
      const col = i % map.width
      const row = (i - col) / map.width
      const floes = map.temperature[i] < 0.13 ? 3 : 2
      for (let k = 0; k < floes; k++) {
        const h = hash2(i, k, SALT_FLOES)
        if (h % 5 < (map.temperature[i] < 0.13 ? 1 : 3)) continue
        let x = hexOriginX(col, row) + 3 + ((h >>> 3) % 22)
        if (x >= width) x -= width
        place(FLOES[(h >>> 16) % FLOES.length], x, hexOriginY(row) + 6 + ((h >>> 9) % 20), 1)
      }
    }
    if (terrain !== Terrain.Hills && terrain !== Terrain.Mountain) continue
    const row = Math.floor(i / map.width)
    ;(hexRows[Math.min(height - 1, hexOriginY(row) + 26)] ??= []).push(i)
  }

  /**
   * Stamp a picture onto the world. It only lands on its own element: land
   * things on land, waves on water. It never covers anything built. A small
   * thing (`whole`) that would overlap something built is left out
   * altogether, so that a road through a wood gets a proper cutting; a hill
   * or a mountain just leaves those pixels showing.
   */
  const stamp = (
    source: Uint32Array,
    sourceWidth: number,
    sourceHeight: number,
    left: number,
    top: number,
    onWater: number,
    whole: boolean,
  ): void => {
    for (let pass = whole ? 0 : 1; pass < 2; pass++) {
      for (let j = 0; j < sourceHeight; j++) {
        const y = top + j
        if (y < 0 || y >= height) continue
        for (let k = 0; k < sourceWidth; k++) {
          const color = source[j * sourceWidth + k]
          if (color === 0) continue
          let x = left + k
          if (x < 0) {
            if (!wrap) continue
            x += width
          } else if (x >= width) {
            if (!wrap) continue
            x -= width
          }
          const g = y * width + x
          if (pass === 0) {
            if (built[g] !== Built.None) return
            continue
          }
          const ground = grounds[g]
          if (ground === Ground.None || IS_WATER[ground] !== onWater || built[g] !== Built.None) continue
          pixels[g] = color
        }
      }
    }
  }

  const buffer = newFeatureBuffer()
  for (let y = span.top; y < span.bottom; y++) {
    for (const i of hexRows[y] ?? []) {
      const col = i % map.width
      const row = (i - col) / map.width
      const ox = hexOriginX(col, row)
      const oy = hexOriginY(row)
      const toneHere = (lx: number, ly: number): number => {
        const gy = oy + ly
        if (gy < 0 || gy >= height) return 0
        let gx = (ox + lx) % width
        if (gx < 0) gx += width
        return toneOf(gx, gy, gy * width + gx)
      }
      buffer.fill(0)
      const rng = new Rng(`${map.seed}/high-ground/${i}`)
      if (map.terrain[i] === Terrain.Hills) paintHills(buffer, rng, hexGround[i], toneHere)
      else paintMountain(buffer, rng, hexGround[i], toneHere)
      stamp(buffer, FEATURE_W, FEATURE_H, ox - FEATURE_PAD, oy - FEATURE_PAD, 0, false)
    }
    const list = spriteRows[y] ?? []
    for (let k = 0; k < list.length; k += 4) {
      const s = sprites[list[k]]
      stamp(s.pixels, s.width, s.height, list[k + 1], list[k + 2], list[k + 3], true)
    }
  }

  // --- 5. What the land holds -----------------------------------------------------
  // Special resources and rich soil are drawn last and over everything, since a
  // player picks the place for a city by them. A city hides what its own hex holds.
  for (let at = 0; at < hexes.length; at++) {
    const i = hexes[at]
    const marks = map.specials[i]
    if (marks === 0 || development.cityAt[i] >= 0) continue
    const terrain = map.terrain[i]
    const special = (marks & SPECIAL_RESOURCE) !== 0 ? SPECIALS[terrain] : null
    const s = special
      ? SPECIAL_SPRITES[special.key]
      : terrain === Terrain.Grassland && (marks & SPECIAL_SHIELD) !== 0
        ? RICH_SOIL
        : null
    if (!s) continue
    const col = i % map.width
    const row = (i - col) / map.width
    const h = hash2(i, 0, SALT_SPECIALS)
    // A little off the middle of the hex, and never the same way twice.
    const left = hexOriginX(col, row) + HALF_W - s.anchorX + ((h % 5) - 2)
    const top = hexOriginY(row) + (HEX_H >> 1) - s.anchorY + (((h >>> 4) % 5) - 2)
    for (let j = 0; j < s.height; j++) {
      for (let k = 0; k < s.width; k++) {
        const color = s.pixels[j * s.width + k]
        if (color === 0) continue
        const g = pixelAt(layers, left + k, top + j)
        if (g >= 0 && grounds[g] !== Ground.None) pixels[g] = color
      }
    }
  }
}

/** A rectangle of the picture: rows `top` to `bottom - 1`, columns `left` to `right - 1`. */
export interface PixelRect {
  readonly top: number
  readonly bottom: number
  readonly left: number
  readonly right: number
}

/** Room, in pixels, for what stands on a hex to reach past it: a hill, the edge of a town, a tree. */
const SPILL = 40
/** A change to a hex can show this many hexes away: its ground runs into its neighbors, and trees make way. */
const CARRY = 2
/** The hexes painted beyond those, so that the part that is kept comes out as the whole picture has it. */
const RING = 3
/** Changed hexes this close together are painted in one go. */
const GROUP = 4

/** Do two cities look the same? The name is not part of the picture. */
function sameCity(a: City | undefined, b: City | undefined): boolean {
  if (!a || !b) return a === b
  return (
    a.id === b.id &&
    a.hex === b.hex &&
    a.capital === b.capital &&
    a.region === b.region &&
    a.population === b.population &&
    a.size === b.size &&
    a.industry === b.industry &&
    a.port === b.port &&
    a.harbor === b.harbor &&
    a.river === b.river
  )
}

/**
 * The hexes where two states of a world's development differ in a way that
 * shows, or null if they differ everywhere: another year, another world.
 */
export function changedHexes(before: Development, after: Development): number[] | null {
  const n = after.roads.length
  if (before.year !== after.year || before.roads.length !== n) return null
  const changed: number[] = []
  for (let hex = 0; hex < n; hex++) {
    if (
      before.roads[hex] !== after.roads[hex] ||
      before.rails[hex] !== after.rails[hex] ||
      before.improvements[hex] !== after.improvements[hex] ||
      !sameCity(before.cities[before.cityAt[hex]], after.cities[after.cityAt[hex]])
    ) {
      changed.push(hex)
    }
  }
  return changed
}

/**
 * Paints one world, and keeps a picture of it up to date.
 *
 * Painting the world takes a moment. So when something changes on it (a
 * road is wrecked, a city grows), only that part is painted again: the
 * hexes around the change are painted on a spare sheet, with a ring of
 * hexes around them so that what stands there (hills, trees, the edge of a
 * town) falls on the middle as it does in the whole picture. Then the
 * middle is copied into the picture. Every pattern in the art is fixed to
 * its place in the world, so the part comes out exactly as it would if the
 * whole world were painted again.
 */
export class MapPainter {
  private kit: Kit
  private readonly everything: Span
  /** The spare sheet. It is clear between paints. */
  private spare: Layers | null = null

  constructor(map: GameMap) {
    this.kit = kitFor(map)
    const { width, height } = this.kit
    const hexes = everyHex(map)
    this.everything = { hexes, inside: new Uint8Array(hexes.length).fill(1), top: 0, bottom: height, left: 0, right: width }
  }

  private sheet(pixels?: Uint32Array): Layers {
    const { width, height, map } = this.kit
    const size = width * height
    return {
      width,
      height,
      wrap: map.wrap,
      pixels: pixels ?? new Uint32Array(size),
      grounds: new Uint8Array(size),
      built: new Uint8Array(size),
    }
  }

  /** Paint the whole world as it stands. */
  paint(development: Development): MapPixels {
    const layers = this.sheet()
    paintSpan(this.kit, development, layers, this.everything, true)
    return { width: layers.width, height: layers.height, wraps: layers.wrap, pixels: layers.pixels }
  }

  /** The hexes within a number of steps of any of the given ones, in index order. */
  private around(seeds: readonly number[], steps: number): Int32Array {
    const { neighbors, map } = this.kit
    const seen = new Uint8Array(map.width * map.height)
    const all: number[] = []
    let edge: number[] = []
    for (const hex of seeds) {
      if (seen[hex] === 1) continue
      seen[hex] = 1
      all.push(hex)
      edge.push(hex)
    }
    for (let step = 0; step < steps; step++) {
      const next: number[] = []
      for (const hex of edge) {
        for (let d = 0; d < 6; d++) {
          const other = neighbors[hex * 6 + d]
          if (other < 0 || seen[other] === 1) continue
          seen[other] = 1
          all.push(other)
          next.push(other)
        }
      }
      edge = next
    }
    return Int32Array.from(all).sort()
  }

  /**
   * The rectangle of pixels around some hexes, with `room` more on every
   * side. Hexes on both sides of the seam of a world that wraps take the
   * full width.
   */
  private reach(hexes: Int32Array, room: number): PixelRect {
    const { map, width, height } = this.kit
    let top = height
    let bottom = 0
    let left = width
    let right = 0
    for (const hex of hexes) {
      const col = hex % map.width
      const row = (hex - col) / map.width
      const ox = hexOriginX(col, row)
      const oy = hexOriginY(row)
      top = Math.min(top, oy - room)
      bottom = Math.max(bottom, oy + HEX_H + room)
      left = Math.min(left, ox - room)
      right = Math.max(right, ox + HEX_W + room)
    }
    if (left < 0 || right > width) {
      left = 0
      right = width
    }
    return { top: Math.max(0, top), bottom: Math.min(height, bottom), left, right }
  }

  /**
   * Bring a picture painted for `before` up to date with `after`. Returns
   * the parts of the picture that were painted again: none if nothing that
   * shows has changed. If Settlers have changed the land itself since, give
   * the map as it is now: the same world with other land on some hexes.
   */
  repaint(picture: MapPixels, before: Development, after: Development, land: GameMap = this.kit.map): PixelRect[] {
    const was = this.kit.map
    if (land !== was) this.kit = { ...this.kit, map: land }
    const { kit } = this
    const { map, width, height } = kit
    const changed = changedHexes(before, after)
    if (changed !== null && land.terrain !== was.terrain) {
      const listed = new Set(changed)
      for (let hex = 0; hex < land.terrain.length; hex++) {
        if (land.terrain[hex] !== was.terrain[hex] && !listed.has(hex)) changed.push(hex)
      }
    }
    if (changed !== null && changed.length === 0) return []

    // Paint each cluster of changes with the hexes around it.
    const groups: number[][] = []
    let rest = changed ?? []
    while (rest.length > 0) {
      const first = rest[0]
      groups.push(rest.filter((hex) => gridDistance(map, first, hex) <= GROUP))
      rest = rest.filter((hex) => gridDistance(map, first, hex) > GROUP)
    }
    const spans = groups.map((group) => this.around(group, CARRY + RING))
    let work = 0
    for (const hexes of spans) work += hexes.length
    if (changed === null || work > (map.width * map.height) / 3) {
      // So much has changed that painting the whole world again is quicker.
      picture.pixels.fill(0)
      paintSpan(kit, after, this.sheet(picture.pixels), this.everything, true)
      return [{ top: 0, bottom: height, left: 0, right: width }]
    }

    const spare = (this.spare ??= this.sheet())
    const painted: PixelRect[] = []
    groups.forEach((group, k) => {
      const hexes = spans[k]
      const inside = new Uint8Array(map.width * map.height)
      for (const hex of hexes) inside[hex] = 1
      const span: Span = { hexes, inside, ...this.reach(hexes, SPILL) }
      paintSpan(kit, after, spare, span, false)

      const middle = this.around(group, CARRY)
      for (const hex of middle) {
        const col = hex % map.width
        const row = (hex - col) / map.width
        const ox = hexOriginX(col, row)
        const oy = hexOriginY(row)
        for (let y = 1; y < HEX_H - 1; y++) {
          const half = hexHalfWidth(y)
          const rowStart = (oy + y) * width
          for (let x = HALF_W - half; x < HALF_W + half; x++) {
            let gx = ox + x
            if (gx >= width) gx -= width
            picture.pixels[rowStart + gx] = spare.pixels[rowStart + gx]
          }
        }
      }
      painted.push(this.reach(middle, 0))

      // Leave the spare sheet clear for the next time.
      spare.pixels.fill(0, span.top * width, span.bottom * width)
      spare.grounds.fill(Ground.None, span.top * width, span.bottom * width)
      spare.built.fill(Built.None, span.top * width, span.bottom * width)
    })
    return painted
  }
}

/**
 * Paint the world. Given what has been built on it (see
 * src/engine/map/development.ts), its cities, roads and fields are painted too.
 */
export function composeMapPixels(map: GameMap, development: Development = emptyDevelopment(map)): MapPixels {
  return new MapPainter(map).paint(development)
}

/** The pixels of one hex cut out of the world picture (28 x 32, clear outside the hex). */
export function hexPixels(image: MapPixels, col: number, row: number): Uint32Array {
  const out = new Uint32Array(HEX_PIXELS)
  const ox = hexOriginX(col, row)
  const oy = hexOriginY(row)
  for (let y = 1; y < HEX_H - 1; y++) {
    const half = hexHalfWidth(y)
    for (let x = HALF_W - half; x < HALF_W + half; x++) {
      let gx = ox + x
      if (gx >= image.width) gx -= image.width
      out[y * HEX_W + x] = image.pixels[(oy + y) * image.width + gx]
    }
  }
  return out
}

/**
 * Shrink the world picture to a small one by averaging blocks of pixels.
 * Used for the minimap. Clear pixels count as the backdrop colour.
 */
export function shrinkPixels(image: MapPixels, outWidth: number, outHeight: number): Uint32Array {
  return shrinkRows(image, outWidth, outHeight, 0, outHeight)
}

/**
 * The rows of the small picture that rows `top` to `bottom - 1` of the
 * world picture fall in: the first of them, and the one after the last.
 */
export function shrunkRows(image: MapPixels, outHeight: number, top: number, bottom: number): [number, number] {
  return [
    Math.max(0, Math.floor((top * outHeight) / image.height)),
    Math.min(outHeight, Math.ceil((bottom * outHeight) / image.height)),
  ]
}

/** Rows `from` to `to - 1` of the small picture `shrinkPixels` makes, on their own. */
export function shrinkRows(image: MapPixels, outWidth: number, outHeight: number, from: number, to: number): Uint32Array {
  const out = new Uint32Array(outWidth * (to - from))
  const backR = (BACKDROP >> 16) & 0xff
  const backG = (BACKDROP >> 8) & 0xff
  const backB = BACKDROP & 0xff
  for (let oy = from; oy < to; oy++) {
    const y0 = Math.floor((oy * image.height) / outHeight)
    const y1 = Math.max(y0 + 1, Math.floor(((oy + 1) * image.height) / outHeight))
    for (let ox = 0; ox < outWidth; ox++) {
      const x0 = Math.floor((ox * image.width) / outWidth)
      const x1 = Math.max(x0 + 1, Math.floor(((ox + 1) * image.width) / outWidth))
      let r = 0
      let g = 0
      let b = 0
      for (let y = y0; y < y1; y++) {
        const rowStart = y * image.width
        for (let x = x0; x < x1; x++) {
          const p = image.pixels[rowStart + x]
          if (p === 0) {
            r += backR
            g += backG
            b += backB
          } else {
            r += p & 0xff
            g += (p >> 8) & 0xff
            b += (p >> 16) & 0xff
          }
        }
      }
      const count = (y1 - y0) * (x1 - x0)
      out[(oy - from) * outWidth + ox] =
        (0xff000000 |
          (Math.round(b / count) << 16) |
          (Math.round(g / count) << 8) |
          Math.round(r / count)) >>>
        0
    }
  }
  return out
}

/** Turn raw pixels into a canvas the browser can draw from. */
export function pixelsToCanvas(pixels: Uint32Array, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('This browser cannot draw to a canvas.')
  const bytes = new Uint8ClampedArray(pixels.buffer, pixels.byteOffset, pixels.byteLength)
  const data = context.createImageData(width, height)
  data.data.set(bytes)
  context.putImageData(data, 0, 0)
  return canvas
}

/** The painted world, ready to draw. */
export interface MapImage extends MapPixels {
  readonly canvas: HTMLCanvasElement
  /** Paints this world, and paints parts of it again as it changes. */
  readonly painter: MapPainter
  /** How many times the picture has been brought up to date. */
  readonly edition: number
  /** The parts painted again since the edition before. Null on a picture that is new altogether. */
  readonly fresh: readonly PixelRect[] | null
}

export function buildMapImage(map: GameMap, development: Development = emptyDevelopment(map)): MapImage {
  const painter = new MapPainter(map)
  const composed = painter.paint(development)
  const canvas = pixelsToCanvas(composed.pixels, composed.width, composed.height)
  return { ...composed, canvas, painter, edition: 0, fresh: null }
}

/**
 * Bring the picture of a world up to date: it was painted for `before`,
 * and the world now stands as `after`. Only the parts that changed are
 * painted again, on the same canvas. Returns the picture itself if nothing
 * that shows has changed, and otherwise the next edition of it. The old
 * edition must not be used after that: both draw from the same canvas.
 * `land` is the map as it is now, if Settlers have changed the land on it.
 */
export function repaintMapImage(image: MapImage, before: Development, after: Development, land?: GameMap): MapImage {
  const fresh = image.painter.repaint(image, before, after, land)
  if (fresh.length === 0) return image
  const context = image.canvas.getContext('2d')
  if (!context) throw new Error('This browser cannot draw to a canvas.')
  const { width, pixels } = image
  for (const rect of fresh) {
    // The rows of the picture that changed, as they lie in memory; only the columns that changed are drawn.
    const rows = rect.bottom - rect.top
    const bytes = new Uint8ClampedArray(pixels.buffer as ArrayBuffer, pixels.byteOffset + rect.top * width * 4, rows * width * 4)
    context.putImageData(new ImageData(bytes, width, rows), 0, rect.top, rect.left, 0, rect.right - rect.left, rows)
  }
  return { ...image, edition: image.edition + 1, fresh }
}
