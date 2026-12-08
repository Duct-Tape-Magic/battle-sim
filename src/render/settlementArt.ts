/**
 * What people have made of the land: fields, farmsteads, mines, lumber
 * camps and forts, and the ground a city stands on. (A city itself is a box
 * in its holder's colour, drawn by the map over this picture.)
 *
 * Like the roads, all of it is drawn straight onto the picture of the world
 * before the trees and hills go on, and noted in the `built` layer so that
 * nothing natural is drawn over it. Everything is lit from the upper left.
 * Nothing here is loaded from a file.
 */

import { Improvement } from '../data/improvements.ts'
import type { Development } from '../engine/map/development.ts'
import type { GameMap } from '../engine/map/types.ts'
import { Ground, groundTone, isWaterGround, RAMP_BASE } from './groundArt.ts'
import { hash2 } from './noise.ts'
import { rgb } from './palette.ts'
import { HALF_W, HEX_H, hexOriginX, hexOriginY } from './pixelHex.ts'
import { Built, mixColors, pixelAt } from './routeArt.ts'
import type { Layers, Span } from './routeArt.ts'

const SALT_BAND = 41
const SALT_LOT = 42
const SALT_CROP = 43
const SALT_FIELD = 44
const SALT_PATCH = 47
const SALT_FARM = 48
const SALT_CAMP = 49

// ---------------------------------------------------------------------------
// Fields
// ---------------------------------------------------------------------------

/** Farmland is cut into bands of parcels. Their depths and widths repeat in these patterns. */
const BAND_DEPTHS = [6, 8, 7]
const BAND_SPAN = 21
const LOT_WIDTHS = [9, 13, 7, 11]
const LOT_SPAN = 40

/** Which parcel of farmland a pixel belongs to. Parcels run across the whole world. */
function parcelAt(x: number, y: number): number {
  let depth = y % BAND_SPAN
  let band = Math.floor(y / BAND_SPAN) * BAND_DEPTHS.length
  for (let k = 0; depth >= BAND_DEPTHS[k]; k++) {
    depth -= BAND_DEPTHS[k]
    band++
  }
  // Each band of parcels is shifted along, like bricks in a wall.
  const along = x + (hash2(band, 0, SALT_BAND) % LOT_SPAN)
  let across = along % LOT_SPAN
  let lot = Math.floor(along / LOT_SPAN) * LOT_WIDTHS.length
  for (let k = 0; across >= LOT_WIDTHS[k]; k++) {
    across -= LOT_WIDTHS[k]
    lot++
  }
  // The widest lots are sometimes split in two.
  const split = across >= 6 && hash2(lot, band, SALT_LOT) % 3 === 0 ? 1 : 0
  return (band * 2048 + lot) * 2 + split
}

const ROWS = 0
const COLUMNS = 1
const HATCH = 2
const SPECKS = 3

interface Crop {
  readonly a: number
  readonly b: number
  readonly pattern: number
}

const CROPS: readonly Crop[] = [
  { a: rgb(0x74b240), b: rgb(0x5f9c36), pattern: ROWS },
  { a: rgb(0x8ec650), b: rgb(0x7ab446), pattern: COLUMNS },
  { a: rgb(0x55963c), b: rgb(0x478636), pattern: ROWS },
  { a: rgb(0xdcc65e), b: rgb(0xc9b04c), pattern: HATCH },
  { a: rgb(0xe6d67e), b: rgb(0xd5c064), pattern: ROWS },
  { a: rgb(0xdcc65e), b: rgb(0xc9b04c), pattern: COLUMNS },
  { a: rgb(0xb08c56), b: rgb(0x9a7646), pattern: ROWS },
  { a: rgb(0x9cce64), b: rgb(0x84b852), pattern: SPECKS },
  { a: rgb(0x74b240), b: rgb(0x5f9c36), pattern: COLUMNS },
  { a: rgb(0x8ec650), b: rgb(0x7ab446), pattern: ROWS },
  { a: rgb(0x66a63c), b: rgb(0x559236), pattern: HATCH },
  { a: rgb(0x9cce64), b: rgb(0x84b852), pattern: SPECKS },
]

export const HEDGE = 0x35722f
export const HEDGE_LIGHT = 0x488a3c

/** The colour of a pixel of farmland: a patchwork of crops, each parcel hedged off from the next. */
export function fieldColor(x: number, y: number, width: number): number {
  const parcel = parcelAt(x, y)
  if (parcelAt(x === 0 ? width - 1 : x - 1, y) !== parcel || parcelAt(x, y - 1) !== parcel) {
    return rgb(hash2(x, y, SALT_FIELD) % 5 === 0 ? HEDGE_LIGHT : HEDGE)
  }
  const crop = CROPS[(hash2(parcel & 0xfff, parcel >>> 12, SALT_CROP) >>> 9) % CROPS.length]
  switch (crop.pattern) {
    case ROWS:
      return (y & 1) === 0 ? crop.a : crop.b
    case COLUMNS:
      return (x & 1) === 0 ? crop.a : crop.b
    case HATCH:
      return (x + y) % 3 === 0 ? crop.b : crop.a
    default:
      return hash2(x, y, SALT_FIELD) % 7 === 0 ? crop.b : crop.a
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function centerX(map: GameMap, hex: number): number {
  const col = hex % map.width
  return hexOriginX(col, (hex - col) / map.width) + HALF_W
}

function centerY(map: GameMap, hex: number): number {
  return hexOriginY(Math.floor(hex / map.width)) + HEX_H / 2
}

/** Can something be built on this pixel? Dry land, with no river on it. */
function isFree(layers: Layers, x: number, y: number): boolean {
  const g = pixelAt(layers, x, y)
  if (g < 0) return false
  const ground = layers.grounds[g]
  return ground !== Ground.None && !isWaterGround(ground) && layers.built[g] !== Built.River
}

function areaIsFree(layers: Layers, left: number, top: number, width: number, height: number): boolean {
  for (let y = top; y < top + height; y++) {
    for (let x = left; x < left + width; x++) if (!isFree(layers, x, y)) return false
  }
  return true
}

function setPixel(layers: Layers, x: number, y: number, color: number): void {
  const g = pixelAt(layers, x, y)
  if (g < 0 || layers.grounds[g] === Ground.None) return
  layers.pixels[g] = color
  layers.built[g] = Built.Works
}

/** Darken a pixel, for the shadow something casts on the ground. */
function shade(layers: Layers, x: number, y: number, amount: number): void {
  const g = pixelAt(layers, x, y)
  if (g < 0 || layers.grounds[g] === Ground.None || isWaterGround(layers.grounds[g])) return
  layers.pixels[g] = mixColors(layers.pixels[g], 0xff101820, amount)
}

/** Stamp rows of letters; each letter names a colour and anything else is clear. */
function stampRows(
  layers: Layers,
  rows: readonly string[],
  colors: Readonly<Record<string, number>>,
  left: number,
  top: number,
): void {
  for (let j = 0; j < rows.length; j++) {
    for (let i = 0; i < rows[j].length; i++) {
      const color = colors[rows[j][i]]
      if (color !== undefined) setPixel(layers, left + i, top + j, color)
    }
  }
}

/**
 * Trampled, open ground with a ragged edge, in the given colours. Leaves
 * rivers and anything already built alone. Given a `street` colour it takes
 * in the roads and railroads that cross it, which become streets.
 */
function apron(
  layers: Layers,
  cx: number,
  cy: number,
  radiusX: number,
  radiusY: number,
  color: number,
  speck: number,
  street = 0,
): void {
  for (let y = Math.floor(cy - radiusY - 1); y <= Math.ceil(cy + radiusY + 1); y++) {
    for (let x = Math.floor(cx - radiusX - 1); x <= Math.ceil(cx + radiusX + 1); x++) {
      const dx = (x + 0.5 - cx) / radiusX
      const dy = (y + 0.5 - cy) / radiusY
      const h = hash2(x, y, SALT_PATCH)
      if (dx * dx + dy * dy > 0.8 + ((h & 0xff) / 255) * 0.36) continue
      const g = pixelAt(layers, x, y)
      if (g < 0 || !isFree(layers, x, y)) continue
      const mark = layers.built[g]
      if (mark === Built.Works) continue
      if (mark === Built.Road || mark === Built.Rail) {
        if (street === 0) continue
        layers.pixels[g] = street
      } else if (mark === Built.Verge && street === 0) {
        continue
      } else {
        layers.pixels[g] = (h >>> 8) % 6 === 0 ? speck : color
      }
      layers.built[g] = Built.Works
    }
  }
}

// ---------------------------------------------------------------------------
// Buildings
// ---------------------------------------------------------------------------

interface Roofs {
  readonly roof: number
  readonly roofDark: number
  /** A second roof colour that some houses use, so a town is not all one colour. */
  readonly other: number
  readonly otherDark: number
  readonly wall: number
  readonly wallDark: number
}

function roofs(roof: number, roofDark: number, other: number, otherDark: number, wall: number, wallDark: number): Roofs {
  return {
    roof: rgb(roof),
    roofDark: rgb(roofDark),
    other: rgb(other),
    otherDark: rgb(otherDark),
    wall: rgb(wall),
    wallDark: rgb(wallDark),
  }
}

const DOOR = rgb(0x3b2a20)
const STONE = rgb(0xd9d3c3)
const STONE_MID = rgb(0xb7b09e)
const STONE_DARK = rgb(0x8a8474)
const GATE = rgb(0x2e2824)
const POLE = rgb(0x3a3430)
const FLAG_WHITE = rgb(0xf6f3ea)
/** The shadow a building throws on the ground at its foot. */
function footShadow(layers: Layers, left: number, y: number, width: number): void {
  for (let i = 1; i <= width; i++) shade(layers, left + i, y + 1, 0.34)
}

/** A house: two rows of roof over two of wall. (x, y) is the middle of its foot. */
function house(layers: Layers, x: number, y: number, style: Roofs, h: number): void {
  const width = 4 + ((h & 3) === 0 ? 1 : 0)
  const left = x - 2
  const second = (h >>> 4) % 4 === 0
  const roof = second ? style.other : style.roof
  const roofDark = second ? style.otherDark : style.roofDark
  const gable = (h >>> 7) % 3 === 0
  for (let i = 0; i < width; i++) {
    const last = i === width - 1
    if (gable) {
      // The gable end faces us: the ridge runs away, lit on the left and dark on the right.
      const lit = i < width / 2
      if (i > 0 && !last) setPixel(layers, left + i, y - 3, lit ? roof : roofDark)
      setPixel(layers, left + i, y - 2, lit ? roof : roofDark)
    } else {
      setPixel(layers, left + i, y - 3, last ? roofDark : roof)
      setPixel(layers, left + i, y - 2, roofDark)
    }
    setPixel(layers, left + i, y - 1, last ? style.wallDark : style.wall)
    setPixel(layers, left + i, y, last ? style.wallDark : style.wall)
  }
  setPixel(layers, left + 1 + ((h >>> 10) % 2), y, DOOR)
  footShadow(layers, left, y, width)
}

// ---------------------------------------------------------------------------
// Cities
// ---------------------------------------------------------------------------

const STREET = rgb(0xb7a57e)
const STREET_SPECK = rgb(0xa08e6c)
const STREET_WAY = rgb(0xd6c096)

/** How far the packed earth a city stands on reaches from the middle of its hex: it lies under the city's box. */
const CITY_HALF_W = 10
const CITY_HALF_H = 8.5

/**
 * Cities: the packed earth they stand on. A city itself is not painted here:
 * the map draws it as a box in its holder's colour with the number of its
 * citizens, as in Civilization (see `cityPixels` in unitSprites.ts), and the
 * box lies over this ground. Laid after the roads, which become its streets,
 * and noted as built, so that nothing natural is drawn in the middle of the
 * city's hex and what the hex holds does not show there.
 */
export function paintCities(layers: Layers, map: GameMap, development: Development, span: Span): void {
  for (const city of development.cities) {
    if (span.inside[city.hex] === 0) continue
    apron(layers, centerX(map, city.hex), centerY(map, city.hex), CITY_HALF_W, CITY_HALF_H, STREET, STREET_SPECK, STREET_WAY)
  }
}

// ---------------------------------------------------------------------------
// Improvements
// ---------------------------------------------------------------------------

const TIMBER = rgb(0x9a6e3e)
const TIMBER_DARK = rgb(0x6a4826)
const ADIT = rgb(0x17120e)
const SPOIL = rgb(0x8f877a)
const SPOIL_LIGHT = rgb(0xb3ab9d)
const SPOIL_DARK = rgb(0x676057)

const MINE_ROWS = ['..ttttt..', '..tkkkT..', '.stkkkTs.', 'sslsssdss', '.sssldss.']
const MINE_COLORS = { t: TIMBER, T: TIMBER_DARK, k: ADIT, s: SPOIL, l: SPOIL_LIGHT, d: SPOIL_DARK }

const STUMP = rgb(0xc09a5e)
const STUMP_DARK = rgb(0x4d3a22)
const LOG_END = rgb(0xe6cb94)
const BARK = rgb(0x8d5c32)
const BARK_DARK = rgb(0x5f3d21)
const LOG_ROWS = ['.ebbb', 'ebbbd', 'ebbd.']
const LOG_COLORS = { e: LOG_END, b: BARK, d: BARK_DARK }
const CABIN: Roofs = roofs(0x7a4a2c, 0x54321c, 0x7a4a2c, 0x54321c, 0xe2c692, 0xa98a58)

const FORT_ROWS = [
  '......pff....',
  '......pf.....',
  'ttm..kkK..ttm',
  'tmT..kkK..tmT',
  'tmTcwkkKwctmT',
  'tmTwwwwwwwtmT',
  'tmTWWWgWWWtmT',
  'tmTWWWgWWWtmT',
  '.bbbbbbbbbbb.',
]
const FORT_COLORS = {
  f: FLAG_WHITE,
  p: POLE,
  c: STONE,
  t: STONE,
  m: STONE_MID,
  T: STONE_DARK,
  k: STONE,
  K: STONE_DARK,
  w: STONE,
  W: STONE_MID,
  g: GATE,
  b: rgb(0x5a5348),
}

const FARM: Roofs = roofs(0xb5553c, 0x863a28, 0x8a6a48, 0x654a30, 0xefe4c8, 0xb7a888)
const HAY = rgb(0xf0d874)
const HAY_DARK = rgb(0xc4a548)

/**
 * The open ground around the things people build out in the country: a
 * clearing for a lumber camp, a trampled apron around a fort. Drawn before
 * the roads.
 */
export function paintWorkGrounds(
  layers: Layers,
  map: GameMap,
  development: Development,
  hexGround: Uint8Array,
  span: Span,
): void {
  for (const hex of span.hexes) {
    const kind = development.improvements[hex]
    if (kind !== Improvement.LumberCamp && kind !== Improvement.Fort) continue
    const cx = centerX(map, hex)
    const cy = centerY(map, hex)
    if (kind === Improvement.LumberCamp) {
      // Cut-over ground, open to the sun.
      apron(layers, cx, cy + 3, 7.5, 5, groundTone(Ground.Plain, RAMP_BASE), groundTone(Ground.Dry, RAMP_BASE - 1))
    } else {
      const ground = hexGround[hex]
      apron(layers, cx, cy + 2, 8.5, 5.5, groundTone(ground, RAMP_BASE - 1), groundTone(ground, RAMP_BASE - 2))
    }
  }
}

export function paintImprovements(layers: Layers, map: GameMap, development: Development, span: Span): void {
  for (const hex of span.hexes) {
    const kind = development.improvements[hex]
    if (kind === Improvement.None) continue
    const cx = centerX(map, hex)
    const cy = centerY(map, hex)
    const h = hash2(hex, 0, SALT_CAMP)
    if (kind === Improvement.Farmland) {
      // A farmstead or two among the fields, and a haystack by the barn.
      const steads = 1 + (h % 2)
      for (let k = 0; k < steads; k++) {
        const roll = hash2(hex, k + 1, SALT_FARM)
        const x = cx + (roll % 15) - 7
        const y = cy + ((roll >>> 4) % 13) - 5
        const g = pixelAt(layers, x, y)
        if (g < 0 || layers.grounds[g] !== Ground.Fields) continue
        if (!areaIsFree(layers, x - 2, y - 3, 7, 5) || !isUnbuilt(layers, x - 2, y - 3, 7, 5)) continue
        house(layers, x, y, FARM, roll >>> 8)
        if ((roll >>> 20) % 2 === 0) {
          setPixel(layers, x + 3, y - 1, HAY)
          setPixel(layers, x + 3, y, HAY_DARK)
          setPixel(layers, x + 4, y, HAY)
        }
      }
    } else if (kind === Improvement.Mine) {
      // The mouth of the mine at the foot of the slope, with its heap of spoil.
      // Lower right for choice; where the sea, a road or a river is in the way, the next free place.
      const right = 1 + (h % 3)
      const low = 4 + ((h >>> 3) % 3)
      for (const [dx, dy] of [[right, low], [-9 - right, low], [-4, 0], [right, -7], [-9 - right, -7]]) {
        if (!areaIsFree(layers, cx + dx, cy + dy, 9, 5)) continue
        stampRows(layers, MINE_ROWS, MINE_COLORS, cx + dx, cy + dy)
        break
      }
    } else if (kind === Improvement.LumberCamp) {
      // Stumps where the trees stood, a stack of logs and the cutters' cabin.
      for (let k = 0; k < 6; k++) {
        const roll = hash2(hex, k + 1, SALT_CAMP)
        const x = cx + (roll % 13) - 6
        const y = cy + 3 + ((roll >>> 4) % 7) - 3
        const g = pixelAt(layers, x, y)
        if (g < 0 || layers.built[g] !== Built.Works) continue
        layers.pixels[g] = STUMP
        const below = pixelAt(layers, x, y + 1)
        if (below >= 0 && layers.built[below] === Built.Works) layers.pixels[below] = STUMP_DARK
      }
      if (isClearing(layers, cx - 5, cy + 3, 5, 3)) stampRows(layers, LOG_ROWS, LOG_COLORS, cx - 5, cy + 3)
      if (isClearing(layers, cx + 1, cy + 1, 5, 4)) house(layers, cx + 3, cy + 4, CABIN, 1)
    } else if (kind === Improvement.Fort) {
      if (areaIsFree(layers, cx - 6, cy - 5, 13, 9)) {
        stampRows(layers, FORT_ROWS, FORT_COLORS, cx - 6, cy - 5)
        for (let i = 0; i < 12; i++) shade(layers, cx - 5 + i, cy + 4, 0.3)
      }
    }
  }
}

/** Is an area free of roads, rivers and buildings? */
function isUnbuilt(layers: Layers, left: number, top: number, width: number, height: number): boolean {
  for (let y = top; y < top + height; y++) {
    for (let x = left; x < left + width; x++) {
      const g = pixelAt(layers, x, y)
      if (g < 0 || layers.built[g] !== Built.None) return false
    }
  }
  return true
}

/** Is an area all cleared ground, with no road or river through it? */
function isClearing(layers: Layers, left: number, top: number, width: number, height: number): boolean {
  for (let y = top; y < top + height; y++) {
    for (let x = left; x < left + width; x++) {
      const g = pixelAt(layers, x, y)
      if (g < 0 || layers.built[g] !== Built.Works) return false
    }
  }
  return true
}
