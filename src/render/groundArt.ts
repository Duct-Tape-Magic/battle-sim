/**
 * The ground the world is painted on.
 *
 * Every hex has a kind of ground: grass, sand, sea and so on. The ground is
 * not stamped on hex by hex. Its colours come from gentle patterns that run
 * across the whole world, so a plain or a sea reads as one piece, and where
 * two kinds meet each runs a little way into the other.
 *
 * This file says which ground each hex has, what colours each ground uses,
 * and how strongly each pair of grounds mixes at a shared edge.
 */

import { Improvement } from '../data/improvements.ts'
import { Terrain } from '../data/terrain.ts'
import { buildNeighborTable } from '../engine/hex/grid.ts'
import type { Development } from '../engine/map/development.ts'
import type { GameMap } from '../engine/map/types.ts'
import { rgb } from './palette.ts'

export const Ground = {
  /** Outside every hex. */
  None: 0,
  Ocean: 1,
  Coast: 2,
  Lush: 3,
  Plain: 4,
  Dry: 5,
  Sand: 6,
  Tundra: 7,
  Snow: 8,
  LeafFloor: 9,
  PineFloor: 10,
  JungleFloor: 11,
  Marsh: 12,
  /** Farmland: a patchwork of crops (see fieldArt.ts for its colours). */
  Fields: 13,
} as const

export type GroundId = (typeof Ground)[keyof typeof Ground]

export const GROUND_COUNT = 14

export function isWaterGround(ground: number): boolean {
  return ground === Ground.Ocean || ground === Ground.Coast
}

function isGrass(ground: number): boolean {
  return ground === Ground.Lush || ground === Ground.Plain || ground === Ground.Dry
}

// ---------------------------------------------------------------------------
// Which ground each hex has
// ---------------------------------------------------------------------------

function grassGround(wet: number): GroundId {
  if (wet < 0.32) return Ground.Dry
  return wet > 0.6 ? Ground.Lush : Ground.Plain
}

/**
 * The ground under every hex of a map, from its terrain, its climate and
 * what lies around it. Given what has been built, farmland shows as fields.
 */
export function hexGrounds(map: GameMap, development?: Development): Uint8Array {
  const n = map.width * map.height
  const neighbors = buildNeighborTable(map)
  const grounds = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    if (development && development.improvements[i] === Improvement.Farmland) {
      grounds[i] = Ground.Fields
      continue
    }
    switch (map.terrain[i]) {
      case Terrain.Ocean:
        grounds[i] = Ground.Ocean
        break
      case Terrain.Coast:
        grounds[i] = Ground.Coast
        break
      case Terrain.Grassland:
        // Grassland is green; plains are the dry, golden grass.
        grounds[i] = map.moisture[i] > 0.6 ? Ground.Lush : Ground.Plain
        break
      case Terrain.Plains:
        grounds[i] = Ground.Dry
        break
      case Terrain.Forest:
        grounds[i] = map.temperature[i] < 0.45 ? Ground.PineFloor : Ground.LeafFloor
        break
      case Terrain.Jungle:
        grounds[i] = Ground.JungleFloor
        break
      case Terrain.Desert:
        grounds[i] = Ground.Sand
        break
      case Terrain.Wetland:
        grounds[i] = Ground.Marsh
        break
      case Terrain.Tundra:
        grounds[i] = Ground.Tundra
        break
      case Terrain.Hills:
      case Terrain.Mountain:
        grounds[i] = highGround(map, neighbors, i)
        break
      default:
        grounds[i] = Ground.Snow
    }
  }
  return grounds
}

/**
 * Hills and mountains stand on the same ground as the open country beside
 * them: sand in a desert, bare earth in the cold, grass otherwise. That keeps
 * a range looking like one range. Deep inside a range, with no open ground
 * in reach, the local climate decides.
 */
function highGround(map: GameMap, neighbors: Int32Array, index: number): GroundId {
  let sandy = 0
  let cold = 0
  let snowy = 0
  let green = 0
  let warmth = map.temperature[index]
  let wet = map.moisture[index]
  let count = 1
  for (let d = 0; d < 6; d++) {
    const j = neighbors[index * 6 + d]
    if (j < 0) continue
    const t = map.terrain[j]
    if (t === Terrain.Ocean || t === Terrain.Coast) continue
    warmth += map.temperature[j]
    wet += map.moisture[j]
    count++
    if (t === Terrain.Desert) sandy++
    else if (t === Terrain.Tundra) cold++
    else if (t === Terrain.Snow) {
      cold++
      snowy++
    } else if (t !== Terrain.Hills && t !== Terrain.Mountain) green++
  }
  warmth /= count
  wet /= count

  if (sandy >= 2 && sandy > green && sandy > cold) return Ground.Sand
  if (cold >= 2 && cold > green && cold > sandy) {
    // Only mountains go fully white; cold hills keep some bare earth showing.
    return snowy >= 3 && map.terrain[index] === Terrain.Mountain ? Ground.Snow : Ground.Tundra
  }
  if (green >= 2 && green > sandy && green > cold) return grassGround(wet)
  if (warmth < 0.14) return map.terrain[index] === Terrain.Mountain ? Ground.Snow : Ground.Tundra
  if (warmth < 0.28) return Ground.Tundra
  return wet < 0.26 && warmth > 0.52 ? Ground.Sand : grassGround(wet)
}

// ---------------------------------------------------------------------------
// Colours
// ---------------------------------------------------------------------------

/** Tones in a ramp, darkest first. The middle one is the plain colour of the ground. */
export const RAMP_SIZE = 7
export const RAMP_BASE = 3

const RAMP_HEX: Readonly<Record<number, readonly number[]>> = {
  [Ground.Ocean]: [0x122a55, 0x15305e, 0x183565, 0x1c3d72, 0x234a84, 0x2b5a98, 0x3a6cae],
  [Ground.Coast]: [0x1f5290, 0x235a9c, 0x2762a6, 0x2c6cb2, 0x3c80c4, 0x5a9cd8, 0x7ab4e4],
  [Ground.Lush]: [0x26602a, 0x2f702e, 0x3f8734, 0x4c9a3a, 0x60ae48, 0x7cc45a, 0xa2d874],
  [Ground.Plain]: [0x2f6a2a, 0x3c7a2e, 0x519236, 0x62a63e, 0x78b84c, 0x92cc5c, 0xb4de78],
  // The straw gold of the plains: plainly not grassland, and not yet sand.
  [Ground.Dry]: [0x6c6a2c, 0x828038, 0x9a9442, 0xb6aa50, 0xc8be62, 0xd8ce78, 0xe8de94],
  [Ground.Sand]: [0x9a7a48, 0xb8985a, 0xcaab60, 0xdfc67a, 0xeeda98, 0xf6e6ae, 0xfdf2c8],
  [Ground.Tundra]: [0x5e6450, 0x767c5e, 0x868c6e, 0xa2a68a, 0xb8bca0, 0xcdd0b8, 0xe2e6dc],
  [Ground.Snow]: [0x94a8c4, 0xb0c2d8, 0xccd9e7, 0xe9eff5, 0xf6f9fc, 0xffffff, 0xffffff],
  [Ground.LeafFloor]: [0x1a3e1e, 0x224e22, 0x2a5c26, 0x356f2c, 0x417d34, 0x4c8a3a, 0x5a9a44],
  [Ground.PineFloor]: [0x173a26, 0x1e452a, 0x25502e, 0x2f6238, 0x3a7042, 0x457c4c, 0x528a58],
  [Ground.JungleFloor]: [0x0a3020, 0x0e3a22, 0x124426, 0x1b5830, 0x26693c, 0x327a48, 0x408c54],
  [Ground.Marsh]: [0x254436, 0x2f5240, 0x3d6c48, 0x4f8556, 0x649a60, 0x7aae6c, 0x94c27c],
  [Ground.Fields]: [0x3c6a2a, 0x4e8030, 0x64983a, 0x7cb048, 0x94c25a, 0xacd270, 0xc6e08c],
}

/** All ramps in one list: the colour of tone t of ground g is RAMPS[g * RAMP_SIZE + t]. */
export const RAMPS: Uint32Array = (() => {
  const ramps = new Uint32Array(GROUND_COUNT * RAMP_SIZE)
  for (let g = 1; g < GROUND_COUNT; g++) {
    for (let t = 0; t < RAMP_SIZE; t++) ramps[g * RAMP_SIZE + t] = rgb(RAMP_HEX[g][t])
  }
  return ramps
})()

/** One tone of one ground. 0 is the darkest and RAMP_SIZE - 1 the lightest. */
export function groundTone(ground: number, tone: number): number {
  return RAMPS[ground * RAMP_SIZE + tone]
}

/**
 * How each ground is mottled. The world carries a slowly changing "tone",
 * measured here from about -127 to 127. Below `low` a ground shows its darker
 * shade, above `high` its lighter one, and in between its plain colour.
 * `darkSpeck` and `lightSpeck` are how many pixels in 256 get a stray darker
 * or lighter dot.
 */
export interface Mottle {
  readonly low: number
  readonly high: number
  readonly darkSpeck: number
  readonly lightSpeck: number
}

const CALM: Mottle = { low: -44, high: 50, darkSpeck: 0, lightSpeck: 0 }

export const MOTTLE: readonly Mottle[] = (() => {
  const list: Mottle[] = []
  for (let g = 0; g < GROUND_COUNT; g++) list.push(CALM)
  list[Ground.Lush] = { low: -26, high: 30, darkSpeck: 5, lightSpeck: 5 }
  list[Ground.Plain] = { low: -26, high: 30, darkSpeck: 5, lightSpeck: 5 }
  list[Ground.Dry] = { low: -24, high: 32, darkSpeck: 5, lightSpeck: 6 }
  list[Ground.Sand] = { low: -40, high: 26, darkSpeck: 2, lightSpeck: 5 }
  list[Ground.Tundra] = { low: -26, high: 32, darkSpeck: 4, lightSpeck: 3 }
  list[Ground.Snow] = { low: -34, high: 20, darkSpeck: 1, lightSpeck: 0 }
  list[Ground.LeafFloor] = { low: -24, high: 40, darkSpeck: 4, lightSpeck: 2 }
  list[Ground.PineFloor] = { low: -24, high: 40, darkSpeck: 4, lightSpeck: 2 }
  list[Ground.JungleFloor] = { low: -24, high: 40, darkSpeck: 4, lightSpeck: 2 }
  list[Ground.Marsh] = { low: -28, high: 34, darkSpeck: 5, lightSpeck: 3 }
  return list
})()

// ---------------------------------------------------------------------------
// How two grounds mix where they meet
// ---------------------------------------------------------------------------

/**
 * `reach` is how many pixels one ground may run into the other at most.
 * `dither` roughens the line between them with a checker pattern.
 */
export interface Blend {
  readonly reach: number
  readonly dither: number
}

const SHORELINE: Blend = { reach: 2.3, dither: 0 }
const DEPTHS: Blend = { reach: 6.7, dither: 0.95 }
const MEADOWS: Blend = { reach: 5.9, dither: 1.5 }
const FROST: Blend = { reach: 5.4, dither: 0.7 }
const COUNTRY: Blend = { reach: 4.3, dither: 0.7 }
/** Fields end at a hedge or a fence, so they keep closer to their own hex than wild ground does. */
const FARM_EDGE: Blend = { reach: 2.4, dither: 0.5 }

/** How two different grounds mix. The answer is the same whichever way round they are given. */
export function blendOf(a: number, b: number): Blend {
  const waterA = isWaterGround(a)
  const waterB = isWaterGround(b)
  if (waterA && waterB) return DEPTHS
  if (waterA || waterB) return SHORELINE
  if (a === Ground.Fields || b === Ground.Fields) return FARM_EDGE
  if (isGrass(a) && isGrass(b)) return MEADOWS
  if ((a === Ground.Snow && b === Ground.Tundra) || (a === Ground.Tundra && b === Ground.Snow)) {
    return FROST
  }
  return COUNTRY
}
