/**
 * The military bot's ships and aircraft: which it raises. How they move and
 * fight is in military.ts, with the army.
 *
 * - **Aircraft.** Of its field units and aircraft together so many in a
 *   hundred are aircraft (`aircraft`), and of its aircraft so many in a
 *   hundred are bombers (`bombers`); the rest are fighters. It builds the
 *   one of the kind that attacks best.
 * - **Anti-aircraft guns.** A city that an aircraft of an enemy can reach
 *   from where it is based has `flak` of them.
 * - **Warships.** It keeps `warships` for each of its ports on open sea:
 *   the ship that carries nobody and gives the most Attack, the cost
 *   counted as for a field unit (`thrift`). It builds no submarine and no
 *   aircraft carrier.
 * - **Ferries.** A ship that carries soldiers is a ferry. It keeps
 *   `ferries` of them while every city it could take lies over the sea
 *   from its first city and its ferries could land soldiers near one: the
 *   ship that carries most.
 */

import { Soldier } from '../../data/soldiers.ts'
import { FIGHTERS, isFlak as madeForAircraft, weaponDef } from '../../data/weapons.ts'
import type { WeaponDef } from '../../data/weapons.ts'
import { canLandNear, onOpenSea, seaPorts, seaReach } from '../ai/navy.ts'
import { orderBar } from '../city/build.ts'
import { atWar, holderOf, ownsCity, townAt } from '../game/game.ts'
import type { BuildOrder, GameState, Ground, Town } from '../game/game.ts'
import { bestFlak, weaponsOf } from '../science/science.ts'
import { inRange } from '../units/battle.ts'
import { regionsOf } from '../units/movement.ts'
import { isAircraft, isFighter, isShip, unitWeapon } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'
import { colonistsWaiting } from './cities.ts'
import type { BotTable } from './table.ts'

const CARRIER = 'aircraft-carrier'
const SUBMARINE = 'submarine'

/** Is this unit an anti-aircraft gun or an Air defense? */
export function isFlak(unit: Unit): boolean {
  return madeForAircraft(unitWeapon(unit))
}

/** Is this ship a ferry: one that carries soldiers? */
export function isFerryWeapon(weapon: WeaponDef): boolean {
  return weapon.travel === 'sea' && weapon.carries > 0
}

/** Is this ship a warship to the bot: one that carries nobody, and no submarine or aircraft carrier? */
export function isWarshipWeapon(weapon: WeaponDef): boolean {
  return weapon.travel === 'sea' && weapon.carries === 0 && weapon.key !== CARRIER && weapon.key !== SUBMARINE
}

/** The ships and aircraft a nation has, with those in work; and what bears on how many it wants. */
export interface Craft {
  aircraft: number
  bombers: number
  warships: number
  ferries: number
  /** The anti-aircraft guns in each of its cities. */
  readonly flak: Map<number, number>
  /** Its ports on open sea. */
  readonly ports: readonly number[]
  /** Does every city it could take lie over the sea, where its ferries could land soldiers near one? */
  readonly overseas: boolean
  /** Do Settlers of the nation wait at a port for a ship to a place over the sea? */
  readonly colonists: boolean
}

/** Count one unit, or one order, among the nation's ships and aircraft. */
export function countCraft(craft: Craft, weapon: WeaponDef, city: number): void {
  if (weapon.travel === 'air') {
    craft.aircraft++
    if (!FIGHTERS.includes(weapon.key)) craft.bombers++
  } else if (isFerryWeapon(weapon)) craft.ferries++
  else if (isWarshipWeapon(weapon)) craft.warships++
  else if (madeForAircraft(weapon) && city >= 0) craft.flak.set(city, (craft.flak.get(city) ?? 0) + 1)
}

/** The cities a nation could take: the free ones, and those of the nations it is not at peace with. */
export function prizesOf(ground: Ground, game: GameState, nation: number): number[] {
  const list: number[] = []
  for (const city of ground.development.cities) {
    const holder = holderOf(game, city.hex)
    if (holder < 0 || (holder !== nation && atWar(game, nation, holder))) list.push(city.hex)
  }
  return list
}

/** Do all the cities a nation could take lie over the sea from its first city, with one at least that its ferries could land soldiers near? */
export function liesOverseas(ground: Ground, game: GameState, nation: number): boolean {
  const from = ownsCity(game, nation, game.home[nation]) ? game.home[nation] : (game.cities[nation]?.[0] ?? -1)
  if (from < 0) return false
  const prizes = prizesOf(ground, game, nation)
  if (prizes.length === 0) return false
  const land = regionsOf(ground, 'foot')
  if (prizes.some((hex) => land[hex] === land[from])) return false
  const reach = seaReach(ground, game, nation)
  return reach !== null && prizes.some((hex) => canLandNear(ground, reach, hex))
}

export function craftOf(ground: Ground, game: GameState, nation: number, table?: BotTable): Craft {
  const craft: Craft = {
    aircraft: 0,
    bombers: 0,
    warships: 0,
    ferries: 0,
    flak: new Map(),
    ports: seaPorts(ground, game, nation),
    overseas: liesOverseas(ground, game, nation),
    colonists: table !== undefined && colonistsWaiting(ground, game, nation, table) > 0,
  }
  for (const unit of game.units) {
    const weapon = unitWeapon(unit)
    if (unit.owner === nation && weapon) countCraft(craft, weapon, ownsCity(game, nation, unit.hex) ? unit.hex : -1)
  }
  return craft
}

/** The best weapon of those the nation can make that fit, by a score; or null. */
function bestOf(game: GameState, nation: number, fits: (weapon: WeaponDef) => boolean, score: (weapon: WeaponDef) => number): WeaponDef | null {
  let best: WeaponDef | null = null
  for (const weapon of weaponsOf(game, nation)) {
    if (fits(weapon) && (!best || score(weapon) > score(best))) best = weapon
  }
  return best
}

/** The aircraft of a kind that a nation would build: the one that attacks best. */
function aircraftFor(game: GameState, nation: number, fighter: boolean): WeaponDef | null {
  return bestOf(game, nation, (weapon) => weapon.travel === 'air' && FIGHTERS.includes(weapon.key) === fighter, (weapon) => weapon.attack)
}

/** The ferry a nation would build: the one that carries most, the faster between equals. */
function ferryFor(game: GameState, nation: number): WeaponDef | null {
  return bestOf(game, nation, isFerryWeapon, (weapon) => weapon.carries * 100 + weapon.movement)
}

/** The warship a nation would build: the most Attack, the cost counted as its table says. */
function warshipFor(game: GameState, nation: number, table: BotTable): WeaponDef | null {
  return bestOf(game, nation, isWarshipWeapon, (weapon) => weapon.attack / Math.pow(weapon.cost, table.military.thrift))
}

/** Can an aircraft of a nation the nation is not at peace with reach this city from where it is based? */
function underAir(ground: Ground, game: GameState, nation: number, city: number): boolean {
  return game.units.some((unit) => unit.owner !== nation && isAircraft(unit) && atWar(game, nation, unit.owner) && inRange(ground, unit, city))
}

/**
 * The ship, aircraft or anti-aircraft gun the military bot would have a
 * city build before any unit for the field, or null. `field` is how many
 * field units the nation has.
 */
export function craftOrder(ground: Ground, game: GameState, nation: number, town: Town, table: BotTable, craft: Craft, field: number): BuildOrder | null {
  const numbers = table.military
  const order = (weapon: WeaponDef | null, soldier: number = Soldier.Operator): BuildOrder | null => {
    const made: BuildOrder | null = weapon ? { kind: 'unit', soldier, weapon: weapon.id } : null
    return made && orderBar(game, nation, town.hex, made) === '' ? made : null
  }
  // The best it can make against aircraft: the Air defense once it knows Rocketry.
  const gun = bestFlak(game, nation)
  if (gun && (craft.flak.get(town.hex) ?? 0) < Math.round(numbers.flak) && underAir(ground, game, nation, town.hex)) {
    const flak = order(gun, Soldier.Defender)
    if (flak) return flak
  }
  if (townAt(game, town.hex)?.port && onOpenSea(ground, town.hex)) {
    // One ship that carries for the Settlers that wait for it; `ferries` of them to carry the army over.
    if ((craft.colonists && craft.ferries < 1) || (craft.overseas && craft.ferries < Math.round(numbers.ferries))) {
      const ferry = order(ferryFor(game, nation))
      if (ferry) return ferry
    }
    if (craft.warships < Math.round(numbers.warships * craft.ports.length)) {
      const warship = order(warshipFor(game, nation, table))
      if (warship) return warship
    }
  }
  if (craft.aircraft < Math.floor((numbers.aircraft * (field + craft.aircraft + 1)) / 100)) {
    const bomber = craft.bombers < Math.round((numbers.bombers * (craft.aircraft + 1)) / 100)
    const aircraft = order(aircraftFor(game, nation, !bomber)) ?? order(aircraftFor(game, nation, bomber))
    if (aircraft) return aircraft
  }
  return null
}

/** Count a ship, an aircraft or an anti-aircraft gun the military bot has just ordered among those it has. */
export function countCraftOrder(craft: Craft, order: BuildOrder, city: number): void {
  if (order.kind === 'unit' && order.weapon !== null) countCraft(craft, weaponDef(order.weapon), city)
}

/** The newer ship or aircraft a nation would turn one of its own into, or null: of the same sort, and better at what the sort is for. */
export function betterCraft(game: GameState, nation: number, unit: Unit, table: BotTable): WeaponDef | null {
  const now = unitWeapon(unit)
  if (!now) return null
  if (isAircraft(unit)) {
    const best = aircraftFor(game, nation, isFighter(unit))
    return best && best.attack > now.attack ? best : null
  }
  if (!isShip(unit)) return null
  if (isFerryWeapon(now)) {
    const best = ferryFor(game, nation)
    return best && best.carries > now.carries ? best : null
  }
  if (!isWarshipWeapon(now)) return null
  const best = warshipFor(game, nation, table)
  return best && best.attack > now.attack ? best : null
}
