/**
 * Unit pictures ready to draw on the map.
 *
 * A picture is painted once for each soldier, weapon, nation color, stack
 * size and state, and kept. A stack shows its top unit, with a pip above
 * the counter, in the top point of the hexagon, for each unit in it. (The
 * foot of the hexagon is where a city's name is written.) A fortified unit
 * is drawn greyed. Units fortified in a city are not drawn at all: the city
 * shows, with a pip for each of them.
 */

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
/** How far a fortified unit's colours go toward grey, and toward white: enough to tell, not enough to hide whose it is. */
const FADE_GREY = 0.5
const FADE_PALE = 0.2

/** Draw `count` pips, each with a dark line round it, in the top point of a hex-sized picture. */
function addPips(pixels: Uint32Array, count: number): void {
  const width = count * PIP_SIZE + (count - 1) * PIP_GAP
  const left = (UNIT_W - width) / 2
  const isPip = (x: number, y: number): boolean => {
    if (y < PIP_TOP || y >= PIP_TOP + PIP_SIZE || x < left || x >= left + width) return false
    return (x - left) % (PIP_SIZE + PIP_GAP) < PIP_SIZE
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

const cache = new Map<string, HTMLCanvasElement>()

/** The picture of a unit, or of the stack it tops, as something a canvas can draw. Greyed if it is fortified. */
export function unitSprite(soldier: SoldierId, weapon: number | null, nation: number, count = 1, faded = false): HTMLCanvasElement {
  const pips = Math.max(1, count)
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
  const key = `garrison/${count}`
  let sprite = cache.get(key)
  if (!sprite) {
    sprite = pixelsToCanvas(garrisonPixels(count), UNIT_W, UNIT_H)
    cache.set(key, sprite)
  }
  return sprite
}
