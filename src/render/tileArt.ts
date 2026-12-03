/**
 * The terrain tiles, drawn by code.
 *
 * Every tile is a 28 x 32 picture of one hex. There is no image file: each
 * tile is painted here pixel by pixel from a small palette, the way early
 * strategy games did it. Each kind of ground gets several variants so that a
 * large forest or sea does not look like one stamp repeated.
 *
 * The pictures are the same on every device because the "random" touches
 * come from a fixed seed.
 */

import { Terrain } from '../data/terrain.ts'
import { Rng } from '../engine/core/rng.ts'
import { buildNeighborTable } from '../engine/hex/grid.ts'
import type { GameMap } from '../engine/map/types.ts'
import { COAST_BASE, OCEAN_BASE, rgb } from './palette.ts'
import { HEX_H, HEX_PIXELS, HEX_W, inHex } from './pixelHex.ts'

/** How many different pictures each kind of tile has. */
export const TILE_VARIANTS = 6

/**
 * The kinds of tile. Some terrain types have more than one look depending on
 * the climate: a forest is leafy where it is warm and pine where it is cool.
 */
export const TileStyle = {
  Ocean: 0,
  Coast: 1,
  GrassLush: 2,
  GrassPlain: 3,
  GrassDry: 4,
  ForestLeafy: 5,
  ForestPine: 6,
  Jungle: 7,
  HillsGreen: 8,
  HillsArid: 9,
  HillsCold: 10,
  MountainGreen: 11,
  MountainArid: 12,
  MountainCold: 13,
  MountainPolar: 14,
  Desert: 15,
  Wetland: 16,
  Tundra: 17,
  Snow: 18,
} as const

export type TileStyleId = (typeof TileStyle)[keyof typeof TileStyle]

const TILE_STYLE_COUNT = 19

export interface TileArt {
  /** tiles[style][variant] holds 28 x 32 pixels; 0 where the box is outside the hex. */
  readonly tiles: readonly (readonly Uint32Array[])[]
}

/**
 * Which look every hex of a map gets, from its terrain, its climate and the
 * ground around it.
 */
export function tileStyles(map: GameMap): Uint8Array {
  const n = map.width * map.height
  const neighbors = buildNeighborTable(map)
  const styles = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    const terrain = map.terrain[i]
    if (terrain === Terrain.Hills || terrain === Terrain.Mountain) {
      styles[i] = highGroundStyle(map, neighbors, i)
    } else {
      styles[i] = openGroundStyle(terrain, map.temperature[i], map.moisture[i])
    }
  }
  return styles
}

function openGroundStyle(terrain: number, warmth: number, wet: number): TileStyleId {
  switch (terrain) {
    case Terrain.Ocean:
      return TileStyle.Ocean
    case Terrain.Coast:
      return TileStyle.Coast
    case Terrain.Grassland:
      if (wet < 0.32) return TileStyle.GrassDry
      return wet > 0.6 ? TileStyle.GrassLush : TileStyle.GrassPlain
    case Terrain.Forest:
      return warmth < 0.45 ? TileStyle.ForestPine : TileStyle.ForestLeafy
    case Terrain.Jungle:
      return TileStyle.Jungle
    case Terrain.Desert:
      return TileStyle.Desert
    case Terrain.Wetland:
      return TileStyle.Wetland
    case Terrain.Tundra:
      return TileStyle.Tundra
    default:
      return TileStyle.Snow
  }
}

/**
 * Hills and mountains take their colours from the open ground beside them:
 * sandy in a desert, pale in the cold, green otherwise. That keeps a range
 * looking like one range. Deep inside a range, with no open ground in reach,
 * the local climate decides.
 */
function highGroundStyle(map: GameMap, neighbors: Int32Array, index: number): TileStyleId {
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

  let look: 'green' | 'arid' | 'cold' | 'polar'
  if (sandy >= 2 && sandy > green && sandy > cold) look = 'arid'
  else if (cold >= 2 && cold > green && cold > sandy) look = snowy >= 3 ? 'polar' : 'cold'
  else if (green >= 2 && green > sandy && green > cold) look = 'green'
  else if (warmth < 0.14) look = 'polar'
  else if (warmth < 0.28) look = 'cold'
  else look = wet < 0.26 && warmth > 0.52 ? 'arid' : 'green'

  if (map.terrain[index] === Terrain.Hills) {
    if (look === 'arid') return TileStyle.HillsArid
    return look === 'green' ? TileStyle.HillsGreen : TileStyle.HillsCold
  }
  if (look === 'arid') return TileStyle.MountainArid
  if (look === 'polar') return TileStyle.MountainPolar
  return look === 'cold' ? TileStyle.MountainCold : TileStyle.MountainGreen
}

/** A well-mixed number from a hex index, for picking variants. */
export function hashIndex(index: number, salt: number): number {
  let h = Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(salt + 1, 0x85ebca6b)
  h ^= h >>> 15
  h = Math.imul(h, 0x2c1b3c6d)
  h ^= h >>> 12
  h = Math.imul(h, 0x297a2d39)
  h ^= h >>> 15
  return h >>> 0
}

let cachedArt: TileArt | null = null

/** All tiles, painted once and then reused. */
export function tileArt(): TileArt {
  if (cachedArt) return cachedArt
  const tiles: Uint32Array[][] = []
  for (let style = 0; style < TILE_STYLE_COUNT; style++) {
    const variants: Uint32Array[] = []
    for (let v = 0; v < TILE_VARIANTS; v++) {
      const tile = new Uint32Array(HEX_PIXELS)
      paintTile(tile, style as TileStyleId, v, new Rng(`tile-art/${style}/${v}`))
      variants.push(tile)
    }
    tiles.push(variants)
  }
  cachedArt = { tiles }
  return cachedArt
}

// ---------------------------------------------------------------------------
// Painting tools
// ---------------------------------------------------------------------------

type Tile = Uint32Array

function put(tile: Tile, x: number, y: number, color: number): void {
  if (inHex(x, y)) tile[y * HEX_W + x] = color
}

function fill(tile: Tile, color: number): void {
  for (let y = 0; y < HEX_H; y++) {
    for (let x = 0; x < HEX_W; x++) put(tile, x, y, color)
  }
}

/** Sprinkle short horizontal strokes. */
function dashes(tile: Tile, rng: Rng, count: number, color: number, maxLength: number): void {
  for (let k = 0; k < count; k++) {
    const y = 1 + rng.int(HEX_H - 2)
    const x = rng.int(HEX_W)
    const length = 1 + rng.int(maxLength)
    for (let i = 0; i < length; i++) put(tile, x + i, y, color)
  }
}

/** Draw a small picture given as rows of letters; each letter names a colour. */
function stamp(
  tile: Tile,
  rows: readonly string[],
  colors: Readonly<Record<string, number>>,
  left: number,
  top: number,
): void {
  for (let j = 0; j < rows.length; j++) {
    const line = rows[j]
    for (let i = 0; i < line.length; i++) {
      const color = colors[line[i]]
      if (color !== undefined) put(tile, left + i, top + j, color)
    }
  }
}

/**
 * Pick spots inside the hex that keep at least `spacing` pixels apart,
 * returned from the top of the tile to the bottom so that things lower down
 * are drawn in front.
 */
function scatter(rng: Rng, spacing: number, tries: number): { x: number; y: number }[] {
  const spots: { x: number; y: number }[] = []
  for (let k = 0; k < tries; k++) {
    const x = rng.int(HEX_W)
    const y = 1 + rng.int(HEX_H - 2)
    if (!inHex(x, y)) continue
    let clear = true
    for (const s of spots) {
      const dx = s.x - x
      const dy = s.y - y
      if (dx * dx + dy * dy < spacing * spacing) {
        clear = false
        break
      }
    }
    if (clear) spots.push({ x, y })
  }
  return spots.sort((a, b) => a.y - b.y || a.x - b.x)
}

interface Ground {
  readonly base: number
  readonly light: number
  readonly dark: number
}

function ground(tile: Tile, rng: Rng, g: Ground, lightCount: number, darkCount: number): void {
  fill(tile, g.base)
  dashes(tile, rng, lightCount, g.light, 2)
  dashes(tile, rng, darkCount, g.dark, 2)
}

// ---------------------------------------------------------------------------
// Colours
// ---------------------------------------------------------------------------

const GROUND = {
  lush: { base: rgb(0x4c9a3a), light: rgb(0x60ae48), dark: rgb(0x3f8734) },
  plain: { base: rgb(0x62a63e), light: rgb(0x78b84c), dark: rgb(0x519236) },
  dry: { base: rgb(0x9cac4a), light: rgb(0xb4c05c), dark: rgb(0x84963e) },
  sand: { base: rgb(0xdfc67a), light: rgb(0xeeda98), dark: rgb(0xcaab60) },
  tundra: { base: rgb(0xa2a68a), light: rgb(0xb8bca0), dark: rgb(0x868c6e) },
  snow: { base: rgb(0xe9eff5), light: rgb(0xffffff), dark: rgb(0xccd9e7) },
  leafFloor: { base: rgb(0x356f2c), light: rgb(0x417d34), dark: rgb(0x2a5c26) },
  pineFloor: { base: rgb(0x2f6238), light: rgb(0x3a7042), dark: rgb(0x25502e) },
  jungleFloor: { base: rgb(0x1b5830), light: rgb(0x26693c), dark: rgb(0x124426) },
  marsh: { base: rgb(0x4f8556), light: rgb(0x649a60), dark: rgb(0x3d6c48) },
} as const satisfies Record<string, Ground>

// ---------------------------------------------------------------------------
// Water
// ---------------------------------------------------------------------------

const WAVE = ['.xx..', 'x..xx']

function paintOcean(tile: Tile, rng: Rng, variant: number): void {
  fill(tile, rgb(OCEAN_BASE))
  dashes(tile, rng, 5, rgb(0x183565), 3)
  dashes(tile, rng, 3, rgb(0x234a84), 3)
  // Only some variants carry a wave, so open sea stays calm.
  if (variant % 2 === 0) {
    stamp(tile, WAVE, { x: rgb(0x2b5a98) }, 5 + rng.int(14), 6 + rng.int(18))
  }
}

function paintCoast(tile: Tile, rng: Rng, variant: number): void {
  fill(tile, rgb(COAST_BASE))
  dashes(tile, rng, 5, rgb(0x2762a6), 3)
  dashes(tile, rng, 6, rgb(0x3c80c4), 3)
  if (variant % 3 !== 2) {
    stamp(tile, WAVE, { x: rgb(0x5a9cd8) }, 5 + rng.int(14), 6 + rng.int(18))
  }
}

// ---------------------------------------------------------------------------
// Open ground
// ---------------------------------------------------------------------------

const TUFT = ['a.a', '.b.']

function paintGrass(tile: Tile, rng: Rng, g: Ground, tip: number, root: number): void {
  ground(tile, rng, g, 14, 10)
  for (const spot of scatter(rng, 8, 14).slice(0, 5)) {
    stamp(tile, TUFT, { a: tip, b: root }, spot.x - 1, spot.y)
  }
}

function paintDesert(tile: Tile, rng: Rng): void {
  const g = GROUND.sand
  ground(tile, rng, g, 14, 6)
  // Dunes: a sunlit crest with a line of shadow under it.
  const crest = rgb(0xf6e6ae)
  const shadow = rgb(0xb8985a)
  for (const spot of scatter(rng, 9, 24).slice(0, 3)) {
    const length = 8 + rng.int(5)
    const left = spot.x - (length >> 1)
    for (let i = 0; i < length; i++) {
      const t = (2 * i) / (length - 1) - 1
      const y = spot.y + Math.round(1.6 * t * t)
      put(tile, left + i, y - 1, crest)
      put(tile, left + i, y, shadow)
    }
  }
  dashes(tile, rng, 2, rgb(0xa88a52), 1)
}

function paintTundra(tile: Tile, rng: Rng): void {
  ground(tile, rng, GROUND.tundra, 12, 12)
  dashes(tile, rng, 5, rgb(0x767c5e), 2)
  // Patches of old snow.
  const snow = rgb(0xe8eef2)
  const shade = rgb(0xc2ccd4)
  for (const spot of scatter(rng, 8, 16).slice(0, 4)) {
    const length = 3 + rng.int(3)
    for (let i = 0; i < length; i++) {
      put(tile, spot.x + i, spot.y, snow)
      if (i > 0 && i < length - 1 && rng.chance(0.7)) put(tile, spot.x + i, spot.y - 1, snow)
      if (i > 0) put(tile, spot.x + i, spot.y + 1, shade)
    }
  }
  dashes(tile, rng, 2, rgb(0x64665e), 2)
}

function paintSnow(tile: Tile, rng: Rng): void {
  const g = GROUND.snow
  fill(tile, g.base)
  dashes(tile, rng, 10, g.light, 3)
  dashes(tile, rng, 6, g.dark, 2)
  // Drifts: curved lines of blue shadow.
  const shadow = rgb(0xb7c8dc)
  for (const spot of scatter(rng, 9, 20).slice(0, 3)) {
    const length = 6 + rng.int(5)
    const left = spot.x - (length >> 1)
    for (let i = 0; i < length; i++) {
      const t = (2 * i) / (length - 1) - 1
      const y = spot.y + Math.round(1.4 * t * t)
      put(tile, left + i, y, shadow)
      put(tile, left + i, y - 1, g.light)
    }
  }
}

function paintWetland(tile: Tile, rng: Rng): void {
  ground(tile, rng, GROUND.marsh, 10, 12)
  const water = rgb(0x3472a6)
  const glint = rgb(0x80b9df)
  const mud = rgb(0x2f5240)
  // Standing pools: wide, shallow ovals with a muddy lower rim.
  for (const pool of scatter(rng, 8, 40).slice(0, 4)) {
    const length = 7 + rng.int(5)
    const left = pool.x - (length >> 1)
    for (let i = 0; i < length; i++) {
      const inner = i > 0 && i < length - 1
      const core = i > 1 && i < length - 2
      if (core) put(tile, left + i, pool.y - 1, water)
      put(tile, left + i, pool.y, water)
      if (inner) put(tile, left + i, pool.y + 1, water)
      if (core) put(tile, left + i, pool.y + 2, mud)
    }
    put(tile, left + 2, pool.y, glint)
    put(tile, left + 3, pool.y, glint)
    put(tile, left + 3, pool.y - 1, glint)
  }
  // Reeds with brown heads.
  const stem = rgb(0xaec060)
  const head = rgb(0x7c5a2e)
  for (const spot of scatter(rng, 5, 40).slice(0, 7)) {
    put(tile, spot.x, spot.y - 2, head)
    put(tile, spot.x, spot.y - 1, stem)
    put(tile, spot.x, spot.y, stem)
    put(tile, spot.x + 2, spot.y - 1, head)
    put(tile, spot.x + 2, spot.y, stem)
  }
}

// ---------------------------------------------------------------------------
// Woods
// ---------------------------------------------------------------------------

const LEAFY_BIG = ['..hhh..', '.hhhmm.', 'hhhmmmd', 'hhmmmdd', '.mmmdd.', '..ddd..', '...t...']
const LEAFY_SMALL = ['.hhm.', 'hhmmd', 'hmmdd', '.mdd.', '..t..']
const PINE_BIG = [
  '...h...',
  '..hmd..',
  '..hmd..',
  '.hhmdd.',
  '..hmd..',
  '.hhmdd.',
  'hhmmmdd',
  '...t...',
]
const PINE_SMALL = ['..h..', '.hmd.', '.hmd.', 'hhmdd', '..t..']

function paintLeafyForest(tile: Tile, rng: Rng): void {
  ground(tile, rng, GROUND.leafFloor, 8, 10)
  const greens = [
    { h: rgb(0x62b048), m: rgb(0x3b8a36), d: rgb(0x226a2c), t: rgb(0x4a321e) },
    { h: rgb(0x78ba4c), m: rgb(0x4a963a), d: rgb(0x2c7230), t: rgb(0x4a321e) },
  ]
  for (const spot of scatter(rng, 5.6, 220)) {
    const colors = greens[rng.int(greens.length)]
    if (rng.chance(0.7)) stamp(tile, LEAFY_BIG, colors, spot.x - 3, spot.y - 4)
    else stamp(tile, LEAFY_SMALL, colors, spot.x - 2, spot.y - 2)
  }
}

function paintPineForest(tile: Tile, rng: Rng): void {
  ground(tile, rng, GROUND.pineFloor, 8, 10)
  const colors = { h: rgb(0x4c9668), m: rgb(0x2a7050), d: rgb(0x174c38), t: rgb(0x3a281a) }
  for (const spot of scatter(rng, 5.4, 220)) {
    if (rng.chance(0.72)) stamp(tile, PINE_BIG, colors, spot.x - 3, spot.y - 5)
    else stamp(tile, PINE_SMALL, colors, spot.x - 2, spot.y - 3)
  }
}

const PALM = ['f.f.f', '.fff.', 'f.t.f', '..t..']

function paintJungle(tile: Tile, rng: Rng): void {
  ground(tile, rng, GROUND.jungleFloor, 6, 8)
  const bright = rgb(0x66c858)
  const mid = rgb(0x2c9a48)
  const dark = rgb(0x146c36)
  const spark = rgb(0xa6e064)
  // A canopy of overlapping tree crowns.
  for (const spot of scatter(rng, 4.4, 260)) {
    const r = 2 + rng.int(2)
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r + 1) continue
        const slant = dx + dy
        const color = slant <= -r ? bright : slant >= r ? dark : mid
        put(tile, spot.x + dx, spot.y + dy, color)
      }
    }
    if (rng.chance(0.5)) put(tile, spot.x - 1, spot.y - 1, spark)
  }
  for (const spot of scatter(rng, 10, 12).slice(0, 2)) {
    stamp(tile, PALM, { f: spark, t: rgb(0x6a4a28) }, spot.x - 2, spot.y - 2)
  }
}

// ---------------------------------------------------------------------------
// High ground
// ---------------------------------------------------------------------------

interface MoundColors {
  readonly top: number
  readonly light: number
  readonly mid: number
  readonly dark: number
  readonly shadow: number
}

/** A rounded hill lit from the upper left. */
function mound(tile: Tile, cx: number, baseY: number, w: number, h: number, c: MoundColors): void {
  for (let k = 0; k < h; k++) {
    const y = baseY - (h - 1) + k
    const u = (h - k - 0.5) / h // 1 at the crown, 0 at the foot
    const half = Math.max(1, Math.round(w * Math.sqrt(1 - u)))
    for (let x = cx - half; x <= cx + half; x++) {
      const across = (x - (cx - half)) / (2 * half) + (0.3 * k) / h
      let color = across < 0.42 ? c.light : across < 0.78 ? c.mid : c.dark
      if (k === 0 || (x === cx - half && k < h - 1)) color = c.top
      put(tile, x, y, color)
    }
  }
  for (let x = cx - (w >> 1); x <= cx + w + 1; x++) put(tile, x, baseY + 1, c.shadow)
}

function paintHills(tile: Tile, rng: Rng, g: Ground, c: MoundColors, snowy: boolean): void {
  ground(tile, rng, g, 10, 8)
  const spots = [
    { x: 8 + rng.int(3), y: 12 + rng.int(2), w: 6 + rng.int(2), h: 6 + rng.int(2) },
    { x: 18 + rng.int(3), y: 17 + rng.int(3), w: 6 + rng.int(2), h: 6 + rng.int(2) },
    { x: 10 + rng.int(6), y: 25 + rng.int(2), w: 6 + rng.int(2), h: 5 + rng.int(2) },
  ]
  if (rng.chance(0.5)) spots[0].x = 27 - spots[0].x
  if (rng.chance(0.5)) spots[1].x = 27 - spots[1].x
  spots.sort((a, b) => a.y - b.y)
  for (const s of spots) {
    mound(tile, s.x, s.y, s.w, s.h, c)
    if (snowy) {
      // A dusting of snow on the crown.
      for (let dx = -2; dx <= 1; dx++) put(tile, s.x + dx, s.y - s.h + 1, rgb(0xffffff))
      put(tile, s.x - 2, s.y - s.h + 2, rgb(0xeef2f6))
      put(tile, s.x - 1, s.y - s.h + 2, rgb(0xeef2f6))
    }
  }
}

interface RockColors {
  readonly light: number
  readonly crag: number
  readonly dark: number
  readonly snow: number
  readonly snowShade: number
}

/** A pointed peak: sunlit face on the left, shadow on the right, snow on top. */
function peak(
  tile: Tile,
  rng: Rng,
  apexX: number,
  apexY: number,
  height: number,
  slope: number,
  snowRows: number,
  c: RockColors,
): void {
  let ridge = apexX
  for (let j = 0; j < height; j++) {
    const half = Math.round(j * slope)
    if (j > 1 && rng.chance(0.4)) ridge++
    const ridgeHere = Math.min(ridge, apexX + half)
    for (let x = apexX - half; x <= apexX + 1 + half; x++) {
      const sunlit = x <= ridgeHere
      let color = sunlit ? c.light : c.dark
      if (sunlit && j > snowRows && rng.chance(0.12)) color = c.crag
      const snowLine = snowRows + ((x & 1) === 0 ? 1 : 0)
      if (j < snowLine) color = sunlit ? c.snow : c.snowShade
      put(tile, x, apexY + j, color)
    }
  }
}

function paintMountain(
  tile: Tile,
  rng: Rng,
  g: Ground,
  c: RockColors,
  snowShare: number,
): void {
  ground(tile, rng, g, 8, 10)
  const mainX = 11 + rng.int(6)
  const side = rng.chance(0.5) ? 1 : -1
  const peaks = [
    { x: mainX, y: 3 + rng.int(2), h: 15 + rng.int(2), slope: 0.68 },
    { x: mainX + side * (7 + rng.int(2)), y: 11 + rng.int(2), h: 10 + rng.int(2), slope: 0.72 },
    { x: mainX - side * (4 + rng.int(4)), y: 17 + rng.int(2), h: 8 + rng.int(2), slope: 0.76 },
  ]
  peaks.sort((a, b) => a.y + a.h - (b.y + b.h))
  for (const p of peaks) {
    peak(tile, rng, p.x, p.y, p.h, p.slope, Math.round(p.h * snowShare), c)
  }
}

const HILL_GREEN: MoundColors = {
  top: rgb(0xcce084),
  light: rgb(0xa6c462),
  mid: rgb(0x7a9e48),
  dark: rgb(0x527836),
  shadow: rgb(0x3c622e),
}
const HILL_ARID: MoundColors = {
  top: rgb(0xf6e2a6),
  light: rgb(0xdcb874),
  mid: rgb(0xc29a5a),
  dark: rgb(0x9c7a44),
  shadow: rgb(0xb4925a),
}
const HILL_COLD: MoundColors = {
  top: rgb(0xe2e6dc),
  light: rgb(0xc2c6b0),
  mid: rgb(0xa0a48c),
  dark: rgb(0x7a7e68),
  shadow: rgb(0x70745e),
}

const ROCK_GREY: RockColors = {
  light: rgb(0xb6bac2),
  crag: rgb(0x9498a2),
  dark: rgb(0x5c606e),
  snow: rgb(0xffffff),
  snowShade: rgb(0xc2cee0),
}
const ROCK_ARID: RockColors = {
  light: rgb(0xcc9e70),
  crag: rgb(0xb08458),
  dark: rgb(0x85593c),
  snow: rgb(0xf6ecd6),
  snowShade: rgb(0xc4ae90),
}
const ROCK_POLAR: RockColors = {
  light: rgb(0xd2dae6),
  crag: rgb(0xb4c0d2),
  dark: rgb(0x8494ae),
  snow: rgb(0xffffff),
  snowShade: rgb(0xc6d4e6),
}

// ---------------------------------------------------------------------------

function paintTile(tile: Tile, style: TileStyleId, variant: number, rng: Rng): void {
  switch (style) {
    case TileStyle.Ocean:
      return paintOcean(tile, rng, variant)
    case TileStyle.Coast:
      return paintCoast(tile, rng, variant)
    case TileStyle.GrassLush:
      return paintGrass(tile, rng, GROUND.lush, rgb(0x74c054), rgb(0x357a2e))
    case TileStyle.GrassPlain:
      return paintGrass(tile, rng, GROUND.plain, rgb(0x8cc858), rgb(0x478632))
    case TileStyle.GrassDry:
      return paintGrass(tile, rng, GROUND.dry, rgb(0xcccc70), rgb(0x768a38))
    case TileStyle.ForestLeafy:
      return paintLeafyForest(tile, rng)
    case TileStyle.ForestPine:
      return paintPineForest(tile, rng)
    case TileStyle.Jungle:
      return paintJungle(tile, rng)
    case TileStyle.HillsGreen:
      return paintHills(tile, rng, GROUND.plain, HILL_GREEN, false)
    case TileStyle.HillsArid:
      return paintHills(tile, rng, GROUND.sand, HILL_ARID, false)
    case TileStyle.HillsCold:
      return paintHills(tile, rng, GROUND.tundra, HILL_COLD, true)
    case TileStyle.MountainGreen:
      return paintMountain(tile, rng, GROUND.plain, ROCK_GREY, 0.3)
    case TileStyle.MountainArid:
      return paintMountain(tile, rng, GROUND.sand, ROCK_ARID, 0.14)
    case TileStyle.MountainCold:
      return paintMountain(tile, rng, GROUND.tundra, ROCK_GREY, 0.5)
    case TileStyle.MountainPolar:
      return paintMountain(tile, rng, GROUND.snow, ROCK_POLAR, 0.7)
    case TileStyle.Desert:
      return paintDesert(tile, rng)
    case TileStyle.Wetland:
      return paintWetland(tile, rng)
    case TileStyle.Tundra:
      return paintTundra(tile, rng)
    case TileStyle.Snow:
      return paintSnow(tile, rng)
  }
}
