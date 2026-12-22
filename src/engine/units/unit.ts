/**
 * A unit on the map: these soldiers, with this weapon, on this hex.
 *
 * Units are plain values that are never changed in place; a move makes a new
 * one.
 */

import { SENTINEL_SIGHT, Soldier, soldierDef, Training, trainingDef } from '../../data/soldiers.ts'
import type { SoldierId } from '../../data/soldiers.ts'
import type { MobilityClass } from '../../data/terrain.ts'
import { airTurnsOf, attacksOf, FIGHTERS, HANGAR, hoversOf, isFlak, shellsOf, weaponDef } from '../../data/weapons.ts'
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
  /** The turn it was made, counted as the game counts them (the first is 0). Absent for a unit of a game saved before this was kept. */
  readonly made?: number
  /** The units it has destroyed in all its life, attacking or defending (a stack that falls counts unit by unit). Absent means none. */
  readonly kills?: number
  /**
   * For an aircraft, or a vehicle that counts its attacks: the attacks it
   * has made since it was last refuelled (see `attacksLeft`). Absent means
   * none.
   */
  readonly fired?: number
  /**
   * For a support plane: the land units aboard it (PLAN.md, decision 199).
   * A unit aboard is in no other list: it stands on no hex, sees nothing,
   * fights nothing, and is lost if the plane is. Absent means none.
   */
  readonly cargo?: readonly Unit[]
  /**
   * For an aircraft in the air: the turns it has ended there since it left
   * its base, 0 in the turn it took off (PLAN.md, decision 176). Absent for
   * one at its base, a city of its nation or an aircraft carrier, and for
   * every unit that is no aircraft.
   */
  readonly aloft?: number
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

/**
 * The units it has destroyed. A unit of a game saved before kills were kept
 * (it has no turn it was made) starts from the units it has beaten, a count
 * Operators have always had; any other such unit starts from none.
 */
export function killsOf(unit: Unit): number {
  return unit.kills ?? (unit.made === undefined ? (unit.beaten ?? 0) : 0)
}

/** Does the unit carry no weapon? Settlers, Sentinels and caravans: they do not fight, and count for no army. */
export function isUnarmed(unit: Unit): boolean {
  return unit.weapon === null
}

/**
 * Is this a military unit? One that can attack: not Settlers, a Sentinel, a
 * caravan or a support plane, which only carries. Every unit costs its home
 * city Production; only a military unit makes citizens unhappy.
 */
export function isMilitary(unit: Unit): boolean {
  return numbersOf(unit).attack > 0
}

/** How far the unit itself sees, in hexes, whatever land it stands on: 0 for one that sees as far as its land lets it. */
export function ownSight(unit: Unit): number {
  return unit.soldier === Soldier.Sentinel ? SENTINEL_SIGHT : (unitWeapon(unit)?.sight ?? 0)
}

/** Are these Settlers, who build and found cities? */
export function isSettlers(unit: Unit): boolean {
  return unit.soldier === Soldier.Settlers
}

export function isCaravan(unit: Unit): boolean {
  return unit.soldier === Soldier.Caravan
}

/** Is this unit a ship? */
export function isShip(unit: Unit): boolean {
  return unitWeapon(unit)?.travel === 'sea'
}

/** Is this unit an aircraft? It stands at a base and flies from there (see air.ts). */
export function isAircraft(unit: Unit): boolean {
  return unitWeapon(unit)?.travel === 'air'
}

/**
 * Are this unit's attacks counted? An aircraft's that makes any, and an
 * engine-driven vehicle's (PLAN.md, decisions 175 and 203).
 */
export function countsAttacks(unit: Unit): boolean {
  return attacksOf(unitWeapon(unit)) > 0
}

/**
 * The attacks a unit that counts them can still make before it must be
 * refuelled. With none it does not attack (it still moves and defends), an
 * aircraft does not bomb, and a fighter does not come up to meet an
 * attacker. 0 for a unit whose attacks are not counted: ask `countsAttacks`
 * first.
 */
export function attacksLeft(unit: Unit): number {
  return Math.max(0, attacksOf(unitWeapon(unit)) - (unit.fired ?? 0))
}

/**
 * Does a ground unit or a ship that beats this attacker leave it unharmed?
 * It does an aircraft: only another aircraft or an anti-aircraft gun shoots
 * one down (PLAN.md, decisions 33 and 175).
 */
export function fliesAway(attacker: Unit, defender: Unit): boolean {
  // A ship that shells the land is out of reach of what it fires on: a lost attack costs it nothing either.
  if (shellRange(attacker) > 0) return true
  // An aircraft that never has to land (the attack helicopter): only a weapon made to shoot aircraft down brings it down.
  if (hovers(attacker)) return !isFlak(unitWeapon(defender))
  return isAircraft(attacker) && !isAircraft(defender) && !isFlak(unitWeapon(defender))
}

/** How far this unit shells the land, in hexes: a destroyer 3. 0 for a unit that does not. */
export function shellRange(unit: Unit): number {
  return shellsOf(unitWeapon(unit))
}

/**
 * Is this aircraft in the air, away from its base? Then it stands on no hex:
 * it holds no ground, other units move and fight under it as if it were not
 * there, and only a fighter or an anti-aircraft gun can attack it.
 */
export function isAloft(unit: Unit): boolean {
  return unit.aloft !== undefined
}

/** The unit as it is at a base: no longer in the air. The same unit if it was not. */
export function landed(unit: Unit): Unit {
  if (unit.aloft === undefined) return unit
  const { aloft: _, ...rest } = unit
  return rest
}

/** How many turns this aircraft may be in the air before it must be back at a base. 0 for a unit that is no aircraft. */
export function airTurns(unit: Unit): number {
  return airTurnsOf(unitWeapon(unit))
}

/** Can this unit attack an aircraft that is in the air? Only a fighter, an attack helicopter and an anti-aircraft gun can. */
export function strikesAir(unit: Unit): boolean {
  return isFighter(unit) || hovers(unit) || isFlak(unitWeapon(unit))
}

/** Is this an aircraft that never has to land: an attack helicopter? */
export function hovers(unit: Unit): boolean {
  return hoversOf(unitWeapon(unit))
}

/** Is this unit a fighter: an aircraft that fights other aircraft twice as well? */
export function isFighter(unit: Unit): boolean {
  const weapon = unitWeapon(unit)
  return weapon !== null && FIGHTERS.includes(weapon.key)
}

/** How many places this unit has for aircraft: none, unless it is an aircraft carrier, whose places land units share. */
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

/** How many land units this aircraft carries: none, unless it is a support plane. */
export function seatsOf(unit: Unit): number {
  return unitWeapon(unit)?.seats ?? 0
}

/** The land units aboard a support plane. */
export function cargoOf(unit: Unit): readonly Unit[] {
  return unit.cargo ?? NO_CARGO
}
const NO_CARGO: readonly Unit[] = []

/** Every unit in a list and every unit aboard one of them: what a nation has, on the map and off it. */
export function withCargo(units: readonly Unit[]): readonly Unit[] {
  if (!units.some((unit) => unit.cargo !== undefined && unit.cargo.length > 0)) return units
  return units.flatMap((unit) => (unit.cargo && unit.cargo.length > 0 ? [unit, ...unit.cargo] : [unit]))
}

/** How many land units this unit carries and nothing else: none, unless it is a ship built to. An aircraft carrier's places are not counted here (see `holdOf`). */
export function carriesOf(unit: Unit): number {
  return unitWeapon(unit)?.carries ?? 0
}

/** How many land units a ship can have aboard: what it carries, or an aircraft carrier's places, which its aircraft share. */
export function holdOf(unit: Unit): number {
  return carriesOf(unit) + hangarOf(unit)
}

/**
 * How a unit gets about: one of the four ways over land, 'sea' for a ship
 * that crosses the ocean, 'coast' for one that keeps to coastal water.
 */
export type Mobility = MobilityClass | 'sea' | 'coast'

/** How the unit gets about over land or water, or null for an aircraft, which flies over both alike (see air.ts). */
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
