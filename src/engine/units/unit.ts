/**
 * A unit on the map: these soldiers, with this weapon, on this hex.
 *
 * Units are plain values that are never changed in place; a move makes a new
 * one. A unit may be led by a general, in person or through a subordinate
 * (see src/engine/cabinet/cabinet.ts).
 */

import { quirkDef } from '../../data/cabinet.ts'
import { soldierDef, Training, trainingDef } from '../../data/soldiers.ts'
import type { SoldierId } from '../../data/soldiers.ts'
import type { MobilityClass } from '../../data/terrain.ts'
import { weaponDef } from '../../data/weapons.ts'
import type { WeaponDef } from '../../data/weapons.ts'
import { unitNumbers } from './numbers.ts'
import type { UnitNumbers } from './numbers.ts'

export interface Unit {
  readonly id: number
  /** Which nation it belongs to: a place in the game's list of nations. */
  readonly owner: number
  readonly hex: number
  readonly soldier: SoldierId
  /** The id of its weapon, or null for soldiers who carry none (Settlers). */
  readonly weapon: number | null
  /** Movement it can still spend this turn. */
  readonly movesLeft: number
  /** It neither moved nor attacked last turn, and defends better until it does. */
  readonly dugIn: boolean
  /** Turns it has ended away from home since it last stood in a city of its own. Only vehicles are held to it. */
  readonly away: number
  /** How well trained its men are: Conscript, Regular, Veteran or Elite (see TRAININGS). */
  readonly training: number
  /** Fights won since it was last promoted. */
  readonly wins: number
  /** What Settlers are building where they stand, and the turns of work still to do. Null for a unit at no work. */
  readonly job: Job | null
  /**
   * The hex of the city whose land these Settlers are left to improve by
   * themselves: Settlers on auto. -1 for a unit under orders.
   */
  readonly tends: number
  /** The quirk of its weapon's design (see QUIRKS): 0 for a weapon with none. */
  readonly quirk: number
  /** The id of the general it is led by, in person or through a subordinate, or -1 for nobody. */
  readonly commander: number
  /** The general leads it in person. */
  readonly inPerson: boolean
  /** The turn it was given its commander, whose bonus starts with its nation's next turn. */
  readonly commandSince: number
}

/** What Settlers can be set to build: a road, or an improvement by its id. */
export type Build = 'road' | number

export interface Job {
  readonly build: Build
  /** Turns of work still to do. */
  readonly left: number
}

/** The parts of a new unit that start the same for every unit: a Regular, at no work, with no record. */
export const FRESH = {
  dugIn: false,
  away: 0,
  training: Training.Regular,
  wins: 0,
  job: null,
  tends: -1,
  quirk: 0,
  commander: -1,
  inPerson: false,
  commandSince: -1000,
} as const

export function unitWeapon(unit: Unit): WeaponDef | null {
  return unit.weapon === null ? null : weaponDef(unit.weapon)
}

/** The unit's Attack, Defense and Movement, with what the quirk of its weapon's design adds. A commander's bonus comes on top, in battle. */
export function numbersOf(unit: Unit): UnitNumbers {
  const numbers = unitNumbers(unit.soldier, unitWeapon(unit), unit.training)
  const quirk = quirkDef(unit.quirk)
  if (quirk.attackPercent === 0 && quirk.defensePercent === 0) return numbers
  return {
    ...numbers,
    attack: (numbers.attack * (100 + quirk.attackPercent)) / 100,
    defense: (numbers.defense * (100 + quirk.defensePercent)) / 100,
  }
}

/**
 * How many turns the unit may stay away from home, or null for a unit that
 * needs no supply. Engine-driven vehicles are the ones that have a limit
 * (PLAN.md, section 3.5).
 */
export function homeLimit(unit: Unit): number | null {
  const supply = unitWeapon(unit)?.supply
  return supply && supply.kind === 'home' ? supply.turns : null
}

/** "Infantry with musket", "Veteran Cavalry with sabre and lance", "Settlers". Regulars go unmarked. */
export function unitName(unit: Unit): string {
  const weapon = unitWeapon(unit)
  const soldiers = soldierDef(unit.soldier).name
  if (!weapon) return soldiers
  const level = unit.training === Training.Regular ? '' : `${trainingDef(unit.training).name} `
  return `${level}${soldiers} with ${weapon.name.toLowerCase()}`
}

/** Are these Settlers: soldiers who carry no weapon and build instead? */
export function isSettlers(unit: Unit): boolean {
  return unit.weapon === null
}

/**
 * How the unit crosses land, or null for a ship or an aircraft, which do not
 * move over land at all (they arrive in later milestones).
 */
export function mobilityOf(unit: Unit): MobilityClass | null {
  const weapon = unitWeapon(unit)
  if (!weapon) return 'foot'
  return weapon.travel === 'sea' || weapon.travel === 'air' ? null : weapon.travel
}
