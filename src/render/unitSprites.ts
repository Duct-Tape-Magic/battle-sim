/**
 * Unit pictures ready to draw on the map.
 *
 * A picture is painted once for each soldier, weapon, nation color, stack
 * size and state, and kept. A stack shows its top unit, with a pip above
 * the counter, in the top point of the hexagon, for each unit in it; four
 * pips are all that fit there, and a bigger stack shows one long bar. (The
 * foot of the hexagon is where a city's name is written.) A fortified unit
 * is drawn greyed. Units fortified in a city are not drawn at all: the city
 * shows, with a pip for each of them. A city is a box in its holder's
 * colour with the number of its citizens on it, as in Civilization: it is
 * the size of a unit's counter, and a unit drawn on the hex covers it.
 */

import { FORTRESS_PARTS } from '../data/buildings.ts'
import type { SoldierId } from '../data/soldiers.ts'
import { weaponDef } from '../data/weapons.ts'
import { pixelsToCanvas } from './mapImage.ts'
import { rgb } from './palette.ts'
import { inHex } from './pixelHex.ts'
import { paintUnit, UNIT_H, UNIT_W } from './unitArt.ts'

const PIP = rgb(0xffffff)
const PIP_EDGE = rgb(0x15161c)
/** The first of the two rows the pips sit on, in the upper point of the hexagon. */
const PIP_TOP = 4
const PIP_SIZE = 2
const PIP_GAP = 2
/** The most pips there is room for. A stack of more shows a bar as long as these. */
export const MOST_PIPS = 4
/** How far a fortified unit's colours go toward grey, and toward white: enough to tell, not enough to hide whose it is. */
const FADE_GREY = 0.5
const FADE_PALE = 0.2

/**
 * Draw `count` pips, each with a dark line round it, in the top point of a
 * hex-sized picture. More than `MOST_PIPS` are drawn as one bar.
 */
function addPips(pixels: Uint32Array, count: number): void {
  const bar = count > MOST_PIPS
  const shown = Math.min(count, MOST_PIPS)
  const width = shown * PIP_SIZE + (shown - 1) * PIP_GAP
  const left = (UNIT_W - width) / 2
  const isPip = (x: number, y: number): boolean => {
    if (y < PIP_TOP || y >= PIP_TOP + PIP_SIZE || x < left || x >= left + width) return false
    return bar || (x - left) % (PIP_SIZE + PIP_GAP) < PIP_SIZE
  }
  for (let y = PIP_TOP - 1; y <= PIP_TOP + PIP_SIZE; y++) {
    for (let x = left - 1; x <= left + width; x++) {
      if (!inHex(x, y)) continue
      if (isPip(x, y)) pixels[y * UNIT_W + x] = PIP
      else if (isPip(x - 1, y) || isPip(x + 1, y) || isPip(x, y - 1) || isPip(x, y + 1)) pixels[y * UNIT_W + x] = PIP_EDGE
    }
  }
}

/** The same pixels, greyed: every colour drawn toward its own grey, and a little toward white. */
export function fadedPixels(pixels: Uint32Array): Uint32Array {
  const faded = new Uint32Array(pixels.length)
  for (let i = 0; i < pixels.length; i++) {
    const pixel = pixels[i]
    if (pixel >>> 24 === 0) continue
    // A pixel is stored as alpha, blue, green, red, from the top byte down.
    const r = pixel & 0xff
    const g = (pixel >>> 8) & 0xff
    const b = (pixel >>> 16) & 0xff
    const grey = 0.3 * r + 0.59 * g + 0.11 * b
    const fade = (channel: number): number => {
      const dull = channel + (grey - channel) * FADE_GREY
      return Math.round(dull + (255 - dull) * FADE_PALE)
    }
    faded[i] = ((pixel >>> 24) << 24) | (fade(b) << 16) | (fade(g) << 8) | fade(r)
  }
  return faded
}

/**
 * The pixels of a unit's picture with `count` pips added (none for a unit on
 * its own), greyed if it is fortified. The pips are not greyed.
 */
export function stackPixels(soldier: SoldierId, weapon: number | null, nation: number, count: number, faded = false): Uint32Array {
  const plain = paintUnit(soldier, weapon === null ? null : weaponDef(weapon), nation).pixels
  const pixels = faded ? fadedPixels(plain) : plain.slice()
  if (count >= 2) addPips(pixels, count)
  return pixels
}

/** The marks for the units fortified inside a city: a pip for each, even for one, and nothing else. */
export function garrisonPixels(count: number): Uint32Array {
  const pixels = new Uint32Array(UNIT_W * UNIT_H)
  if (count >= 1) addPips(pixels, count)
  return pixels
}

/** The digits 0 to 9, 7 pixels wide and 10 high, in strokes 2 pixels thick. */
const DIGITS: readonly (readonly string[])[] = [
  ['.#####.', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '.#####.'],
  ['...##..', '..###..', '.####..', '...##..', '...##..', '...##..', '...##..', '...##..', '...##..', '.######'],
  ['.#####.', '##...##', '.....##', '.....##', '....##.', '...##..', '..##...', '.##....', '##.....', '#######'],
  ['.#####.', '##...##', '.....##', '.....##', '..####.', '.....##', '.....##', '.....##', '##...##', '.#####.'],
  ['....##.', '...###.', '..####.', '.##.##.', '##..##.', '##..##.', '#######', '....##.', '....##.', '....##.'],
  ['#######', '##.....', '##.....', '######.', '.....##', '.....##', '.....##', '.....##', '##...##', '.#####.'],
  ['..####.', '.##....', '##.....', '##.....', '######.', '##...##', '##...##', '##...##', '##...##', '.#####.'],
  ['#######', '.....##', '.....##', '....##.', '....##.', '...##..', '...##..', '..##...', '..##...', '..##...'],
  ['.#####.', '##...##', '##...##', '##...##', '.#####.', '##...##', '##...##', '##...##', '##...##', '.#####.'],
  ['.#####.', '##...##', '##...##', '##...##', '##...##', '.######', '.....##', '.....##', '....##.', '.####..'],
]
const DIGIT_W = 7
const DIGIT_H = 10
/** The colour of a city nobody holds. */
export const FREE_CITY = 0x8a8f98

/** A colour (0xRRGGBB) drawn part of the way toward white (`amount` above 0) or black (below). */
function tint(color: number, amount: number): number {
  const toward = amount > 0 ? 255 : 0
  const part = Math.abs(amount)
  const mix = (channel: number): number => Math.round(channel + (toward - channel) * part)
  return (mix((color >> 16) & 0xff) << 16) | (mix((color >> 8) & 0xff) << 8) | mix(color & 0xff)
}

/** How bright a colour looks, 0 to 255. */
function brightness(color: number): number {
  return 0.3 * ((color >> 16) & 0xff) + 0.59 * ((color >> 8) & 0xff) + 0.11 * (color & 0xff)
}

/** A whole number for a place, the same every time: what scatters the patches of a city. */
function scatter(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return (h ^ (h >>> 16)) >>> 0
}

/** The shades of a city's patches, as tints of its colour: the colour itself most often. */
const CAMO_TINTS: readonly number[] = [0, 0.2, 0, 0.36, -0.16]
/** A colour darker than this is lightened first, so that a dark number shows on it. */
const CAMO_DARK = 90
/** The number on a city, and the line round the city, as tints of its colour: navy on blue, a dark muddy orange on orange. */
const CITY_INK_TINT = -0.62
const CITY_EDGE_TINT = -0.45

/** The colour a city's patches are shades of: its holder's, lightened if that is very dark. */
function cityFace(color: number | null): number {
  const face = color ?? FREE_CITY
  return brightness(face) < CAMO_DARK ? tint(face, 0.3) : face
}

/** The colour of the number on a city of this colour (0xRRGGBB): a dark shade of the colour itself. */
export function cityInk(color: number | null): number {
  return tint(cityFace(color), CITY_INK_TINT)
}

/** The shades a city of this colour is made of (0xRRGGBB). */
export function cityShades(color: number | null): number[] {
  const face = cityFace(color)
  return [...new Set(CAMO_TINTS)].map((amount) => tint(face, amount))
}

/** The corners of the hex, in pixels of its box, from the top point round by the right. */
const HEX_CORNERS: readonly (readonly [number, number])[] = [
  [13.5, 1],
  [27, 7],
  [27, 24],
  [13.5, 30],
  [0, 24],
  [0, 7],
]
/** How far along the edge from each corner the wall of a Fortress reaches, by the parts built: bits at the corners, a little down the sides, a good way down, all round. */
const WALL_REACH: readonly number[] = [0, 2.2, 4.2, 6.2, Infinity]
/** The wall is this many pixels thick: battlements, the wall itself, and its shadow on the city. */
const WALL_THICK = 3
const WALL_STONE = rgb(0xe4dece)
const WALL_BODY = rgb(0xb9b2a0)
const WALL_GAP = rgb(0x5d584d)
const WALL_SHADOW = rgb(0x3a362f)

/** How deep in the hex each pixel of its box lies: 1 on its edge, 2 next to that, 3 next again, and 0 further in or outside it. */
const HEX_DEPTH: Uint8Array = (() => {
  const depth = new Uint8Array(UNIT_W * UNIT_H)
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= UNIT_W || y >= UNIT_H ? 0 : depth[y * UNIT_W + x])
  for (let ring = 1; ring <= WALL_THICK; ring++) {
    const found: number[] = []
    for (let y = 0; y < UNIT_H; y++) {
      for (let x = 0; x < UNIT_W; x++) {
        if (!inHex(x, y) || depth[y * UNIT_W + x] !== 0) continue
        const beside = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)]
        const outside = !inHex(x - 1, y) || !inHex(x + 1, y) || !inHex(x, y - 1) || !inHex(x, y + 1)
        if (ring === 1 ? outside : beside.includes(ring - 1)) found.push(y * UNIT_W + x)
      }
    }
    for (const index of found) depth[index] = ring
  }
  return depth
})()

function depthInHex(x: number, y: number): number {
  return x < 0 || y < 0 || x >= UNIT_W || y >= UNIT_H ? 0 : HEX_DEPTH[y * UNIT_W + x]
}

/** Is this pixel part of the wall of a Fortress with so many parts built? */
export function inWall(x: number, y: number, parts: number): boolean {
  const reach = WALL_REACH[Math.max(0, Math.min(WALL_REACH.length - 1, Math.floor(parts)))]
  if (reach <= 0 || depthInHex(x, y) === 0) return false
  return HEX_CORNERS.some(([cx, cy]) => Math.hypot(x - cx, y - cy) <= reach)
}

/** The colour of a pixel of a wall: battlements on the outside, two pixels to a stone; the wall itself; and its shadow inside. */
function wallInk(x: number, y: number): number {
  const depth = depthInHex(x, y)
  return depth === 1 ? (((x + y) >> 1) % 2 === 0 ? WALL_STONE : WALL_GAP) : depth === 2 ? WALL_BODY : WALL_SHADOW
}

/**
 * A city: the whole hex in its holder's colour (0xRRGGBB, or null for a
 * free city, which is grey), broken into square patches of lighter and
 * darker shades of that colour, like digital camouflage, with the number of
 * its citizens in a dark shade of the same colour. A thin dark line of the
 * colour runs round the hex.
 *
 * `walls` is how many parts of a Fortress the city has, 0 to 4: a stone
 * wall with battlements along the edge of the hex. One part is a bit of
 * wall at each corner, two reach a little down the sides, three a good way
 * down, and four close the wall right round the city.
 */
export function cityPixels(citizens: number, color: number | null, walls = 0): Uint32Array {
  const pixels = new Uint32Array(UNIT_W * UNIT_H)
  const face = cityFace(color)
  const shades = CAMO_TINTS.map((amount) => rgb(tint(face, amount)))
  const line = rgb(tint(face, CITY_EDGE_TINT))
  for (let y = 0; y < UNIT_H; y++) {
    for (let x = 0; x < UNIT_W; x++) {
      if (!inHex(x, y)) continue
      const depth = depthInHex(x, y)
      let pixel: number
      if (inWall(x, y, walls)) {
        pixel = wallInk(x, y)
      } else if (depth === 1) {
        pixel = line
      } else {
        // Patches four pixels square, with smaller ones of two scattered over them.
        const large = scatter(x >> 2, y >> 2) % shades.length
        const small = scatter((x >> 1) + 91, (y >> 1) + 17) % 10
        pixel = shades[small < 3 ? (large + 1 + small) % shades.length : large]
      }
      pixels[y * UNIT_W + x] = pixel
    }
  }
  const digits = String(Math.max(0, Math.floor(citizens)))
  const ink = rgb(cityInk(color))
  const width = digits.length * DIGIT_W + (digits.length - 1)
  const left = Math.floor((UNIT_W - width) / 2)
  const top = Math.floor((UNIT_H - DIGIT_H) / 2)
  for (let k = 0; k < digits.length; k++) {
    const rows = DIGITS[digits.charCodeAt(k) - 48]
    for (let y = 0; y < DIGIT_H; y++) {
      for (let x = 0; x < DIGIT_W; x++) {
        if (rows[y][x] === '#') pixels[(top + y) * UNIT_W + left + k * (DIGIT_W + 1) + x] = ink
      }
    }
  }
  return pixels
}

/** A hut, from the side: a thatched roof over wooden walls and a dark door. One letter a colour. */
const HUT_ROWS: readonly string[] = [
  '......kk......',
  '.....kYYk.....',
  '....kYyYYk....',
  '...kYYyYyYk...',
  '..kYyYYYyYYk..',
  '.kYYYyYYyYyYk.',
  'kkkkkkkkkkkkkk',
  '.kbbbbBBbbbbk.',
  '.kbbbBkkBbbbk.',
  '.kbbbBkkBbbbk.',
  '.kkkkkkkkkkkk.',
]
const HUT_INK: Readonly<Record<string, number>> = {
  k: rgb(0x15161c),
  Y: rgb(0xf2dc8a),
  y: rgb(0xd8b048),
  b: rgb(0x8a5a2e),
  B: rgb(0x573618),
}

/** A hut nobody has opened, in the middle of its hex: the land shows all round it. */
export function hutPixels(): Uint32Array {
  const pixels = new Uint32Array(UNIT_W * UNIT_H)
  const left = Math.floor((UNIT_W - HUT_ROWS[0].length) / 2)
  const top = Math.floor((UNIT_H - HUT_ROWS.length) / 2)
  HUT_ROWS.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ink = HUT_INK[row[x]]
      if (ink !== undefined) pixels[(top + y) * UNIT_W + left + x] = ink
    }
  })
  return pixels
}

/** A watchtower, from the side: a roofed platform on a timber frame, with a flag. F is the flag, in its holder's colour. */
const TOWER_ROWS: readonly string[] = [
  '......kFFFF...',
  '......kFFFF...',
  '......kFF.....',
  '......k.......',
  '....kkkkk.....',
  '...kYyYyYk....',
  '..kkkkkkkkk...',
  '...k.....k....',
  '..kbbbbbbbk...',
  '..kBBBBBBBk...',
  '...kbkkkbk....',
  '...kb.k.bk....',
  '...kbk.kbk....',
  '..kb.k.k.bk...',
  '..kbkkkkkbk...',
  '..kbk...kbk...',
  '.kb.......bk..',
  '.kk.......kk..',
]

/** Paler timber than a hut's, so that it shows against dark forest. */
const TOWER_INK: Readonly<Record<string, number>> = { ...HUT_INK, b: rgb(0xd9ae6c), B: rgb(0xa9753f) }

/** A watchtower in the middle of its hex, with its holder's flag (0xRRGGBB): the land shows all round it. */
export function towerPixels(color: number): Uint32Array {
  const pixels = new Uint32Array(UNIT_W * UNIT_H)
  const left = Math.floor((UNIT_W - TOWER_ROWS[0].length) / 2)
  const top = Math.floor((UNIT_H - TOWER_ROWS.length) / 2)
  TOWER_ROWS.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ink = row[x] === 'F' ? rgb(color) : TOWER_INK[row[x]]
      if (ink !== undefined) pixels[(top + y) * UNIT_W + left + x] = ink
    }
  })
  return pixels
}

/** A fort, from the front: a keep with a pennant behind a wall, between two towers. */
const FORT_ROWS: readonly string[] = [
  '........kfff.....',
  '........kff......',
  '.....k.kkk.k.....',
  '.....kSkSkSk.....',
  'k.k.kkSSSMMkk.k.k',
  'kSkSkkSSSMMkkSkMk',
  'kSSMkkSkSkMkkSSMk',
  'kSSMkkSSSMMkkSSMk',
  'kSSMkSkSkSkSkSSMk',
  'kSSMkSSSSSSSkSSMk',
  'kSSMkMMkkkMMkSSMk',
  'kSSMkMMkgkMMkSSMk',
  'kkkkkkkkkkkkkkkkk',
]
const FORT_INK: Readonly<Record<string, number>> = {
  k: rgb(0x15161c),
  f: rgb(0xf6f3ea),
  S: WALL_STONE,
  M: WALL_BODY,
  g: rgb(0x573618),
}

/** A fort: its keep in the middle of the hex, and a stone wall right round the edge, which shows round a unit that stands in it. The land shows between. */
export function fortPixels(): Uint32Array {
  const pixels = new Uint32Array(UNIT_W * UNIT_H)
  for (let y = 0; y < UNIT_H; y++) {
    for (let x = 0; x < UNIT_W; x++) if (inWall(x, y, FORTRESS_PARTS)) pixels[y * UNIT_W + x] = wallInk(x, y)
  }
  const left = Math.floor((UNIT_W - FORT_ROWS[0].length) / 2)
  const top = Math.floor((UNIT_H - FORT_ROWS.length) / 2)
  FORT_ROWS.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ink = FORT_INK[row[x]]
      if (ink !== undefined) pixels[(top + y) * UNIT_W + left + x] = ink
    }
  })
  return pixels
}

const cache = new Map<string, HTMLCanvasElement>()

/** The picture of a unit, or of the stack it tops, as something a canvas can draw. Greyed if it is fortified. */
export function unitSprite(soldier: SoldierId, weapon: number | null, nation: number, count = 1, faded = false): HTMLCanvasElement {
  const pips = Math.min(MOST_PIPS + 1, Math.max(1, count))
  const key = `${soldier}/${weapon ?? '-'}/${nation}/${pips}/${faded ? 'f' : ''}`
  let sprite = cache.get(key)
  if (!sprite) {
    sprite = pixelsToCanvas(stackPixels(soldier, weapon, nation, pips, faded), UNIT_W, UNIT_H)
    cache.set(key, sprite)
  }
  return sprite
}

/** The marks for the units fortified inside a city, as something a canvas can draw. */
export function garrisonSprite(count: number): HTMLCanvasElement {
  const pips = Math.min(MOST_PIPS + 1, count)
  const key = `garrison/${pips}`
  let sprite = cache.get(key)
  if (!sprite) {
    sprite = pixelsToCanvas(garrisonPixels(pips), UNIT_W, UNIT_H)
    cache.set(key, sprite)
  }
  return sprite
}

/** A city, in its holder's colour (null for a free city) with the number of its citizens and so many parts of a Fortress wall, as something a canvas can draw. */
export function citySprite(citizens: number, color: number | null, walls = 0): HTMLCanvasElement {
  const key = `city/${citizens}/${color ?? '-'}/${walls}`
  let sprite = cache.get(key)
  if (!sprite) {
    sprite = pixelsToCanvas(cityPixels(citizens, color, walls), UNIT_W, UNIT_H)
    cache.set(key, sprite)
  }
  return sprite
}

/** A fort, as something a canvas can draw. */
export function fortSprite(): HTMLCanvasElement {
  let sprite = cache.get('fort')
  if (!sprite) {
    sprite = pixelsToCanvas(fortPixels(), UNIT_W, UNIT_H)
    cache.set('fort', sprite)
  }
  return sprite
}

/** A watchtower with its holder's flag, as something a canvas can draw. */
export function towerSprite(color: number): HTMLCanvasElement {
  const key = `tower/${color}`
  let sprite = cache.get(key)
  if (!sprite) {
    sprite = pixelsToCanvas(towerPixels(color), UNIT_W, UNIT_H)
    cache.set(key, sprite)
  }
  return sprite
}

/** A hut, as something a canvas can draw. */
export function hutSprite(): HTMLCanvasElement {
  let sprite = cache.get('hut')
  if (!sprite) {
    sprite = pixelsToCanvas(hutPixels(), UNIT_W, UNIT_H)
    cache.set('hut', sprite)
  }
  return sprite
}
