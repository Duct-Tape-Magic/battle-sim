/**
 * How a nation the computer plays runs its cities (PLAN.md, sections 0.3
 * and 3.11).
 *
 * Each turn it sets its rates so that it does not run out of money, picks
 * a discovery to work toward, gives every city something to build, buys
 * what it most needs when it has money over, hires a general, and gives
 * its units newer weapons. Its Settlers found cities on good sites and
 * improve the land of the cities it has; one unit at a time goes over the
 * sea to found a city there (see colonies.ts).
 */

import { fitRates, governmentOf } from '../city/government.ts'
import { BUILDINGS, buildingDef } from '../../data/buildings.ts'
import { GENERAL_TYPES, SEATS } from '../../data/cabinet.ts'
import { RATE_STEP } from '../../data/economy.ts'
import type { Rates } from '../../data/economy.ts'
import { personalityDef } from '../../data/nations.ts'
import type { PersonalityDef, Shopping } from '../../data/nations.ts'
import { Soldier, soldierDef } from '../../data/soldiers.ts'
import { weaponDef } from '../../data/weapons.ts'
import type { WeaponDef } from '../../data/weapons.ts'
import {
  cabinetOf,
  feeOf,
  generalsOf,
  hire,
  hireBar,
  ledInPerson,
  ledAs,
  rankOf,
  salariesOf,
  salaryOf,
  setCommander,
} from '../cabinet/cabinet.ts'
import type { Official } from '../cabinet/cabinet.ts'
import { autoBuild, autoSettle, foundBar, foundCity } from '../units/settlers.ts'
import { budgetOf, freeUnitsOf, landOf, outputOf, ratesOf, townsOf } from '../city/city.ts'
import { buy, buyPrice, disband, orderBar, rearm, rearmBar, rearmPrice, sameOrder, setBuild, setRates } from '../city/build.ts'
import { hasMet, inPlay, Relation, relationOf, unitById } from '../game/game.ts'
import { siteWorth } from '../game/start.ts'
import type { BuildOrder, GameState, Ground, Town } from '../game/game.ts'
import { gridDistance } from '../hex/grid.ts'
import { HexPathfinder } from '../hex/path.ts'
import { forEachWithin } from '../hex/regions.ts'
import { cityBar } from '../map/development.ts'
import { bringsOf, openDiscoveries, scienceOf, setResearch, weaponsOf } from '../science/science.ts'
import { isWater, marchToward, SPENT, stepCost } from '../units/movement.ts'
import { isAircraft, isCaravan, isEnvoy, isLandUnit, isSettlers, isShip, isUnarmed, numbersOf } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'
import { marchFrom } from './diplomacyAi.ts'
import { peaceOrder, peacePlan, runGovernment } from './peace.ts'
import type { PeacePlan } from './peace.ts'
import { betterShip, ferryFor, isCarrier, isFerry, isWarship, MOST_WARSHIPS, onOpenSea, WAR_FERRIES, warshipFor } from './navy.ts'
import { aircraftOrder, airPlan, antiAircraftOrder, betterAircraft, wantsAntiAircraft, wantsCarrier } from './air.ts'
import { colonistOf, coloniesFor, SITE_WORTH } from './colonies.ts'
import { weaponByKey } from '../../data/weapons.ts'
import type { AirPlan } from './air.ts'

/** It keeps this many armed units for the field for each of its cities, over those its personality keeps in each, and this many besides. */
const FIELD_PER_CITY = 1
const FIELD_BESIDES = 2
/** Settlers look for a place to found a city no further off than this. */
const SITE_REACH = 8
/** It keeps one unit of Settlers for every this many cities, and one besides. */
const SETTLERS_EVERY = 4
/** A city must have this many citizens before it sends out Settlers. */
const SETTLERS_FROM = 3
/** It keeps this much back when it buys, hires or re-arms. */
const RESERVE = 40
/** With this much money put by, a nation keeps one unit more than its tax pays for. */
const SAVINGS_PER_UNIT = 25
/** For every this much money it has beyond what it keeps in hand, it takes on 1 more a turn in the keep of buildings than its income pays for. */
const SAVINGS_PER_UPKEEP = 50
/** It keeps this much in hand before its savings count toward the keep of buildings. */
const IN_HAND = 100
/** It buys no more orders than this in one turn. */
const MOST_BOUGHT = 4

/** How much a general adds to a unit, for choosing between them: a bonus that counts only sometimes counts half. */
function worthOf(general: Official, leads: 'land' | 'ships' | 'aircraft' = 'land'): number {
  const type = GENERAL_TYPES[general.specialty]
  if (!type || type.leads !== leads) return 0
  return rankOf(general) * (type.attackPercent + type.defensePercent) * (type.when === 'always' ? 2 : 1)
}

/** The general whose subordinates the nation's land units get (or its ships, for `leads` 'ships'), or -1 with none. */
export function bestGeneral(game: GameState, nation: number, leads: 'land' | 'ships' | 'aircraft' = 'land'): number {
  let best: Official | null = null
  for (const general of generalsOf(game, nation)) {
    if (worthOf(general, leads) > 0 && (!best || worthOf(general, leads) > worthOf(best, leads))) best = general
  }
  return best ? best.id : -1
}

/**
 * The nation's staff for this turn: one candidate hired if it can pay for
 * one, and a commander for every unit with none. Its best general leads its
 * hardest hitter in person. It hires an admiral only when it has two ships
 * or more and no admiral, and its admiral's subordinates lead its ships.
 */
export function runCabinetAi(ground: Ground, start: GameState, nation: number): GameState {
  let game = start
  const personality = personalityDef(game.nations[nation]?.personality ?? -1)
  const cabinet = cabinetOf(game, nation)
  if (cabinet.officials.length < SEATS && cabinet.candidates.length > 0) {
    const budget = budgetOf(ground, game, nation)
    const ships = game.units.filter((unit) => unit.owner === nation && isShip(unit)).length
    const wantsAdmiral = ships >= 2 && bestGeneral(game, nation, 'ships') < 0
    const aircraft = game.units.filter((unit) => unit.owner === nation && isAircraft(unit)).length
    const wantsMarshal = aircraft >= 2 && bestGeneral(game, nation, 'aircraft') < 0
    const fits = (leads: string | undefined): boolean =>
      leads === 'land' || (leads === 'ships' && wantsAdmiral) || (leads === 'aircraft' && wantsMarshal)
    const wanted = cabinet.candidates
      .filter((one) => fits(GENERAL_TYPES[one.specialty]?.leads))
      .filter((one) => (salariesOf(game, nation) + salaryOf(one)) * 100 <= budget.tax * personality.salaryShare)
      .filter((one) => budget.net - salaryOf(one) >= 0)
      .filter((one) => (game.treasury[nation] ?? 0) >= feeOf(one) + RESERVE && hireBar(game, nation, one.id) === '')
      .sort((a, b) => b.ability - a.ability || a.id - b.id)[0]
    if (wanted) game = hire(game, nation, wanted.id) ?? game
  }
  const general = bestGeneral(game, nation)
  const admiral = bestGeneral(game, nation, 'ships')
  const marshal = bestGeneral(game, nation, 'aircraft')
  for (const unit of game.units) {
    if (unit.owner !== nation || unit.weapon === null || unit.commander >= 0) continue
    const leader = ledAs(unit) === 'ships' ? admiral : ledAs(unit) === 'land' ? general : marshal
    if (leader >= 0) game = setCommander(game, unit.id, leader, false)
  }
  if (general < 0) return game
  if (ledInPerson(game, nation, general) === null) {
    const hitter = game.units
      .filter((unit) => unit.owner === nation && unit.weapon !== null && isLandUnit(unit))
      .sort((a, b) => numbersOf(b).attack - numbersOf(a).attack || a.id - b.id)[0]
    if (hitter) game = setCommander(game, hitter.id, general, true)
  }
  return game
}

/**
 * The weapon a nation would give soldiers of a type: of those it can make
 * that they are trained on, the one that attacks best, or defends best;
 * between equals the cheaper. Null if it can make none for them.
 */
export function weaponFor(game: GameState, nation: number, soldier: number, want: 'attack' | 'defense'): WeaponDef | null {
  const trained = soldierDef(soldier).trainedOn
  let best: WeaponDef | null = null
  for (const weapon of weaponsOf(game, nation)) {
    if (!trained.includes(weapon.kind)) continue
    if (!best || weapon[want] > best[want] || (weapon[want] === best[want] && weapon.cost < best.cost)) best = weapon
  }
  return best
}

/** The order for a unit of a nation's shopping list, with the first soldiers and weapon it can raise, or null. */
function unitOrder(game: GameState, nation: number, hex: number, [soldier, want]: Shopping): BuildOrder | null {
  for (const type of [soldier, Soldier.Infantry, Soldier.Militia]) {
    const weapon = weaponFor(game, nation, type, want)
    if (!weapon) continue
    const order: BuildOrder = { kind: 'unit', soldier: type, weapon: weapon.id }
    if (orderBar(game, nation, hex, order) === '') return order
  }
  return null
}

/** Is there land of the nation's cities that Settlers could still improve? */
function landToImprove(ground: Ground, game: GameState, nation: number): boolean {
  return (game.cities[nation] ?? []).some((hex) => landOf(ground, hex).some((land) => autoBuild(ground, game, nation, land) !== null))
}

/**
 * The best place within reach of a hex to found a city, or -1: land a city
 * can stand on, far enough from every other city, with nobody else's unit
 * on it, that can be walked to. A better site is worth a longer walk.
 */
export function siteNear(ground: Ground, game: GameState, nation: number, from: number): number {
  const closed = new Set(game.units.filter((unit) => unit.owner !== nation).map((unit) => unit.hex))
  const cost = new HexPathfinder(ground.map, ground.neighbors).spread(
    from,
    (a, b, direction) => stepCost(ground, 'foot', a, b, direction),
    SITE_REACH * 2,
  )
  let best = -1
  let bestScore = -Infinity
  forEachWithin(ground.neighbors, from, SITE_REACH, (hex) => {
    if (cost[hex] === Infinity || closed.has(hex) || cityBar(ground.map, ground.development, hex) !== '') return
    const worth = siteWorth(ground, hex)
    if (worth < SITE_WORTH) return
    const score = worth - cost[hex] / 4
    if (score > bestScore) {
      bestScore = score
      best = hex
    }
  })
  return best
}

/** The armed land units a nation has in a city. A ship in port holds nothing, and nor does an aircraft. */
function heldBy(game: GameState, nation: number, hex: number): number {
  return game.units.filter((unit) => unit.owner === nation && unit.hex === hex && unit.weapon !== null && isLandUnit(unit)).length
}

/** What a nation's navy should be now. */
interface NavyPlan {
  /** How many warships it wants, how many ferries, and how many aircraft carriers. */
  readonly warships: number
  readonly ferries: number
  readonly carriers: number
}

/**
 * The navy a nation wants: a warship for every two of its cities on open
 * sea, three at most, and one more at war; a ferry while there is a nation
 * it has not met or a place over the sea to found a city (`colonies`), and
 * three while every city it is at war for lies over the sea; and an
 * aircraft carrier when its bombers cannot reach the enemy from its cities.
 * A nation with one city builds no ships.
 */
export function navyPlan(
  ground: Ground,
  game: GameState,
  nation: number,
  colonies: readonly number[] = coloniesFor(ground, game, nation),
): NavyPlan {
  const cities = game.cities[nation] ?? []
  const ports = townsOf(game, nation).filter((town) => town.port && onOpenSea(ground, town.hex)).length
  if (ports === 0 || cities.length < 2) return { warships: 0, ferries: 0, carriers: 0 }
  const rivals = game.nations.map((_, other) => other).filter((other) => other !== nation && inPlay(game, other))
  const foes = rivals.filter((other) => relationOf(game, nation, other) === Relation.War)
  const warships = Math.min(MOST_WARSHIPS, Math.ceil(ports / 2)) + (foes.length > 0 ? 1 : 0)
  let ferries = rivals.some((other) => !hasMet(game, nation, other)) || colonies.length > 0 ? 1 : 0
  if (foes.length > 0) {
    const march = marchFrom(ground, game, nation)
    const theirs = foes.flatMap((other) => game.cities[other] ?? [])
    if (theirs.length > 0 && theirs.every((hex) => march === null || march[hex] === Infinity)) ferries = WAR_FERRIES
  }
  return { warships, ferries, carriers: wantsCarrier(ground, game, nation) ? 1 : 0 }
}

/** The ship a city of the nation should build now, or null if its navy is what it wants. */
export function shipOrder(game: GameState, nation: number, town: Town, plan: NavyPlan): BuildOrder | null {
  const fleet = game.units.filter((unit) => unit.owner === nation && isShip(unit))
  // What its other cities are building already counts as built.
  const ordered = townsOf(game, nation)
    .filter((other) => other.hex !== town.hex && other.build?.kind === 'unit' && other.build.weapon !== null)
    .map((other) => weaponDef((other.build as { weapon: number }).weapon))
    .filter((weapon) => weapon.travel === 'sea')
  const carrier = weaponByKey('aircraft-carrier')
  const ferries = fleet.filter(isFerry).length + ordered.filter((weapon) => weapon.carries > 0).length
  const carriers = fleet.filter(isCarrier).length + ordered.filter((weapon) => weapon.id === carrier.id).length
  const warships = fleet.filter(isWarship).length + ordered.filter((weapon) => weapon.carries === 0 && weapon.id !== carrier.id).length
  const ship = (weapon: WeaponDef | null): BuildOrder | null => {
    const order: BuildOrder | null = weapon ? { kind: 'unit', soldier: Soldier.Sailors, weapon: weapon.id } : null
    return order && orderBar(game, nation, town.hex, order) === '' ? order : null
  }
  if (ferries < plan.ferries) {
    const order = ship(ferryFor(game, nation))
    if (order) return order
  }
  if (carriers < plan.carriers) {
    const order = ship(carrier)
    if (order) return order
  }
  if (warships < plan.warships) return ship(warshipFor(game, nation, warships))
  return null
}

/**
 * Set the rates the nation's personality likes, with as much moved from
 * science to tax as keeps it from running out of money. No rate goes above
 * what its government allows.
 */
function runRates(ground: Ground, start: GameState, nation: number, personality: PersonalityDef): GameState {
  const most = governmentOf(start, nation).mostRate
  let rates: Rates = fitRates(personality.rates, most)
  let game = setRates(start, nation, rates)
  // With money put by it can run a loss for a while.
  const cushion = (game.treasury[nation] ?? 0) >= 100 ? -2 : 0
  while (rates.science > 0 && rates.tax < most && budgetOf(ground, game, nation).net < cushion) {
    rates = { ...rates, tax: rates.tax + RATE_STEP, science: rates.science - RATE_STEP }
    game = setRates(game, nation, rates)
  }
  return game
}

/**
 * Pick what to work toward, if nothing is chosen: the oldest discovery it
 * could make, and between equals one that brings something it can build.
 */
function runResearch(start: GameState, nation: number): GameState {
  if (scienceOf(start, nation).researching !== null) return start
  const open = openDiscoveries(start, nation)
  if (open.length === 0) return start
  const worth = (key: string): number => (bringsOf(key).length > 0 ? 1 : 0)
  const choice = [...open].sort((a, b) => a.age - b.age || worth(b.key) - worth(a.key))[0]
  return setResearch(start, nation, choice.key)
}

/** What a city of the nation should build now, or null to leave its order as it is. */
function orderFor(
  ground: Ground,
  game: GameState,
  nation: number,
  town: Town,
  personality: PersonalityDef,
  wantsSettlers: boolean,
  /** What the nation has left over each turn for the keep of new buildings, or less than nothing if it should put up none. */
  spare: number,
  /** How many more units the nation could keep, with its tax as high as its government allows. */
  keep: number,
  navy: NavyPlan,
  air: AirPlan,
  peace: PeacePlan,
): BuildOrder | null {
  const can = (order: BuildOrder): boolean => orderBar(game, nation, town.hex, order) === ''
  const armed = game.units.filter((unit) => unit.owner === nation && !isUnarmed(unit) && isLandUnit(unit)).length
  const cities = game.cities[nation]?.length ?? 0

  // A city with nobody in it gets a defender first.
  if (heldBy(game, nation, town.hex) === 0) {
    const defender = unitOrder(game, nation, town.hex, [Soldier.Infantry, 'defense'])
    if (defender) return defender
  }
  // Settlers, from a city that can spare the citizen.
  const settlers: BuildOrder = { kind: 'unit', soldier: Soldier.Settlers, weapon: null }
  if (wantsSettlers && keep > 0 && town.citizens >= SETTLERS_FROM && can(settlers)) return settlers
  // A city kept in order only by entertainers gets what makes its people content.
  const output = outputOf(ground, game, town)
  if (output.mood.entertainers > 0 || output.mood.disorder) {
    const calming = BUILDINGS.find((one) => one.content > 0 && can({ kind: 'building', building: one.id }))
    if (calming) return { kind: 'building', building: calming.id }
  }
  // The units it keeps in each city, while it can pay for them.
  if (keep > 0 && heldBy(game, nation, town.hex) < personality.garrison) {
    const guard = unitOrder(game, nation, town.hex, [Soldier.Infantry, 'defense'])
    if (guard) return guard
  }
  // An anti-aircraft gun where an enemy aircraft can reach it.
  if (keep > 0 && wantsAntiAircraft(ground, game, nation, town)) {
    const gun = antiAircraftOrder(game, nation, town)
    if (gun) return gun
  }
  // The aircraft its air force is short of.
  if (spare >= 0 && keep > 0) {
    const aircraft = aircraftOrder(game, nation, town, air)
    if (aircraft) return aircraft
  }
  // The ships its navy is short of, from a city on open sea.
  if (spare >= 0 && keep > 0 && town.port && (navy.warships > 0 || navy.ferries > 0 || navy.carriers > 0) && onOpenSea(ground, town.hex)) {
    const ship = shipOrder(game, nation, town, navy)
    if (ship) return ship
  }
  // Buildings and units for the field, turn about: a building while it can pay for its keep, a unit while it has too few.
  // At war with a nation it has met, it keeps one more for each city.
  const atWar = game.nations.some((_, other) => other !== nation && relationOf(game, nation, other) === Relation.War && inPlay(game, other))
  const most = FIELD_BESIDES + (FIELD_PER_CITY + personality.garrison + (atWar ? 1 : 0)) * cities
  const building = personality.builds.find((one) => can({ kind: 'building', building: one }) && spare >= buildingDef(one).upkeep)
  const unit = armed < most && spare >= 0 && keep > 0 ? unitOrder(game, nation, town.hex, personality.shopping[armed % personality.shopping.length]) : null
  const built = town.buildings.reduce((sum, level) => sum + level, 0)
  if (building !== undefined && (unit === null || built <= armed / Math.max(1, cities))) {
    return { kind: 'building', building }
  }
  if (unit) return unit
  if (building !== undefined) return { kind: 'building', building }
  // Nothing it needs: a wonder, a caravan or an envoy.
  return peaceOrder(ground, game, nation, town, peace, keep > 0 ? spare : -1)
}

/**
 * The unit a nation that cannot pay its way should let go of: a caravan or
 * an envoy first, then Settlers, a ship or an aircraft, a unit in the field, and last a
 * unit in a city that others hold too. Never the only unit in a city.
 */
function leastNeeded(game: GameState, nation: number): Unit | null {
  const cities = game.cities[nation] ?? []
  const worth = (unit: Unit): number => {
    if (isCaravan(unit) || isEnvoy(unit)) return 0
    if (isSettlers(unit)) return cities.length === 0 ? Infinity : 1
    if (isShip(unit) || isAircraft(unit)) return 2
    if (!cities.includes(unit.hex)) return 3
    return heldBy(game, nation, unit.hex) > 1 ? 4 : Infinity
  }
  let best: Unit | null = null
  for (const unit of game.units) {
    if (unit.owner !== nation || worth(unit) === Infinity) continue
    // Between equals, the newest.
    if (!best || worth(unit) <= worth(best)) best = unit
  }
  return best
}

/** A nation with its tax as high as it goes that still cannot pay for the turn lets units go until it can. */
function runThrift(ground: Ground, start: GameState, nation: number): GameState {
  let game = start
  for (let tries = 0; tries < 4; tries++) {
    const budget = budgetOf(ground, game, nation)
    if (budget.units <= 0 || (game.treasury[nation] ?? 0) + budget.net >= 0) break
    const unit = leastNeeded(game, nation)
    if (!unit) break
    game = disband(game, nation, unit.id)
  }
  return game
}

/** Run the nation's cities for this turn. */
export function runEconomy(ground: Ground, start: GameState, nation: number): GameState {
  const personality = personalityDef(start.nations[nation]?.personality ?? -1)
  let game = runGovernment(ground, start, nation, personality)
  game = runRates(ground, game, nation, personality)
  game = runThrift(ground, game, nation)
  game = runResearch(game, nation)

  // Settlers, one unit for every four cities and one besides, while there is a city to found or land to improve;
  // and one more while there is a place over the sea to found a city.
  const colonies = coloniesFor(ground, game, nation)
  const settlers =
    game.units.filter((unit) => unit.owner === nation && isSettlers(unit)).length +
    townsOf(game, nation).filter((town) => town.build?.kind === 'unit' && town.build.soldier === Soldier.Settlers && town.shields > 0).length
  const hasSettlers = settlers >= 1 + Math.floor((game.cities[nation]?.length ?? 0) / SETTLERS_EVERY) + (colonies.length > 0 ? 1 : 0)
  const source = townsOf(game, nation)
    .filter((town) => town.citizens >= SETTLERS_FROM)
    .sort((a, b) => b.citizens - a.citizens || a.hex - b.hex)[0]
  const wanted =
    !hasSettlers &&
    source !== undefined &&
    (colonies.length > 0 || landToImprove(ground, game, nation) || siteNear(ground, game, nation, source.hex) >= 0)

  // Every city is told afresh each turn what the nation needs of it most: what it has stored goes into whatever that is.
  // It puts up buildings only while its science has not had to give way to tax, and only as many as it can keep.
  // Money put by pays for the keep of more.
  let spare =
    (ratesOf(game, nation).science >= personality.rates.science ? budgetOf(ground, game, nation).net : -1) +
    Math.floor(Math.max(0, (game.treasury[nation] ?? 0) - IN_HAND) / SAVINGS_PER_UPKEEP)
  const navy = navyPlan(ground, game, nation, colonies)
  const air = airPlan(game, nation)
  const peace = peacePlan(ground, game, nation)
  // The units it could keep besides those it has: what its cities keep for nothing, what its tax would pay for at
  // its highest, and one for every so much money it has put by.
  const most = governmentOf(game, nation).mostRate
  const flatOut = budgetOf(ground, setRates(game, nation, fitRates({ tax: 100, science: 0, luxury: 0 }, most)), nation).net
  const owned = game.units.filter((unit) => unit.owner === nation).length
  let keep = flatOut + Math.max(0, freeUnitsOf(game, nation) - owned) + Math.floor((game.treasury[nation] ?? 0) / SAVINGS_PER_UNIT)
  for (const town of townsOf(game, nation)) {
    const order = orderFor(ground, game, nation, town, personality, wanted && town.hex === source?.hex, spare, keep, navy, air, peace)
    if (order?.kind === 'building') spare -= buildingDef(order.building).upkeep
    if (order?.kind === 'unit') keep--
    if (order && !sameOrder(order, town.build)) game = setBuild(game, nation, town.hex, order) ?? game
    else if (!order && town.build !== null && town.build.kind !== 'building') game = { ...game, towns: game.towns.map((one) => (one.hex === town.hex ? { ...one, build: null } : one)) }
  }

  // With money over, buy the orders that are cheapest to finish: a defender for an empty city before anything else.
  const money = (): number => game.treasury[nation] ?? 0
  const buyable = townsOf(game, nation)
    .map((town) => ({ town, price: buyPrice(game, nation, town), empty: heldBy(game, nation, town.hex) === 0 }))
    .filter((one) => one.price !== null && one.town.shields > 0)
    .sort((a, b) => Number(b.empty) - Number(a.empty) || (a.price as number) - (b.price as number) || a.town.hex - b.town.hex)
  for (const one of buyable.slice(0, MOST_BOUGHT)) {
    if (money() < (one.price as number) + (one.empty ? 0 : RESERVE)) break
    game = buy(game, nation, one.town.hex) ?? game
  }

  game = runCabinetAi(ground, game, nation)

  // A newer weapon for a unit that stands in one of its cities, one a turn, while there is money for it.
  for (const unit of game.units) {
    if (unit.owner !== nation || unit.weapon === null) continue
    const now = numbersOf(unit)
    const want = now.attack >= now.defense ? 'attack' : 'defense'
    const better = isShip(unit)
      ? betterShip(game, nation, unit)
      : isAircraft(unit)
        ? betterAircraft(game, nation, unit)
        : weaponFor(game, nation, unit.soldier, want)
    if (!better || better.id === unit.weapon) continue
    const old = weaponsOf(game, nation).find((weapon) => weapon.id === unit.weapon)
    if (isLandUnit(unit) && old && old[want] >= better[want]) continue
    if (rearmBar(game, unit.id, better.id) !== '' || money() < rearmPrice(game, nation, better.id) + RESERVE) continue
    game = rearm(game, unit.id, better.id) ?? game
    break
  }
  return game
}

/**
 * A turn for the nation's Settlers that are at no work. They found a city
 * on a good site if one is near; otherwise they improve the land of the
 * nation's cities; and with nothing left to do they are disbanded, to save
 * their upkeep. Founding a city changes the land: the new ground comes back.
 *
 * One unit is left alone for the sea, while there is a place there to found
 * a city: the `colonist` (see colonies.ts), which comes back by its id, or
 * -1. Settlers aboard a ship ride on until there is a site they can step
 * off to.
 */
export function runSettlers(start: Ground, before: GameState, nation: number): { game: GameState; ground: Ground; colonist: number } {
  let ground = start
  let game = before
  let colonist = coloniesFor(ground, game, nation).length > 0 ? colonistOf(ground, game, nation) : -1
  const ids = game.units.filter((unit) => unit.owner === nation && isSettlers(unit)).map((unit) => unit.id)
  for (const id of ids) {
    let unit: Unit | null = unitById(game, id)
    if (!unit || unit.job || unit.movesLeft < SPENT) continue
    // A nation with no city yet founds its capital where its Settlers stand, or on the nearest land that will take one.
    if ((game.cities[nation] ?? []).length === 0) {
      if (foundBar(ground, unit) !== '') {
        const near = nearestSite(ground, game, unit)
        const move = near >= 0 ? marchToward(ground, game, unit, near) : null
        if (move) game = move.game
        unit = unitById(game, id)
      }
      const founded = unit && foundBar(ground, unit) === '' ? foundCity(ground, game, id) : null
      if (founded) {
        game = founded.game
        ground = founded.ground
      }
      continue
    }
    const site = siteNear(ground, game, nation, unit.hex)
    if (site >= 0) {
      // A site it can walk to: it founds the city there, and nobody goes over the sea this turn.
      if (id === colonist) colonist = -1
      if (unit.hex !== site) {
        const move = marchToward(ground, game, unit, site)
        if (move) game = move.game
        unit = unitById(game, id)
      }
      if (unit && unit.hex === site && foundBar(ground, unit) === '') {
        const founded = foundCity(ground, game, id)
        if (founded) {
          game = founded.game
          ground = founded.ground
        }
      }
      continue
    }
    if (id === colonist || isWater(ground, unit.hex)) continue
    const worked = autoSettle(ground, game, id, game.cities[nation] ?? [])
    if (worked !== game) {
      game = worked
      continue
    }
    // Nowhere to found a city and nothing to improve.
    if (!landToImprove(ground, game, nation) || nearestCity(ground, game, nation, unit.hex) > SITE_REACH * 2) {
      game = disband(game, nation, id)
    }
  }
  return { game, ground, colonist }
}

/** The nearest hex a unit can walk to on which a city can be founded, or -1. */
function nearestSite(ground: Ground, game: GameState, unit: Unit): number {
  const closed = new Set(game.units.filter((other) => other.owner !== unit.owner).map((other) => other.hex))
  const cost = new HexPathfinder(ground.map, ground.neighbors).spread(unit.hex, (a, b, direction) =>
    stepCost(ground, 'foot', a, b, direction),
  )
  let best = -1
  for (let hex = 0; hex < cost.length; hex++) {
    if (cost[hex] === Infinity || closed.has(hex) || cityBar(ground.map, ground.development, hex) !== '') continue
    if (best < 0 || cost[hex] < cost[best]) best = hex
  }
  return best
}

/** How far a hex is from the nearest city its nation holds. */
function nearestCity(ground: Ground, game: GameState, nation: number, hex: number): number {
  let nearest = Infinity
  for (const city of game.cities[nation] ?? []) nearest = Math.min(nearest, gridDistance(ground.map, hex, city))
  return nearest
}
