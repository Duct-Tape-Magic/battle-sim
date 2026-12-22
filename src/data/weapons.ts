/**
 * Weapons: what a unit fights with, and what it is.
 *
 * Every weapon has one Attack, one Defense and one Movement, says how the
 * unit travels, and says what supply it needs (PLAN.md, sections 3.3 and
 * 3.5). Where a weapon is unusually good or bad against something, `special`
 * says so in words.
 *
 * An aircraft does not move over the map. It stands in a city of its nation
 * or on an aircraft carrier, and once a turn flies as far as its Movement:
 * to attack, or to land at another base (see src/engine/units/air.ts).
 *
 * Weapons carry no dates. Each comes with a discovery (see
 * src/data/discoveries.ts): a nation that has made it can arm units with the
 * weapon in any of its cities.
 *
 * This is a data table. Values are starting points to be tuned by playtesting.
 */

import { DISCOVERIES } from './discoveries.ts'
import { TUNING, tunedNumber } from './tuning.ts'

export type WeaponKind = 'hand' | 'horse' | 'artillery' | 'vehicle' | 'ship' | 'aircraft'

export const WEAPON_KINDS: readonly WeaponKind[] = ['hand', 'horse', 'artillery', 'vehicle', 'ship', 'aircraft']

export const WEAPON_KIND_LABELS: Readonly<Record<WeaponKind, string>> = {
  hand: 'Hand weapons',
  horse: 'Horses',
  artillery: 'Artillery',
  vehicle: 'Vehicles',
  ship: 'Ships',
  aircraft: 'Aircraft',
}

/** How the unit gets around. The weapon decides this, not the soldiers. */
export type Travel = 'foot' | 'mounted' | 'wheeled' | 'tracked' | 'sea' | 'air'

export const TRAVEL_LABELS: Readonly<Record<Travel, string>> = {
  foot: 'On foot',
  mounted: 'On horseback',
  wheeled: 'On wheels',
  tracked: 'On tracks',
  sea: 'By sea',
  air: 'By air',
}

/**
 * What the weapon needs to keep going: nothing, for every weapon there is.
 * Engine-driven vehicles once had to be home within a count of turns; they
 * count their attacks now, as aircraft do (see `VEHICLE_ATTACKS`; PLAN.md,
 * decision 203).
 */
export type Supply = { readonly kind: 'none' }

export type WeaponAge = 0 | 1 | 2 | 3

export interface WeaponDef {
  readonly id: number
  readonly key: string
  readonly name: string
  readonly kind: WeaponKind
  /** The key of its picture (see src/render/unitArt.ts). */
  readonly art: string
  /** The key of the discovery a nation needs before it can make it, or null for one it can make from the start. */
  readonly discovery: string | null
  /** Ancient, early, middle or late in the order of weapons. Decides how the soldiers who carry it dress, and nothing else. */
  readonly age: WeaponAge
  readonly attack: number
  readonly defense: number
  /** Movement points a turn. An aircraft spends one for each hex it flies over, whatever the land. */
  readonly movement: number
  readonly travel: Travel
  readonly supply: Supply
  /** The Production it takes to arm one unit with it. The soldiers cost theirs on top. */
  readonly cost: number
  /** How many land units a ship carries: 0 for a ship that carries none, and for everything that is not a ship. */
  readonly carries: number
  /** A ship that can leave the coast for the open ocean. */
  readonly deepWater: boolean
  /** A rule in words, or '' for none. */
  readonly special: string
  /** How far it sees, in hexes, where that is further than any unit sees. Absent for all but a few. */
  readonly sight?: number
  /** How many land units an aircraft carries: only the support plane carries any. Absent for the rest. */
  readonly seats?: number
  /**
   * A ship that shells the land: it attacks what stands on a land hex this many hexes off or nearer, and nothing else. It
   * attacks no ship, and a lost attack costs it nothing. Absent for all but the destroyer.
   */
  readonly shells?: number
  /**
   * An aircraft that never has to land (the attack helicopter): no count of turns runs against it in the air. It attacks an
   * aircraft in the air as it attacks anything else, and a lost attack costs it nothing, against an aircraft too: only a
   * weapon made to shoot aircraft down (`FLAK`) shoots it down when it loses.
   */
  readonly hovers?: boolean
}

/**
 * The discovery of a weapon that is out of the game: no nation ever has it,
 * so nothing can be armed with the weapon and no list offers it. The weapon
 * keeps its place in the table so that the numbers of the others stay what
 * saved games hold (PLAN.md, decision 198: the biplane).
 */
export const GONE_WEAPON = 'no longer made'

const PLAIN_WEAPONS: readonly WeaponDef[] = [
  {
    id: 0,
    key: 'club',
    name: 'Club',
    kind: 'hand',
    art: 'club',
    discovery: null,
    age: 0,
    attack: 1,
    defense: 2,
    movement: 2,
    travel: 'foot',
    supply: { kind: 'none' },
    cost: 5,
    carries: 0,
    deepWater: false,
    special: '',
  },
  {
    id: 1,
    key: 'spear',
    name: 'Spear',
    kind: 'hand',
    art: 'spear',
    discovery: 'bronze-working',
    age: 0,
    attack: 1,
    defense: 3,
    movement: 2,
    travel: 'foot',
    supply: { kind: 'none' },
    cost: 16,
    carries: 0,
    deepWater: false,
    special: '',
  },
  {
    id: 2,
    key: 'bow',
    name: 'Bow',
    kind: 'hand',
    art: 'bow',
    discovery: 'bowmaking',
    age: 0,
    attack: 2,
    defense: 2,
    movement: 2,
    travel: 'foot',
    supply: { kind: 'none' },
    cost: 20,
    carries: 0,
    deepWater: false,
    special: '',
  },
  {
    id: 3,
    key: 'sword',
    name: 'Sword',
    kind: 'hand',
    art: 'sword',
    discovery: 'iron-working',
    age: 0,
    attack: 4,
    defense: 3,
    movement: 2,
    travel: 'foot',
    supply: { kind: 'none' },
    cost: 28,
    carries: 0,
    deepWater: false,
    special: '',
  },
  {
    id: 4,
    key: 'pike',
    name: 'Pike',
    kind: 'hand',
    art: 'pike',
    discovery: 'drill',
    age: 0,
    attack: 1,
    defense: 6,
    movement: 2,
    travel: 'foot',
    supply: { kind: 'none' },
    cost: 28,
    carries: 0,
    deepWater: false,
    special: '',
  },
  {
    id: 5,
    key: 'crossbow',
    name: 'Crossbow',
    kind: 'hand',
    art: 'crossbow',
    discovery: 'crossbow',
    age: 0,
    attack: 11,
    defense: 2,
    movement: 2,
    travel: 'foot',
    supply: { kind: 'none' },
    cost: 40,
    carries: 0,
    deepWater: false,
    special: '',
  },
  {
    id: 6,
    key: 'musket',
    name: 'Musket',
    kind: 'hand',
    art: 'musket',
    discovery: 'gunpowder',
    age: 1,
    attack: 5,
    defense: 13,
    movement: 2,
    travel: 'foot',
    supply: { kind: 'none' },
    cost: 50,
    carries: 0,
    deepWater: false,
    special: '',
  },
  {
    id: 7,
    key: 'rifle',
    name: 'Rifle',
    kind: 'hand',
    art: 'breech-loading-rifle',
    discovery: 'rifling',
    age: 1,
    attack: 21, // 24 until the late weapons were pulled down (21 December 2026)
    // (Late guards, 21 December 2026, the user's go-ahead on my numbers: the best attacker of the day has about an even chance
    // against one fortified unit of Defenders in a city, as up to the musket. The rifle's Defense was 14.)
    defense: 17, // 18 until the late weapons were pulled down (21 December 2026)
    movement: 2,
    travel: 'foot',
    supply: { kind: 'none' },
    cost: 70,
    carries: 0,
    deepWater: false,
    special: '',
  },
  {
    id: 8,
    key: 'machine-gun',
    // (The user, 14 December 2026: "Change the name machine gun to machine gun nest. The nest part, I think, implies
    // defensive. Then up its defense to 20." It was 18.)
    name: 'Machine gun nest',
    kind: 'hand',
    art: 'machine-gun',
    discovery: 'automatic-fire',
    age: 2,
    attack: 8,
    // (Late guards, 21 December 2026: it was 20.)
    defense: 30, // 40 until the late weapons were pulled down (21 December 2026)
    movement: 1,
    travel: 'foot',
    supply: { kind: 'none' },
    cost: 100,
    carries: 0,
    deepWater: false,
    special: '',
  },
  {
    id: 9,
    key: 'assault-rifle',
    name: 'Assault rifle',
    kind: 'hand',
    art: 'assault-rifle',
    discovery: 'small-arms',
    age: 3,
    // (The user's numbers of 14 December 2026: Attack 50 and Movement 3. They were 42 and 2.)
    attack: 36, // 50 until the late weapons were pulled down (21 December 2026)
    // (Late guards, 21 December 2026: its Defense was 20.)
    defense: 46, // 70 until the late weapons were pulled down (21 December 2026)
    movement: 3,
    travel: 'foot',
    supply: { kind: 'none' },
    cost: 120,
    carries: 0,
    deepWater: false,
    special: '',
  },
  {
    id: 10,
    key: 'chariot',
    name: 'Chariot',
    kind: 'vehicle',
    art: 'chariot',
    discovery: 'the-wheel',
    age: 0,
    attack: 2,
    defense: 2,
    movement: 3,
    travel: 'wheeled',
    supply: { kind: 'none' },
    cost: 28,
    carries: 0,
    deepWater: false,
    special: '',
  },
  {
    id: 11,
    key: 'horse-and-javelin',
    name: 'Horse and javelin',
    kind: 'horse',
    art: 'horse-and-javelin',
    discovery: 'riding',
    age: 0,
    attack: 1,
    defense: 2,
    movement: 4,
    travel: 'mounted',
    supply: { kind: 'none' },
    cost: 28,
    carries: 0,
    deepWater: false,
    special: '',
  },
  {
    id: 12,
    key: 'lance',
    name: 'Lance',
    kind: 'horse',
    art: 'lance',
    discovery: 'stirrup',
    age: 0,
    attack: 12,
    defense: 3,
    movement: 4,
    travel: 'mounted',
    supply: { kind: 'none' },
    cost: 60,
    carries: 0,
    deepWater: false,
    special: '',
  },
  {
    id: 13,
    key: 'sabre-and-pistol',
    name: 'Sabre and pistol',
    kind: 'horse',
    art: 'sabre-and-lance',
    discovery: 'light-horse',
    age: 1,
    attack: 20,
    defense: 4,
    movement: 4,
    travel: 'mounted',
    supply: { kind: 'none' },
    cost: 60,
    carries: 0,
    deepWater: false,
    special: '',
  },
  {
    id: 14,
    key: 'armored-car',
    name: 'Armored car',
    kind: 'vehicle',
    art: 'armored-car',
    discovery: 'engine',
    age: 2,
    attack: 45, // 68 until the late weapons were pulled down (21 December 2026)
    defense: 12,
    movement: 6,
    travel: 'wheeled',
    supply: { kind: 'none' },
    cost: 100,
    carries: 0,
    deepWater: false,
    special: '',
  },
  {
    id: 15,
    key: 'tank',
    name: 'Tank',
    kind: 'vehicle',
    art: 'medium-tank',
    discovery: 'tracked-vehicles',
    age: 3,
    attack: 70, // 122 until the late weapons were pulled down (21 December 2026)
    defense: 24, // 30 until the late weapons were pulled down (21 December 2026)
    movement: 4,
    travel: 'tracked',
    supply: { kind: 'none' },
    cost: 110,
    carries: 0,
    deepWater: false,
    special: '',
  },
  {
    id: 16,
    key: 'modern-tank',
    name: 'Modern tank',
    kind: 'vehicle',
    art: 'modern-tank',
    discovery: 'combined-arms',
    age: 3,
    attack: 87, // 165 until the late weapons were pulled down (21 December 2026)
    defense: 36, // 50 until the late weapons were pulled down (21 December 2026)
    movement: 4,
    travel: 'tracked',
    supply: { kind: 'none' },
    cost: 200,
    carries: 0,
    deepWater: false,
    special: '',
  },
  {
    id: 17,
    key: 'catapult',
    name: 'Catapult',
    kind: 'artillery',
    art: 'catapult',
    discovery: 'mathematics',
    age: 0,
    attack: 5,
    defense: 2,
    movement: 1,
    travel: 'wheeled',
    supply: { kind: 'none' },
    cost: 52,
    carries: 0,
    deepWater: false,
    special: '',
  },
  {
    id: 18,
    key: 'trebuchet',
    name: 'Trebuchet',
    kind: 'artillery',
    art: 'trebuchet',
    discovery: 'siegecraft',
    age: 0,
    attack: 16,
    defense: 1,
    movement: 1,
    travel: 'wheeled',
    supply: { kind: 'none' },
    cost: 68,
    carries: 0,
    deepWater: false,
    special: 'A Fortress is no help against it',
  },
  {
    id: 19,
    key: 'cannon',
    name: 'Cannon',
    kind: 'artillery',
    art: 'field-gun',
    discovery: 'cannon-founding',
    age: 1,
    attack: 24,
    defense: 2,
    movement: 2,
    travel: 'wheeled',
    supply: { kind: 'none' },
    cost: 80,
    carries: 0,
    deepWater: false,
    special: 'A Fortress is no help against it',
  },
  {
    id: 20,
    key: 'field-gun',
    name: 'Field gun',
    kind: 'artillery',
    art: 'quick-firing-gun',
    discovery: 'steel',
    age: 2,
    attack: 31, // 41 until the late weapons were pulled down (21 December 2026)
    defense: 4,
    movement: 2,
    travel: 'wheeled',
    supply: { kind: 'none' },
    cost: 110,
    carries: 0,
    deepWater: false,
    special: '',
  },
  {
    id: 21,
    key: 'howitzer',
    name: 'Howitzer',
    kind: 'artillery',
    art: 'heavy-howitzer',
    discovery: 'high-explosives',
    age: 2,
    attack: 36, // 50 until the late weapons were pulled down (21 December 2026)
    defense: 4,
    // (The user, 21 December 2026: "lets let the howitzer move 2 and be a cheap offensive weapon", and asked the numbers:
    // its Attack stays 50 and it costs 50. It moved 1 and cost 140, and was never built.)
    movement: 2,
    travel: 'wheeled',
    supply: { kind: 'none' },
    cost: 50,
    carries: 0,
    deepWater: false,
    special: 'The defender gets no bonus from a city or fort',
  },
  {
    id: 22,
    key: 'anti-aircraft-gun',
    name: 'Anti-aircraft gun',
    kind: 'artillery',
    art: 'anti-aircraft-gun',
    discovery: 'flight',
    age: 2,
    attack: 10,
    defense: 18, // 20 until the late weapons were pulled down (21 December 2026)
    movement: 3,
    travel: 'wheeled',
    supply: { kind: 'none' },
    cost: 120,
    carries: 0,
    deepWater: false,
    special: 'Attack and Defense tripled against aircraft',
  },
  {
    id: 23,
    key: 'rocket-launcher',
    name: 'Rocket launcher',
    kind: 'artillery',
    art: 'guided-rocket-launcher',
    discovery: GONE_WEAPON,
    age: 3,
    attack: 99,
    defense: 8,
    movement: 3,
    travel: 'wheeled',
    supply: { kind: 'none' },
    cost: 200,
    carries: 0,
    deepWater: false,
    special: '',
  },
  {
    id: 24,
    key: 'galley',
    name: 'Galley',
    kind: 'ship',
    art: 'galley',
    discovery: 'oars',
    age: 0,
    attack: 1,
    defense: 1,
    movement: 3,
    travel: 'sea',
    supply: { kind: 'none' },
    cost: 40,
    carries: 2,
    deepWater: false,
    special: 'Carries 2 land units. Keeps to the coast',
  },
  {
    id: 25,
    key: 'sailing-ship',
    name: 'Sailing ship',
    kind: 'ship',
    art: 'sailing-ship',
    discovery: 'sails',
    age: 0,
    attack: 2,
    defense: 2,
    movement: 4,
    travel: 'sea',
    supply: { kind: 'none' },
    cost: 60,
    carries: 3,
    deepWater: true,
    special: 'Carries 3 land units',
  },
  {
    id: 26,
    key: 'frigate',
    // (The user, 21 December 2026: the frigate comes down with the late weapons, by the same curve, so that the destroyer is
    // the better ship. It was Attack 43, Defense 22.)
    name: 'Frigate',
    kind: 'ship',
    art: 'frigate',
    discovery: 'naval-gunnery',
    age: 1,
    attack: 32,
    defense: 16,
    movement: 6,
    travel: 'sea',
    supply: { kind: 'none' },
    // (The user, 14 December 2026: "Allow Frigate to carry 4 units and up its cost to 120." It carried nobody and cost 90.)
    cost: 120,
    carries: 4,
    deepWater: true,
    special: 'Carries 4 land units',
  },
  {
    id: 27,
    key: 'transport',
    name: 'Transport',
    kind: 'ship',
    art: 'transport',
    // Out of the game on 14 December 2026 (the user: "Delete Ironclad and Transport from the game"). One in a saved game is a
    // frigate when the game is loaded (save.ts).
    discovery: GONE_WEAPON,
    age: 2,
    attack: 0,
    defense: 30,
    movement: 6,
    travel: 'sea',
    supply: { kind: 'none' },
    cost: 200,
    carries: 8,
    deepWater: true,
    special: 'Carries 8 land units',
  },
  {
    id: 28,
    key: 'ironclad',
    name: 'Ironclad',
    kind: 'ship',
    art: 'ironclad',
    // Out of the game on 14 December 2026, with the transport. One in a saved game is a frigate.
    discovery: GONE_WEAPON,
    age: 2,
    attack: 72,
    defense: 36,
    movement: 4,
    travel: 'sea',
    supply: { kind: 'none' },
    cost: 120,
    carries: 0,
    deepWater: true,
    special: '',
  },
  {
    id: 29,
    key: 'destroyer',
    name: 'Destroyer',
    kind: 'ship',
    art: 'destroyer',
    // (The user, 14 December 2026: "I want the destroyer unit to be able to attack where it fires its guns up to 3 squares
    // inland... If it attacks and loses, then it does not die"; it shells the land only and never fights ships; it comes with
    // Bombardment, the discovery that was Submarines; "Up the cost of the destroyer to 360 production". It was 120, with Steel hulls.
    // "lets up the sight range of the destroyer so that it can see everyting in attack range": it sees 3 hexes, where it saw 1.)
    discovery: 'bombardment',
    age: 2,
    attack: 38, // 55 until the late weapons were pulled down (21 December 2026)
    defense: 19, // 28 until the late weapons were pulled down (21 December 2026): half its Attack, as decision 200 has it
    movement: 8,
    travel: 'sea',
    supply: { kind: 'none' },
    cost: 360,
    carries: 0,
    deepWater: true,
    special: 'Shells land units up to 3 hexes away, and is unharmed when it loses. Attacks no ship. Sees 3 hexes',
    sight: 3,
    shells: 3,
  },
  {
    id: 30,
    key: 'battleship',
    name: 'Battleship',
    kind: 'ship',
    art: 'battleship',
    discovery: 'steel-hulls',
    age: 2,
    attack: 93, // 180 until the late weapons were pulled down (21 December 2026)
    defense: 47, // 90 until the late weapons were pulled down (21 December 2026): half its Attack, as decision 200 has it
    movement: 6,
    travel: 'sea',
    supply: { kind: 'none' },
    cost: 360,
    carries: 0,
    deepWater: true,
    special: 'Sees 2 hexes',
    sight: 2,
  },
  {
    id: 31,
    key: 'submarine',
    name: 'Submarine',
    kind: 'ship',
    art: 'submarine',
    // Out of the game on 14 December 2026 (the user: "Let's get rid of the submarine unit. We don't need it anymore"). One in a
    // saved game is a destroyer when the game is loaded (save.ts).
    discovery: GONE_WEAPON,
    age: 2,
    attack: 90,
    defense: 45,
    movement: 5,
    travel: 'sea',
    supply: { kind: 'none' },
    cost: 120,
    carries: 0,
    deepWater: true,
    special: 'Attacks ships only. Hidden until an enemy unit is one hex away',
  },
  {
    id: 32,
    key: 'aircraft-carrier',
    name: 'Aircraft carrier',
    kind: 'ship',
    art: 'aircraft-carrier',
    discovery: 'naval-aviation',
    age: 2,
    attack: 12,
    defense: 230, // 600 until the late weapons were pulled down (21 December 2026)
    movement: 7,
    travel: 'sea',
    supply: { kind: 'none' },
    cost: 1000,
    carries: 0,
    deepWater: true,
    special: 'Carries 8 in all, land units and aircraft, and is the base of the aircraft. Tanks and armored cars aboard are resupplied. Sees 3 hexes',
    sight: 3,
  },
  {
    id: 33,
    key: 'biplane',
    name: 'Biplane',
    kind: 'aircraft',
    art: 'biplane-fighter',
    discovery: GONE_WEAPON,
    age: 2,
    attack: 49,
    defense: 20,
    movement: 6,
    travel: 'air',
    supply: { kind: 'none' },
    cost: 240,
    carries: 0,
    deepWater: false,
    special: 'Fighter: Attack and Defense doubled against aircraft',
  },
  {
    id: 34,
    key: 'fighter',
    name: 'Fighter',
    kind: 'aircraft',
    art: 'monoplane-fighter',
    // Out of the game on 14 December 2026: the attack helicopter took the place of both fighters. One in a saved game is an attack helicopter.
    discovery: GONE_WEAPON,
    age: 2,
    attack: 40,
    defense: 40,
    movement: 8,
    travel: 'air',
    supply: { kind: 'none' },
    cost: 150,
    carries: 0,
    deepWater: false,
    special: 'Fighter: Attack and Defense doubled against aircraft',
  },
  {
    id: 35,
    key: 'bomber',
    name: 'Bomber',
    kind: 'aircraft',
    art: 'heavy-bomber',
    discovery: 'flight',
    age: 2,
    attack: 33, // 45 until the late weapons were pulled down (21 December 2026)
    defense: 24, // 30 until the late weapons were pulled down (21 December 2026)
    movement: 8,
    travel: 'air',
    supply: { kind: 'none' },
    cost: 250,
    carries: 0,
    deepWater: false,
    special: '',
  },
  {
    id: 36,
    key: 'jet-fighter',
    name: 'Modern fighter',
    kind: 'aircraft',
    art: 'jet-fighter',
    // Out of the game on 14 December 2026, with the fighter.
    discovery: GONE_WEAPON,
    age: 3,
    attack: 80,
    defense: 50,
    movement: 14,
    travel: 'air',
    supply: { kind: 'none' },
    cost: 400,
    carries: 0,
    deepWater: false,
    special: 'Fighter: Attack and Defense doubled against aircraft',
  },
  {
    id: 37,
    key: 'jet-bomber',
    name: 'Modern bomber',
    kind: 'aircraft',
    art: 'jet-bomber',
    discovery: 'jet-engine',
    age: 3,
    attack: 69, // 120 until the late weapons were pulled down (21 December 2026)
    defense: 41, // 60 until the late weapons were pulled down (21 December 2026)
    movement: 10,
    travel: 'air',
    supply: { kind: 'none' },
    cost: 800,
    carries: 0,
    deepWater: false,
    special: '',
  },
  {
    id: 38,
    key: 'support-plane',
    name: 'Support plane',
    kind: 'aircraft',
    art: 'support-plane',
    discovery: 'heavy-aircraft',
    age: 2,
    attack: 0,
    defense: 30, // 40 until the late weapons were pulled down (21 December 2026)
    movement: 8,
    travel: 'air',
    supply: { kind: 'none' },
    cost: 300,
    carries: 0,
    deepWater: false,
    special: 'Carries 3 land units and sets them down on open land. Sees 6 hexes. Never attacks, and is never refuelled',
    sight: 6,
    seats: 3,
  },
  {
    id: 39,
    key: 'air-defense',
    name: 'Air defense',
    kind: 'artillery',
    art: 'surface-to-air-missile',
    discovery: 'heavy-aircraft',
    age: 3,
    attack: 21, // 25 until the late weapons were pulled down (21 December 2026)
    defense: 30, // 40 until the late weapons were pulled down (21 December 2026)
    movement: 3,
    travel: 'wheeled',
    supply: { kind: 'none' },
    cost: 200,
    carries: 0,
    deepWater: false,
    special: 'Attack and Defense tripled against aircraft',
  },
  {
    // (The user, 14 December 2026: "Let's replace fighter and modern fighter. With one vehicle called attack helicopter. Attack
    // helicopter gets four moves per turn. Attacks with a damage of 30. Can pick up one other unit. Has a sight of 3. And never
    // has to land. It costs 400. As with the other aircraft, it does not die if it loses an attack. It only has to return to
    // cities to refill its weapons. It carries 7 shots. Each attack costs 60." Defense 30, by dialog. And of aircraft: "it
    // attacks aircraft for 30, and does not die if it looses. attacking aircraft works like attacking ground for it". And later
    // that day, of its cost: "up the cost of the attack helicopter to 600 production.")
    id: 40,
    key: 'attack-helicopter',
    name: 'Attack helicopter',
    kind: 'aircraft',
    art: 'attack-helicopter',
    discovery: 'helicopter',
    age: 2,
    attack: 24, // 30 until the late weapons were pulled down (21 December 2026)
    defense: 24, // 30 until the late weapons were pulled down (21 December 2026)
    movement: 4,
    travel: 'air',
    supply: { kind: 'none' },
    cost: 600,
    carries: 0,
    deepWater: false,
    special: 'Never has to land. Carries 1 land unit. Sees 3 hexes. Attacks aircraft in the air too',
    sight: 3,
    seats: 1,
    hovers: true,
  },
]

/**
 * The weapons as the game plays them: the table above, with the Attack and
 * Defense of each multiplied by what the tuning says for the age of its
 * discovery (src/data/tuning.ts). In the game itself that is 1 for all.
 */
export const WEAPONS: readonly WeaponDef[] = PLAIN_WEAPONS.map((weapon) => {
  const age = (weapon.discovery === null ? 1 : (DISCOVERIES.find((one) => one.key === weapon.discovery)?.age ?? 1)) - 1
  return { ...weapon, attack: tunedNumber(weapon.attack, TUNING.attack[age] ?? 1), defense: tunedNumber(weapon.defense, TUNING.defense[age] ?? 1) }
})

/** The aircraft that are fighters: their Attack and Defense are doubled against other aircraft. (Both are out of the game since 14 December 2026: no weapon made now is one.) */
export const FIGHTERS: readonly string[] = ['fighter', 'jet-fighter']

/**
 * The weapons made to shoot aircraft down, the older first: the
 * anti-aircraft gun and the Air defense. Each has its Attack and
 * Defense tripled against an aircraft, shoots down the aircraft it beats,
 * and can attack one in the air.
 */
export const FLAK: readonly string[] = ['anti-aircraft-gun', 'air-defense']

/** Is this a weapon made to shoot aircraft down? */
export function isFlak(weapon: WeaponDef | null | undefined): boolean {
  return !!weapon && FLAK.includes(weapon.key)
}

/** What an anti-aircraft gun adds to its Attack and Defense against an aircraft, in percent, and what a fighter adds to its Attack and Defense against one. */
export const ANTI_AIRCRAFT_PERCENT = 200
export const FIGHTER_PERCENT = 100

/**
 * How many attacks an aircraft makes before it must be refuelled (PLAN.md,
 * decisions 175 and 198; the user's numbers). Bombing a city is one of them.
 */
export const AIRCRAFT_ATTACKS: Readonly<Record<string, number>> = {
  fighter: 1,
  bomber: 3,
  'jet-fighter': 2,
  'jet-bomber': 4,
  'support-plane': 0,
  'attack-helicopter': 7,
}

/**
 * How many turns an aircraft may be in the air before it must be back at a
 * base, a city of its nation or an aircraft carrier (PLAN.md, decisions 176
 * and 198; the user's numbers). At 1 it must land in the turn it takes off;
 * at 3 it may end two turns in the air and must land in the third. One that
 * ends its last turn in the air is lost.
 */
export const AIRCRAFT_TURNS: Readonly<Record<string, number>> = {
  fighter: 1,
  bomber: 2,
  'jet-fighter': 2,
  'jet-bomber': 3,
  'support-plane': 4,
  // It never has to land.
  'attack-helicopter': Infinity,
}

/**
 * What it costs to refuel an aircraft, in money: a number of its own for
 * each, not a share of what it costs to build (PLAN.md, decision 198; the
 * user's numbers). On 12 December 2026 the bomber's was doubled (it was
 * 160) and the Modern bomber's made four times as much (it was 200).
 */
export const AIRCRAFT_REFUEL: Readonly<Record<string, number>> = {
  fighter: 70,
  bomber: 320,
  'jet-fighter': 160,
  'jet-bomber': 800,
  'support-plane': 0,
  // 60 an attack.
  'attack-helicopter': 420,
}

/**
 * The attacks an engine-driven vehicle makes before it must be refilled in
 * a city of its nation or aboard one of its aircraft carriers (PLAN.md,
 * decision 203; the user's numbers). It takes the place of the count of
 * turns a vehicle could be away from home.
 */
export const VEHICLE_ATTACKS: Readonly<Record<string, number>> = {
  'armored-car': 3,
  tank: 4,
  'modern-tank': 5,
}

/**
 * What it costs to refill such a vehicle, in money, for all its attacks (decision 203; the user's numbers). On 14 December
 * 2026 the user set them by the attack: 30 for an armored car, 15 for a tank, 50 for a modern tank (they were 10, 10 and 20,
 * which made 30, 40 and 100 for all).
 */
export const VEHICLE_REFILL: Readonly<Record<string, number>> = {
  'armored-car': 90,
  tank: 60,
  'modern-tank': 250,
}

/** Is this an aircraft that never has to land: the attack helicopter? */
export function hoversOf(weapon: WeaponDef | null | undefined): boolean {
  return weapon?.hovers === true
}

/** How far a ship of this weapon shells the land, in hexes. 0 for a weapon that does not. */
export function shellsOf(weapon: WeaponDef | null): number {
  return weapon?.shells ?? 0
}

/** The money it costs to refuel an aircraft of this weapon, or to refill a vehicle that counts its attacks. 0 for any other weapon. */
export function refuelOf(weapon: WeaponDef | null): number {
  if (!weapon) return 0
  return weapon.travel === 'air' ? (AIRCRAFT_REFUEL[weapon.key] ?? 0) : (VEHICLE_REFILL[weapon.key] ?? 0)
}

const WEAPONS_NOW: readonly WeaponDef[] = WEAPONS.filter((weapon) => weapon.discovery !== GONE_WEAPON)

/** The weapons the game has now: every one but those no longer made. */
export function weaponsNow(): readonly WeaponDef[] {
  return WEAPONS_NOW
}

/** The turns an aircraft of this weapon may be in the air. 0 for a weapon that is no aircraft. */
export function airTurnsOf(weapon: WeaponDef | null): number {
  return weapon && weapon.travel === 'air' ? (AIRCRAFT_TURNS[weapon.key] ?? 1) : 0
}

/**
 * The attacks a unit of this weapon makes between refuels: an aircraft's, or
 * an engine-driven vehicle's. 0 for a weapon whose attacks are not counted
 * (and for the support plane, which makes none).
 */
export function attacksOf(weapon: WeaponDef | null): number {
  if (!weapon) return 0
  return weapon.travel === 'air' ? (AIRCRAFT_ATTACKS[weapon.key] ?? 1) : (VEHICLE_ATTACKS[weapon.key] ?? 0)
}

/**
 * The places aboard an aircraft carrier: land units and aircraft share them,
 * in any mix (PLAN.md, decision 200).
 */
export const HANGAR = 8

export function weaponDef(id: number): WeaponDef {
  const def = WEAPONS[id]
  if (!def) throw new Error(`Unknown weapon ${id}`)
  return def
}

export function weaponByKey(key: string): WeaponDef {
  const def = WEAPONS.find((weapon) => weapon.key === key)
  if (!def) throw new Error(`Unknown weapon "${key}"`)
  return def
}
