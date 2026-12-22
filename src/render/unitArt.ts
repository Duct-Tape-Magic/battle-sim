/**
 * Pictures of units.
 *
 * A unit is soldiers plus a weapon, and its picture is put together from the
 * same two parts, on a counter of its nation's colour:
 *
 * - a hand weapon: a figure dressed as its soldier type, carrying the weapon;
 * - a horse weapon: the same figure, mounted;
 * - a gun, vehicle, ship or aircraft: the machine itself, with the head of
 *   its soldier type as a small badge in the corner.
 *
 * So eleven soldier types and 47 weapons give 517 pictures with no picture
 * drawn twice. Dress changes with the age of the weapon: tall hats with
 * muskets, caps with magazine rifles, helmets after that.
 *
 * Like the rest of the map, everything is drawn by code from a small palette,
 * in art pixels. Each sprite is a little grid of letters, one letter a colour.
 */

import { Soldier } from '../data/soldiers.ts'
import type { SoldierId } from '../data/soldiers.ts'
import { WEAPONS } from '../data/weapons.ts'
import type { WeaponAge, WeaponDef } from '../data/weapons.ts'
import { rgb } from './palette.ts'
import { HEX_H, HEX_W, TAPER } from './pixelHex.ts'

/** A unit's picture is the size of a hex of the map, in art pixels. */
export const UNIT_W = HEX_W
export const UNIT_H = HEX_H

/**
 * The unit itself is a counter in the middle of that hex: a smaller hexagon
 * of its nation's colour, pointed like the hex, just large enough to hold
 * the drawing grid. The edge of the hex stays clear all round, so the land
 * under a unit still shows, and a unit never looks like a city, which fills
 * its hex. These are the counter's outermost pixels.
 */
export const COUNTER = { left: 3, top: 3, right: 24, bottom: 28 } as const
/** Half the counter's width where it is widest. Its points narrow by 2 pixels a side each row, as the hex's do. */
const COUNTER_HALF = 11

/** Is pixel (x, y) of the picture part of the counter? */
export function inCounter(x: number, y: number): boolean {
  if (y < COUNTER.top || y > COUNTER.bottom) return false
  const half = Math.min(COUNTER_HALF, 2 * (y - COUNTER.top + 1), 2 * (COUNTER.bottom - y + 1))
  return x >= UNIT_W / 2 - half && x < UNIT_W / 2 + half
}

/** The drawing grid: 20 x 18, in the middle of the hex where it is at its full width. */
const GRID_W = 20
const GRID_H = 18
const GRID_X = (UNIT_W - GRID_W) / 2
const GRID_Y = TAPER - 1

/** The top-left corner that machines leave clear for the soldier badge. */
const BADGE_W = 6
const BADGE_H = 5

export interface UnitPicture {
  readonly width: number
  readonly height: number
  /** Colours in canvas byte order, row by row. 0 is a clear pixel. */
  readonly pixels: Uint32Array
}

/** How soldiers dress: by whether the weapon they carry comes early, in the middle or late in the order of weapons. */
export type Era = WeaponAge

export const ERA_LABELS: readonly string[] = ['ancient weapons', 'early firearms', 'middle weapons', 'late weapons']

// ---------------------------------------------------------------------------
// Palette
// ---------------------------------------------------------------------------

const OUTLINE = 0x15161c

const INK: Readonly<Record<string, number>> = {
  k: 0x15161c, // black
  K: 0x33363f, // charcoal
  g: 0x5f6672, // grey
  G: 0x9299a6, // light grey
  w: 0xe8ecf1, // white
  b: 0x8a5a2e, // wood
  B: 0x573618, // dark wood
  y: 0xd8b048, // brass
  Y: 0xf2dc8a, // bright brass
  o: 0x66783a, // olive
  O: 0x44522a, // dark olive
  h: 0x8c9a52, // light olive
  t: 0xb89e68, // khaki, linen
  T: 0x8a7446, // dark khaki
  r: 0xb8402f, // red
  R: 0x7c2a22, // dark red
  s: 0xeadfc2, // sail
  S: 0xc4b694, // sail in shade
  n: 0x2a3654, // navy
  N: 0x556883, // steel blue
  c: 0x8fa2b8, // light steel
  a: 0x86cde0, // glass
  f: 0xea8a2e, // flame
  m: 0xc3c6cc, // smoke
  u: 0xd6effb, // foam
  U: 0x5aa0d8, // water
  x: 0x8e4f38, // hull below the waterline
  p: 0xe8b890, // skin
  d: 0xc98f6a, // skin in shade
}

// ---------------------------------------------------------------------------
// Sprites
// ---------------------------------------------------------------------------

/** Rows of letters, the first of them on row `y` of the drawing grid. '.' is clear. */
interface Sprite {
  readonly y: number
  readonly rows: readonly string[]
}

function sprite(y: number, rows: readonly string[]): Sprite {
  if (y < 0 || y + rows.length > GRID_H) throw new Error(`A sprite runs off the grid (rows ${y} to ${y + rows.length - 1})`)
  for (const row of rows) {
    if (row.length > GRID_W) throw new Error(`A sprite row is ${row.length} wide: "${row}"`)
  }
  return { y, rows }
}

/** The lower half of an aircraft seen from above is the upper half again. */
function mirrored(top: readonly string[]): Sprite {
  if (top.length * 2 !== GRID_H) throw new Error('A mirrored sprite needs half the grid')
  return sprite(0, [...top, ...[...top].reverse()])
}

/** A ship, seen from the side with no sea drawn under it. `rows` end at the keel, one row above the foot of the grid. */
function ship(y: number, rows: readonly string[]): Sprite {
  return sprite(y + 1, rows)
}

// -- Before gunpowder: a chariot and two engines, seen from the side ----------

/** The driver's head is the crew's badge: the body stands under it. */
const CHARIOT = sprite(5, [
  '.tttt...........bb..',
  '.tttt..........bbbb.',
  '.ttttpkkkkkkkkbbbBb.',
  '.tttt.........bb.bb.',
  'bTtttb....bbbbbb....',
  'bbbbbbbbbbbbbbbbb...',
  '..BBB....BbbbbbBb...',
  '.B.b.B...B.bbbb.....',
  '.BbybB...bB...bB....',
  '.B.b.B...b.B..b.B...',
  '..BBB....k.k..k.k...',
])

const CATAPULT = sprite(3, [
  '.............GG.....',
  '............bGG.....',
  '...........bb.......',
  '..........bb........',
  '.........bb.........',
  '........bb..B.......',
  '.......bb..BB.......',
  '......bb..BbB.......',
  '..BBBBbBBBBBBBBBBB..',
  '..BbbbbbbbbbbbbbbB..',
  '...kkk........kkk...',
  '..kbBbk......kbBbk..',
  '...kkk........kkk...',
])

const TREBUCHET = sprite(1, [
  '.................GG.',
  '................bG..',
  '...............b....',
  '.............bb.....',
  '...........bb.......',
  '.........Bbb........',
  '.......bbBB.........',
  '.....bb.B.B.........',
  '....KKK.B.B.........',
  '....KKKB...B........',
  '....KKKB...B........',
  '......B.....B.......',
  '......B.....B.......',
  '.....BBBBBBBBBB.....',
  '....kBk......kBk....',
])

// -- Artillery: seen from the side, firing to the right ----------------------

const FIELD_GUN = sprite(9, [
  '.........YYYYYYYYYYk',
  '.......yyyyyyyyyyyy.',
  '.......Bbb.kkk......',
  '......Bbb.kbBbk.....',
  '.....Bbb.kb.B.bk....',
  '....Bbb..kBByBBk....',
  '...Bbb...kb.B.bk....',
  '..BBb.....kbBbk.....',
  '...........kkk......',
])

const RIFLED_CANNON = sprite(9, [
  '........GGGGGGGGGGGk',
  '.....KKKgKKggKggggg.',
  '.......Bbb.kkk......',
  '......Bbb.kbBbk.....',
  '.....Bbb.kb.B.bk....',
  '....Bbb..kBBgBBk....',
  '...Bbb...kb.B.bk....',
  '..BBb.....kbBbk.....',
  '...........kkk......',
])

const QUICK_FIRING_GUN = sprite(6, [
  '............cN......',
  '............cN......',
  '.....KGGGGGGcNGGGGGk',
  '.....KKKKKKKcNKKKK..',
  '..........kkcN......',
  '.......K.kgcgk......',
  '......K.kg.c.gk.....',
  '.....K..kccKcck.....',
  '....K...kg.c.gk.....',
  '..KKK....kgcgk......',
  '..........kkk.......',
])

const HEAVY_HOWITZER = sprite(2, [
  '...............GGk..',
  '..............GGgg..',
  '.............GGgg...',
  '............GGgg....',
  '...........GGgg.....',
  '..........GGgg......',
  '.........KGgg.......',
  '........KKKK........',
  '.......KKKKKK.......',
  '......KKK.kkk.......',
  '.....KKK.kgcgk......',
  '....KKK.kg.c.gk.....',
  '...KKK..kccKcck.....',
  '..KKK...kg.c.gk.....',
  '.KKK.....kgcgk......',
  '..........kkk.......',
])

const ANTI_AIRCRAFT_GUN = sprite(1, [
  '................G...',
  '...............Gg...',
  '..............Gg....',
  '.............Gg.....',
  '............Gg......',
  '...........Gg.......',
  '..........Gg........',
  '.........KgN........',
  '........KKKN........',
  '........KKK.........',
  '.........K..........',
  '........KKK.........',
  '......hhhhhhh.......',
  '....oooooooooooo....',
  '...kkk.OOOOOO.kkk...',
  '...kGk........kGk...',
  '...kkk........kkk...',
])

const ANTI_TANK_GUN = sprite(7, [
  '..........h.........',
  '.........hoo........',
  '........hooo........',
  '....KKKhoooGGGGGGKKk',
  '.......hooo......KK.',
  '......K.kkk.........',
  '.....K.kKgKk........',
  '....K..kgcgk........',
  '...K...kKgKk........',
  '.KKK....kkk.........',
])

const SELF_PROPELLED_GUN = sprite(5, [
  '................GGk.',
  '..............GGg...',
  '.....hhhhhhhGGg.....',
  '.....ohooooog.......',
  '.....oooooooo.......',
  '..hhhhhhhhhhhhhhhh..',
  '.oooooooooooooooooo.',
  '.OOOOOOOOOOOOOOOOOO.',
  '.kkkkkkkkkkkkkkkkkk.',
  'kKgKKgKKgKKgKKgKKgKk',
  '.kkkkkkkkkkkkkkkkkk.',
])

const SURFACE_TO_AIR_MISSILE = sprite(1, [
  '................r...',
  '...............rw...',
  '..............ww....',
  '.............ww.....',
  '............ww......',
  '...........ww.......',
  '..........ww........',
  '.......K.ww.........',
  '......GKwwG.........',
  '.....G.KKw..........',
  '.......KK...........',
  '......oKKooo........',
  '...hhhhhhhhhhhh.....',
  '...oOOOOOOOOOOo.....',
  '....kkk.....kkk.....',
  '....kGk.....kGk.....',
  '....kkk.....kkk.....',
])

const GUIDED_ROCKET_LAUNCHER = sprite(3, [
  '...........OOOOOk...',
  '.........OOOOOOOk...',
  '.......hOOOOOOOk....',
  '.......OOOOOOOk.....',
  '.......OOOOOO.......',
  '........KK....hhh...',
  '........KK...oaao...',
  '..hhhhhhhhhhhoooo...',
  '..oOOOOOOOOOOOOOoo..',
  '..oooooooooooooooo..',
  '...kkk.kkk....kkk...',
  '...kGk.kGk....kGk...',
  '...kkk.kkk....kkk...',
])

// -- Vehicles: seen from the side, driving to the right ----------------------

const ARMORED_CAR = sprite(5, [
  '.........hhh........',
  '........oooooGGG....',
  '........ooooo.......',
  '.....hhhhhhhhhh.....',
  '....ooKKoooooooo....',
  '....oooooooooooooo..',
  '....oOOOOOOOOOOOOOo.',
  '....ooooooooooooooo.',
  '...kkkk.......kkkk..',
  '..kKgGKk.....kKgGKk.',
  '..kKGgKk.....kKGgKk.',
  '...kkkk.......kkkk..',
])

const LANDSHIP = sprite(7, [
  '.......KgKgKgKgKgKK.',
  '.....KghhhhhhhhhhhgK',
  '...KgoooooooooooooK.',
  '..KoooooOOOOOooooK..',
  '.gooooooOGGGGGogK...',
  '.KoooooooOOOoogK....',
  '..gooooooooooKg.....',
  '...KgKgKgKgKgK......',
])

const MEDIUM_TANK = sprite(5, [
  '......hhhhh.........',
  '.....ooooooGGGGGGGk.',
  '.....ooooooo........',
  '..hhhhhhhhhhhhhh....',
  '.ooooooooooooooooo..',
  '.OOOOOOOOOOOOOOOOOO.',
  '.kkkkkkkkkkkkkkkkkk.',
  'kKgKgKgKgKgKgKgKgKKk',
  '.kKgKgKgKgKgKgKgKk..',
  '..kkkkkkkkkkkkkkk...',
])

const HEAVY_TANK = sprite(4, [
  '.....hhhhhhh........',
  '....ooooooooo.......',
  '....oooooooooGGGGGKK',
  '....ooooooooo.......',
  '.hhhhhhhhhhhhhhhh...',
  'oooooooooooooooooo..',
  'oOOOOOOOOOOOOOOOOOo.',
  'OOOOOOOOOOOOOOOOOOO.',
  '.kkkkkkkkkkkkkkkkkk.',
  'kKgGKgGKgGKgGKgGKgKk',
  'kKGgKGgKGgKGgKGgKgKk',
  '.kkkkkkkkkkkkkkkkk..',
])

const MAIN_BATTLE_TANK = sprite(6, [
  '.......hhhhh........',
  '.....hhoooooo.......',
  '....ooooooooooGGcGGk',
  '..hhhhhhhhhhhhhhhh..',
  '.oooooooooooooooooo.',
  '.OOOOOOOOOOOOOOOOOO.',
  'kkkkkkkkkkkkkkkkkkk.',
  'kKgKgKgKgKgKgKgKgKk.',
  '.kkkkkkkkkkkkkkkkk..',
])

const MODERN_TANK = sprite(6, [
  '......tttttttt......',
  '....ttTTTTTTTtt.....',
  '...ttttttttttttGGGGk',
  '..tttttttttttttttt..',
  '.tttttttttttttttttt.',
  '.TTTTTTTTTTTTTTTTTT.',
  '.TkTkTkTkTkTkTkTkTT.',
  '.kkkkkkkkkkkkkkkkk..',
])

// -- Ships: seen from the side, sailing to the right -------------------------

const GALLEY = ship(5, [
  '.........B..........',
  '.....sssssssss......',
  '.....sSsSsSsSs......',
  '.....sssssssss......',
  '.........B.......bb.',
  'b........B......bb..',
  'bbbbbbbbbbbbbbbbbb..',
  '.bBBBBBBBBBBBBBBb...',
  '..B.B.B.B.B.B.B.....',
  '.B.B.B.B.B.B.B......',
])

const SAILING_SHIP = ship(3, [
  '..........B.........',
  '........sssss.......',
  '........sSsSs.......',
  '.......sssssss......',
  '.......sSsSsSs......',
  '.......sssssss......',
  '....s.....B.........',
  '...ss.....B.....b...',
  '..sss.....B....bb...',
  '..bbbbbbbbbbbbbbb...',
  '...bBBBBBBBBBBBb....',
  '....xxxxxxxxxxx.....',
])

/** A steamer of the ironclad's day: a funnel between two masts with their sails furled, a white deckhouse, and a row of lit ports where the ironclad has guns. */
const TRANSPORT = ship(3, [
  '........mm..........',
  '.........mmm........',
  '....B.....mm...B....',
  '....B.....KK...B....',
  '..SSBSS...KK.SSBSS..',
  '....B.....KK...B....',
  '....B..wwwKKww.B....',
  '....B..wawKKaw.B..K.',
  '.KKKKKKKKKKKKKKKKKK.',
  '.kkykkykkykkykkykkk.',
  '..kkkkkkkkkkkkkkkk..',
  '...xxxxxxxxxxxxxx...',
])

const FRIGATE = ship(2, [
  '.......B...B...B....',
  '......sss.sss.sss...',
  '......sSs.sSs.sSs...',
  '......sss.sss.sss...',
  '.......B...B...B....',
  '......sssSsssSsssS..',
  '......sssSsssSsssS..',
  '......sssSsssSsssS..',
  '.......B...B...B..b.',
  '..kkkkkkkkkkkkkkkkk.',
  '..kykykykykykykykk..',
  '...kkkkkkkkkkkkkk...',
  '....xxxxxxxxxxxx....',
])

const IRONCLAD = ship(3, [
  '.......mm...........',
  '........mmm.........',
  '.....B...mm....B....',
  '.....B...KK....B....',
  '.....B...KK....B....',
  '.....B...KK....B....',
  '.....B..gKKg...B....',
  '..KKKKKKKKKKKKKKKK..',
  '.kkwkwkwkwkwkwkwkkkk',
  '.kkkkkkkkkkkkkkkkkkk',
  '..kkkkkkkkkkkkkkkkk.',
  '...xxxxxxxxxxxxxxx..',
])

const DESTROYER = ship(6, [
  '.......K............',
  '.......K..KK.KK.....',
  '.......K..gg.gg.....',
  '......GKG.gg.gg.cK..',
  '...GGGGGGGGGGGGGGGGG',
  '.ggggggggggggggggggg',
  '..gggggggggggggggg..',
  '...xxxxxxxxxxxxxxx..',
])

/** Long and low: a hull two rows deep from end to end, a narrow tower and two funnels amidships, and a turret at each end with its guns laid out over the water. */
const BATTLESHIP = ship(5, [
  '.........K..........',
  '........GKG.........',
  '.........K.KK.KK....',
  '........GGGKK.KK....',
  '.......GaGGKKgKK....',
  'KKcc..GGGGGGGGG.ccKK',
  '.cccc.GGGGGGGGG.cccc',
  'GGGGGGGGGGGGGGGGGGGG',
  '.ggggggggggggggggggg',
  '..xxxxxxxxxxxxxxxxx.',
])

const SUBMARINE = ship(8, [
  '..........G.........',
  '..........G.........',
  '.........KKK........',
  '.........KgK........',
  '..gggggggggggggggg..',
  '.KKKKKKKKKKKKKKKKKKK',
])

/** A flat deck from end to end that overhangs a slimmer hull, the island and its mast to one side of the middle, aircraft parked aft; the stern is square and the bow rakes back to the water. */
const AIRCRAFT_CARRIER = ship(5, [
  '.............K......',
  '............gKg.....',
  '............GGG.....',
  '.hO..hO.....GaG.....',
  'GGwGGGwGGGwGGGwGGGwG',
  '.KKKKKKKKKKKKKKKKKK.',
  '..ggggggggggggggggg.',
  '..ggggggggggggggggg.',
  '..gggggggggggggggg..',
  '..xxxxxxxxxxxxxxx...',
])

// -- Aircraft: seen from above, flying to the right --------------------------

const BIPLANE_FIGHTER = mirrored([
  '....................',
  '....................',
  '..........ttt.......',
  '.........tttt.......',
  '.........tTtt.......',
  '.........tttt.......',
  '..t......tttt..k....',
  '..tt.....tTtt..k....',
  '.TtttttttatttttGk...',
])

const BOMBER = mirrored([
  '..........ttt.......',
  '.........tttt.......',
  '.........tTtt.......',
  '.........tttt.......',
  '.........tttt..k....',
  '........GttttGGk....',
  '.tt......tttt..k....',
  '.ttt.....tTtt.......',
  'TtttttttttttttttN...',
])

const MONOPLANE_FIGHTER = mirrored([
  '....................',
  '....................',
  '..........oo........',
  '.........ooo........',
  '.........oooo.......',
  '........ooooo.......',
  '..o.....ooooo...k...',
  '..oo...oooooo...k...',
  '.OoooooahoooooooKy..',
])

const DIVE_BOMBER = mirrored([
  '....................',
  '..........NN........',
  '.........NNN........',
  '.........NNN........',
  '........NNNNk.......',
  '........NNNN........',
  '.N......NNNN....k...',
  '.NN....NNNNNN...k...',
  'nNNNNNaaNNNNNNNNKy..',
])

const HEAVY_BOMBER = mirrored([
  '..........oo........',
  '.........ooo........',
  '.........oooKk......',
  '........oooo........',
  '........ooooKk......',
  'o......ooooo........',
  'oo.....ooooo........',
  'ooo....ooooo........',
  'OoooooooooooooooaN..',
])

const JET_FIGHTER = mirrored([
  '....................',
  '....................',
  '......GG............',
  '.......GG...........',
  '........GGG.........',
  '........GGGG........',
  '.GG......GGGG.......',
  '..GG.....GGGGG......',
  '.cGGGGGGGGGaaGGGGk..',
])

/**
 * A heavy bomber of the first jet years, from above: a long thin body, wings swept far back and very wide, two pods
 * of engines slung ahead of each wing, and a small swept tail.
 */
const JET_BOMBER = mirrored([
  '......G.............',
  '......GG............',
  '.......GGgK.........',
  '........GG..........',
  '.........GG.........',
  '..........GGgK......',
  'GG........GGG.......',
  '.GGG......GGGG......',
  'gGGGGGGGGGGGGGGGaaG.',
])

/**
 * A support plane, from above: a broad body, a straight wing set across it with two engines a side, and a wide tail.
 */
const SUPPORT_PLANE = mirrored([
  '..........ooo.......',
  '..........ooo.......',
  '..........oooOk.....',
  '..........ooo.......',
  '..........ooo.......',
  '.oo.......oooOk.....',
  '.ooo......ooo.......',
  '.Ooooooooooooooooo..',
  'OoooooohhooooooooaaO',
])

const MULTIROLE_FIGHTER = mirrored([
  '....................',
  '....................',
  '....................',
  '........Nww.........',
  '.......NNN..........',
  '......NNNNN.........',
  '.N....NNNNNN........',
  '.NN..NNNNNNNN.......',
  'KNNNNNNNNNNNNaaNNc..',
])

const STEALTH_BOMBER = mirrored([
  '.....gK.............',
  '.....KKgK...........',
  '......KKKgK.........',
  '.......KKKKgK.......',
  '......KKKKKKKgK.....',
  '.......KKKKKKKKgK...',
  '........KKKKKKKKKg..',
  '.......KKKKKKKKKKKg.',
  '......KKKKKKaaKKKKKg',
])

/** The one aircraft seen from the side: a helicopter makes no sense from above at this size. */
const ATTACK_HELICOPTER = sprite(7, [
  '..GGGGGGGGkGGGGGGGG.',
  '..........K.........',
  'k........hhhhh......',
  'k.......oooooaa.....',
  'koooooooooooaaaao...',
  'k......ooooooooooo..',
  '........GKKKG..ooG..',
  '.........o....o.....',
  '......kkkkkkkkkkk...',
])

const MACHINES: Readonly<Record<string, Sprite>> = {
  chariot: CHARIOT,
  catapult: CATAPULT,
  trebuchet: TREBUCHET,
  'field-gun': FIELD_GUN,
  'rifled-cannon': RIFLED_CANNON,
  'quick-firing-gun': QUICK_FIRING_GUN,
  'heavy-howitzer': HEAVY_HOWITZER,
  'anti-aircraft-gun': ANTI_AIRCRAFT_GUN,
  'anti-tank-gun': ANTI_TANK_GUN,
  'self-propelled-gun': SELF_PROPELLED_GUN,
  'surface-to-air-missile': SURFACE_TO_AIR_MISSILE,
  'guided-rocket-launcher': GUIDED_ROCKET_LAUNCHER,
  'armored-car': ARMORED_CAR,
  landship: LANDSHIP,
  'medium-tank': MEDIUM_TANK,
  'heavy-tank': HEAVY_TANK,
  'main-battle-tank': MAIN_BATTLE_TANK,
  'modern-tank': MODERN_TANK,
  galley: GALLEY,
  'sailing-ship': SAILING_SHIP,
  transport: TRANSPORT,
  frigate: FRIGATE,
  ironclad: IRONCLAD,
  destroyer: DESTROYER,
  battleship: BATTLESHIP,
  submarine: SUBMARINE,
  'aircraft-carrier': AIRCRAFT_CARRIER,
  'biplane-fighter': BIPLANE_FIGHTER,
  bomber: BOMBER,
  'monoplane-fighter': MONOPLANE_FIGHTER,
  'dive-bomber': DIVE_BOMBER,
  'heavy-bomber': HEAVY_BOMBER,
  'jet-fighter': JET_FIGHTER,
  'jet-bomber': JET_BOMBER,
  'support-plane': SUPPORT_PLANE,
  'attack-helicopter': ATTACK_HELICOPTER,
  'multirole-fighter': MULTIROLE_FIGHTER,
  'stealth-bomber': STEALTH_BOMBER,
}

// -- What a figure carries ---------------------------------------------------
//
// A figure stands in columns 5 to 11 with its leading hand at column 11, row 7.
// 'p' in a weapon is a hand on it.

const HAND_WEAPONS: Readonly<Record<string, Sprite>> = {
  club: sprite(3, [
    '..............BB....',
    '..............bB....',
    '.............bb.....',
    '............bb......',
    '............p.......',
    '............b.......',
  ]),
  spear: sprite(0, [
    '............G.......',
    '...........GGG......',
    '............G.......',
    '............b.......',
    '............b.......',
    '............b.yyy...',
    '............byYYYy..',
    '............pyYyYy..',
    '............byYYYy..',
    '............b.yyy...',
    '............b.......',
    '............b.......',
    '............b.......',
    '............b.......',
    '............b.......',
    '............b.......',
  ]),
  bow: sprite(3, [
    '.............b......',
    '............w.b.....',
    '............w..b....',
    '............w..b....',
    '..........bbpbbbG...',
    '............w..b....',
    '............w..b....',
    '............w.b.....',
    '.............b......',
  ]),
  sword: sprite(2, [
    '...............w....',
    '..............wG....',
    '.............wG.....',
    '............wG......',
    '...........yyy......',
    '............p.......',
    '.............rrrr...',
    '.............ryyr...',
    '.............ryyr...',
    '.............rrrr...',
    '..............rr....',
  ]),
  pike: sprite(0, [
    '............w.......',
    '............G.......',
    '............G.......',
    '............b.......',
    '............b.......',
    '............b.......',
    '............b.......',
    '............p.......',
    '............b.......',
    '............b.......',
    '............b.......',
    '............p.......',
    '............b.......',
    '............b.......',
    '............b.......',
    '............b.......',
    '............b.......',
  ]),
  crossbow: sprite(5, [
    '..............b.....',
    '...............b....',
    '..........BBpBBbGw..',
    '...............b....',
    '..............b.....',
  ]),
  musket: sprite(5, [
    '.................Gww',
    '..............GGG...',
    '...........bpb......',
    '........BBb.........',
  ]),
  'rifled-musket': sprite(5, [
    '.................Gww',
    '..............GyG...',
    '...........bpb......',
    '........yBb.........',
  ]),
  'breech-loading-rifle': sprite(5, [
    '.................Gw.',
    '..............bGG...',
    '...........BpB......',
    '........BBB.........',
  ]),
  'magazine-rifle': sprite(5, [
    '.................G..',
    '..............BGG...',
    '...........BpBt.....',
    '........BBBtK.......',
  ]),
  'machine-gun': sprite(8, [
    '............KccccccG',
    '...........bKGGGGGGk',
    '...........bKK......',
    '.............KkK....',
    '............K.K.K...',
    '...........K..K..K..',
    '..........K...K...K.',
  ]),
  'semi-automatic-rifle': sprite(7, [
    '...........p........',
    '........BBbbKKGGGG..',
    '...........b.K......',
  ]),
  'anti-tank-launcher': sprite(4, [
    '.................oo.',
    '..OhhhhhhhhhhhhhhooO',
    '..OOOOOOOOOOOOOOOooO',
    '...........Kp....oo.',
  ]),
  'assault-rifle': sprite(7, [
    '...........p.....G..',
    '........KKKKKKKKGGG.',
    '...........K.xx.....',
    '..............x.....',
  ]),
  'modern-infantry-kit': sprite(5, [
    '....OOOOOO..........',
    '....OOOOOO..........',
    '....OOOtOO.paa......',
    '....OOKKKKKKKKKGGG..',
    '....OO.....K.KK.....',
    '..............K.....',
  ]),
}

/** What Settlers carry in place of a weapon: a shovel. */
const SHOVEL = sprite(3, [
  '............b.......',
  '............b.......',
  '............b.......',
  '............b.......',
  '............p.......',
  '............b.......',
  '............b.......',
  '............b.......',
  '............b.......',
  '...........GGG......',
  '...........GGG......',
  '............G.......',
])

/** What a caravan brings: a sack on a chest of goods, set down beside it. */
const GOODS = sprite(9, [
  '............ttt.....',
  '...........tTttt....',
  '...........tttTt....',
  '...........BbbbbB...',
  '...........BbybbB...',
  '...........BbbbbB...',
  '...........BBBBBB...',
])

/** What a Sentinel looks through: a brass spyglass, held up to the eye. */
const SPYGLASS = sprite(2, [
  '..............yyyY..',
  '..........YyyYyyyY..',
  '..........YyyYyyyY..',
  '..............yyyY..',
])

/** What soldiers with no weapon hold in place of one. */
const CARRIED: Readonly<Record<number, Sprite>> = {
  [Soldier.Settlers]: SHOVEL,
  [Soldier.Caravan]: GOODS,
  [Soldier.Sentinel]: SPYGLASS,
}

/** A mounted figure keeps its upper half and sits on this. */
const HORSE = sprite(5, [
  '...............bb...',
  '..............bbbb..',
  '.............bbbbBb.',
  '............bbb.bb..',
  '...bbbbbbbbbbbb.....',
  '..bbbbbbbbbbbbb.....',
  '.BbbbbbbbbbbbBb.....',
  '.B.bbbbbbbbbbb......',
  '.B.bB.....bb.B......',
  '...bB.....bb.B......',
  '...b.B....b..B......',
  '...k.k....k..k......',
])

const HORSE_WEAPONS: Readonly<Record<string, Sprite>> = {
  'horse-and-javelin': sprite(2, [
    '..................G.',
    '.................b..',
    '................b...',
    '...............b....',
    '.............bb.....',
    '............p.......',
    '..........bb........',
  ]),
  lance: sprite(5, [
    '................GGw.',
    '.............bbb....',
    '.........bbbp.......',
    '.......bb...........',
  ]),
  'sabre-and-lance': sprite(0, [
    '............w.......',
    '............brr.....',
    '............br......',
    '............b.......',
    '............b.......',
    '............b.......',
    '............b.......',
    '............p.......',
    '............b.......',
    '....G.......b.......',
    '...G................',
  ]),
  'carbine-and-revolver': sprite(3, [
    '...............G....',
    '..............G.....',
    '.............G......',
    '............p.......',
    '...........b........',
    '..........B.........',
  ]),
}

// ---------------------------------------------------------------------------
// Figures
// ---------------------------------------------------------------------------

/** A hat is three rows of six letters over the head: H the hat, A its trim, y brass, k a peak. */
type Hat = readonly [string, string, string]

const SHAKO: Hat = ['..A...', '.HHH..', '.HHHk.']
const BEARSKIN: Hat = ['.HHH..', 'HHHHH.', 'HHHHH.']
const FLOPPY: Hat = ['......', '.HHH..', 'HHHHHH']
const KEPI: Hat = ['......', '.HHH..', '.AAAk.']
const HELMET: Hat = ['......', '.HHH..', 'HHHHH.']
const BANDED_HELMET: Hat = ['......', '.HHH..', 'AAAAA.']
const FEATHERED: Hat = ['...A..', '.HHA..', 'HHHHH.']
const BERET: Hat = ['......', '.HHHH.', '.HHH..']
const CRESTED: Hat = ['.AAA..', 'AyHy..', '.yyyk.']
const PADDED: Hat = ['......', '.HHH..', '.HHH..']
/** A pointed helmet with a band. */
const CONE: Hat = ['..H...', '.HHH..', '.AAAk.']
const HOOD: Hat = ['......', '.HHH..', 'HHHH..']

interface HatChoice {
  readonly shape: Hat
  /** Colour of the hat itself. */
  readonly hat: number
  /** Colour of its trim: plume, band or ribbon. */
  readonly trim: number
}

interface Dress {
  readonly coat: number
  /** Crossbelts and straps. */
  readonly strap: number
  readonly belt: number
  readonly trousers: number
  readonly boots: number
  /** What the eye pixel shows: skin in shade, or goggles. */
  readonly eye: number
  /** One hat for each era, the ancient one first. */
  readonly hats: readonly [HatChoice, HatChoice, HatChoice, HatChoice]
}

const WHITE = 0xe8ecf1
const LEATHER = 0x573618
const BLACK = 0x23242c
const STEEL = 0x5f6672
const SKIN_SHADE = 0xc98f6a

function hat(shape: Hat, color: number, trim: number = color): HatChoice {
  return { shape, hat: color, trim }
}

const DRESS: Readonly<Record<SoldierId, Dress>> = {
  [Soldier.Defender]: {
    coat: 0x1f2f66,
    strap: 0xd8b048,
    belt: 0xd8b048,
    trousers: 0xe8ecf1,
    boots: BLACK,
    eye: SKIN_SHADE,
    hats: [hat(CONE, STEEL, 0xd8b048), hat(BEARSKIN, BLACK), hat(KEPI, 0x1f2f66, 0xd8b048), hat(BANDED_HELMET, 0x1f2f66, 0xd8b048)],
  },
  [Soldier.Attacker]: {
    coat: 0x3565b5,
    strap: WHITE,
    belt: BLACK,
    trousers: 0xa9b1c2,
    boots: BLACK,
    eye: SKIN_SHADE,
    hats: [hat(HELMET, 0xd8b048), hat(SHAKO, BLACK, 0xb8402f), hat(KEPI, 0x3565b5, 0xb8402f), hat(HELMET, STEEL)],
  },
  [Soldier.Ranger]: {
    coat: 0x3f8a46,
    strap: LEATHER,
    belt: LEATHER,
    trousers: 0x6b5a3c,
    boots: 0x3a2c22,
    eye: SKIN_SHADE,
    hats: [hat(HOOD, 0x2c5a34), hat(FEATHERED, 0x2c5a34, WHITE), hat(FLOPPY, 0xb89e68), hat(BERET, 0x2c5a34)],
  },
  [Soldier.Operator]: {
    coat: 0xd9a938,
    strap: WHITE,
    belt: BLACK,
    trousers: 0x8a2f2a,
    boots: BLACK,
    eye: SKIN_SHADE,
    hats: [hat(CONE, 0xd8b048, 0xb8402f), hat(CRESTED, 0xd8b048, 0xb8402f), hat(KEPI, 0x8a2f2a, 0xd9a938), hat(PADDED, BLACK)],
  },
  [Soldier.Settlers]: {
    coat: 0xc9b48a,
    strap: 0x3565b5,
    belt: LEATHER,
    trousers: 0x4d5a7a,
    boots: 0x3a2c22,
    eye: SKIN_SHADE,
    hats: [hat(FLOPPY, 0xd8c27a), hat(FLOPPY, 0xd8c27a), hat(FLOPPY, 0xd8c27a), hat(FLOPPY, 0xd8c27a)],
  },
  [Soldier.Caravan]: {
    coat: 0xa8552e,
    strap: 0xd8b048,
    belt: LEATHER,
    trousers: 0xd9cfae,
    boots: 0x3a2c22,
    eye: SKIN_SHADE,
    hats: [hat(PADDED, 0xe8ecf1), hat(PADDED, 0xe8ecf1), hat(PADDED, 0xe8ecf1), hat(PADDED, 0xe8ecf1)],
  },
  // A Sentinel: a long grey cloak with a red sash, and a hood.
  [Soldier.Sentinel]: {
    coat: 0x7c8794,
    strap: 0xb8402f,
    belt: 0xb8402f,
    trousers: 0x5d6773,
    boots: 0x3a2c22,
    eye: SKIN_SHADE,
    hats: [hat(HOOD, 0x5d6773), hat(HOOD, 0x5d6773), hat(HOOD, 0x5d6773), hat(HOOD, 0x5d6773)],
  },
  // Militia wear their own clothes: undyed cloth, a rope belt, no trim, and a cap.
  [Soldier.Militia]: {
    coat: 0x8f8672,
    strap: 0x6b6250,
    belt: 0x6b5a3c,
    trousers: 0x6b5a3c,
    boots: 0x3a2c22,
    eye: SKIN_SHADE,
    hats: [hat(PADDED, 0x6b5a3c), hat(FLOPPY, 0x6b5a3c), hat(BERET, 0x4a4436), hat(BERET, 0x4a4436)],
  },
}

/**
 * A standing figure from the shoulders down: columns 5 to 11, rows 5 to 16.
 * C coat, c coat in shade, X strap, P pack, E belt, L the coat's skirt (or
 * trousers, once coats are short), V trousers, F boots, p a hand.
 */
const BODY = ['.CCCC..', 'PCCXCc.', 'PCXCCcp', 'PXCCCc.', '.EEEEE.', '.LLLLc.', '.VV.VV.', '.VV.VV.', '.VV.VV.', '.VV.VV.', '.FF.FF.', '.FF.FFF']

/** The rows of BODY a mounted figure keeps: shoulders to belt. */
const MOUNTED_ROWS = 5

const FIGURE_X = 5
const HAT_Y = 0
const HEAD_Y = 3
const BODY_Y = 5

// ---------------------------------------------------------------------------
// Painting
// ---------------------------------------------------------------------------

/** A layer of the drawing grid: a colour (0xRRGGBB) per pixel, or -1 where it is clear. */
type Layer = Int32Array

/** A layer covers the whole picture; sprites are placed on it in grid coordinates. */
function newLayer(): Layer {
  return new Int32Array(UNIT_W * UNIT_H).fill(-1)
}

function darken(color: number, keep: number): number {
  const r = Math.round(((color >> 16) & 0xff) * keep)
  const g = Math.round(((color >> 8) & 0xff) * keep)
  const b = Math.round((color & 0xff) * keep)
  return (r << 16) | (g << 8) | b
}

function lighten(color: number, amount: number): number {
  const r = (color >> 16) & 0xff
  const g = (color >> 8) & 0xff
  const b = color & 0xff
  return (
    (Math.round(r + (255 - r) * amount) << 16) |
    (Math.round(g + (255 - g) * amount) << 8) |
    Math.round(b + (255 - b) * amount)
  )
}

function stamp(layer: Layer, rows: readonly string[], x0: number, y0: number, inks: Readonly<Record<string, number>>): void {
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r]
    const y = GRID_Y + y0 + r
    if (y < 0 || y >= UNIT_H) continue
    for (let c = 0; c < row.length; c++) {
      const letter = row[c]
      if (letter === '.') continue
      const x = GRID_X + x0 + c
      if (x < 0 || x >= UNIT_W) continue
      const color = inks[letter]
      if (color === undefined) throw new Error(`No colour for "${letter}" in a sprite`)
      layer[y * UNIT_W + x] = color
    }
  }
}

function stampSprite(layer: Layer, art: Sprite): void {
  stamp(layer, art.rows, 0, art.y, INK)
}

function dressInks(dress: Dress, era: Era): Record<string, number> {
  const choice = dress.hats[era]
  return {
    C: dress.coat,
    c: darken(dress.coat, 0.72),
    X: dress.strap,
    P: 0x6b5a3c,
    E: dress.belt,
    // A tunic, then a long coat: both go out with the musket.
    L: era <= 1 ? dress.coat : dress.trousers,
    // Bare legs and sandals under a tunic.
    V: era === 0 ? INK.p : dress.trousers,
    F: era === 0 ? LEATHER : dress.boots,
    p: INK.p,
    d: INK.d,
    e: dress.eye,
    H: choice.hat,
    A: choice.trim,
    y: INK.y,
    k: INK.k,
  }
}

function stampHead(layer: Layer, soldier: SoldierId, era: Era, x: number, y: number): void {
  const dress = DRESS[soldier]
  const inks = dressInks(dress, era)
  stamp(layer, dress.hats[era].shape, x, y + HAT_Y, inks)
  stamp(layer, ['.ppe', '.ppd'], x, y + HEAD_Y, inks)
}

/** A figure on foot, or the upper half of one for the saddle. */
function stampFigure(layer: Layer, soldier: SoldierId, era: Era, mounted: boolean): void {
  const inks = dressInks(DRESS[soldier], era)
  stampHead(layer, soldier, era, FIGURE_X, 0)
  stamp(layer, mounted ? BODY.slice(0, MOUNTED_ROWS) : BODY, FIGURE_X, BODY_Y, inks)
  if (mounted) {
    // A leg down the horse's flank, and a boot in the stirrup.
    stamp(layer, ['..VV', '..VV', '...VV', '...FFF'], FIGURE_X, BODY_Y + MOUNTED_ROWS, inks)
  }
}

function inked(layer: Layer, x: number, y: number): boolean {
  return x >= 0 && x < UNIT_W && y >= 0 && y < UNIT_H && layer[y * UNIT_W + x] >= 0
}

/** Put a layer on the picture with a dark line round everything in it. Nothing is drawn outside the counter. */
function composite(pixels: Uint32Array, layer: Layer): void {
  const outline = rgb(OUTLINE)
  for (let y = 0; y < UNIT_H; y++) {
    for (let x = 0; x < UNIT_W; x++) {
      if (!inCounter(x, y)) continue
      const to = y * UNIT_W + x
      if (inked(layer, x, y)) {
        pixels[to] = rgb(layer[to])
      } else if (inked(layer, x - 1, y) || inked(layer, x + 1, y) || inked(layer, x, y - 1) || inked(layer, x, y + 1)) {
        pixels[to] = outline
      }
    }
  }
}

/**
 * The counter behind a unit: its nation's colour, lit along the upper-left
 * edges and shaded along the lower-right. Everything outside it stays clear.
 */
function paintTile(pixels: Uint32Array, nation: number): void {
  const face = rgb(nation)
  const light = rgb(lighten(nation, 0.35))
  const dark = rgb(darken(nation, 0.55))
  for (let y = 0; y < UNIT_H; y++) {
    for (let x = 0; x < UNIT_W; x++) {
      if (!inCounter(x, y)) continue
      let color = face
      if (!inCounter(x + 1, y) || !inCounter(x, y + 1)) color = dark
      else if (!inCounter(x - 1, y) || !inCounter(x, y - 1)) color = light
      pixels[y * UNIT_W + x] = color
    }
  }
}

/** The tile colour used where no nation is meant: the catalogue of weapons and soldiers. */
export const NEUTRAL_TILE = 0x486478

/**
 * The picture of one unit: these soldiers with this weapon, on a counter of the
 * nation's colour (0xRRGGBB). Pixels outside the counter are clear. Settlers carry no weapon: pass null.
 */
export function paintUnit(soldier: SoldierId, weapon: WeaponDef | null, nation: number): UnitPicture {
  const pixels = new Uint32Array(UNIT_W * UNIT_H)
  paintTile(pixels, nation)
  const era = weapon ? weapon.age : 0
  const layer = newLayer()

  if (!weapon) {
    stampFigure(layer, soldier, era, false)
    if (CARRIED[soldier]) stampSprite(layer, CARRIED[soldier])
    composite(pixels, layer)
  } else if (weapon.kind === 'hand') {
    stampFigure(layer, soldier, era, false)
    stampSprite(layer, pick(HAND_WEAPONS, weapon))
    composite(pixels, layer)
  } else if (weapon.kind === 'horse') {
    stampSprite(layer, HORSE)
    stampFigure(layer, soldier, era, true)
    stampSprite(layer, pick(HORSE_WEAPONS, weapon))
    composite(pixels, layer)
  } else {
    stampSprite(layer, pick(MACHINES, weapon))
    composite(pixels, layer)
    // The crew's badge goes on last, with its own outline, so it reads over anything.
    const badge = newLayer()
    stampHead(badge, soldier, era, 0, 0)
    composite(pixels, badge)
  }
  return { width: UNIT_W, height: UNIT_H, pixels }
}

/** A soldier type on its own, dressed for an era, hands empty. */
export function paintSoldier(soldier: SoldierId, era: Era, nation: number): UnitPicture {
  const pixels = new Uint32Array(UNIT_W * UNIT_H)
  paintTile(pixels, nation)
  const layer = newLayer()
  stampFigure(layer, soldier, era, false)
  if (CARRIED[soldier]) stampSprite(layer, CARRIED[soldier])
  composite(pixels, layer)
  return { width: UNIT_W, height: UNIT_H, pixels }
}

function pick(table: Readonly<Record<string, Sprite>>, weapon: WeaponDef): Sprite {
  const art = table[weapon.art]
  if (!art) throw new Error(`No picture "${weapon.art}" for the weapon "${weapon.key}"`)
  return art
}

/** Does every weapon in the data table have a picture? Returns the keys of those that do not. */
export function weaponsWithoutArt(): string[] {
  return WEAPONS.filter(
    (weapon) => !(weapon.art in HAND_WEAPONS) && !(weapon.art in HORSE_WEAPONS) && !(weapon.art in MACHINES),
  ).map((weapon) => weapon.key)
}

/** The corner of the picture a machine leaves for the crew's badge, in art pixels. */
export const BADGE_BOX = { x: GRID_X, y: GRID_Y, width: BADGE_W, height: BADGE_H } as const
