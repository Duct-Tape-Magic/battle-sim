/**
 * The riot over a city in disorder (22 December 2026, the user's: "Let's add
 * a riot animation on top of cities that are in disorder"): a crowd in the
 * street that jumps and shouts, with torches and a placard, a stone in the
 * air, and fires on the roofs behind with smoke going up.
 *
 * Drawn by code in art pixels, the size of a hex, like the rest of the map.
 * It is a loop of `RIOT_FRAMES` pictures.
 */

import { rgb, rgba } from './palette.ts'
import { HEX_H, HEX_W, inHex } from './pixelHex.ts'

export const RIOT_FRAMES = 8
/** How long each picture shows, in milliseconds. */
export const RIOT_FRAME = 130

const EDGE = 0x0b1220
const SKIN = [0xf0c49a, 0xb87a4e, 0xe0a878, 0x8a5a3a]
const HAIR = [0x3a2618, 0x17120f, 0xc88a3a, 0x241a16]
const CLOTHES = [0xd8483a, 0x3f7fd0, 0xe8c24a, 0x57a860]
const LEGS = 0x2c3348
const WOOD = 0x8a5f34
const BOARD = 0xf4ecd8
const INK = 0xc2261c
const FLAME = [0xfff2a8, 0xffc23c, 0xf57a1e, 0xc93a16]

/** h hair, s skin, c clothes, l legs. The arms go up, and come down again. */
const UP = ['s...s', 'c.h.c', 'ccscc', '.ccc.', '.ccc.', '.l.l.']
const DOWN = ['.....', '..h..', '..s.s', '.cccc', 'cccc.', 's.l.l']

/** Where each of the crowd stands (left edge and feet), and where in the loop they jump. */
const CROWD = [
  { x: 3, feet: 23, beat: 0 },
  { x: 9, feet: 25, beat: 3 },
  { x: 15, feet: 24, beat: 6 },
  { x: 20, feet: 22, beat: 1 },
]
/** The fires, by the middle of their foot, and how tall they stand. */
const FIRES = [
  { x: 7, y: 13, tall: 6, beat: 0 },
  { x: 20, y: 11, tall: 5, beat: 3 },
]

/** One picture of the riot, as canvas pixels. */
export function riotPixels(frame: number): Uint32Array {
  const pixels = new Uint32Array(HEX_W * HEX_H)
  const put = (x: number, y: number, color: number): void => {
    if (x >= 0 && y >= 0 && x < HEX_W && y < HEX_H && inHex(x, y)) pixels[y * HEX_W + x] = color
  }
  const at = ((frame % RIOT_FRAMES) + RIOT_FRAMES) % RIOT_FRAMES

  // Smoke first: it goes up behind everything, thinner as it climbs.
  for (const fire of FIRES) {
    for (let puff = 0; puff < 2; puff++) {
      const age = (at + fire.beat + puff * (RIOT_FRAMES / 2)) % RIOT_FRAMES
      const x = fire.x + (age % 4 < 2 ? 0 : 1)
      const y = fire.y - fire.tall - Math.floor(age / 2) - 1
      const color = rgba(0x3c4048, 210 - age * 20)
      for (const [dx, dy] of [[0, 0], [-1, 0], [0, -1], [1, 0], [-1, -1]]) put(x + dx, y + dy, color)
    }
  }

  // What is solid is drawn on its own, so that a dark edge can be put round all of it.
  const solid = new Map<number, number>()
  const mark = (x: number, y: number, color: number): void => {
    solid.set(y * HEX_W + x, color)
  }
  for (const fire of FIRES) {
    const tall = fire.tall + [0, 1, -1, 0, 1, 0, -1, 1][(at + fire.beat) % RIOT_FRAMES]
    for (let up = 0; up < tall; up++) {
      const half = up === 0 ? 1 : up < tall / 2 ? 2 : up < tall - 1 ? 1 : 0
      // The tongue leans one way and the other.
      const lean = up > tall / 2 ? ((at + fire.beat) % 4 < 2 ? 1 : 0) : 0
      for (let dx = -half; dx <= half; dx++) {
        const heat = Math.min(3, Math.abs(dx) + (up > tall - 3 ? 2 : up > 2 ? 1 : 0))
        mark(fire.x + dx + lean, fire.y - up, FLAME[heat])
      }
    }
  }
  CROWD.forEach((one, who) => {
    const beat = (at + one.beat) % RIOT_FRAMES
    const jumping = beat % 4 < 2
    const picture = jumping ? UP : DOWN
    const top = one.feet - picture.length + 1 - (beat % 4 === 1 ? 1 : 0)
    picture.forEach((row, dy) => {
      for (let dx = 0; dx < row.length; dx++) {
        const part = row[dx]
        if (part === '.') continue
        mark(one.x + dx, top + dy, part === 'h' ? HAIR[who] : part === 's' ? SKIN[who] : part === 'l' ? LEGS : CLOTHES[who])
      }
    })
    const hand = { x: one.x + 4, y: top + (jumping ? 0 : 2) }
    if (who === 1) {
      // A placard.
      for (let up = 1; up <= 3; up++) mark(hand.x, hand.y - up, WOOD)
      for (let dy = 0; dy < 4; dy++) for (let dx = -2; dx <= 3; dx++) mark(hand.x + dx, hand.y - 7 + dy, BOARD)
      mark(hand.x, hand.y - 7 + 1, INK)
      mark(hand.x + 1, hand.y - 7 + 1, INK)
      mark(hand.x, hand.y - 7 + 2, INK)
      mark(hand.x + 1, hand.y - 7 + 2, INK)
    } else if (who === 3 || who === 0) {
      // A torch, whose flame flickers.
      const side = who === 0 ? one.x : hand.x
      const y = jumping ? top : top + 2
      const base = who === 0 && !jumping ? one.x + 4 : side
      mark(base, y - 1, WOOD)
      mark(base, y - 2, FLAME[1])
      mark(base, y - 3, FLAME[at % 2 === 0 ? 0 : 2])
      if (at % 2 === 0) mark(base, y - 4, FLAME[2])
    }
  })
  // A stone in the air, thrown from the crowd at the fires.
  if (at < 6) mark(14 + at, 16 - Math.round(at * 2.2 - at * at * 0.3), 0xc9ced8)

  for (const key of solid.keys()) {
    const x = key % HEX_W
    const y = (key - x) / HEX_W
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!solid.has((y + dy) * HEX_W + x + dx)) put(x + dx, y + dy, rgb(EDGE))
  }
  for (const [key, color] of solid) put(key % HEX_W, Math.floor(key / HEX_W), rgb(color))
  return pixels
}
