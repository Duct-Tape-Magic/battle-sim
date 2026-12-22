/**
 * Soldier types: who the men of a unit are.
 *
 * A unit is soldiers plus a weapon. The weapon sets the unit's Attack,
 * Defense and Movement; the soldier type shifts them, and decides which
 * kinds of weapon the unit can be given (PLAN.md, section 3.3). There are
 * four types that fight and that a nation can train: Defenders, Attackers
 * and Rangers carry what is held in the hand, ridden or served as a gun;
 * Operators run every machine: vehicles, ships and aircraft. Nobody is
 * given a weapon of the other sort, so no unit is ever worse for what it
 * carries.
 *
 * Militia are a fifth type that fights (PLAN.md, decision 187): they carry
 * what Defenders carry, their men cost 3 Production, and the type gives
 * nothing: no Attack, no Defense, no Movement, and a nation cannot choose
 * them for its training.
 *
 * This is a data table. Values are starting points to be tuned by playtesting.
 */

import type { WeaponKind } from './weapons.ts'

export const Soldier = {
  Defender: 0,
  Attacker: 1,
  Ranger: 2,
  Operator: 3,
  Settlers: 4,
  Caravan: 5,
  /** The numbers are written into saved games. 6 was the Envoy, which is gone: a save that holds one drops it, so 6 is never used again. */
  Militia: 7,
  /** Sentinels build watchtowers (22 December 2026, the user's; src/engine/units/towers.ts). */
  Sentinel: 8,
} as const

export type SoldierId = (typeof Soldier)[keyof typeof Soldier]

/** The four types that fight and that a nation can train, in the order they are listed. Militia fight too, and are not among them. */
export const FIGHTERS_FOUR: readonly SoldierId[] = [Soldier.Defender, Soldier.Attacker, Soldier.Ranger, Soldier.Operator]

/** Soldier types that carry no weapon: a unit of them is its men alone, and does not fight. */
export const UNARMED: readonly number[] = [Soldier.Settlers, Soldier.Caravan, Soldier.Sentinel]

/**
 * Soldier types that are out of the game for now: no city can be set to
 * build them, and no list offers them. What they do is still in the rules,
 * so that they can come back.
 */
export const SHELVED: readonly number[] = [Soldier.Caravan]

export function isShelved(soldier: number): boolean {
  return SHELVED.includes(soldier)
}

export function carriesNoWeapon(soldier: number): boolean {
  return UNARMED.includes(soldier)
}

/**
 * How many Defenders with clubs a nation begins with beside its Settlers.
 * Like the Settlers they have no home, so they cost nothing to keep: a
 * first city can be held from its first turn. It was none until
 * 9 December 2026 (PLAN.md, decision 172).
 */
export const START_DEFENDERS = 1

export interface SoldierDef {
  readonly id: SoldierId
  readonly key: string
  readonly name: string
  /** What the type is for, in a few words. */
  readonly goodAt: string
  /** Change to the weapon's Attack, in percent. */
  readonly attackPercent: number
  /** Change to the weapon's Defense, in percent. */
  readonly defensePercent: number
  /** Extra Movement, whatever the unit carries. */
  readonly movement: number
  /** The kinds of weapon this type can be given. It is given no other. */
  readonly carries: readonly WeaponKind[]
  /** The Production its men cost. A unit costs this and its weapon. */
  readonly cost: number
  /** The key of the discovery that lets a nation raise it, or null for a type every nation has from the start. */
  readonly discovery: string | null
  /** Anything the numbers above do not say. */
  readonly special: string
}

/**
 * Training: how good the men are at their trade. It multiplies the unit's
 * Attack and Defense. A unit is raised as Conscripts, as Regulars from a
 * city with a Barracks and as Veterans from one with an Academy. It rises
 * a level for every two fights it wins, attacking or defending, and for
 * every `TRAIN_TURNS` turns its nation spends training its type.
 */
export const Training = {
  Conscript: 0,
  Regular: 1,
  Veteran: 2,
  Elite: 3,
  /** Above Elite, and for Operators only: see `SPECIAL_OPS_TURNS`. The game says nothing of it until a unit is one. */
  SpecialOps: 4,
} as const

export type TrainingId = (typeof Training)[keyof typeof Training]

export interface TrainingDef {
  readonly id: TrainingId
  readonly name: string
  /** Attack and Defense, in percent of a Regular's. */
  readonly percent: number
  /** Movement more than the weapon and the soldiers give. */
  readonly movement: number
}

export const TRAININGS: readonly TrainingDef[] = [
  { id: Training.Conscript, name: 'Conscript', percent: 80, movement: 0 },
  { id: Training.Regular, name: 'Regular', percent: 100, movement: 0 },
  { id: Training.Veteran, name: 'Veteran', percent: 120, movement: 0 },
  { id: Training.Elite, name: 'Elite', percent: 140, movement: 0 },
  // Twice an Elite's Attack and Defense, and 2 more Movement.
  { id: Training.SpecialOps, name: 'Special Ops', percent: 280, movement: 2 },
]

/**
 * Special Ops, the hidden level. Operators that are Elite become Special
 * Ops once their nation has trained Operators for this many turns of their
 * life and they have beaten this many units, attacking or defending (a
 * stack that falls counts unit by unit). Nothing in the game counts toward
 * it where the player can see, and nothing reports it when it happens.
 */
export const SPECIAL_OPS_TURNS = 100
export const SPECIAL_OPS_WINS = 10

export function trainingDef(id: number): TrainingDef {
  const def = TRAININGS[id]
  if (!def) throw new Error(`Unknown training level ${id}`)
  return def
}

/** What soldiers on foot, on horses and at the guns carry, and what Operators run. */
const BY_HAND: readonly WeaponKind[] = ['hand', 'horse', 'artillery']
const MACHINES: readonly WeaponKind[] = ['vehicle', 'ship', 'aircraft']

/** How far a Sentinel sees from open ground, in hexes, where other units see 1. */
export const SENTINEL_SIGHT = 2
/** How far a watchtower sees, in hexes, whatever land it stands on. */
export const TOWER_SIGHT = 7

/** What a Ranger adds to its Attack when it attacks from hills, and from a mountain, in percent. */
export const RANGER_HILLS_PERCENT = 100
export const RANGER_MOUNTAIN_PERCENT = 200

/** A nation trains one of the four types at a time: its units of that type rise a level every this many turns. */
export const TRAIN_TURNS = 10

export const SOLDIERS: readonly SoldierDef[] = [
  {
    id: Soldier.Defender,
    key: 'defender',
    name: 'Defenders',
    goodAt: 'Holding a city or a hill',
    attackPercent: 0,
    defensePercent: 50,
    movement: 0,
    carries: BY_HAND,
    cost: 20,
    discovery: null,
    special: '',
  },
  {
    id: Soldier.Attacker,
    key: 'attacker',
    name: 'Attackers',
    goodAt: 'Taking what the enemy holds',
    attackPercent: 50,
    defensePercent: 0,
    movement: 0,
    carries: BY_HAND,
    cost: 20,
    discovery: null,
    special: '',
  },
  {
    id: Soldier.Ranger,
    key: 'ranger',
    name: 'Rangers',
    goodAt: 'Moving fast and striking from high ground',
    attackPercent: 0,
    defensePercent: 0,
    movement: 1,
    carries: BY_HAND,
    cost: 60,
    discovery: null,
    special: 'Attack +100% when they attack from hills, +200% from a mountain.',
  },
  {
    id: Soldier.Operator,
    key: 'operator',
    name: 'Operators',
    goodAt: 'Running machines: vehicles, ships and aircraft',
    attackPercent: 0,
    defensePercent: 0,
    movement: 0,
    carries: MACHINES,
    cost: 20,
    discovery: null,
    special: 'The only soldiers who run a vehicle, a ship or an aircraft, and they carry nothing else.',
  },
  {
    id: Soldier.Settlers,
    key: 'settlers',
    name: 'Settlers',
    goodAt: 'Improving land and founding cities',
    attackPercent: 0,
    defensePercent: 0,
    movement: 0,
    carries: [],
    cost: 30,
    discovery: null,
    special: 'Carry no weapon: Attack 0, Defense 1, Movement 2 on foot. Take one citizen from the city that builds them, and eat 2 Food a turn from it.',
  },
  {
    id: Soldier.Caravan,
    key: 'caravan',
    name: 'Caravan',
    goodAt: 'Carrying goods to a wonder or to a far city',
    attackPercent: 0,
    defensePercent: 0,
    movement: 0,
    carries: [],
    cost: 100,
    discovery: 'trade',
    special: 'Carries no weapon: Attack 0, Defense 1, Movement 2 on foot. Adds its Production to a wonder, or opens a trade route.',
  },
  {
    id: Soldier.Militia,
    key: 'militia',
    name: 'Militia',
    goodAt: 'Being cheap',
    attackPercent: 0,
    defensePercent: 0,
    movement: 0,
    carries: BY_HAND,
    cost: 3,
    discovery: null,
    special: 'Add nothing to what their weapon gives, and your nation cannot train them.',
  },
  {
    id: Soldier.Sentinel,
    key: 'sentinel',
    name: 'Sentinel',
    goodAt: 'Keeping watch',
    attackPercent: 0,
    defensePercent: 0,
    movement: 0,
    carries: [],
    cost: 40,
    discovery: 'mathematics',
    special: 'Carries no weapon: Attack 0, Defense 0, Movement 3 on foot. Sees 2 hexes. Builds a watchtower where it stands, which sees 7 hexes, is a base for aircraft and refills vehicles, and stands for good. Building it uses the Sentinel up.',
  },
]

const BY_ID = new Map<number, SoldierDef>(SOLDIERS.map((def) => [def.id, def]))

/** Is this the number of a soldier type the game has, shelved or not? */
export function isSoldier(id: number): boolean {
  return BY_ID.has(id)
}

/** The order the types are listed in: those that fight, then the rest. */
const LISTED: readonly SoldierId[] = [Soldier.Defender, Soldier.Attacker, Soldier.Ranger, Soldier.Operator, Soldier.Militia, Soldier.Settlers, Soldier.Sentinel, Soldier.Caravan]

/** The soldier types the game has now: every one but the shelved, in the order they are listed. */
export const SOLDIERS_NOW: readonly SoldierDef[] = LISTED.map((id) => soldierDef(id)).filter((def) => !isShelved(def.id))

export function soldierDef(id: number): SoldierDef {
  const def = BY_ID.get(id)
  if (!def) throw new Error(`Unknown soldier type ${id}`)
  return def
}

/** Can soldiers of this type be given this kind of weapon? */
export function carries(soldier: number, kind: WeaponKind): boolean {
  return soldierDef(soldier).carries.includes(kind)
}

/** The plain type for a kind of weapon: Operators for a machine, and Attackers for the rest. */
export function crewFor(kind: WeaponKind): SoldierId {
  return MACHINES.includes(kind) ? Soldier.Operator : Soldier.Attacker
}
