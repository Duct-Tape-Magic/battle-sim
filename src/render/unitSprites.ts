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

import type { SoldierId } from '../data/soldiers.ts'
import { weaponDef } from '../data/weapons.ts'
import { pixelsToCanvas } from './mapImage.ts'
import { rgb } from './palette.ts'
import { inHex } from './pixelHex.ts'
import { COUNTER, inCounter, paintUnit, UNIT_H, UNIT_W } from './unitArt.ts'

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
const CITY_EDGE = rgb(0x15161c)
const CITY_INK_LIGHT = rgb(0xffffff)
const CITY_INK_DARK = rgb(0x15161c)

/** A colour (0xRRGGBB) drawn part of the way toward white (`amount` above 0) or black (below). */
function tint(color: number, amount: number): number {
  const toward = amount > 0 ? 255 : 0
  const part = Math.abs(amount)
  const mix = (channel: number): number => Math.round(channel + (toward - channel) * part)
  return (mix((color >> 16) & 0xff) << 16) | (mix((color >> 8) & 0xff) << 8) | mix(color & 0xff)
}

/**
 * A city, as in Civilization: a box of its holder's colour (0xRRGGBB, or
 * null for a free city, which is grey) with the number of its citizens on
 * it. The box is a unit's counter in size and shape, with a dark line round
 * it, lit from the upper left. The digits are white on a dark colour and
 * dark on a light one.
 */
export function cityPixels(citizens: number, color: number | null): Uint32Array {
  const pixels = new Uint32Array(UNIT_W * UNIT_H)
  const face = color ?? FREE_CITY
  const lit = rgb(tint(face, 0.4))
  const shaded = rgb(tint(face, -0.35))
  for (let y = COUNTER.top; y <= COUNTER.bottom; y++) {
    for (let x = COUNTER.left; x <= COUNTER.right; x++) {
      if (!inCounter(x, y)) continue
      const edge = !inCounter(x - 1, y) || !inCounter(x + 1, y) || !inCounter(x, y - 1) || !inCounter(x, y + 1)
      let pixel = rgb(face)
      if (edge) pixel = CITY_EDGE
      else if (y === COUNTER.bottom - 1 || x === COUNTER.right - 1) pixel = shaded
      else if (y === COUNTER.top + 1 || x === COUNTER.left + 1) pixel = lit
      pixels[y * UNIT_W + x] = pixel
    }
  }
  const digits = String(Math.max(0, Math.floor(citizens)))
  const light = 0.3 * ((face >> 16) & 0xff) + 0.59 * ((face >> 8) & 0xff) + 0.11 * (face & 0xff) > 150
  const ink = light ? CITY_INK_DARK : CITY_INK_LIGHT
  const width = digits.length * DIGIT_W + (digits.length - 1)
  const left = Math.floor((UNIT_W - width) / 2)
  const top = COUNTER.top + Math.floor((COUNTER.bottom - COUNTER.top + 1 - DIGIT_H) / 2)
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

/** A city's box, in its holder's colour (null for a free city) with the number of its citizens, as something a canvas can draw. */
export function citySprite(citizens: number, color: number | null): HTMLCanvasElement {
  const key = `city/${citizens}/${color ?? '-'}`
  let sprite = cache.get(key)
  if (!sprite) {
    sprite = pixelsToCanvas(cityPixels(citizens, color), UNIT_W, UNIT_H)
    cache.set(key, sprite)
  }
  return sprite
}
