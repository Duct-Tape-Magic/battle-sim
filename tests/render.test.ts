import { describe, expect, it } from 'vitest'
import { TERRAIN, Terrain } from '../src/data/terrain.ts'
import { buildNeighborTable } from '../src/engine/hex/grid.ts'
import { generateMap, mapSettings } from '../src/engine/map/generator.ts'
import { landFocus } from '../src/render/focus.ts'
import { composeMapPixels, hexPixels, shrinkPixels } from '../src/render/mapImage.ts'
import { RIVER, RIVER_GLINT, rgb } from '../src/render/palette.ts'
import {
  edgeBands,
  HEX_H,
  HEX_W,
  hexOriginX,
  hexOriginY,
  hexOutline,
  inHex,
  mapPixelHeight,
  mapPixelWidth,
  pixelToIndex,
  ROW_STEP,
} from '../src/render/pixelHex.ts'
import { TILE_VARIANTS, tileArt, tileStyles } from '../src/render/tileArt.ts'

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
})

describe('tile art', () => {
  const art = tileArt()

  it('paints every pixel inside each hex and none outside', () => {
    for (const variants of art.tiles) {
      expect(variants.length).toBe(TILE_VARIANTS)
      for (const tile of variants) {
        for (let y = 0; y < HEX_H; y++) {
          for (let x = 0; x < HEX_W; x++) {
            const painted = tile[y * HEX_W + x] !== 0
            expect(painted).toBe(inHex(x, y))
          }
        }
      }
    }
  })

  it('gives every hex of a world a look that exists', () => {
    const map = generateMap(mapSettings('battle-sim', 'small'))
    for (const style of tileStyles(map)) expect(style).toBeLessThan(art.tiles.length)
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

describe('world picture', () => {
  const map = generateMap(mapSettings('battle-sim', 'small'))
  const image = composeMapPixels(map, tileArt())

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

  it('draws a river on both banks of an edge', () => {
    const river = new Set([rgb(RIVER), rgb(RIVER_GLINT)])
    const bands = edgeBands()
    let checked = 0
    for (let i = 0; i < map.rivers.length && checked < 20; i++) {
      for (let d = 0; d < 6; d++) {
        if ((map.rivers[i] & (1 << d)) === 0) continue
        const col = i % map.width
        const row = (i - col) / map.width
        const cut = hexPixels(image, col, row)
        const band = bands[d][0]
        for (let k = 0; k < band.length; k += 2) {
          expect(river.has(cut[band[k + 1] * HEX_W + band[k]])).toBe(true)
        }
        checked++
      }
    }
    expect(checked).toBeGreaterThan(0)
  })

  it('is the same picture every time', () => {
    const again = composeMapPixels(generateMap(mapSettings('battle-sim', 'small')), tileArt())
    expect(again.pixels).toEqual(image.pixels)
  })

  it('shrinks to a minimap with no clear pixels', () => {
    const small = shrinkPixels(image, 120, 74)
    expect(small.length).toBe(120 * 74)
    for (const pixel of small) expect(pixel >>> 24).toBe(0xff)
  })
})
