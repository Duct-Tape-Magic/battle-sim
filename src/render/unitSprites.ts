/**
 * Unit pictures ready to draw on the map.
 *
 * A picture is painted once for each soldier, weapon, nation color and stack
 * size, and kept. A stack shows its top unit, with a pip in the top point of
 * the hexagon for each unit in it. (The foot of the hexagon is where a city's
 * name is written.)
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

/** The pixels of a unit's picture with `count` pips added (none for a unit on its own). */
export function stackPixels(soldier: SoldierId, weapon: number | null, nation: number, count: number): Uint32Array {
  const pixels = paintUnit(soldier, weapon === null ? null : weaponDef(weapon), nation).pixels.slice()
  if (count < 2) return pixels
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
  return pixels
}

const cache = new Map<string, HTMLCanvasElement>()

/** The picture of a unit, or of the stack it tops, as something a canvas can draw. */
export function unitSprite(soldier: SoldierId, weapon: number | null, nation: number, count = 1): HTMLCanvasElement {
  const pips = Math.max(1, count)
  const key = `${soldier}/${weapon ?? '-'}/${nation}/${pips}`
  let sprite = cache.get(key)
  if (!sprite) {
    sprite = pixelsToCanvas(stackPixels(soldier, weapon, nation, pips), UNIT_W, UNIT_H)
    cache.set(key, sprite)
  }
  return sprite
}
