/**
 * The computer's air force (PLAN.md, section 0.6, stage C6).
 *
 * - It keeps a few bombers, more at war, and a fighter or two to guard its
 *   cities, more when a nation it is at war with has aircraft of its own.
 * - A city of its that an enemy aircraft can reach gets an anti-aircraft
 *   gun.
 * - Each turn an aircraft attacks the hex in its range it is likeliest to
 *   win at, if the odds are good enough: even for a bomber, well ahead for
 *   a fighter, which is worth more on guard. One that does not attack moves
 *   to the base of its nation nearest an enemy city.
 * - A bomber bombs a city when its army is not there to follow up: no
 *   armed land unit of its nation within two hexes. It picks the city it
 *   is likeliest to hit, and takes its chance at one it cannot see into
 *   for an even one, since it does not know who defends it. It leaves a
 *   city its last citizen: it would sooner take the city.
 * - It wants an aircraft carrier when it is at war, has two bombers, and no
 *   city of its own is in a bomber's range of an enemy city. The bombers
 *   board the carrier off one of its ports, and it lies off the enemy coast.
 */

import { Soldier } from '../../data/soldiers.ts'
import { FIGHTERS, isFlak, weaponByKey, weaponDef } from '../../data/weapons.ts'
import type { WeaponDef } from '../../data/weapons.ts'
import { townsOf } from '../city/city.ts'
import { orderBar } from '../city/build.ts'
import { inPlay, Relation, relationOf } from '../game/game.ts'
import type { BuildOrder, GameState, Ground, Town } from '../game/game.ts'
import { gridDistance } from '../hex/grid.ts'
import { bestFlak, hasWeapon, weaponsOf } from '../science/science.ts'
import { inRange, rangeOf } from '../units/battle.ts'
import { isAircraft, isFighter, unitWeapon } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'
import { stackOf } from './guard.ts'

/** A nation keeps no more bombers than this, and no more fighters. */
export const MOST_BOMBERS = 3
export const MOST_FIGHTERS = 2
/** It has a bomber for every this many cities, and a fighter for every this many. */
const CITIES_PER_BOMBER = 3
const CITIES_PER_FIGHTER = 4
/** The chance to win at which a bomber attacks, and a fighter. */
export const BOMBER_DARES = 0.5
export const FIGHTER_DARES = 0.65
/** The chance a bomber takes itself to have at a city it cannot see into. Below what it dares, it would never bomb blind. */
export const BLIND_ODDS = 0.5
/** A bomber bombs a city when its nation has no armed land unit this near it. */
export const FOLLOW_UP = 2
/** A nation wants an aircraft carrier once it has this many bombers. */
const CARRIER_BOMBERS = 2

/** The nations a nation is at war with that are still in play. */
function foesOf(game: GameState, nation: number): number[] {
  return game.nations
    .map((_, other) => other)
    .filter((other) => other !== nation && inPlay(game, other) && relationOf(game, nation, other) === Relation.War)
}

/** The air force a nation wants now. */
export interface AirPlan {
  readonly fighters: number
  readonly bombers: number
}

export function airPlan(game: GameState, nation: number): AirPlan {
  const cities = game.cities[nation]?.length ?? 0
  const foes = foesOf(game, nation)
  const theyFly = game.units.some((unit) => foes.includes(unit.owner) && isAircraft(unit))
  const bombers = Math.min(foes.length > 0 ? MOST_BOMBERS : 1, Math.floor(cities / CITIES_PER_BOMBER))
  const fighters = Math.min(MOST_FIGHTERS, Math.floor(cities / CITIES_PER_FIGHTER) + (theyFly && cities >= 2 ? 1 : 0))
  return { fighters, bombers }
}

/** The best aircraft of a kind a nation can build: the one that attacks best. Null if it can build none. */
export function aircraftFor(game: GameState, nation: number, fighter: boolean): WeaponDef | null {
  let best: WeaponDef | null = null
  for (const weapon of weaponsOf(game, nation)) {
    // One that never attacks, the support plane, is neither.
    if (weapon.travel !== 'air' || weapon.attack <= 0 || weapon.hovers === true || FIGHTERS.includes(weapon.key) !== fighter) continue
    if (!best || weapon.attack > best.attack) best = weapon
  }
  return best
}

/** The aircraft a city of the nation should build now, or null if its air force is what it wants. */
export function aircraftOrder(game: GameState, nation: number, town: Town, plan: AirPlan): BuildOrder | null {
  if (plan.fighters === 0 && plan.bombers === 0) return null
  if (game.units.filter((unit) => unit.hex === town.hex && isAircraft(unit)).length >= stackOf(game, nation)) return null
  const have = game.units.filter((unit) => unit.owner === nation && isAircraft(unit))
  // What its other cities are building already counts as built.
  const ordered = townsOf(game, nation)
    .filter((other) => other.hex !== town.hex && other.build?.kind === 'unit' && other.build.weapon !== null && weaponDef(other.build.weapon).travel === 'air')
    .map((other) => (other.build as { weapon: number | null }).weapon)
  const orderedFighters = ordered.filter((weapon) => weapon !== null && FIGHTERS.includes(weaponDef(weapon).key)).length
  const fighters = have.filter(isFighter).length + orderedFighters
  const bombers = have.length - have.filter(isFighter).length + ordered.length - orderedFighters
  const order = (weapon: WeaponDef | null): BuildOrder | null => {
    const made: BuildOrder | null = weapon ? { kind: 'unit', soldier: Soldier.Operator, weapon: weapon.id } : null
    return made && orderBar(game, nation, town.hex, made) === '' ? made : null
  }
  if (fighters < plan.fighters) {
    const fighter = order(aircraftFor(game, nation, true))
    if (fighter) return fighter
  }
  if (bombers < plan.bombers) return order(aircraftFor(game, nation, false))
  return null
}

/** The newer aircraft a nation would turn one of its aircraft into, or null: a fighter into a better fighter, a bomber into a better bomber. */
export function betterAircraft(game: GameState, nation: number, unit: Unit): WeaponDef | null {
  const now = unitWeapon(unit)
  if (!now || now.travel !== 'air') return null
  const best = aircraftFor(game, nation, isFighter(unit))
  return best && best.attack > now.attack ? best : null
}

/**
 * Should a city of the nation build an anti-aircraft gun? It should when
 * the nation can make one, the city has none, and an aircraft of a nation
 * it is at war with can reach the city from where it is based.
 */
export function wantsAntiAircraft(ground: Ground, game: GameState, nation: number, town: Town): boolean {
  if (!bestFlak(game, nation)) return false
  if (game.units.some((unit) => unit.hex === town.hex && isFlak(unitWeapon(unit)))) return false
  const foes = foesOf(game, nation)
  return game.units.some((unit) => foes.includes(unit.owner) && isAircraft(unit) && inRange(ground, unit, town.hex))
}

/** The order for an anti-aircraft gun in a city, or null if it cannot build one. */
export function antiAircraftOrder(game: GameState, nation: number, town: Town): BuildOrder | null {
  const gun = bestFlak(game, nation)
  if (!gun) return null
  const order: BuildOrder = { kind: 'unit', soldier: Soldier.Defender, weapon: gun.id }
  return orderBar(game, nation, town.hex, order) === '' ? order : null
}

/** How far a hex is from the nearest city of a nation the nation is at war with, or Infinity with none. */
export function frontDistance(ground: Ground, game: GameState, nation: number, hex: number): number {
  let nearest = Infinity
  for (const foe of foesOf(game, nation)) {
    for (const city of game.cities[foe] ?? []) nearest = Math.min(nearest, gridDistance(ground.map, hex, city))
  }
  return nearest
}

/**
 * Does a nation want an aircraft carrier? It does when it can build one, is
 * at war, has two bombers or more, and from none of its cities can a bomber
 * reach a city of a nation it is at war with.
 */
export function wantsCarrier(ground: Ground, game: GameState, nation: number): boolean {
  if (!hasWeapon(game, nation, weaponByKey('aircraft-carrier').id)) return false
  const bombers = game.units.filter((unit) => unit.owner === nation && isAircraft(unit) && !isFighter(unit))
  if (bombers.length < CARRIER_BOMBERS) return false
  const range = Math.max(...bombers.map(rangeOf))
  let nearest = Infinity
  for (const city of game.cities[nation] ?? []) nearest = Math.min(nearest, frontDistance(ground, game, nation, city))
  return nearest < Infinity && nearest > range
}
