/**
 * The military bot's ships and aircraft: which it raises. How they move and
 * fight is in military.ts, with the army.
 *
 * - **Aircraft.** Of its field units and aircraft together so many in a
 *   hundred are aircraft (`aircraft`), and of its aircraft so many in a
 *   hundred are bombers (`bombers`); the rest are fighters. It builds the
 *   one of the kind that attacks best. (No fighter is made since 14 December
 *   2026: where it would build one it builds a bomber. It builds no attack
 *   helicopter.)
 * - **Anti-aircraft guns.** A city that an aircraft of an enemy can reach
 *   from where it is based has `flak` of them.
 * - **Warships.** It keeps `warships` for each of its ports on open sea:
 *   the ship that carries nobody and gives the most Attack, the cost
 *   counted as for a field unit (`thrift`). It builds no aircraft carrier
 *   as a warship, and no ship that shells the land (the destroyer), which
 *   fights no ship.
 * - **Ferries.** A ship that carries soldiers is a ferry. It keeps
 *   `ferries` of them while every city it could take lies over the sea
 *   from its first city and its ferries could land soldiers near one: the
 *   ship that carries most.
 */

import { Building } from '../../data/buildings.ts'
import { Soldier } from '../../data/soldiers.ts'
import { FIGHTERS, hoversOf, isFlak as madeForAircraft, shellsOf, weaponDef } from '../../data/weapons.ts'
import type { WeaponDef } from '../../data/weapons.ts'
import { canLandNear, LANDING_REACH, onOpenSea, seaPorts, seaReach } from '../ai/navy.ts'
import { orderBar } from '../city/build.ts'
import { atWar, holderOf, ownsCity, raidsOn, townAt } from '../game/game.ts'
import type { BuildOrder, GameState, Ground, Town } from '../game/game.ts'
import { bestFlak, weaponsOf } from '../science/science.ts'
import { gridDistance } from '../hex/grid.ts'
import { inRange } from '../units/battle.ts'
import { regionsOf } from '../units/movement.ts'
import { hangarOf, isAircraft, isFighter, isShip, unitWeapon } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'
import { colonistsWaiting } from './cities.ts'
import { knownCities, knownOf, knowsShore, landsKnown, othersSeen, seaEdge } from './knows.ts'
import { AIR_BASED, invades, invasionOf, liftAsked } from './invasion.ts'
import { fixed } from './table.ts'
import { isAlone, isSeeking, seaScoutsOf } from './share.ts'
import type { BotTable } from './table.ts'

const CARRIER = 'aircraft-carrier'
/** It builds a carrier for every so many bombers it has. */
const CARRIER_BOMBERS = 2

/** Is this unit an anti-aircraft gun or an Air defense? */
export function isFlak(unit: Unit): boolean {
  return madeForAircraft(unitWeapon(unit))
}

/** Is this ship a ferry: one that carries soldiers? */
export function isFerryWeapon(weapon: WeaponDef): boolean {
  return weapon.travel === 'sea' && weapon.carries > 0
}

/** Is this ship a warship to the bot: one that carries nobody, and no aircraft carrier, and no ship that shells the land and fights no ship? */
export function isWarshipWeapon(weapon: WeaponDef): boolean {
  return weapon.travel === 'sea' && weapon.carries === 0 && weapon.key !== CARRIER && shellsOf(weapon) === 0
}

/** The ships and aircraft a nation has, with those in work; and what bears on how many it wants. */
export interface Craft {
  aircraft: number
  bombers: number
  /** Its support planes: they carry no weapon, and are counted apart from its aircraft that fight. */
  planes: number
  warships: number
  ferries: number
  carriers: number
  /** The anti-aircraft guns in each of its cities. */
  readonly flak: Map<number, number>
  /** Its ports on open sea. */
  readonly ports: readonly number[]
  /** Does every city it could take lie over the sea, where its ferries could land soldiers near one? */
  readonly overseas: boolean
  /** Do Settlers of the nation wait at a port for a ship to a place over the sea? */
  readonly colonists: boolean
  /** Is there water on the edge of what it has seen that it knows a way to from its ports? */
  readonly seaEdge: boolean
}

/** Count one unit, or one order, among the nation's ships and aircraft. */
export function countCraft(craft: Craft, weapon: WeaponDef, city: number): void {
  // An attack helicopter is neither a support plane nor a bomber to the bot: it builds none.
  if (hoversOf(weapon)) return
  if (weapon.travel === 'air' && (weapon.seats ?? 0) > 0) craft.planes++
  else if (weapon.travel === 'air') {
    craft.aircraft++
    if (!FIGHTERS.includes(weapon.key)) craft.bombers++
  } else if (weapon.key === CARRIER) craft.carriers++
  else if (isFerryWeapon(weapon)) craft.ferries++
  else if (isWarshipWeapon(weapon)) craft.warships++
  else if (madeForAircraft(weapon) && city >= 0) craft.flak.set(city, (craft.flak.get(city) ?? 0) + 1)
}

/** Does the nation know a way by sea from its ports to where its ferries would land soldiers for a city? */
export function shoreKnown(ground: Ground, game: GameState, nation: number, city: number): boolean {
  return knowsShore(ground, knownOf(ground, game, nation), seaPorts(ground, game, nation), city, LANDING_REACH + 1)
}

/** The cities a nation could take: the free ones, and those of the nations it is not at peace with. */
export function prizesOf(ground: Ground, game: GameState, nation: number): number[] {
  const list: number[] = []
  // Of the cities it knows of (knows.ts).
  for (const hex of knownCities(ground, knownOf(ground, game, nation))) {
    const holder = holderOf(game, hex)
    if (holder < 0 || (holder !== nation && atWar(game, nation, holder))) list.push(hex)
  }
  return list
}

/** Do all the cities a nation could take lie over the sea from its first city, with one at least that its ferries could land soldiers near? */
export function liesOverseas(ground: Ground, game: GameState, nation: number, table?: BotTable): boolean {
  const from = ownsCity(game, nation, game.home[nation]) ? game.home[nation] : (game.cities[nation]?.[0] ?? -1)
  if (from < 0) return false
  const prizes = prizesOf(ground, game, nation)
  if (prizes.length === 0) return false
  // The land itself tells what lies over the sea. (Until 11 December 2026 it was the parts of the map for a unit on foot, which join
  // two lands with one hex of water between them: an enemy over such a strait counted as one to march to, and no ship was built.)
  const land = table && !fixed(table) ? regionsOf(ground, 'foot') : landsKnown(ground, knownOf(ground, game, nation))
  if (prizes.some((hex) => land[hex] === land[from])) return false
  const reach = seaReach(ground, game, nation)
  return reach !== null && prizes.some((hex) => canLandNear(ground, reach, hex) && shoreKnown(ground, game, nation, hex))
}

/** Could a nation's ferries land soldiers near a city to take that stands on another land than its first city's? */
export function liesAbroad(ground: Ground, game: GameState, nation: number): boolean {
  const from = ownsCity(game, nation, game.home[nation]) ? game.home[nation] : (game.cities[nation]?.[0] ?? -1)
  if (from < 0) return false
  const land = landsKnown(ground, knownOf(ground, game, nation))
  const abroad = prizesOf(ground, game, nation).filter((hex) => land[hex] !== land[from])
  if (abroad.length === 0) return false
  const reach = seaReach(ground, game, nation)
  return reach !== null && abroad.some((hex) => canLandNear(ground, reach, hex) && shoreKnown(ground, game, nation, hex))
}

/** The ferries an invasion over the sea asks for (invasion.ts). 0 with no such plan. */
export function invasionLift(game: GameState, nation: number, table: BotTable): number {
  const plan = invades(table) ? invasionOf(game, nation) : null
  if (!plan || plan.phase === 'rest' || !plan.bySea) return 0
  const ferry = ferryFor(game, nation)
  if (!ferry) return 0
  return liftAsked(table, plan.need, ferry.carries)
}

/** The bombers a table that makes war by invasion keeps once it can make them: `wing` of them. */
export function invasionWing(game: GameState, nation: number, table: BotTable): number {
  const wing = invades(table) ? Math.max(0, Math.round(table.military.wing ?? 4)) : 0
  // A table that builds its bombers only where there is something for them to do (`airFrom`): none until its plan has seen that
  // many units, all told, holding the cities of the nation it means to invade. A nation whose cities stand empty is walked into.
  const from = table.military.airFrom ?? 0
  if (from <= 0 || wing === 0) return wing
  const plan = invasionOf(game, nation)
  if (!plan || plan.phase === 'rest' || !plan.memo) return 0
  let held = 0
  for (const seen of Object.values(plan.memo)) held += Math.max(0, seen[2])
  return held >= from ? wing : 0
}

/**
 * Does its invasion want an aircraft carrier? Without the air plan, always (as it was). With it, only while a plan is on and
 * fewer than half the cities it knows of the nation lie within a bomber's flight of a city of its own: a carrier costs as much
 * as four bombers, and is for the cities its bombers cannot get at from the land.
 */
export function carrierWanted(ground: Ground, game: GameState, nation: number, table: BotTable): boolean {
  if ((table.military.airPlan ?? 0) < 0.5) return true
  const plan = invasionOf(game, nation)
  if (!plan || plan.phase === 'rest' || plan.target < 0) return false
  const theirs = knownCities(ground, knownOf(ground, game, nation)).filter((hex) => holderOf(game, hex) === plan.target)
  const mine = game.cities[nation] ?? []
  const near = theirs.filter((city) => mine.some((own) => gridDistance(ground.map, own, city) <= AIR_BASED)).length
  return near * 2 < theirs.length
}

/** Is this an order for an aircraft carrier? */
export function isCarrierOrder(order: BuildOrder | null | undefined): boolean {
  return !!order && order.kind === 'unit' && order.weapon !== null && weaponDef(order.weapon).key === CARRIER
}

/**
 * The first carrier of a table that asks for it (`carrierFirst`; the user's, 13 December 2026: "When rivals discover carriers,
 * they need to immediately start producing a carrier in their highest production maritime city"): once it can make one, while it
 * has none and none in work, the city to start it now and the order; or null. `made` says what a city makes. The city is the port
 * on open sea that makes most.
 */
export function carrierFirst(ground: Ground, game: GameState, nation: number, table: BotTable, towns: readonly Town[], made: (town: Town) => number): { readonly hex: number; readonly order: BuildOrder } | null {
  if ((table.military.carrierFirst ?? 0) < 0.5 || !invades(table)) return null
  const weapon = weaponsOf(game, nation).find((one) => one.key === CARRIER)
  if (!weapon) return null
  if (game.units.some((unit) => unit.owner === nation && unitWeapon(unit)?.key === CARRIER)) return null
  if (towns.some((town) => isCarrierOrder(town.build))) return null
  const order: BuildOrder = { kind: 'unit', soldier: Soldier.Operator, weapon: weapon.id }
  let best: Town | null = null
  for (const town of towns) {
    if (!town.port || !onOpenSea(ground, town.hex) || orderBar(game, nation, town.hex, order) !== '') continue
    if (!best || made(town) > made(best) || (made(town) === made(best) && town.hex < best.hex)) best = town
  }
  return best ? { hex: best.hex, order } : null
}

export function craftOf(ground: Ground, game: GameState, nation: number, table?: BotTable): Craft {
  const craft: Craft = {
    aircraft: 0,
    bombers: 0,
    planes: 0,
    warships: 0,
    ferries: 0,
    carriers: 0,
    flak: new Map(),
    ports: seaPorts(ground, game, nation),
    overseas: liesOverseas(ground, game, nation, table) || ((table?.military.seaShare ?? 0) > 0 && liesAbroad(ground, game, nation)) || (table !== undefined && invasionLift(game, nation, table) > 0),
    colonists: table !== undefined && colonistsWaiting(ground, game, nation, table) > 0,
    seaEdge: seaEdge(ground, knownOf(ground, game, nation), seaPorts(ground, game, nation)),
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
function aircraftFor(game: GameState, nation: number, fighter: boolean, table?: BotTable): WeaponDef | null {
  // A table that keeps to the plain bomber (`plainBombers`) builds the cheapest aircraft that attacks and is no fighter: three for
  // the price of one modern bomber, and a third of the fuel money an attack.
  if (!fighter && (table?.military.plainBombers ?? 0) >= 0.5) return bestOf(game, nation, (weapon) => weapon.travel === 'air' && weapon.attack > 0 && !FIGHTERS.includes(weapon.key) && !hoversOf(weapon), (weapon) => -weapon.cost)
  return bestOf(game, nation, (weapon) => weapon.travel === 'air' && weapon.attack > 0 && !hoversOf(weapon) && FIGHTERS.includes(weapon.key) === fighter, (weapon) => weapon.attack)
}

/** The ferry a nation would build: the one that carries most, the faster between equals. */
function ferryFor(game: GameState, nation: number): WeaponDef | null {
  return bestOf(game, nation, isFerryWeapon, (weapon) => weapon.carries * 100 + weapon.movement)
}

/** The warship a nation would build: the most Attack, the cost counted as its table says. */
function warshipFor(game: GameState, nation: number, table: BotTable): WeaponDef | null {
  return bestOf(game, nation, isWarshipWeapon, (weapon) => weapon.attack / Math.pow(weapon.cost, table.military.thrift))
}

/** A city this near one attacked from the air wants a gun for aircraft too. */
const RAID_NEAR = 3

/** Can an aircraft of a nation the nation is not at peace with reach this city from where it is based? */
function underAir(ground: Ground, game: GameState, nation: number, city: number): boolean {
  // Of the aircraft it sees (knows.ts).
  const seen = othersSeen(ground, game, nation)
  return game.units.some((unit) => unit.owner !== nation && isAircraft(unit) && atWar(game, nation, unit.owner) && seen.has(unit.hex) && inRange(ground, unit, city))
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
  // What its cities have had from the air of late (the answer to bombing, for a table that makes one).
  const raids = (numbers.respond ?? 0) >= 0.5 ? raidsOn(game, nation) : []
  // A city hit from the air in a strike is as a rule lost the same turn: the answer is made in the cities round it, which are next.
  const reach = Math.round(numbers.raidNear ?? RAID_NEAR)
  const hitHere = raids.filter((raid) => gridDistance(ground.map, raid.hex, town.hex) <= reach).length
  const hitNear = hitHere > 0
  const guns = hitHere > 0 ? Math.max(Math.round(numbers.flak), Math.round(numbers.flakBombed ?? 2)) : Math.round(numbers.flak)
  if (gun && (craft.flak.get(town.hex) ?? 0) < guns && (hitNear || underAir(ground, game, nation, town.hex))) {
    const flak = order(gun, Soldier.Defender)
    if (flak) return flak
  }
  if (hitHere > 0) {
    // A fighter of its own for a city right by an attack from the air: it goes up to meet the next one.
    if (raids.some((raid) => gridDistance(ground.map, raid.hex, town.hex) <= RAID_NEAR) && !game.units.some((unit) => unit.owner === nation && unit.hex === town.hex && isFighter(unit))) {
      const fighter = order(aircraftFor(game, nation, true))
      if (fighter) return fighter
    }
    // And its Fortress, a part at a time: walls count in full against a bomber.
    if (hitHere >= Math.round(numbers.wallsAt ?? 2)) {
      const wall: BuildOrder = { kind: 'building', building: Building.Fortress }
      if (orderBar(game, nation, town.hex, wall) === '') return wall
    }
  }
  if (townAt(game, town.hex)?.port && onOpenSea(ground, town.hex)) {
    // One ship that carries for the Settlers that wait for it; `ferries` of them to carry the army over.
    if ((craft.colonists && craft.ferries < 1) || (craft.overseas && craft.ferries < Math.max(Math.round(numbers.ferries), invasionLift(game, nation, table)))) {
      const ferry = order(ferryFor(game, nation))
      if (ferry) return ferry
    }
    // The aircraft carriers of a table that makes war by invasion: `carriers` of them, each once it has `CARRIER_BOMBERS` bombers
    // for it. They lie off the cities of the nation it invades, and its bombers fly from them (military.ts).
    // (A table with `carrierFirst` counts the carriers its other cities have in work: without that, every port orders one.)
    const inWork = (numbers.carrierFirst ?? 0) >= 0.5 ? game.towns.filter((other) => other.hex !== town.hex && ownsCity(game, nation, other.hex) && isCarrierOrder(other.build)).length : 0
    if (invades(table) && craft.carriers + inWork < Math.round(numbers.carriers ?? 2) && craft.bombers >= CARRIER_BOMBERS * (craft.carriers + inWork + 1) && carrierWanted(ground, game, nation, table)) {
      const carrier = order(bestOf(game, nation, (weapon) => weapon.key === CARRIER, () => 1))
      if (carrier) return carrier
    }
    // A ship to explore with, while there is sea to explore and it has fewer ships than its table keeps for that: the one that carries most.
    // A nation alone, or one that seeks another, that can build a ship for deep water counts only its ships that go there: galleys find nobody over an ocean.
    const seeking = craft.seaEdge && isSeeking(ground, game, nation, table)
    const deep = (seeking || isAlone(game, nation, table)) && ferryFor(game, nation)?.deepWater === true
    const scouting = deep ? game.units.filter((unit) => unit.owner === nation && isShip(unit) && unitWeapon(unit)?.deepWater === true && !(seeking && hangarOf(unit) > 0)).length : craft.ferries + craft.warships
    if (craft.seaEdge && scouting < seaScoutsOf(game, nation, table, seeking)) {
      const scout = order(ferryFor(game, nation)) ?? order(warshipFor(game, nation, table))
      if (scout) return scout
    }
    if (craft.warships < Math.round(numbers.warships * craft.ports.length)) {
      const warship = order(warshipFor(game, nation, table))
      if (warship) return warship
    }
  }
  // A support plane for the Settlers that wait to go over the sea (`airColony`): it carries them quicker than a ship, and inland.
  if ((numbers.airColony ?? 0) >= 0.5 && craft.colonists && craft.planes < 1) {
    const plane = order(bestOf(game, nation, (weapon) => weapon.travel === 'air' && (weapon.seats ?? 0) > 0 && !hoversOf(weapon), (weapon) => weapon.seats ?? 0))
    if (plane) return plane
  }
  // The support planes of its invasion (`planes`), once it has two bombers or all its table asks: one finds the cities and shows
  // the bombers what holds them, the next carries units of the force.
  if (invades(table) && craft.planes < Math.round(numbers.planes ?? 0) && craft.bombers >= Math.min(2, invasionWing(game, nation, table))) {
    const plane = order(bestOf(game, nation, (weapon) => weapon.travel === 'air' && (weapon.seats ?? 0) > 0 && !hoversOf(weapon), (weapon) => weapon.seats ?? 0))
    if (plane) return plane
  }
  // The bombers of its invasion come before the rest of its aircraft.
  if (craft.bombers < invasionWing(game, nation, table)) {
    const bomber = order(aircraftFor(game, nation, false, table))
    if (bomber) return bomber
  }
  if (craft.aircraft < Math.floor((numbers.aircraft * (field + craft.aircraft + 1)) / 100)) {
    const bomber = craft.bombers < Math.round((numbers.bombers * (craft.aircraft + 1)) / 100)
    const aircraft = order(aircraftFor(game, nation, !bomber, table)) ?? order(aircraftFor(game, nation, bomber, table))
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
    const best = aircraftFor(game, nation, isFighter(unit), table)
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
