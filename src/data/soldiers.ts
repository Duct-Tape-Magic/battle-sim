/**
 * Soldier types: who the men of a unit are.
 *
 * A unit is soldiers plus a weapon. The weapon sets the unit's Attack,
 * Defense and Movement; the soldier type shifts them, and decides which kinds
 * of weapon the unit handles at full value (PLAN.md, section 3.3).
 *
 * This is a data table. Values are starting points to be tuned by playtesting.
 */

import type { WeaponKind } from './weapons.ts'

export const Soldier = {
  Militia: 0,
  Infantry: 1,
  Assault: 2,
  Guards: 3,
  Scouts: 4,
  Raiders: 5,
  Cavalry: 6,
  Gunners: 7,
  Sailors: 8,
  Aircrew: 9,
  Settlers: 10,
  Caravan: 11,
  Envoy: 12,
} as const

export type SoldierId = (typeof Soldier)[keyof typeof Soldier]

/** Soldier types that carry no weapon: a unit of them is its men alone, and does not fight. */
export const UNARMED: readonly number[] = [Soldier.Settlers, Soldier.Caravan, Soldier.Envoy]

export function carriesNoWeapon(soldier: number): boolean {
  return UNARMED.includes(soldier)
}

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
  /** Extra Movement when the unit travels on foot. */
  readonly movementOnFoot: number
  /** The kinds of weapon this type uses at full value. */
  readonly trainedOn: readonly WeaponKind[]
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
 * city with a Barracks and as Veterans from one with an Academy, and rises
 * a level for every two fights it wins.
 */
export const Training = {
  Conscript: 0,
  Regular: 1,
  Veteran: 2,
  Elite: 3,
} as const

export type TrainingId = (typeof Training)[keyof typeof Training]

export interface TrainingDef {
  readonly id: TrainingId
  readonly name: string
  /** Attack and Defense, in percent of a Regular's. */
  readonly percent: number
}

export const TRAININGS: readonly TrainingDef[] = [
  { id: Training.Conscript, name: 'Conscript', percent: 80 },
  { id: Training.Regular, name: 'Regular', percent: 100 },
  { id: Training.Veteran, name: 'Veteran', percent: 120 },
  { id: Training.Elite, name: 'Elite', percent: 140 },
]

export function trainingDef(id: number): TrainingDef {
  const def = TRAININGS[id]
  if (!def) throw new Error(`Unknown training level ${id}`)
  return def
}

/** Cut to Attack and Defense for a type using a weapon it is not trained on, in percent. */
export const UNTRAINED_CUT: Readonly<Record<WeaponKind, number>> = {
  hand: 50,
  horse: 50,
  artillery: 50,
  vehicle: 90,
  ship: 90,
  aircraft: 90,
}

export const SOLDIERS: readonly SoldierDef[] = [
  {
    id: Soldier.Militia,
    key: 'militia',
    name: 'Militia',
    goodAt: 'Being cheap',
    attackPercent: -25,
    defensePercent: -25,
    movementOnFoot: 0,
    trainedOn: ['hand'],
    cost: 5,
    discovery: null,
    special: '',
  },
  {
    id: Soldier.Infantry,
    key: 'infantry',
    name: 'Infantry',
    goodAt: 'Nothing special; the baseline',
    attackPercent: 0,
    defensePercent: 0,
    movementOnFoot: 0,
    trainedOn: ['hand'],
    cost: 10,
    discovery: 'drill',
    special: '',
  },
  {
    id: Soldier.Assault,
    key: 'assault',
    name: 'Assault troops',
    goodAt: 'Attacking',
    attackPercent: 50,
    defensePercent: 0,
    movementOnFoot: 0,
    trainedOn: ['hand'],
    cost: 15,
    discovery: 'standing-army',
    special: '',
  },
  {
    id: Soldier.Guards,
    key: 'guards',
    name: 'Guards',
    goodAt: 'Defending',
    attackPercent: 0,
    defensePercent: 50,
    movementOnFoot: 0,
    trainedOn: ['hand'],
    cost: 15,
    discovery: 'feudal-levy',
    special: '',
  },
  {
    id: Soldier.Scouts,
    key: 'scouts',
    name: 'Scouts',
    goodAt: 'Moving',
    attackPercent: 0,
    defensePercent: 0,
    movementOnFoot: 1,
    trainedOn: ['hand'],
    cost: 10,
    discovery: 'herding',
    special: '',
  },
  {
    id: Soldier.Raiders,
    key: 'raiders',
    name: 'Raiders',
    goodAt: 'Ambush',
    attackPercent: 0,
    defensePercent: 0,
    movementOnFoot: 0,
    trainedOn: ['hand'],
    cost: 15,
    discovery: null,
    special: 'Attack ×2 when attacking out of forest, jungle, hills or mountain. Needs the Ambush tactic.',
  },
  {
    id: Soldier.Cavalry,
    key: 'cavalry',
    name: 'Cavalry',
    goodAt: 'Riding horses, and later driving vehicles',
    attackPercent: 0,
    defensePercent: 0,
    movementOnFoot: 0,
    trainedOn: ['horse', 'vehicle'],
    cost: 10,
    discovery: 'the-wheel',
    special: '',
  },
  {
    id: Soldier.Gunners,
    key: 'gunners',
    name: 'Gunners',
    goodAt: 'Serving artillery',
    attackPercent: 0,
    defensePercent: 0,
    movementOnFoot: 0,
    trainedOn: ['artillery'],
    cost: 10,
    discovery: 'mathematics',
    special: '',
  },
  {
    id: Soldier.Sailors,
    key: 'sailors',
    name: 'Sailors',
    goodAt: 'Crewing ships',
    attackPercent: 0,
    defensePercent: 0,
    movementOnFoot: 0,
    trainedOn: ['ship'],
    cost: 10,
    discovery: 'oars',
    special: '',
  },
  {
    id: Soldier.Aircrew,
    key: 'aircrew',
    name: 'Aircrew',
    goodAt: 'Flying aircraft',
    attackPercent: 0,
    defensePercent: 0,
    movementOnFoot: 0,
    trainedOn: ['aircraft'],
    cost: 10,
    discovery: 'flight',
    special: '',
  },
  {
    id: Soldier.Settlers,
    key: 'settlers',
    name: 'Settlers',
    goodAt: 'Improving land and founding cities',
    attackPercent: 0,
    defensePercent: 0,
    movementOnFoot: 0,
    trainedOn: [],
    cost: 30,
    discovery: null,
    special: 'Carry no weapon: Attack 0, Defense 1, Movement 2 on foot. Take one citizen from the city that builds them.',
  },
  {
    id: Soldier.Caravan,
    key: 'caravan',
    name: 'Caravan',
    goodAt: 'Carrying goods to a wonder or to a far city',
    attackPercent: 0,
    defensePercent: 0,
    movementOnFoot: 0,
    trainedOn: [],
    cost: 50,
    discovery: 'trade',
    special: 'Carries no weapon: Attack 0, Defense 1, Movement 2 on foot. Adds its Production to a wonder, or opens a trade route.',
  },
  {
    id: Soldier.Envoy,
    key: 'envoy',
    name: 'Envoy',
    goodAt: 'Embassies, stolen discoveries and unrest abroad',
    attackPercent: 0,
    defensePercent: 0,
    movementOnFoot: 0,
    trainedOn: [],
    cost: 30,
    discovery: 'writing',
    special: 'Carries no weapon: Attack 0, Defense 1, Movement 2 on foot. Beside a city of another nation it opens an embassy, steals a discovery or stirs up the city.',
  },
]

export function soldierDef(id: number): SoldierDef {
  const def = SOLDIERS[id]
  if (!def) throw new Error(`Unknown soldier type ${id}`)
  return def
}
