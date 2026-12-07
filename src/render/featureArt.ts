/**
 * The things that stand on the ground: trees, tufts of grass, dunes, waves,
 * and the hills and mountains themselves.
 *
 * Small things are sprites: tiny pictures drawn once and stamped wherever
 * the world calls for them. Hills and mountains are drawn fresh for every
 * hex, so no two ranges look quite alike. Everything is lit from the upper
 * left. Nothing here is loaded from a file.
 */

import { clamp } from '../engine/core/math.ts'
import type { Rng } from '../engine/core/rng.ts'
import { Ground, groundTone, RAMP_BASE } from './groundArt.ts'
import { hash2 } from './noise.ts'
import { rgb } from './palette.ts'
import { HEX_H, HEX_W } from './pixelHex.ts'

// ---------------------------------------------------------------------------
// Sprites
// ---------------------------------------------------------------------------

export interface Sprite {
  readonly width: number
  readonly height: number
  /** The pixel of the sprite that sits on its spot in the world. */
  readonly anchorX: number
  readonly anchorY: number
  /** Row by row; 0 is clear. */
  readonly pixels: Uint32Array
}

/** A sprite from rows of letters; each letter names a colour and anything else is clear. */
function sprite(
  rows: readonly string[],
  colors: Readonly<Record<string, number>>,
  anchorX?: number,
  anchorY?: number,
): Sprite {
  const height = rows.length
  const width = rows[0].length
  const pixels = new Uint32Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const color = colors[rows[y][x]]
      if (color !== undefined) pixels[y * width + x] = color
    }
  }
  return {
    width,
    height,
    anchorX: anchorX ?? width >> 1,
    anchorY: anchorY ?? height >> 1,
    pixels,
  }
}

/** Pick from a list with a hash, so the same spot always gets the same choice. */
function choose<T>(items: readonly T[], h: number): T {
  return items[h % items.length]
}

// --- Trees -----------------------------------------------------------------

const LEAFY_BIG = ['..hhh..', '.hhhhm.', 'hhhmmmd', 'hhmmmdd', '.mmmddk', '..dddk.', '...t...']
const LEAFY_MID = ['.hhh..', 'hhhmm.', 'hhmmmd', '.mmddk', '..ddk.', '..t...']
const LEAFY_SMALL = ['.hhm.', 'hhmmd', 'hmmdd', '.mdk.', '..t..']

const PINE_BIG = [
  '...h...',
  '..hmd..',
  '..hmd..',
  '.hhmdd.',
  '..hmd..',
  '.hhmddk',
  'hhmmmdk',
  '...t...',
]
const PINE_MID = ['..h..', '.hmd.', '.hmd.', 'hhmdd', '.hmd.', 'hhmdk', '..t..']
const PINE_SMALL = ['..h..', '.hmd.', '.hmd.', 'hhmdk', '..t..']

const TRUNK = rgb(0x143a1c)
const LEAFY_TINTS = [
  { h: rgb(0x62b048), m: rgb(0x3b8a36), d: rgb(0x226a2c), k: rgb(0x174f22), t: TRUNK },
  { h: rgb(0x78ba4c), m: rgb(0x4a963a), d: rgb(0x2c7230), k: rgb(0x1c5626), t: TRUNK },
  { h: rgb(0x569e40), m: rgb(0x347c30), d: rgb(0x1f5e28), k: rgb(0x15481e), t: TRUNK },
]
const PINE_TINTS = [
  { h: rgb(0x4c9668), m: rgb(0x2a7050), d: rgb(0x174c38), k: rgb(0x0f382a), t: rgb(0x0b2a20) },
  { h: rgb(0x448a5a), m: rgb(0x266848), d: rgb(0x154632), k: rgb(0x0e3426), t: rgb(0x0b2a20) },
]

// trees[tint][size], sizes largest first.
const LEAFY_TREES = LEAFY_TINTS.map((tint) => [
  sprite(LEAFY_BIG, tint),
  sprite(LEAFY_MID, tint),
  sprite(LEAFY_SMALL, tint),
])
const PINE_TREES = PINE_TINTS.map((tint) => [
  sprite(PINE_BIG, tint),
  sprite(PINE_MID, tint),
  sprite(PINE_SMALL, tint),
])

/** A round jungle crown, bright where the light catches it. */
function crown(radius: number, bright: number, mid: number, dark: number, deep: number): Sprite {
  const size = 2 * radius + 1
  const pixels = new Uint32Array(size * size)
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dy * dy > radius * radius + 1) continue
      const slant = dx + dy
      let color = slant <= -radius ? bright : slant >= radius ? dark : mid
      if (slant >= 2 * radius - 1) color = deep
      pixels[(dy + radius) * size + dx + radius] = color
    }
  }
  return { width: size, height: size, anchorX: radius, anchorY: radius, pixels }
}

const JUNGLE_CROWNS = [
  crown(3, rgb(0x66c858), rgb(0x2c9a48), rgb(0x146c36), rgb(0x0c4a2a)),
  crown(2, rgb(0x66c858), rgb(0x2c9a48), rgb(0x146c36), rgb(0x0c4a2a)),
  crown(3, rgb(0x58b850), rgb(0x248a42), rgb(0x106030), rgb(0x0a4226)),
  crown(2, rgb(0x7ad060), rgb(0x34a64c), rgb(0x18743a), rgb(0x0c4a2a)),
]
const PALM = sprite(['f.f.f', '.fff.', 'f.t.f', '..t..'], { f: rgb(0xa6e064), t: rgb(0x6a4a28) })
const JUNGLE_GIANT = sprite(
  ['..sss..', '.sbbbm.', 'sbbmmmd', 'bbmmmdd', '.mmmddk', '..ddkk.'],
  { s: rgb(0xa6e064), b: rgb(0x66c858), m: rgb(0x2c9a48), d: rgb(0x146c36), k: rgb(0x0c4a2a) },
)

/**
 * The tree for a spot of woodland floor, or null for a gap in the trees.
 * `grove` is a slowly changing number from -1 to 1, so neighbouring trees
 * tend to share a colour.
 */
export function treeFor(ground: number, h: number, grove: number): Sprite | null {
  const roll = h & 0xff
  const pick = (h >>> 8) & 0xff
  if (ground === Ground.LeafFloor) {
    if (roll < 14) return null
    const tint = grove > 0.3 ? 1 : grove < -0.35 ? 2 : pick < 200 ? 0 : 1
    const size = pick % 10 < 6 ? 0 : pick % 10 < 9 ? 1 : 2
    return LEAFY_TREES[tint][size]
  }
  if (ground === Ground.PineFloor) {
    if (roll < 12) return null
    const tint = grove > 0.1 ? 0 : 1
    const size = pick % 10 < 6 ? 0 : pick % 10 < 9 ? 1 : 2
    return PINE_TREES[tint][size]
  }
  if (ground === Ground.JungleFloor) {
    if (roll < 6) return null
    if (roll < 14) return PALM
    if (roll < 24) return JUNGLE_GIANT
    return choose(JUNGLE_CROWNS, pick)
  }
  return null
}

const OLIVE_TINT = { h: rgb(0x9aae58), m: rgb(0x72883e), d: rgb(0x52682e), k: rgb(0x3c4e24), t: rgb(0x4a3a22) }
const OLIVE_TREES = [sprite(LEAFY_MID, OLIVE_TINT), sprite(LEAFY_SMALL, OLIVE_TINT)]
const STUNTED_PINE = sprite(['.h.', 'hmd', '.t.'], PINE_TINTS[1])

/**
 * A tree standing out in the open, or null. `copse` is a slowly changing
 * number from -1 to 1: where it runs high the trees gather into a little
 * wood, and elsewhere there is only the odd one.
 */
export function loneTreeFor(ground: number, h: number, copse: number): Sprite | null {
  const roll = h & 0xff
  const pick = (h >>> 8) & 0xff
  switch (ground) {
    case Ground.Lush:
      if (roll >= (copse > 0.34 ? 150 : 9)) return null
      return LEAFY_TREES[pick % 3][1 + (pick % 2)]
    case Ground.Plain:
      if (roll >= (copse > 0.42 ? 120 : 6)) return null
      return LEAFY_TREES[pick % 2][1 + (pick % 2)]
    case Ground.Dry:
      if (roll >= (copse > 0.5 ? 70 : 4)) return null
      return OLIVE_TREES[pick % 2]
    case Ground.Marsh:
      if (roll >= (copse > 0.3 ? 60 : 8)) return null
      return LEAFY_TREES[2][2]
    case Ground.Tundra:
      if (roll >= (copse > 0.4 ? 56 : 5)) return null
      return pick % 3 === 0 ? PINE_TREES[1][2] : STUNTED_PINE
    default:
      return null
  }
}

// --- Small things on open ground ---------------------------------------------

interface Tuft {
  readonly tip: number
  readonly root: number
}

function tufts(t: Tuft): Sprite[] {
  const colors = { a: t.tip, b: t.root }
  return [
    sprite(['a.a', '.b.'], colors),
    sprite(['a.a', '.b.'], colors),
    sprite(['a...a', '.a.a.', '..b..'], colors),
    sprite(['.a', 'ab'], colors),
    sprite(['a', 'b'], colors),
    sprite(['a.', '.b'], colors),
  ]
}

const TUFTS_LUSH = tufts({ tip: rgb(0x7cc45a), root: rgb(0x2f702e) })
const TUFTS_PLAIN = tufts({ tip: rgb(0x92cc5c), root: rgb(0x3c7a2e) })
const TUFTS_DRY = tufts({ tip: rgb(0xd4d47a), root: rgb(0x708438) })
const TUFTS_MARSH = tufts({ tip: rgb(0x8cb868), root: rgb(0x2f5240) })

const FLOWERS = [
  sprite(['f', 's'], { f: rgb(0xf4e262), s: rgb(0x3c7a2e) }),
  sprite(['f', 's'], { f: rgb(0xf6f4e2), s: rgb(0x3c7a2e) }),
  sprite(['f.', '.f'], { f: rgb(0xf4e262) }),
  sprite(['f', 's'], { f: rgb(0xe8a0c4), s: rgb(0x3c7a2e) }),
]
const BUSH = sprite(['.hh.', 'hmmd', '.dd.'], {
  h: rgb(0x6cb850),
  m: rgb(0x3f8c3a),
  d: rgb(0x24642c),
})
const PEBBLES = [
  sprite(['lg', 'gd'], { l: rgb(0xc6cad0), g: rgb(0x9a9ea8), d: rgb(0x60646e) }),
  sprite(['.l.', 'lgd'], { l: rgb(0xc6cad0), g: rgb(0x9a9ea8), d: rgb(0x60646e) }),
  sprite(['lg'], { l: rgb(0xb4b8be), g: rgb(0x7c808a) }),
]
const BARE_EARTH = [
  sprite(['.ee.', 'eeed', '.dd.'], { e: rgb(0xb4a260), d: rgb(0x94864a) }),
  sprite(['ee', 'ed'], { e: rgb(0xb4a260), d: rgb(0x94864a) }),
]

/** A dune: a sunlit crest with shadow falling away under it. */
function dune(length: number, sag: number): Sprite {
  const crest = rgb(0xfdf2c8)
  const lit = rgb(0xf6e6ae)
  const shadow = rgb(0xb8985a)
  const shade = rgb(0xcaab60)
  const height = sag + 4
  const pixels = new Uint32Array(length * height)
  for (let i = 0; i < length; i++) {
    const t = (2 * i) / (length - 1) - 1
    const y = Math.round(sag * t * t)
    const inner = Math.abs(t) < 0.75
    pixels[y * length + i] = inner ? crest : lit
    pixels[(y + 1) * length + i] = shadow
    if (inner && ((i + y) & 1) === 0) pixels[(y + 2) * length + i] = shade
    if (Math.abs(t) < 0.4 && ((i + y) & 1) === 1) pixels[(y + 3) * length + i] = shade
  }
  return { width: length, height, anchorX: length >> 1, anchorY: 1, pixels }
}

const DUNES = [dune(9, 1), dune(11, 2), dune(13, 2), dune(8, 1), dune(12, 1)]
const SAND_MARKS = [
  sprite(['.ll.', 's..s'], { l: rgb(0xf6e6ae), s: rgb(0xcaab60) }),
  sprite(['lll', '.ss'], { l: rgb(0xf6e6ae), s: rgb(0xcaab60) }),
  sprite(['ss.', '..s'], { s: rgb(0xcaab60) }),
  sprite(['l.l'], { l: rgb(0xf6e6ae) }),
]
const SAND_ROCKS = [
  sprite(['.l.', 'lmd'], { l: rgb(0xd0a878), m: rgb(0xa67c50), d: rgb(0x7a5638) }),
  sprite(['lm', 'md'], { l: rgb(0xd0a878), m: rgb(0xa67c50), d: rgb(0x7a5638) }),
]
const DRY_SHRUB = sprite(['g.g', '.b.'], { g: rgb(0x8c9a4a), b: rgb(0x6a5a34) })

/** A patch of old snow with a line of shade under it. */
function snowPatch(length: number): Sprite {
  const snow = rgb(0xf6f9fc)
  const shade = rgb(0xb0c2d8)
  const pixels = new Uint32Array(length * 3)
  for (let i = 0; i < length; i++) {
    if (i > 0 && i < length - 1) pixels[i] = snow
    pixels[length + i] = snow
    if (i > 0) pixels[2 * length + i] = shade
  }
  pixels[0] = 0
  return { width: length, height: 3, anchorX: length >> 1, anchorY: 1, pixels }
}

const SNOW_PATCHES = [snowPatch(4), snowPatch(5), snowPatch(6), snowPatch(3)]
const TUNDRA_SHRUBS = [
  sprite(['g.g', '.b.'], { g: rgb(0x6a7a52), b: rgb(0x4a5038) }),
  sprite(['gg', 'bg'], { g: rgb(0x6a7a52), b: rgb(0x4a5038) }),
  sprite(['r'], { r: rgb(0xb07a4a) }),
  sprite(['y.', '.y'], { y: rgb(0xc8c078) }),
]

/** A snow drift: a curved line of blue shadow with light along its top. */
function drift(length: number): Sprite {
  const light = rgb(0xffffff)
  const shadow = rgb(0xb0c2d8)
  const soft = rgb(0xccd9e7)
  const pixels = new Uint32Array(length * 4)
  for (let i = 0; i < length; i++) {
    const t = (2 * i) / (length - 1) - 1
    const y = Math.round(1.4 * t * t)
    pixels[y * length + i] = light
    pixels[(y + 1) * length + i] = shadow
    if (Math.abs(t) < 0.6 && ((i + y) & 1) === 0) pixels[(y + 2) * length + i] = soft
  }
  return { width: length, height: 4, anchorX: length >> 1, anchorY: 1, pixels }
}

const DRIFTS = [drift(7), drift(9), drift(11), drift(6)]
const ICE_MARKS = [
  sprite(['s..', '.s.', '..s'], { s: rgb(0xb0c2d8) }),
  sprite(['..s', '.s.', 's..'], { s: rgb(0xccd9e7) }),
  sprite(['ss'], { s: rgb(0xccd9e7) }),
  sprite(['s', 's'], { s: rgb(0xccd9e7) }),
]

const REEDS = [
  sprite(['h..', 's.h', 's.s'], { h: rgb(0x7c5a2e), s: rgb(0xaec060) }),
  sprite(['h', 's', 's'], { h: rgb(0x7c5a2e), s: rgb(0xaec060) }),
  sprite(['.h', 'hs', 'ss'], { h: rgb(0x7c5a2e), s: rgb(0x9cb258) }),
]

/**
 * The small thing, if any, for a spot of open ground. Most spots stay bare
 * so the eye gets some rest. `bloom` is a slowly changing number from -1 to
 * 1: where it runs high on grass, wild flowers of one colour take over.
 */
export function detailFor(ground: number, h: number, bloom = 0): Sprite | null {
  const roll = h & 0xff
  const pick = (h >>> 8) & 0xffff
  if (bloom > 0.4 && (ground === Ground.Lush || ground === Ground.Plain) && roll < 190) {
    // A meadow in flower: mostly one colour, picked by how strong the bloom is.
    return pick % 5 === 0 ? choose(FLOWERS, pick) : FLOWERS[bloom > 0.62 ? 3 : bloom > 0.5 ? 1 : 0]
  }
  switch (ground) {
    case Ground.Lush:
      if (roll < 150) return choose(TUFTS_LUSH, pick)
      if (roll < 172) return choose(FLOWERS, pick)
      if (roll < 180) return BUSH
      return null
    case Ground.Plain:
      if (roll < 150) return choose(TUFTS_PLAIN, pick)
      if (roll < 162) return choose(FLOWERS, pick)
      if (roll < 168) return BUSH
      if (roll < 172) return choose(PEBBLES, pick)
      return null
    case Ground.Dry:
      if (roll < 130) return choose(TUFTS_DRY, pick)
      if (roll < 152) return choose(BARE_EARTH, pick)
      if (roll < 162) return choose(PEBBLES, pick)
      if (roll < 168) return DRY_SHRUB
      return null
    case Ground.Sand:
      if (roll < 96) return choose(SAND_MARKS, pick)
      if (roll < 108) return choose(SAND_ROCKS, pick)
      if (roll < 114) return DRY_SHRUB
      return null
    case Ground.Tundra:
      if (roll < 56) return choose(TUNDRA_SHRUBS, pick)
      if (roll < 70) return choose(PEBBLES, pick)
      return null
    case Ground.Snow:
      if (roll < 60) return choose(ICE_MARKS, pick)
      return null
    case Ground.Marsh:
      if (roll < 96) return choose(REEDS, pick)
      if (roll < 150) return choose(TUFTS_MARSH, pick)
      return null
    default:
      return null
  }
}

/** The larger, rarer thing for a spot of open ground: a dune, a drift, a patch of snow. */
export function landmarkFor(ground: number, h: number): Sprite | null {
  const roll = h & 0xff
  const pick = (h >>> 8) & 0xffff
  switch (ground) {
    case Ground.Sand:
      return roll < 150 ? choose(DUNES, pick) : null
    case Ground.Snow:
      return roll < 120 ? choose(DRIFTS, pick) : null
    case Ground.Tundra:
      return roll < 76 ? choose(SNOW_PATCHES, pick) : null
    default:
      return null
  }
}

// --- Water -------------------------------------------------------------------

function waterMarks(ground: number): Sprite[] {
  const dark = groundTone(ground, RAMP_BASE - 1)
  const light = groundTone(ground, RAMP_BASE + 1)
  const crest = groundTone(ground, RAMP_BASE + 2)
  return [
    sprite(['.xx..', 'x..xx'], { x: crest }),
    sprite(['.xx..', 'x..xx'], { x: light }),
    sprite(['xx...', '..xxx'], { x: light }),
    sprite(['ddd'], { d: dark }),
    sprite(['dddd'], { d: dark }),
    sprite(['dd'], { d: dark }),
    sprite(['lll'], { l: light }),
    sprite(['ll'], { l: light }),
  ]
}

const OCEAN_MARKS = waterMarks(Ground.Ocean)
const COAST_MARKS = waterMarks(Ground.Coast)

const ICE = rgb(0xf6f9fc)
const ICE_SHADE = rgb(0xa8c0dc)
/** Ice adrift on a cold sea. */
export const FLOES: readonly Sprite[] = [
  sprite(['.ww.', 'wwww', '.sss'], { w: ICE, s: ICE_SHADE }),
  sprite(['ww.', 'www', 'sss'], { w: ICE, s: ICE_SHADE }),
  sprite(['ww', 'ss'], { w: ICE, s: ICE_SHADE }),
  sprite(['.www.', 'wwwww', 'wwwws', '.sss.'], { w: ICE, s: ICE_SHADE }),
  sprite(['w', 's'], { w: ICE, s: ICE_SHADE }),
]

/** The ripple, if any, for a spot of water. */
export function waveFor(ground: number, h: number): Sprite | null {
  const roll = h & 0xff
  const pick = (h >>> 8) & 0xffff
  if (ground === Ground.Ocean) return roll < 150 ? choose(OCEAN_MARKS, pick) : null
  if (ground === Ground.Coast) return roll < 170 ? choose(COAST_MARKS, pick) : null
  return null
}

// ---------------------------------------------------------------------------
// Special resources
// ---------------------------------------------------------------------------

/** A sprite with a dark line drawn round it, so that it reads on any ground. */
function outlined(inner: Sprite, line: number): Sprite {
  const width = inner.width + 2
  const height = inner.height + 2
  const pixels = new Uint32Array(width * height)
  const filled = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < inner.width && y < inner.height && inner.pixels[y * inner.width + x] !== 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const ix = x - 1
      const iy = y - 1
      if (filled(ix, iy)) pixels[y * width + x] = inner.pixels[iy * inner.width + ix]
      else if (filled(ix - 1, iy) || filled(ix + 1, iy) || filled(ix, iy - 1) || filled(ix, iy + 1)) pixels[y * width + x] = line
    }
  }
  return { width, height, anchorX: width >> 1, anchorY: height >> 1, pixels }
}

const INK = rgb(0x1a1c26)
const SEA_INK = rgb(0x143258)

/** The picture of each special resource, by its key (see SPECIALS in src/data/land.ts). */
export const SPECIAL_SPRITES: Readonly<Record<string, Sprite>> = {
  fish: outlined(
    sprite(['..lll...s', '.lelll.ss', 'llllllss.', '.sssss.ss', '..sss...s'], {
      l: rgb(0xeef2f6),
      s: rgb(0xaebccc),
      e: rgb(0x1a1c26),
    }),
    SEA_INK,
  ),
  game: outlined(
    sprite(['a.a.....', '.aa.....', '.hh.....', '.hbbbbb.', '..bbbbbt', '..bbbbb.', '..d..d..', '..d..d..'], {
      a: rgb(0xeadfc4),
      h: rgb(0xb87a44),
      b: rgb(0xa8683a),
      t: rgb(0xf4f0e4),
      d: rgb(0x5c3a22),
    }),
    INK,
  ),
  gems: outlined(
    sprite(['..c....', '.cwc.m.', '..c.mwm', '.g...m.', 'gwg....', '.g.....'], {
      c: rgb(0x3cd8f0),
      m: rgb(0xf062c4),
      g: rgb(0x58e07a),
      w: rgb(0xffffff),
    }),
    INK,
  ),
  coal: outlined(
    sprite(['..kk...', '.kgkk.k', 'kkkkkkk', 'kgkkkgk', '.kkkkk.'], { k: rgb(0x24242c), g: rgb(0x62626e) }),
    rgb(0x08080c),
  ),
  gold: outlined(
    sprite(['..yy...', '.ywyy.y', 'yyyyoyy', '.oyyoo.'], { y: rgb(0xf6cc2e), w: rgb(0xfff6b0), o: rgb(0xb8881a) }),
    INK,
  ),
  oasis: outlined(
    sprite(['.ggg.gg..', 'g..tg..g.', '...t.....', '...t.....', '.bbtbbbb.', 'bbwbbbbbb', '.bbbbbbb.'], {
      g: rgb(0x3a9a3e),
      t: rgb(0x7a5a30),
      b: rgb(0x3a8ad2),
      w: rgb(0xa4d6f4),
    }),
    INK,
  ),
  oil: outlined(
    sprite(['..kkkk..', '.kkpkkkk', 'kkkkkbkk', '.kkkkkk.'], { k: rgb(0x16161c), p: rgb(0x7a56ac), b: rgb(0x3274a8) }),
    rgb(0x3a3024),
  ),
  herds: outlined(
    sprite(['.a......', 'hbbb....', '.bbb.a..', '.d.dhbbb', '.....bbb', '.....d.d'], {
      a: rgb(0xeadfc4),
      h: rgb(0x9a7650),
      b: rgb(0x8a6846),
      d: rgb(0x4a3422),
    }),
    INK,
  ),
  seals: outlined(
    sprite(['..ss....', '.sssss..', 'sdssssss', '.ssss.ss'], { s: rgb(0x727a8c), d: rgb(0x1a1c26) }),
    rgb(0x2c3040),
  ),
  horses: outlined(
    sprite(['......mh.', '.....mhhh', 'tbbbbbh..', 'tbbbbbb..', '.bbbbbb..', '.d....d..', '.d....d..'], {
      m: rgb(0x3a2414),
      h: rgb(0xa8642e),
      b: rgb(0x9a5a2c),
      t: rgb(0x3a2414),
      d: rgb(0x4a2c16),
    }),
    INK,
  ),
}

/** The mark of grassland with rich soil, which gives Production: a clump of ripe grain. */
export const RICH_SOIL: Sprite = outlined(
  sprite(['y.y.y', 'yoyoy', '.g.g.', '.g.g.'], { y: rgb(0xf4d848), o: rgb(0xd0a422), g: rgb(0x8a7a2c) }),
  rgb(0x2a3a1a),
)

// ---------------------------------------------------------------------------
// Hills and mountains
// ---------------------------------------------------------------------------

/** Room around the hex box that a hill or mountain may hang over into. */
export const FEATURE_PAD = 5
export const FEATURE_W = HEX_W + 2 * FEATURE_PAD
export const FEATURE_H = HEX_H + 2 * FEATURE_PAD

/**
 * A scratch picture a little larger than one hex. Painters use the hex's own
 * coordinates: (0, 0) is the top-left corner of the hex box.
 */
export type FeatureBuffer = Uint32Array

export function newFeatureBuffer(): FeatureBuffer {
  return new Uint32Array(FEATURE_W * FEATURE_H)
}

function put(buf: FeatureBuffer, x: number, y: number, color: number): void {
  const bx = x + FEATURE_PAD
  const by = y + FEATURE_PAD
  if (bx >= 0 && bx < FEATURE_W && by >= 0 && by < FEATURE_H) buf[by * FEATURE_W + bx] = color
}

function get(buf: FeatureBuffer, x: number, y: number): number {
  const bx = x + FEATURE_PAD
  const by = y + FEATURE_PAD
  return bx >= 0 && bx < FEATURE_W && by >= 0 && by < FEATURE_H ? buf[by * FEATURE_W + bx] : 0
}

/** The world's slow change of tone at a pixel of this hex, from -1 to 1. */
export type ToneAt = (x: number, y: number) => number

/**
 * A rounded rise in the ground. Its sides flatten out into the land around
 * it instead of ending in a line, and it is shaded in the ground's own
 * colours: light on the upper left, dark low on the right.
 */
function rise(
  buf: FeatureBuffer,
  cx: number,
  base: number,
  halfWidth: number,
  height: number,
  ground: number,
  toneAt: ToneAt,
  strength: number,
): void {
  const from = Math.ceil(cx - halfWidth)
  const to = Math.floor(cx + halfWidth)
  for (let x = from; x <= to; x++) {
    const u = (x - cx) / halfWidth
    const across = 1 - u * u
    // A full, rounded back whose ends still flatten out into the ground.
    const swell = across * Math.sqrt(across)
    const top = Math.round(base - height * swell)
    // The near edge bows toward the viewer.
    const bottom = Math.round(base + 1.6 * across)
    const span = Math.max(1, bottom - top)
    for (let y = top; y <= bottom; y++) {
      const down = (y - top) / span
      // Slopes die away at the very ends and at the foot of the sunny side.
      const fade = Math.min(1, 3.2 * swell) * (u < 0 ? 1 - 0.55 * down * down * down : 1)
      let light = (0.08 - 1.25 * u - 1.05 * (down - 0.36)) * fade * strength
      light += 0.14 * toneAt(x, y)
      light += ((x + y) & 1) === 0 ? 0.04 : -0.04
      let step = Math.round(light * 2.9)
      // The skyline: bright where it faces the sun, dark where it turns away.
      if (y === top && swell > 0.12) step += u < 0.25 ? 1 : -1
      step = clamp(step, -3, 3)
      // Where the rise is no different from flat ground, let the real ground show.
      if (step === 0 && (swell < 0.3 || down > 0.8)) continue
      put(buf, x, y, groundTone(ground, RAMP_BASE + step))
    }
  }
  // A soft shadow on the ground at the lower right.
  const shadow = groundTone(ground, RAMP_BASE - 1)
  const deep = groundTone(ground, RAMP_BASE - 2)
  for (let x = Math.round(cx - halfWidth * 0.1); x <= Math.round(cx + halfWidth * 1.2); x++) {
    const u = (x - cx) / halfWidth
    const y = Math.round(base + 1.6 * Math.max(0, 1 - u * u)) + 1
    if (get(buf, x, y) === 0) put(buf, x, y, u > 0.15 && u < 0.9 && ((x + y) & 1) === 0 ? deep : shadow)
    if (u > 0.1 && u < 1 && get(buf, x, y + 1) === 0 && ((x + y) & 1) === 1) put(buf, x, y + 1, shadow)
  }
}

/** Rolling hills: a few broad rises, the far ones drawn first. */
export function paintHills(buf: FeatureBuffer, rng: Rng, ground: number, toneAt: ToneAt): void {
  const flip = rng.chance(0.5)
  const side = (x: number): number => (flip ? HEX_W - 1 - x : x)
  const rises = [
    { x: side(8 + rng.int(3)), base: 12 + rng.int(3), half: 7 + rng.int(2), height: 6 + rng.int(2) },
    { x: side(20 + rng.int(3)), base: 11 + rng.int(3), half: 5 + rng.int(2), height: 4 + rng.int(2) },
    { x: side(17 + rng.int(4)), base: 21 + rng.int(3), half: 8 + rng.int(2), height: 7 + rng.int(2) },
    { x: side(7 + rng.int(3)), base: 24 + rng.int(3), half: 5 + rng.int(2), height: 4 + rng.int(2) },
  ]
  if (rng.chance(0.35)) rises.pop()
  rises.sort((a, b) => a.base - b.base)
  for (const r of rises) rise(buf, r.x, r.base, r.half, r.height, ground, toneAt, 1)

  // A little something on the slopes: a rock or two, or a bush where it is green.
  const green = ground === Ground.Lush || ground === Ground.Plain
  const extras = 1 + rng.int(3)
  for (let k = 0; k < extras; k++) {
    const r = rises[rng.int(rises.length)]
    const x = Math.round(r.x - r.half * 0.5 + rng.float() * r.half)
    const y = r.base - 1 - rng.int(Math.max(1, r.height - 2))
    if (green && rng.chance(0.5)) stampInto(buf, BUSH, x, y)
    else stampInto(buf, rockFor(ground, rng.uint32()), x, y)
  }
}

function stampInto(buf: FeatureBuffer, s: Sprite, x: number, y: number): void {
  for (let j = 0; j < s.height; j++) {
    for (let i = 0; i < s.width; i++) {
      const color = s.pixels[j * s.width + i]
      if (color !== 0) put(buf, x - s.anchorX + i, y - s.anchorY + j, color)
    }
  }
}

interface Rock {
  readonly bright: number
  readonly light: number
  readonly mid: number
  readonly dark: number
  readonly deep: number
  readonly snow: number
  readonly snowShade: number
  /** How much of each peak is under snow, from 0 to 1. */
  readonly snowShare: number
}

const ROCK_GREY: Rock = {
  bright: rgb(0xd6dae0),
  light: rgb(0xb6bac2),
  mid: rgb(0x9498a2),
  dark: rgb(0x666a78),
  deep: rgb(0x484c5a),
  snow: rgb(0xffffff),
  snowShade: rgb(0xc2cee0),
  snowShare: 0.3,
}
const ROCK_ARID: Rock = {
  bright: rgb(0xe6be90),
  light: rgb(0xcc9e70),
  mid: rgb(0xb08458),
  dark: rgb(0x8a5e40),
  deep: rgb(0x6a4430),
  snow: rgb(0xf6ecd6),
  snowShade: rgb(0xc4ae90),
  snowShare: 0.12,
}
const ROCK_COLD: Rock = { ...ROCK_GREY, snowShare: 0.5 }
const ROCK_POLAR: Rock = {
  bright: rgb(0xe6ecf4),
  light: rgb(0xd2dae6),
  mid: rgb(0xb4c0d2),
  dark: rgb(0x8c9cb6),
  deep: rgb(0x6c7c98),
  snow: rgb(0xffffff),
  snowShade: rgb(0xc6d4e6),
  snowShare: 0.72,
}

function rockOf(ground: number): Rock {
  if (ground === Ground.Sand) return ROCK_ARID
  if (ground === Ground.Snow) return ROCK_POLAR
  if (ground === Ground.Tundra) return ROCK_COLD
  return ROCK_GREY
}

function rockFor(ground: number, h: number): Sprite {
  return ground === Ground.Sand ? choose(SAND_ROCKS, h) : choose(PEBBLES, h)
}

/** How far below the summit the snow reaches in each column, so the snow line is ragged. */
const SNOW_EDGE = [0, 1, -1, 2, 0, -1, 1]

/** How far up its foot the land climbs each column of a peak, so that line is ragged too. */
const FOOT_EDGE = [0, 1, 2, 0, -1, 1, 0, 2, 1, -1, 0]

/**
 * One peak of a mountain. Its outline is walked down from the summit row by
 * row with uneven steps and the odd ledge, steep at the top and spreading
 * toward the foot, so it is craggy instead of a clean triangle. A ridge runs
 * down from the summit: left of it the rock is in sun, right of it in shadow,
 * and a spur off the ridge gives a third, half-lit face. Near the foot the
 * rock gives way to slopes in the colours of the land around the mountain,
 * so the peak grows out of the ground instead of standing on top of it.
 */
function peak(
  buf: FeatureBuffer,
  rng: Rng,
  apexX: number,
  apexY: number,
  baseY: number,
  slopeLeft: number,
  slopeRight: number,
  rock: Rock,
  ground: number,
  toneAt: ToneAt,
): void {
  const rows = baseY - apexY
  const snowRows = Math.round(rows * rock.snowShare)
  const footRows = 3 + rng.int(3)
  const spurStart = 2 + Math.round(rows * (0.22 + 0.2 * rng.float()))
  const salt = rng.uint32()
  const blunt = rng.chance(0.3)
  let left = apexX
  let right = apexX + (blunt ? 1.6 : 0.6)
  let ridge = apexX
  let spur = apexX
  for (let j = 0; j <= rows; j++) {
    const y = apexY + j
    if (j > 0) {
      // Steep at the summit, spreading out toward the foot.
      const flare = 0.64 + 0.74 * (j / rows)
      left -= slopeLeft * flare * (0.45 + 1.1 * rng.float())
      right += slopeRight * flare * (0.45 + 1.1 * rng.float())
      // Now and then a ledge juts out.
      if (j > 2 && rng.chance(0.13)) left -= 1.3
      if (j > 2 && rng.chance(0.13)) right += 1.3
      // The ridge wanders down and a little to the right.
      const turn = rng.float()
      ridge += turn < 0.36 ? 1 : turn < 0.5 ? -1 : 0
      if (j === spurStart) spur = ridge
      if (j > spurStart) spur -= rng.chance(0.62) ? 1 : 0
    }
    const xl = Math.round(left)
    const xr = Math.round(right)
    // Keep a shadowed face on the right however the ridge wanders.
    const ridgeX = clamp(Math.round(ridge), xl, Math.round(xl + (xr - xl) * 0.68))
    ridge = clamp(ridge, xl, xl + (xr - xl) * 0.68)
    const spurX = j > spurStart ? Math.max(xl + 1, Math.round(spur)) : ridgeX
    const rowsLeft = rows - j
    for (let x = xl; x <= xr; x++) {
      const lit = x <= ridgeX
      const facet = lit && j > spurStart && x > spurX
      if (rowsLeft < footRows + FOOT_EDGE[(x + salt) % FOOT_EDGE.length]) {
        // The land climbs the foot of the peak, lit and shaded like the rock above it.
        if (rowsLeft === 0 && ((x + y) & 1) === 0) continue
        if (rowsLeft === 1 && hash2(x, y, salt) % 4 === 0) continue
        let step = lit ? (facet ? 0 : 1) : -2
        if (x === xl && rowsLeft > 1) step = 2
        if (x === xr && rowsLeft > 1) step = -3
        // The slope eases off into flat ground at the very bottom.
        if (rowsLeft <= 1 && step !== 0) step -= Math.sign(step)
        const tone = toneAt(x, y)
        if (tone > 0.34) step += 1
        else if (tone < -0.34) step -= 1
        put(buf, x, y, groundTone(ground, clamp(RAMP_BASE + step, 0, 6)))
        continue
      }
      let color: number
      if (j < snowRows + SNOW_EDGE[(((x - apexX) % 7) + 7) % 7]) {
        color = lit ? rock.snow : rock.snowShade
      } else if (lit) {
        // Sunlit rock, with the half-lit face between the spur and the ridge.
        color = facet ? rock.mid : rock.light
        // Cracks run down the face, parallel to its slope.
        const seam = Math.round(x + slopeLeft * j)
        if (!facet && ((seam % 4) + 4) % 4 === 0 && hash2(seam, y >> 1, salt) % 3 !== 0) color = rock.mid
        if (x === xl) color = rock.bright
        if (facet && x === spurX + 1) color = rock.light
      } else {
        color = rock.dark
        const seam = Math.round(x - slopeRight * j)
        if (((seam % 4) + 4) % 4 === 0 && hash2(seam, y >> 1, salt) % 3 !== 0) color = rock.deep
        if (x === ridgeX + 1 && hash2(x, y, salt) % 3 !== 0) color = rock.deep
        if (x === xr) color = rock.deep
      }
      put(buf, x, y, color)
    }
  }
}

/** A mountain: two or three craggy peaks, foothills at their feet, a shadow to the right. */
export function paintMountain(buf: FeatureBuffer, rng: Rng, ground: number, toneAt: ToneAt): void {
  const rock = rockOf(ground)
  const side = rng.chance(0.5) ? 1 : -1
  const mainX = 13 + side * -(1 + rng.int(3))
  const peaks = [
    { x: mainX, y: 1 + rng.int(3), base: 24 + rng.int(2), left: 0.6, right: 0.58 },
    { x: mainX + side * (8 + rng.int(2)), y: 8 + rng.int(4), base: 26 + rng.int(2), left: 0.64, right: 0.62 },
    { x: mainX - side * (6 + rng.int(3)), y: 13 + rng.int(4), base: 27 + rng.int(2), left: 0.7, right: 0.66 },
  ]
  if (rng.chance(0.3)) peaks.pop()
  peaks.sort((a, b) => a.base - b.base)
  for (const p of peaks) peak(buf, rng, p.x, p.y, p.base, p.left, p.right, rock, ground, toneAt)

  // A shadow on the ground to the right of the mountain. Nothing but the peaks is in the
  // picture yet, so any painted pixel is part of them.
  const shade = groundTone(ground, RAMP_BASE - 1)
  const deepShade = groundTone(ground, RAMP_BASE - 2)
  for (let y = 8; y < HEX_H + FEATURE_PAD; y++) {
    // A sliver beside the summit, widening toward the foot.
    const reach = y < 14 ? 1 : y < 20 ? 2 : 3
    for (let x = HEX_W + FEATURE_PAD - 1; x > 0; x--) {
      if (get(buf, x, y) !== 0) continue
      if (get(buf, x - 1, y) !== 0) put(buf, x, y, reach > 1 ? deepShade : shade)
      else if (reach > 1 && get(buf, x - 2, y) !== 0) put(buf, x, y, ((x + y) & 1) === 0 ? deepShade : shade)
      else if (reach > 2 && get(buf, x - 3, y) !== 0 && ((x + y) & 1) === 0) put(buf, x, y, shade)
    }
  }

  // Foothills: low rises of the surrounding ground in front of the peaks.
  const hills = 1 + rng.int(2)
  for (let k = 0; k < hills; k++) {
    const x = 5 + rng.int(18)
    const base = 27 + rng.int(3)
    rise(buf, x, base, 5 + rng.int(3), 3 + rng.int(2), ground, toneAt, 0.9)
  }
  // Fallen rock at the foot.
  const stones = 2 + rng.int(3)
  for (let k = 0; k < stones; k++) {
    stampInto(buf, rockFor(ground, rng.uint32()), 4 + rng.int(20), 25 + rng.int(4))
  }
}
