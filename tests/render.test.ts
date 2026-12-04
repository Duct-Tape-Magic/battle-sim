import { describe, expect, it } from 'vitest'
import { CitySize } from '../src/data/cities.ts'
import { Improvement } from '../src/data/improvements.ts'
import { TERRAIN, Terrain } from '../src/data/terrain.ts'
import { Rng } from '../src/engine/core/rng.ts'
import { buildNeighborTable } from '../src/engine/hex/grid.ts'
import { canTakeRoad, changeLand, cityBar, possibleImprovements, wreckableAt } from '../src/engine/map/development.ts'
import type { Development, LandChange } from '../src/engine/map/development.ts'
import { developmentAt, planDevelopment } from '../src/engine/map/developmentPlan.ts'
import { generateMap, mapSettings } from '../src/engine/map/generator.ts'
import {
  FEATURE_H,
  FEATURE_PAD,
  FEATURE_W,
  FLOES,
  newFeatureBuffer,
  paintHills,
  paintMountain,
} from '../src/render/featureArt.ts'
import { landFocus } from '../src/render/focus.ts'
import {
  blendOf,
  Ground,
  GROUND_COUNT,
  groundTone,
  hexGrounds,
  isWaterGround,
  RAMP_SIZE,
} from '../src/render/groundArt.ts'
import {
  changedHexes,
  composeMapPixels,
  hexPixels,
  MapPainter,
  paintGround,
  shrinkPixels,
  shrinkRows,
  shrunkRows,
} from '../src/render/mapImage.ts'
import { hash2, SmoothField } from '../src/render/noise.ts'
import { FOAM_BRIGHT, FOAM_SOFT, RIVER, RIVER_GLINT, rgb, SHALLOWS } from '../src/render/palette.ts'
import {
  EDGE_ZONE_REACH,
  edgeBands,
  edgeZones,
  HEX_H,
  HEX_W,
  hexOriginX,
  hexOriginY,
  hexOutline,
  inHex,
  mapPixelHeight,
  mapPixelWidth,
  NEIGHBOR_PIXEL_OFFSET,
  pixelToIndex,
  ROW_STEP,
} from '../src/render/pixelHex.ts'
import {
  BRIDGE_DECK,
  BRIDGE_PLANK,
  BRIDGE_SIDE,
  BRIDGE_STONE,
  GIRDER,
  PIER,
  RAIL_BED,
  RAIL_STEEL,
  RAIL_TIE,
  RIVER_SHADE,
  ROAD,
  ROAD_RUT,
  RouteLines,
} from '../src/render/routeArt.ts'
import { buildingCount, fieldColor, HEDGE, HEDGE_LIGHT, SMOKE, SMOKE_THIN } from '../src/render/settlementArt.ts'
import { MIN_HEX_CSS, VIEW_HEXES, viewScale } from '../src/render/viewScale.ts'

const HEX_AREA = HEX_W * ROW_STEP // 672 pixels: one hex-worth of the map

describe('pixel hex shape', () => {
  it('covers exactly one hex-worth of pixels', () => {
    let count = 0
    for (let y = 0; y < HEX_H; y++) for (let x = 0; x < HEX_W; x++) if (inHex(x, y)) count++
    expect(count).toBe(HEX_AREA)
  })

  it('is the same left to right and top to bottom', () => {
    for (let y = 0; y < HEX_H; y++) {
      for (let x = 0; x < HEX_W; x++) {
        expect(inHex(HEX_W - 1 - x, y)).toBe(inHex(x, y))
        expect(inHex(x, HEX_H - 1 - y)).toBe(inHex(x, y))
      }
    }
  })

  it('locks together: every pixel of every hex maps back to that hex', () => {
    for (const wrap of [true, false]) {
      const grid = { width: 7, height: 6, wrap }
      const counts = new Array<number>(grid.width * grid.height).fill(0)
      for (let row = 0; row < grid.height; row++) {
        for (let col = 0; col < grid.width; col++) {
          const index = row * grid.width + col
          for (let y = 0; y < HEX_H; y++) {
            for (let x = 0; x < HEX_W; x++) {
              if (!inHex(x, y)) continue
              expect(pixelToIndex(grid, hexOriginX(col, row) + x, hexOriginY(row) + y)).toBe(index)
              counts[index]++
            }
          }
        }
      }
      for (const count of counts) expect(count).toBe(HEX_AREA)
    }
  })

  it('leaves no gaps between hexes', () => {
    const grid = { width: 7, height: 6, wrap: true }
    const seen = new Array<number>(grid.width * grid.height).fill(0)
    // Below the first row of points and above the last, every pixel is in some hex.
    for (let y = 8; y < grid.height * ROW_STEP; y++) {
      for (let x = 0; x < mapPixelWidth(grid); x++) {
        const index = pixelToIndex(grid, x, y)
        expect(index).toBeGreaterThanOrEqual(0)
        seen[index]++
      }
    }
    for (const count of seen) expect(count).toBeGreaterThan(HEX_AREA / 2)
  })

  it('reports pixels off the map', () => {
    const flat = { width: 7, height: 6, wrap: false }
    expect(pixelToIndex(flat, -1, 16)).toBe(-1)
    expect(pixelToIndex(flat, mapPixelWidth(flat), 16)).toBe(-1)
    expect(pixelToIndex(flat, 14, -1)).toBe(-1)
    expect(pixelToIndex(flat, 14, mapPixelHeight(flat))).toBe(-1)
    // The notch above the first row, between two hex points.
    expect(pixelToIndex(flat, 0, 1)).toBe(-1)

    const round = { width: 7, height: 6, wrap: true }
    expect(pixelToIndex(round, -1, 16)).toBe(6)
    expect(pixelToIndex(round, mapPixelWidth(round), 16)).toBe(0)
  })

  it('has edge bands that match on opposite sides', () => {
    const bands = edgeBands()
    for (let d = 0; d < 6; d++) {
      expect(bands[d][0].length).toBe(bands[(d + 3) % 6][0].length)
      expect(bands[d][0].length).toBeGreaterThan(0)
    }
    // East and west edges are straight: 18 rows, one pixel each.
    expect(bands[0][0].length / 2).toBe(18)
    // Slanted edges step two pixels across for each of their seven rows.
    expect(bands[1][0].length / 2).toBe(14)
  })

  it('has an outline made of the six edge bands', () => {
    const outline = new Set<number>()
    const ring = hexOutline()[0]
    for (let k = 0; k < ring.length; k += 2) outline.add(ring[k + 1] * HEX_W + ring[k])
    const fromBands = new Set<number>()
    for (const direction of edgeBands()) {
      const band = direction[0]
      for (let k = 0; k < band.length; k += 2) fromBands.add(band[k + 1] * HEX_W + band[k])
    }
    expect([...outline].sort((a, b) => a - b)).toEqual([...fromBands].sort((a, b) => a - b))
  })

  it('has edge zones that reach the same way in from every side', () => {
    const zones = edgeZones()
    const bands = edgeBands()
    for (let d = 0; d < 6; d++) {
      const zone = zones[d]
      expect(zone.pixels.length).toBe(2 * zone.depth.length)
      expect(zone.depth.length).toBe(zones[(d + 3) % 6].depth.length)
      const depthAt = new Map<number, number>()
      for (let k = 0; k < zone.depth.length; k++) {
        const x = zone.pixels[2 * k]
        const y = zone.pixels[2 * k + 1]
        expect(inHex(x, y)).toBe(true)
        expect(zone.depth[k]).toBeGreaterThanOrEqual(0.5)
        expect(zone.depth[k]).toBeLessThan(EDGE_ZONE_REACH)
        depthAt.set(y * HEX_W + x, zone.depth[k])
      }
      // The row of pixels that touches the neighbor is the shallowest part of the zone.
      const band = bands[d][0]
      for (let k = 0; k < band.length; k += 2) {
        expect(depthAt.get(band[k + 1] * HEX_W + band[k])).toBe(0.5)
      }
      // The middle of the hex is in no zone.
      expect(depthAt.has(16 * HEX_W + 14)).toBe(false)
    }
  })
})

describe('fixed view', () => {
  /** How many hexes fit on a canvas at a scale. */
  const hexesShown = (width: number, height: number, scale: number): number =>
    (width * height) / (scale * scale * HEX_AREA)

  it('shows about the same stretch of the world on any large screen', () => {
    const screens = [
      { width: 1512, height: 724, dpr: 2 }, // a laptop
      { width: 1280, height: 640, dpr: 1 },
      { width: 1920, height: 950, dpr: 1 },
      { width: 2560, height: 1300, dpr: 1 },
      { width: 2560, height: 1300, dpr: 2 },
      { width: 3840, height: 2000, dpr: 1 }, // a 4K monitor
    ]
    for (const screen of screens) {
      const width = screen.width * screen.dpr
      const height = screen.height * screen.dpr
      const scale = viewScale(width, height, screen.dpr)
      expect(Number.isInteger(scale)).toBe(true)
      const shown = hexesShown(width, height, scale)
      expect(shown).toBeGreaterThan(VIEW_HEXES * 0.66)
      expect(shown).toBeLessThan(VIEW_HEXES * 1.5)
      // No other whole scale would come closer to the target.
      for (const other of [scale - 1, scale + 1]) {
        if (other < 1) continue
        const miss = Math.abs(Math.log(shown / VIEW_HEXES))
        const otherMiss = Math.abs(Math.log(hexesShown(width, height, other) / VIEW_HEXES))
        expect(miss).toBeLessThanOrEqual(otherMiss)
      }
    }
  })

  it('draws the laptop view at four screen pixels to the art pixel', () => {
    expect(viewScale(3024, 1448, 2)).toBe(4)
  })

  it('keeps hexes big enough to tap on a phone, showing fewer of them instead', () => {
    for (const dpr of [1, 2, 3]) {
      const scale = viewScale(390 * dpr, 700 * dpr, dpr)
      expect((HEX_W * scale) / dpr).toBeGreaterThanOrEqual(MIN_HEX_CSS)
      expect(hexesShown(390 * dpr, 700 * dpr, scale)).toBeLessThan(VIEW_HEXES)
    }
  })

  it('never shows a wrapping world twice side by side', () => {
    const worldWidth = 84 * HEX_W
    expect(viewScale(6000, 200, 1)).toBe(2)
    const scale = viewScale(6000, 200, 1, worldWidth)
    expect(scale).toBe(3)
    expect(worldWidth * scale).toBeGreaterThanOrEqual(6000)
  })

  it('never goes below one screen pixel per art pixel', () => {
    expect(viewScale(40, 30, 0.5)).toBe(1)
  })
})

describe('art noise', () => {
  it('gives the same number for the same place every time', () => {
    expect(hash2(3, 7, 1)).toBe(hash2(3, 7, 1))
    expect(hash2(3, 7, 1)).not.toBe(hash2(7, 3, 1))
    expect(hash2(3, 7, 1)).not.toBe(hash2(3, 7, 2))
  })

  it('makes smooth fields that stay between -1 and 1', () => {
    const field = new SmoothField(200, 90, 7, 5, false)
    let biggestStep = 0
    let biggest = 0
    for (let y = 0; y < 90; y++) {
      for (let x = 0; x < 200; x++) {
        const v = field.at(x, y)
        biggest = Math.max(biggest, Math.abs(v))
        if (x > 0) biggestStep = Math.max(biggestStep, Math.abs(v - field.at(x - 1, y)))
      }
    }
    expect(biggest).toBeLessThanOrEqual(1)
    expect(biggest).toBeGreaterThan(0.5)
    // Smooth: neighboring pixels are close, far closer than two random numbers would be.
    expect(biggestStep).toBeLessThan(0.5)
    expect(biggestStep).toBeGreaterThan(0)
  })

  it('joins up across the seam of a wrapping picture', () => {
    const width = 196
    const field = new SmoothField(width, 60, 7, 9, true)
    for (let y = 0; y < 60; y += 5) {
      const across = Math.abs(field.at(width - 1, y) - field.at(0, y))
      const inside = Math.abs(field.at(1, y) - field.at(0, y))
      expect(across).toBeLessThan(0.5)
      expect(across).toBeLessThan(inside + 0.25)
    }
  })

  it('adds a whole field at once the same as pixel by pixel', () => {
    const width = 61
    const height = 37
    for (const wrap of [true, false]) {
      const field = new SmoothField(width, height, 6, 3, wrap, 4)
      const sum = new Float32Array(width * height)
      field.addTo(sum, width, height, 0.5)
      let worst = 0
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          worst = Math.max(worst, Math.abs(sum[y * width + x] - 0.5 * field.at(x, y)))
        }
      }
      expect(worst).toBeLessThan(1e-5)
    }
  })
})

describe('ground', () => {
  const map = generateMap(mapSettings('battle-sim', 'small'))
  const hexGround = hexGrounds(map)

  it('gives every hex a ground of the right element', () => {
    for (let i = 0; i < hexGround.length; i++) {
      expect(hexGround[i]).toBeGreaterThan(Ground.None)
      expect(hexGround[i]).toBeLessThan(GROUND_COUNT)
      expect(isWaterGround(hexGround[i])).toBe(TERRAIN[map.terrain[i]].water)
    }
  })

  it('stands hills and mountains on the ground of the country around them', () => {
    let seen = 0
    for (let i = 0; i < hexGround.length; i++) {
      const terrain = map.terrain[i]
      if (terrain !== Terrain.Hills && terrain !== Terrain.Mountain) continue
      seen++
      expect([Ground.Lush, Ground.Plain, Ground.Dry, Ground.Sand, Ground.Tundra, Ground.Snow]).toContain(
        hexGround[i],
      )
      // Only mountains go fully white.
      if (terrain === Terrain.Hills) expect(hexGround[i]).not.toBe(Ground.Snow)
    }
    expect(seen).toBeGreaterThan(0)
  })

  it('has colours for every ground that run from dark to light', () => {
    const brightness = (color: number): number =>
      0.299 * (color & 0xff) + 0.587 * ((color >> 8) & 0xff) + 0.114 * ((color >> 16) & 0xff)
    for (let ground = 1; ground < GROUND_COUNT; ground++) {
      for (let tone = 0; tone < RAMP_SIZE; tone++) {
        expect(groundTone(ground, tone) >>> 24).toBe(0xff)
        if (tone > 0) {
          expect(brightness(groundTone(ground, tone))).toBeGreaterThanOrEqual(
            brightness(groundTone(ground, tone - 1)),
          )
        }
      }
    }
  })

  it('mixes two grounds the same way whichever side asks, and only a little', () => {
    for (let a = 1; a < GROUND_COUNT; a++) {
      for (let b = 1; b < GROUND_COUNT; b++) {
        if (a === b) continue
        const blend = blendOf(a, b)
        expect(blendOf(b, a)).toBe(blend)
        expect(blend.reach).toBeGreaterThan(0)
        // A ground never runs further into its neighbor than the edge zones reach.
        expect(blend.reach + blend.dither).toBeLessThan(EDGE_ZONE_REACH)
        // A coastline keeps close to the hex edge so it is clear what is land and what is sea.
        if (isWaterGround(a) !== isWaterGround(b)) expect(blend.reach + blend.dither).toBeLessThan(2.5)
      }
    }
  })
})

describe('ground painting', () => {
  const map = generateMap(mapSettings('battle-sim', 'small'))
  const hexGround = hexGrounds(map)
  const neighbors = buildNeighborTable(map)
  const painted = paintGround(map)

  it('covers every hex and nothing else', () => {
    expect(painted.width).toBe(mapPixelWidth(map))
    expect(painted.height).toBe(mapPixelHeight(map))
    // Counted, not checked one by one: there are over a million pixels.
    let wrong = 0
    for (let y = 0; y < painted.height; y++) {
      for (let x = 0; x < painted.width; x++) {
        const inside = pixelToIndex(map, x, y) >= 0
        if ((painted.grounds[y * painted.width + x] !== Ground.None) !== inside) wrong++
      }
    }
    expect(wrong).toBe(0)
  })

  it('shows each pixel its own hex or a neighbor, never anything else', () => {
    let strangers = 0
    for (let y = 0; y < painted.height; y++) {
      for (let x = 0; x < painted.width; x++) {
        const index = pixelToIndex(map, x, y)
        if (index < 0) continue
        const ground = painted.grounds[y * painted.width + x]
        if (ground === hexGround[index]) continue
        let fromNeighbor = false
        for (let d = 0; d < 6; d++) {
          const j = neighbors[index * 6 + d]
          if (j >= 0 && hexGround[j] === ground) fromNeighbor = true
        }
        if (!fromNeighbor) strangers++
      }
    }
    expect(strangers).toBe(0)
  })

  it('blends only a little: every hex keeps its middle and most of its area', () => {
    // The heart of a hex: every pixel further from all six edges than any ground can reach.
    let furthest = 0
    for (let a = 1; a < GROUND_COUNT; a++) {
      for (let b = 1; b < GROUND_COUNT; b++) {
        if (a !== b) furthest = Math.max(furthest, blendOf(a, b).reach + blendOf(a, b).dither)
      }
    }
    const heart = new Uint8Array(HEX_H * HEX_W)
    for (let y = 0; y < HEX_H; y++) for (let x = 0; x < HEX_W; x++) heart[y * HEX_W + x] = inHex(x, y) ? 1 : 0
    for (const zone of edgeZones()) {
      for (let k = 0; k < zone.depth.length; k++) {
        if (zone.depth[k] < furthest) heart[zone.pixels[2 * k + 1] * HEX_W + zone.pixels[2 * k]] = 0
      }
    }
    let heartSize = 0
    for (const flag of heart) heartSize += flag
    expect(heartSize).toBeGreaterThan(HEX_AREA * 0.12)

    let blendedPixels = 0
    let borderHexes = 0
    let lostHearts = 0
    let fewestOwn = HEX_AREA
    let blendedInside = 0
    for (let i = 0; i < hexGround.length; i++) {
      const col = i % map.width
      const row = (i - col) / map.width
      const ox = hexOriginX(col, row)
      const oy = hexOriginY(row)
      let own = 0
      for (let y = 0; y < HEX_H; y++) {
        for (let x = 0; x < HEX_W; x++) {
          if (!inHex(x, y)) continue
          const gx = (ox + x) % painted.width
          if (painted.grounds[(oy + y) * painted.width + gx] === hexGround[i]) own++
        }
      }
      // The heart of the hex is always its own ground.
      for (let y = 0; y < HEX_H; y++) {
        for (let x = 0; x < HEX_W; x++) {
          if (heart[y * HEX_W + x] === 0) continue
          const gx = (ox + x) % painted.width
          if (painted.grounds[(oy + y) * painted.width + gx] !== hexGround[i]) lostHearts++
        }
      }
      fewestOwn = Math.min(fewestOwn, own)
      let differs = false
      for (let d = 0; d < 6; d++) {
        const j = neighbors[i * 6 + d]
        if (j >= 0 && hexGround[j] !== hexGround[i]) differs = true
      }
      if (differs) borderHexes++
      else blendedInside += HEX_AREA - own
      blendedPixels += HEX_AREA - own
    }
    expect(lostHearts).toBe(0)
    expect(fewestOwn).toBeGreaterThan(HEX_AREA * 0.6)
    // A hex with the same ground on every side is left exactly as it is.
    expect(blendedInside).toBe(0)
    // But the borders are not ruled lines either: grounds do run into each other.
    expect(borderHexes).toBeGreaterThan(0)
    expect(blendedPixels).toBeGreaterThan(borderHexes * 8)
  })

  it('keeps the coast where the hexes say it is, give or take a pixel or two', () => {
    const zones = edgeZones()
    const deep = new Uint8Array(HEX_H * HEX_W)
    // Mark the pixels more than 2.5 from every edge.
    for (let y = 0; y < HEX_H; y++) for (let x = 0; x < HEX_W; x++) deep[y * HEX_W + x] = inHex(x, y) ? 1 : 0
    for (const zone of zones) {
      for (let k = 0; k < zone.depth.length; k++) {
        if (zone.depth[k] < 2.5) deep[zone.pixels[2 * k + 1] * HEX_W + zone.pixels[2 * k]] = 0
      }
    }
    let strayed = 0
    for (let i = 0; i < hexGround.length; i++) {
      const col = i % map.width
      const row = (i - col) / map.width
      const ox = hexOriginX(col, row)
      const oy = hexOriginY(row)
      const water = isWaterGround(hexGround[i])
      for (let y = 0; y < HEX_H; y++) {
        for (let x = 0; x < HEX_W; x++) {
          if (deep[y * HEX_W + x] === 0) continue
          const gx = (ox + x) % painted.width
          if (isWaterGround(painted.grounds[(oy + y) * painted.width + gx]) !== water) strayed++
        }
      }
    }
    expect(strayed).toBe(0)
  })

  it('is the same every time', () => {
    expect(paintGround(generateMap(mapSettings('battle-sim', 'small'))).grounds).toEqual(painted.grounds)
  })
})

describe('hills and mountains', () => {
  const flat = (): number => 0
  const paint = (kind: 'hills' | 'mountain', seed: string, ground: number): Uint32Array => {
    const buffer = newFeatureBuffer()
    if (kind === 'hills') paintHills(buffer, new Rng(seed), ground, flat)
    else paintMountain(buffer, new Rng(seed), ground, flat)
    return buffer
  }
  /** The first and last painted rows of a picture, in the hex's own coordinates. */
  const rowsPainted = (buffer: Uint32Array): { top: number; bottom: number; count: number } => {
    let top = FEATURE_H
    let bottom = -1
    let count = 0
    for (let y = 0; y < FEATURE_H; y++) {
      for (let x = 0; x < FEATURE_W; x++) {
        if (buffer[y * FEATURE_W + x] === 0) continue
        count++
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
      }
    }
    return { top: top - FEATURE_PAD, bottom: bottom - FEATURE_PAD, count }
  }

  it('are drawn the same way for the same hex and differently for another', () => {
    for (const kind of ['hills', 'mountain'] as const) {
      expect(paint(kind, 'a/1', Ground.Plain)).toEqual(paint(kind, 'a/1', Ground.Plain))
      expect(paint(kind, 'a/1', Ground.Plain)).not.toEqual(paint(kind, 'a/2', Ground.Plain))
    }
  })

  it('stand taller as mountains than as hills', () => {
    for (let k = 0; k < 20; k++) {
      const hills = rowsPainted(paint('hills', `h/${k}`, Ground.Plain))
      const mountain = rowsPainted(paint('mountain', `m/${k}`, Ground.Plain))
      expect(hills.count).toBeGreaterThan(40)
      expect(mountain.count).toBeGreaterThan(hills.count)
      expect(mountain.top).toBeLessThan(hills.top)
      expect(mountain.top).toBeLessThanOrEqual(4)
    }
  })

  it('shade hills in the colours of the ground they stand on', () => {
    for (const ground of [Ground.Lush, Ground.Plain, Ground.Dry, Ground.Sand, Ground.Tundra]) {
      const tones = new Set<number>()
      for (let tone = 0; tone < RAMP_SIZE; tone++) tones.add(groundTone(ground, tone))
      const buffer = paint('hills', 'shade', ground)
      let inTone = 0
      let painted = 0
      for (const pixel of buffer) {
        if (pixel === 0) continue
        painted++
        if (tones.has(pixel)) inTone++
      }
      // All but the odd rock or bush on the slopes.
      expect(inTone).toBeGreaterThan(painted * 0.85)
    }
  })

  it('let the land climb the foot of a mountain, so it does not stand on a ruled line', () => {
    for (let k = 0; k < 20; k++) {
      const buffer = paint('mountain', `foot/${k}`, Ground.Plain)
      const tones = new Set<number>()
      for (let tone = 0; tone < RAMP_SIZE; tone++) tones.add(groundTone(Ground.Plain, tone))
      // High up it is rock and snow; low down it is mostly the colours of the land.
      let highLand = 0
      let highAll = 0
      let lowLand = 0
      let lowAll = 0
      for (let y = 0; y < FEATURE_H; y++) {
        for (let x = 0; x < FEATURE_W; x++) {
          const pixel = buffer[y * FEATURE_W + x]
          if (pixel === 0) continue
          const hexY = y - FEATURE_PAD
          if (hexY < 12) {
            highAll++
            if (tones.has(pixel)) highLand++
          } else if (hexY >= 24) {
            lowAll++
            if (tones.has(pixel)) lowLand++
          }
        }
      }
      expect(highAll).toBeGreaterThan(0)
      expect(highLand).toBeLessThan(highAll * 0.2)
      expect(lowAll).toBeGreaterThan(0)
      expect(lowLand).toBeGreaterThan(lowAll * 0.6)
    }
  })
})

describe('first view of a world', () => {
  it('opens on open land with plenty more land around it', () => {
    for (const seed of ['battle-sim', 'alpha', 'bravo']) {
      const map = generateMap(mapSettings(seed))
      const focus = landFocus(map)
      expect(TERRAIN[map.terrain[focus]].water).toBe(false)
      expect(map.terrain[focus]).not.toBe(Terrain.Snow)
      const neighbors = buildNeighborTable(map)
      let landAround = 0
      for (let d = 0; d < 6; d++) {
        const j = neighbors[focus * 6 + d]
        if (j >= 0 && !TERRAIN[map.terrain[j]].water) landAround++
      }
      expect(landAround).toBeGreaterThanOrEqual(5)
      expect(landFocus(map)).toBe(focus)
    }
  })
})

/** Every colour the open water is painted in: its tones, foam, river mouths and drifting ice. */
function seaColors(): Set<number> {
  const allowed = new Set([
    rgb(FOAM_BRIGHT),
    rgb(FOAM_SOFT),
    rgb(SHALLOWS),
    rgb(RIVER),
    rgb(RIVER_GLINT),
    rgb(RIVER_SHADE),
  ])
  for (const ground of [Ground.Ocean, Ground.Coast]) {
    for (let tone = 0; tone < RAMP_SIZE; tone++) allowed.add(groundTone(ground, tone))
  }
  for (const floe of FLOES) for (const pixel of floe.pixels) if (pixel !== 0) allowed.add(pixel)
  return allowed
}

describe('world picture', () => {
  const map = generateMap(mapSettings('battle-sim', 'small'))
  const image = composeMapPixels(map)

  it('is the size of the map and wraps like it', () => {
    expect(image.width).toBe(map.width * HEX_W)
    expect(image.height).toBe((map.height - 1) * ROW_STEP + HEX_H)
    expect(image.wraps).toBe(true)
  })

  it('paints every hex completely and leaves only the notches at top and bottom clear', () => {
    let clear = 0
    for (const pixel of image.pixels) if (pixel === 0) clear++
    // Total area minus one hex-worth per hex leaves the notches: 8 rows the width of the map.
    expect(clear).toBe(image.width * image.height - map.width * map.height * HEX_AREA)
    expect(clear).toBe(image.width * 8)

    for (const [col, row] of [
      [0, 0],
      [map.width - 1, 1], // an odd-row hex that straddles the seam
      [5, map.height - 1],
    ]) {
      const cut = hexPixels(image, col, row)
      for (let y = 0; y < HEX_H; y++) {
        for (let x = 0; x < HEX_W; x++) {
          expect(cut[y * HEX_W + x] !== 0).toBe(inHex(x, y))
        }
      }
    }
  })

  it('runs a river along every river side, through the middle of it', () => {
    const river = new Set([rgb(RIVER), rgb(RIVER_GLINT), rgb(RIVER_SHADE)])
    let sides = 0
    let dry = 0
    for (let i = 0; i < map.rivers.length; i++) {
      const col = i % map.width
      const row = (i - col) / map.width
      for (let d = 0; d < 3; d++) {
        if ((map.rivers[i] & (1 << d)) === 0) continue
        sides++
        // The middle of the side, give or take the river's wandering.
        const midX = hexOriginX(col, row) + HEX_W / 2 + NEIGHBOR_PIXEL_OFFSET[d][0] / 2
        const midY = hexOriginY(row) + HEX_H / 2 + NEIGHBOR_PIXEL_OFFSET[d][1] / 2
        let found = false
        for (let y = Math.floor(midY) - 3; y <= midY + 3 && !found; y++) {
          for (let x = Math.floor(midX) - 3; x <= midX + 3 && !found; x++) {
            const wrapped = ((x % image.width) + image.width) % image.width
            if (y >= 0 && y < image.height && river.has(image.pixels[y * image.width + wrapped])) found = true
          }
        }
        if (!found) dry++
      }
    }
    expect(sides).toBeGreaterThan(40)
    expect(dry).toBe(0)
  })

  it('draws rivers as streams, not as bands along the hex sides', () => {
    // A stream is a few pixels wide. The old look filled the whole band between two hexes.
    const river = new Set([rgb(RIVER), rgb(RIVER_GLINT), rgb(RIVER_SHADE)])
    let riverPixels = 0
    for (const pixel of image.pixels) if (river.has(pixel)) riverPixels++
    let sides = 0
    for (let i = 0; i < map.rivers.length; i++) {
      for (let d = 0; d < 3; d++) if ((map.rivers[i] & (1 << d)) !== 0) sides++
    }
    // A side is 16 pixels long: a stream one to four pixels wide covers 16 to 64 of them.
    expect(riverPixels / sides).toBeGreaterThan(14)
    expect(riverPixels / sides).toBeLessThan(70)
  })

  it('is the same picture every time', () => {
    const again = composeMapPixels(generateMap(mapSettings('battle-sim', 'small')))
    expect(again.pixels).toEqual(image.pixels)
  })

  it('keeps land things off the water: the sea is only ever sea colours', () => {
    const allowed = seaColors()
    const { grounds } = paintGround(map)
    let water = 0
    let foreign = 0
    for (let g = 0; g < grounds.length; g++) {
      if (!isWaterGround(grounds[g])) continue
      water++
      if (!allowed.has(image.pixels[g])) foreign++
    }
    expect(water).toBeGreaterThan(0)
    expect(foreign).toBe(0)
  })

  it('gives the land more than flat colour: grass is textured', () => {
    const hexGround = hexGrounds(map)
    let checked = 0
    for (let i = 0; i < hexGround.length && checked < 12; i++) {
      if (map.terrain[i] !== Terrain.Grassland) continue
      const col = i % map.width
      const cut = hexPixels(image, col, (i - col) / map.width)
      const colors = new Set<number>()
      for (const pixel of cut) if (pixel !== 0) colors.add(pixel)
      expect(colors.size).toBeGreaterThanOrEqual(4)
      checked++
    }
    expect(checked).toBeGreaterThan(0)
  })

  it('shrinks to a minimap with no clear pixels', () => {
    const small = shrinkPixels(image, 120, 74)
    expect(small.length).toBe(120 * 74)
    for (const pixel of small) expect(pixel >>> 24).toBe(0xff)
  })
})

describe('settled world picture', () => {
  const map = generateMap(mapSettings('battle-sim', 'small'))
  const neighbors = buildNeighborTable(map)
  const plan = planDevelopment(map)
  const settled = developmentAt(plan, 1925)
  const bare = composeMapPixels(map)
  const image = composeMapPixels(map, settled)
  const lines = new RouteLines(map, settled, neighbors)
  const n = map.width * map.height

  const colors = (...list: number[]): Set<number> => new Set(list.map((color) => rgb(color)))
  const BRIDGE = [BRIDGE_DECK, BRIDGE_PLANK, BRIDGE_SIDE, BRIDGE_STONE, GIRDER]
  const ROAD_COLORS = colors(ROAD, ROAD_RUT, ...BRIDGE)
  const RAIL_COLORS = colors(RAIL_BED, RAIL_TIE, RAIL_STEEL, ...BRIDGE)

  /** Is any pixel within a few pixels of a spot one of these colours? */
  const near = (cx: number, cy: number, reach: number, wanted: Set<number>): boolean => {
    for (let y = Math.floor(cy) - reach; y <= Math.floor(cy) + reach; y++) {
      if (y < 0 || y >= image.height) continue
      for (let x = Math.floor(cx) - reach; x <= Math.floor(cx) + reach; x++) {
        const wrapped = ((x % image.width) + image.width) % image.width
        if (wanted.has(image.pixels[y * image.width + wrapped])) return true
      }
    }
    return false
  }

  /** How many pixels of a hex the settled picture paints differently from the bare one. */
  const changed = (picture: typeof image, hex: number): number => {
    const col = hex % map.width
    const row = (hex - col) / map.width
    const before = hexPixels(bare, col, row)
    const after = hexPixels(picture, col, row)
    let count = 0
    for (let k = 0; k < before.length; k++) if (before[k] !== after[k]) count++
    return count
  }

  it('is the same picture every time', () => {
    const again = generateMap(mapSettings('battle-sim', 'small'))
    const repeat = composeMapPixels(again, developmentAt(planDevelopment(again), 1925))
    expect(repeat.pixels).toEqual(image.pixels)
  })

  it('paints inside the same outline as the bare world, with nothing left clear', () => {
    expect(image.width).toBe(bare.width)
    expect(image.height).toBe(bare.height)
    let wrong = 0
    for (let g = 0; g < image.pixels.length; g++) {
      if ((image.pixels[g] === 0) !== (bare.pixels[g] === 0)) wrong++
      else if (image.pixels[g] !== 0 && image.pixels[g] >>> 24 !== 0xff) wrong++
    }
    expect(wrong).toBe(0)
  })

  it('agrees from both sides about where a route crosses a hex side', () => {
    let wrong = 0
    for (let hex = 0; hex < n; hex++) {
      for (let d = 0; d < 6; d++) {
        const j = neighbors[hex * 6 + d]
        if (j < 0) continue
        const back = (d + 3) % 6
        // Across the seam the same spot is a whole picture-width away.
        const dx = Math.abs(lines.crossingX(hex, d) - lines.crossingX(j, back))
        const dy = Math.abs(lines.crossingY(hex, d) - lines.crossingY(j, back))
        if ((dx > 1e-9 && Math.abs(dx - image.width) > 1e-9) || dy > 1e-9) wrong++
        // And the crossing really is on the side between the two: within half a side of its middle.
        const offX = lines.crossingX(hex, d) - lines.centerX(hex) - NEIGHBOR_PIXEL_OFFSET[d][0] / 2
        const offY = lines.crossingY(hex, d) - lines.centerY(hex) - NEIGHBOR_PIXEL_OFFSET[d][1] / 2
        if (offX * offX + offY * offY > 4 * 4) wrong++
      }
    }
    expect(wrong).toBe(0)
  })

  it('draws a road or a railroad through every crossing', () => {
    let roads = 0
    let rails = 0
    let missing = 0
    for (let hex = 0; hex < n; hex++) {
      for (let d = 0; d < 3; d++) {
        const bit = 1 << d
        if ((settled.roads[hex] & bit) === 0) continue
        // In town the streets take over, so look out in the country.
        if (settled.cityAt[hex] >= 0 || settled.cityAt[neighbors[hex * 6 + d]] >= 0) continue
        const rail = (settled.rails[hex] & bit) !== 0
        if (rail) rails++
        else roads++
        if (!near(lines.crossingX(hex, d), lines.crossingY(hex, d), 2, rail ? RAIL_COLORS : ROAD_COLORS)) missing++
      }
    }
    expect(roads).toBeGreaterThan(10)
    expect(rails).toBeGreaterThan(10)
    expect(missing).toBe(0)
  })

  it('bridges every river a route crosses', () => {
    const footings = colors(BRIDGE_STONE)
    const spans = colors(BRIDGE_SIDE, GIRDER)
    let bridges = 0
    let missing = 0
    for (let hex = 0; hex < n; hex++) {
      for (let d = 0; d < 3; d++) {
        const bit = 1 << d
        if ((settled.roads[hex] & bit) === 0 || (map.rivers[hex] & bit) === 0) continue
        bridges++
        const x = lines.crossingX(hex, d)
        const y = lines.crossingY(hex, d)
        if (!near(x, y, 2, spans) || !near(x, y, 7, footings)) missing++
      }
    }
    expect(bridges).toBeGreaterThan(3)
    expect(missing).toBe(0)
  })

  it('lays out farmland as hedged fields', () => {
    const before = hexGrounds(map)
    const after = hexGrounds(map, settled)
    const hedge = rgb(HEDGE)
    let farms = 0
    let wrong = 0
    for (let hex = 0; hex < n; hex++) {
      if (settled.improvements[hex] !== Improvement.Farmland) {
        if (after[hex] !== before[hex]) wrong++
        continue
      }
      farms++
      if (after[hex] !== Ground.Fields) wrong++
      const col = hex % map.width
      const cut = hexPixels(image, col, (hex - col) / map.width)
      let hedges = 0
      for (const pixel of cut) if (pixel === hedge) hedges++
      if (hedges < 20) wrong++
    }
    expect(farms).toBeGreaterThan(20)
    expect(wrong).toBe(0)
  })

  it('cuts the fields into parcels of a few crops, hedged off from each other', () => {
    const hedges = colors(HEDGE, HEDGE_LIGHT)
    const seen = new Set<number>()
    let hedged = 0
    const width = 240
    const height = 120
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const color = fieldColor(x, y, image.width)
        expect(color >>> 24).toBe(0xff)
        seen.add(color)
        if (hedges.has(color)) hedged++
      }
    }
    // Parcels are about ten pixels by seven, so hedges take roughly a quarter of the ground.
    expect(hedged / (width * height)).toBeGreaterThan(0.12)
    expect(hedged / (width * height)).toBeLessThan(0.4)
    expect(seen.size).toBeGreaterThanOrEqual(8)
    expect(seen.size).toBeLessThanOrEqual(30)
    expect(fieldColor(17, 23, image.width)).toBe(fieldColor(17, 23, image.width))
  })

  it('shows every city, mine, lumber camp and fort', () => {
    const least = [0, 0, 12, 30, 40]
    const seen = [0, 0, 0, 0, 0]
    let hidden = 0
    for (let hex = 0; hex < n; hex++) {
      const kind = settled.improvements[hex]
      if (kind === Improvement.None || kind === Improvement.Farmland) continue
      seen[kind]++
      if (changed(image, hex) < least[kind]) hidden++
    }
    expect(seen[Improvement.Mine]).toBeGreaterThan(3)
    expect(seen[Improvement.LumberCamp]).toBeGreaterThan(3)
    expect(seen[Improvement.Fort]).toBeGreaterThan(1)
    for (const city of settled.cities) if (changed(image, city.hex) < 90) hidden++
    expect(hidden).toBe(0)
  })

  it('grows its cities: more buildings for more people', () => {
    expect(buildingCount(0)).toBe(4)
    expect(buildingCount(100000)).toBe(24)
    for (let people = 1; people < 400; people++) {
      expect(buildingCount(people)).toBeGreaterThanOrEqual(buildingCount(people - 1))
    }
    const early = composeMapPixels(map, developmentAt(plan, 1800))
    let before = 0
    let after = 0
    for (const city of settled.cities) {
      before += changed(early, city.hex)
      after += changed(image, city.hex)
    }
    expect(after).toBeGreaterThan(before * 1.2)
  })

  it('builds on the sea only at a harbor', () => {
    const sea = seaColors()
    const pier = colors(PIER)
    // A bridge may reach a pixel past the bank, and chimney smoke drifts where it likes.
    const bridge = new Set([...colors(...BRIDGE), SMOKE, SMOKE_THIN])
    // The shore can shift by a pixel where a field meets it, so ask this picture where its water is.
    const { grounds } = paintGround(map, settled)
    let piers = 0
    let boats = 0
    let foreign = 0
    for (let g = 0; g < grounds.length; g++) {
      const pixel = image.pixels[g]
      if (!isWaterGround(grounds[g]) || sea.has(pixel) || bridge.has(pixel)) continue
      if (pier.has(pixel)) piers++
      // Anything else on the water is a boat or a pier's posts, right beside a pier.
      else if (near(g % image.width, Math.floor(g / image.width), 9, pier)) boats++
      else foreign++
    }
    expect(settled.cities.some((city) => city.port)).toBe(true)
    expect(piers).toBeGreaterThan(0)
    expect(boats).toBeGreaterThan(0)
    expect(foreign).toBe(0)
  })
})

describe('a picture brought up to date', () => {
  const map = generateMap(mapSettings('battle-sim', 'small'))
  const neighbors = buildNeighborTable(map)
  const n = map.width * map.height
  const start = developmentAt(planDevelopment(map), 1800)
  const painter = new MapPainter(map)
  const picture = painter.paint(start)

  /** The first hex, from a place on, where a change can be made. */
  const find = (from: number, fits: (hex: number) => boolean): number => {
    for (let k = 0; k < n; k++) if (fits((from + k) % n)) return (from + k) % n
    throw new Error('This world has no such hex.')
  }
  const change = (land: Development, one: LandChange): Development => changeLand(map, land, neighbors, one)
  /** The world with a city at another size. */
  const grown = (land: Development, id: number, citizens: number): Development => ({
    ...land,
    cities: land.cities.map((city) =>
      city.id === id ? { ...city, population: citizens * 5, size: CitySize.GreatCity as typeof city.size } : city,
    ),
  })
  /** How many pixels of two pictures differ, and whether all of them lie in the given parts. */
  const compare = (
    a: Uint32Array,
    b: Uint32Array,
    parts: readonly { top: number; bottom: number; left: number; right: number }[],
  ): { differ: number; outside: number } => {
    let differ = 0
    let outside = 0
    for (let g = 0; g < a.length; g++) {
      if (a[g] === b[g]) continue
      differ++
      const x = g % picture.width
      const y = (g - x) / picture.width
      if (!parts.some((part) => y >= part.top && y < part.bottom && x >= part.left && x < part.right)) outside++
    }
    return { differ, outside }
  }

  it('adds up the tone of one pixel exactly as it does for the whole world', () => {
    const field = new SmoothField(180, 70, 11, 12, true)
    const fine = new SmoothField(180, 70, 4.4, 13, true)
    const whole = new Float32Array(180 * 70)
    field.addTo(whole, 180, 70, 0.58)
    fine.addTo(whole, 180, 70, 0.45)
    let wrong = 0
    for (let y = 0; y < 70; y++) {
      for (let x = 0; x < 180; x++) {
        const alone = Math.fround(Math.fround(field.part(x, y, 0.58)) + fine.part(x, y, 0.45))
        if (alone !== whole[y * 180 + x]) wrong++
      }
    }
    expect(wrong).toBe(0)
  })

  it('finds the hexes where the world has changed', () => {
    expect(changedHexes(start, start)).toEqual([])
    const road = find(0, (hex) => wreckableAt(start, hex) === 'road')
    const wrecked = change(start, { kind: 'wreck', hex: road })
    // A wrecked road is gone from its hex and from the links of the hexes beside it.
    const found = changedHexes(start, wrecked) ?? []
    expect(found).toContain(road)
    expect(found.length).toBeGreaterThan(1)
    expect(found.length).toBeLessThanOrEqual(7)
    // A city's name is not in the picture; its size is.
    const renamed = { ...start, cities: start.cities.map((city) => ({ ...city, name: `${city.name}!` })) }
    expect(changedHexes(start, renamed)).toEqual([])
    expect(changedHexes(start, grown(start, 0, 20))).toEqual([start.cities[0].hex])
    // Another year is another picture altogether.
    expect(changedHexes(start, { ...start, year: 1900 })).toBeNull()
  })

  it('paints nothing again when nothing that shows has changed', () => {
    const before = picture.pixels.slice()
    expect(painter.repaint(picture, start, { ...start })).toEqual([])
    expect(picture.pixels).toEqual(before)
  })

  it('paints only around a change, and ends with the picture a fresh paint gives', () => {
    // A wrecked road, new farmland, a city grown great.
    let land = change(start, { kind: 'wreck', hex: find(0, (hex) => wreckableAt(start, hex) === 'road') })
    const farm = find(Math.floor(n / 3), (hex) => possibleImprovements(map, land, neighbors, hex).includes(Improvement.Farmland))
    land = change(land, { kind: 'improve', hex: farm, improvement: Improvement.Farmland })
    land = grown(land, land.cities.length - 1, 20)
    const before = picture.pixels.slice()
    const parts = painter.repaint(picture, start, land)
    expect(parts.length).toBeGreaterThan(0)
    let area = 0
    for (const part of parts) area += (part.bottom - part.top) * (part.right - part.left)
    expect(area).toBeLessThan(picture.pixels.length / 4)
    // Something changed, and only inside the parts it says it painted.
    const moved = compare(before, picture.pixels, parts)
    expect(moved.differ).toBeGreaterThan(0)
    expect(moved.outside).toBe(0)
    expect(compare(picture.pixels, composeMapPixels(map, land).pixels, []).differ).toBe(0)

    // Then a new road, a new city, and a second city grown: the picture keeps up.
    let later = change(land, { kind: 'road', hex: find(Math.floor(n / 2), (hex) => canTakeRoad(map, land, neighbors, hex)) })
    later = change(later, { kind: 'city', hex: find(Math.floor(n / 5), (hex) => cityBar(map, later, hex) === ''), name: 'Newtown' })
    later = grown(later, 0, 14)
    expect(later.cities.length).toBe(land.cities.length + 1)
    painter.repaint(picture, land, later)
    expect(compare(picture.pixels, composeMapPixels(map, later).pixels, []).differ).toBe(0)

    // A change everywhere paints the whole world again.
    const year = { ...later, year: 1900 }
    expect(painter.repaint(picture, later, year)).toEqual([{ top: 0, bottom: picture.height, left: 0, right: picture.width }])
  })

  it('shrinks a few rows of the picture as it shrinks the whole of it', () => {
    const whole = shrinkPixels(picture, 120, 70)
    const [from, to] = shrunkRows(picture, 70, 200, 330)
    expect(from).toBeLessThan(to)
    // Every row of the big picture from 200 to 329 falls in those small rows.
    expect(Math.floor((from * picture.height) / 70)).toBeLessThanOrEqual(200)
    expect(Math.floor((to * picture.height) / 70)).toBeGreaterThanOrEqual(330)
    expect(shrinkRows(picture, 120, 70, from, to)).toEqual(whole.subarray(from * 120, to * 120))
  })
})
