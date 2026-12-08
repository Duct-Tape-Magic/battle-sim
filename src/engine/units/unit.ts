/**
 * A unit on the map: these soldiers, with this weapon, on this hex.
 *
 * Units are plain values that are never changed in place; a move makes a new
 * one.
 */

import { Soldier, soldierDef, Training, trainingDef } from '../../data/soldiers.ts'
import type { SoldierId } from '../../data/soldiers.ts'
import type { MobilityClass } from '../../data/terrain.ts'
import { FIGHTERS, HANGAR, weaponDef } from '../../data/weapons.ts'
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
  /**
   * It has been told to fortify: it stays where it is until it gets another
   * order. (A ship, an aircraft or an unarmed unit told the same stands on
   * sentry: it waits, and gets nothing for it.)
   */
  readonly fortified: boolean
  /**
   * Its fortifying counts in a fight: a fortified land unit that neither
   * moved nor attacked in its last turn. It defends better until it gets
   * another order.
   */
  readonly dugIn: boolean
  /** Turns it has ended away from home since it last stood in a city of its own. Only vehicles are held to it. */
  readonly away: number
  /** How well trained its men are: Conscript, Regular, Veteran or Elite (see TRAININGS). */
  readonly training: number
  /** Fights won since it was last promoted. */
  readonly wins: number
  /** Turns its nation has spent training its type since it was last promoted (see TRAIN_TURNS). */
  readonly drilled: number
  /**
   * For Operators only, and never shown: the turns their nation has trained
   * Operators in all their life, and the units they have beaten in all of
   * it (see SPECIAL_OPS_TURNS).
   */
  readonly served?: number
  readonly beaten?: number
  /** What Settlers are building where they stand, and the turns of work still to do. Null for a unit at no work. */
  readonly job: Job | null
  /**
   * The hex of the city whose land these Settlers are left to improve by
   * themselves: Settlers on auto. -1 for a unit under orders.
   */
  readonly tends: number
  /**
   * The hex of the city that built it: Settlers eat from it, and a caravan's
   * trade routes start there. -1 for a unit no city built.
   */
  readonly home: number
}

/**
 * What Settlers can be set to do: a road, a railroad over a road, an
 * improvement by its id, or a change to the land itself: clearing it (forest
 * to plains, jungle or wetland to grassland) or planting a forest on it.
 */
export type Build = 'road' | 'rail' | 'clear' | 'plant' | number

export interface Job {
  readonly build: Build
  /** Turns of work still to do. */
  readonly left: number
}

/** The parts of a new unit that start the same for every unit: a Regular, at no work, with no record. */
export const FRESH = {
  fortified: false,
  dugIn: false,
  away: 0,
  training: Training.Regular,
  wins: 0,
  drilled: 0,
  job: null,
  tends: -1,
  home: -1,
} as const

export function unitWeapon(unit: Unit): WeaponDef | null {
  return unit.weapon === null ? null : weaponDef(unit.weapon)
}

/** The unit's Attack, Defense and Movement. */
export function numbersOf(unit: Unit): UnitNumbers {
  return unitNumbers(unit.soldier, unitWeapon(unit), unit.training)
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

/** "Infantry with musket", "Veteran Cavalry with sabre and pistol", "Settlers". Regulars go unmarked. */
export function unitName(unit: Unit): string {
  const weapon = unitWeapon(unit)
  const soldiers = soldierDef(unit.soldier).name
  if (!weapon) return soldiers
  // Special Ops are called that, and nothing else.
  if (unit.training === Training.SpecialOps) return `${trainingDef(unit.training).name} with ${weapon.name.toLowerCase()}`
  const level = unit.training === Training.Regular ? '' : `${trainingDef(unit.training).name} `
  return `${level}${soldiers} with ${weapon.name.toLowerCase()}`
}

/** Does the unit carry no weapon? Settlers, caravans and envoys: they do not fight, and count for no army. */
export function isUnarmed(unit: Unit): boolean {
  return unit.weapon === null
}

/**
 * Is this a military unit? One that can attack: not Settlers, a caravan or
 * an envoy, and not a ship that only carries. Military units are the ones a
 * nation pays to keep, and the ones that weigh on the city that raised them.
 */
export function isMilitary(unit: Unit): boolean {
  return numbersOf(unit).attack > 0
}

/** Are these Settlers, who build and found cities? */
export function isSettlers(unit: Unit): boolean {
  return unit.soldier === Soldier.Settlers
}

export function isCaravan(unit: Unit): boolean {
  return unit.soldier === Soldier.Caravan
}

export function isEnvoy(unit: Unit): boolean {
  return unit.soldier === Soldier.Envoy
}

/** Is this unit a ship? */
export function isShip(unit: Unit): boolean {
  return unitWeapon(unit)?.travel === 'sea'
}

/** Is this unit an aircraft? It stands at a base and flies from there (see air.ts). */
export function isAircraft(unit: Unit): boolean {
  return unitWeapon(unit)?.travel === 'air'
}

/** Is this unit a fighter: an aircraft that fights other aircraft twice as well? */
export function isFighter(unit: Unit): boolean {
  const weapon = unitWeapon(unit)
  return weapon !== null && FIGHTERS.includes(weapon.key)
}

/** How many aircraft this unit is a base for: none, unless it is an aircraft carrier. */
export function hangarOf(unit: Unit): number {
  return unitWeapon(unit)?.key === 'aircraft-carrier' ? HANGAR : 0
}

/**
 * What a unit counts as where units share a hex: three land units, three
 * ships and three aircraft stand together, each kind counted apart.
 */
export function standsAs(unit: Unit): 'land' | 'ship' | 'aircraft' {
  const travel = unitWeapon(unit)?.travel
  return travel === 'sea' ? 'ship' : travel === 'air' ? 'aircraft' : 'land'
}

/** Does the unit march over land: neither a ship nor an aircraft? */
export function isLandUnit(unit: Unit): boolean {
  return standsAs(unit) === 'land'
}

/** How many land units this unit carries: none, unless it is a ship built to. */
export function carriesOf(unit: Unit): number {
  return unitWeapon(unit)?.carries ?? 0
}

/**
 * How a unit gets about: one of the four ways over land, 'sea' for a ship
 * that crosses the ocean, 'coast' for one that keeps to coastal water.
 */
export type Mobility = MobilityClass | 'sea' | 'coast'

/** How the unit gets about, or null for an aircraft, which does not move over the map: it flies from base to base (see air.ts). */
export function mobilityOf(unit: Unit): Mobility | null {
  const weapon = unitWeapon(unit)
  if (!weapon) return 'foot'
  if (weapon.travel === 'sea') return weapon.deepWater ? 'sea' : 'coast'
  return weapon.travel === 'air' ? null : weapon.travel
}

/** How the unit crosses land, or null for a ship or an aircraft, which do not. */
export function landMobilityOf(unit: Unit): MobilityClass | null {
  const mobility = mobilityOf(unit)
  return mobility === 'sea' || mobility === 'coast' ? null : mobility
}
