/**
 * Builds the picture of the whole world.
 *
 * The map is painted once, at one art pixel per pixel, into a single image.
 * Showing it on screen is then just a matter of scaling a window of that
 * image up, which keeps panning and zooming smooth even on phones.
 *
 * Painting order: terrain tiles, then the blend between deep and shallow
 * water, then surf along the shores, then rivers.
 */

import { TERRAIN, Terrain } from '../data/terrain.ts'
import { buildNeighborTable } from '../engine/hex/grid.ts'
import type { GameMap } from '../engine/map/types.ts'
import {
  BACKDROP,
  COAST_BASE,
  FOAM_BRIGHT,
  FOAM_SOFT,
  OCEAN_BASE,
  rgb,
  RIVER,
  RIVER_GLINT,
  SHALLOWS,
} from './palette.ts'
import {
  edgeBands,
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
import type { PixelList } from './pixelHex.ts'
import { hashIndex, TILE_VARIANTS, tileStyles } from './tileArt.ts'
import type { TileArt } from './tileArt.ts'

/** The painted world as raw pixels. Pixels outside every hex are 0 (clear). */
export interface MapPixels {
  readonly width: number
  readonly height: number
  /** True when the right edge of the picture joins up with the left edge. */
  readonly wraps: boolean
  readonly pixels: Uint32Array
}

export function composeMapPixels(map: GameMap, art: TileArt): MapPixels {
  const width = mapPixelWidth(map)
  const height = mapPixelHeight(map)
  const pixels = new Uint32Array(width * height)
  const neighbors = buildNeighborTable(map)
  const bands = edgeBands()
  const n = map.width * map.height

  /** Paint a list of hex-box pixels for the hex whose box starts at (ox, oy). */
  const paint = (ox: number, oy: number, list: PixelList, pick: (gx: number, gy: number) => number): void => {
    for (let k = 0; k < list.length; k += 2) {
      let gx = ox + list[k]
      if (gx >= width) gx -= width
      const gy = oy + list[k + 1]
      const color = pick(gx, gy)
      if (color !== 0) pixels[gy * width + gx] = color
    }
  }

  // 1. Terrain tiles.
  const styles = tileStyles(map)
  for (let i = 0; i < n; i++) {
    const col = i % map.width
    const row = (i - col) / map.width
    const ox = hexOriginX(col, row)
    const oy = hexOriginY(row)
    const tile = art.tiles[styles[i]][hashIndex(i, 1) % TILE_VARIANTS]
    for (let y = 1; y < HEX_H - 1; y++) {
      const half = hexHalfWidth(y)
      const rowStart = (oy + y) * width
      for (let x = HALF_W - half; x < HALF_W + half; x++) {
        let gx = ox + x
        if (gx >= width) gx -= width
        pixels[rowStart + gx] = tile[y * HEX_W + x]
      }
    }
  }

  // 2. Water: soften the step between deep and shallow, add surf at shores.
  const ocean = rgb(OCEAN_BASE)
  const coast = rgb(COAST_BASE)
  const foamBright = rgb(FOAM_BRIGHT)
  const foamSoft = rgb(FOAM_SOFT)
  const shallows = rgb(SHALLOWS)
  const checker = (color: number) => (gx: number, gy: number) => (((gx + gy) & 1) === 0 ? color : 0)
  const sparse = (color: number) => (gx: number, gy: number) =>
    (gx & 1) === 0 && (gy & 1) === 0 ? color : 0
  const surf = (gx: number, gy: number): number => ((gx + 2 * gy) % 5 === 0 ? foamSoft : foamBright)
  const lapping = (gx: number, gy: number): number => ((gx + gy) % 3 === 0 ? 0 : shallows)

  for (let i = 0; i < n; i++) {
    const terrain = map.terrain[i]
    if (!TERRAIN[terrain].water) continue
    const col = i % map.width
    const row = (i - col) / map.width
    const ox = hexOriginX(col, row)
    const oy = hexOriginY(row)
    for (let d = 0; d < 6; d++) {
      const j = neighbors[i * 6 + d]
      if (j < 0) continue
      const other = map.terrain[j]
      if (terrain === Terrain.Ocean && other === Terrain.Coast) {
        paint(ox, oy, bands[d][0], checker(coast))
        paint(ox, oy, bands[d][1], sparse(coast))
      } else if (terrain === Terrain.Coast && other === Terrain.Ocean) {
        paint(ox, oy, bands[d][0], sparse(ocean))
      }
    }
    // Surf goes on last so nothing above paints over it.
    for (let d = 0; d < 6; d++) {
      const j = neighbors[i * 6 + d]
      if (j < 0 || TERRAIN[map.terrain[j]].water) continue
      paint(ox, oy, bands[d][1], lapping)
      paint(ox, oy, bands[d][0], surf)
    }
  }

  // 3. Rivers along hex edges. Each bank is one pixel wide, so a river is two.
  const river = rgb(RIVER)
  const glint = rgb(RIVER_GLINT)
  const flow = (gx: number, gy: number): number => ((gx + 3 * gy) % 7 === 0 ? glint : river)
  for (let i = 0; i < n; i++) {
    const bits = map.rivers[i]
    if (bits === 0) continue
    const col = i % map.width
    const row = (i - col) / map.width
    const ox = hexOriginX(col, row)
    const oy = hexOriginY(row)
    for (let d = 0; d < 6; d++) {
      if (bits & (1 << d)) paint(ox, oy, bands[d][0], flow)
    }
  }

  return { width, height, wraps: map.wrap, pixels }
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
  const out = new Uint32Array(outWidth * outHeight)
  const backR = (BACKDROP >> 16) & 0xff
  const backG = (BACKDROP >> 8) & 0xff
  const backB = BACKDROP & 0xff
  for (let oy = 0; oy < outHeight; oy++) {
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
      out[oy * outWidth + ox] =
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
}

export function buildMapImage(map: GameMap, art: TileArt): MapImage {
  const composed = composeMapPixels(map, art)
  return { ...composed, canvas: pixelsToCanvas(composed.pixels, composed.width, composed.height) }
}
