/**
 * How a nation the computer plays runs its cities (PLAN.md, sections 0.3
 * and 3.11).
 *
 * Each turn it sets its rates so that it does not run out of money, picks
 * a discovery to work toward, gives every city something to build, buys
 * what it most needs when it has money over, chooses what to train, and gives
 * its units newer weapons. Its Settlers found cities on good sites and
 * improve the land of the cities it has; one unit at a time goes over the
 * sea to found a city there (see colonies.ts).
 */

import { fitRates, governmentOf } from '../city/government.ts'
import { BUILDINGS, buildingDef } from '../../data/buildings.ts'
import { RATE_STEP, UNIT_UPKEEP } from '../../data/economy.ts'
import type { Rates } from '../../data/economy.ts'
import type { PersonalityDef, Shopping } from '../../data/nations.ts'
import { carries, crewFor, FIGHTERS_FOUR, Soldier, soldierDef, SOLDIERS, Training } from '../../data/soldiers.ts'
import type { SoldierDef } from '../../data/soldiers.ts'
import { weaponDef } from '../../data/weapons.ts'
import type { WeaponDef, WeaponKind } from '../../data/weapons.ts'
import { unitNumbers } from '../units/numbers.ts'
import { setDrill } from '../units/training.ts'
import { autoBuild, autoSettle, foundBar, foundCity } from '../units/settlers.ts'
import { budgetOf, freeUnitsOf, landOf, outputOf, ratesOf, townsOf } from '../city/city.ts'
import { buy, buyPrice, disband, orderBar, rearm, rearmBar, rearmPrice, sameOrder, setBuild, setRates } from '../city/build.ts'
import { hasMet, inPlay, Relation, relationOf, STACK_LIMIT, unitById } from '../game/game.ts'
import { alarmsOf, shortfallAt } from './picture.ts'
import { siteWorth } from '../game/start.ts'
import type { BuildOrder, GameState, Ground, Town } from '../game/game.ts'
import { gridDistance } from '../hex/grid.ts'
import { HexPathfinder } from '../hex/path.ts'
import { forEachWithin } from '../hex/regions.ts'
import { canFound } from '../map/development.ts'
import { bringsOf, knows, openDiscoveries, scienceOf, setResearch, weaponsOf } from '../science/science.ts'
import { discoveryDef } from '../../data/discoveries.ts'
import { isWater, marchToward, SPENT, stepCost, stepper } from '../units/movement.ts'
import { isAircraft, isCaravan, isEnvoy, isLandUnit, isSettlers, isShip, isUnarmed, numbersOf } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'
import { marchFrom } from './diplomacyAi.ts'
import { peaceOrder, peacePlan, runGovernment } from './peace.ts'
import type { PeacePlan } from './peace.ts'
import { betterShip, ferryFor, isCarrier, isFerry, isWarship, MOST_WARSHIPS, onOpenSea, WAR_FERRIES, warshipFor } from './navy.ts'
import { aircraftOrder, airPlan, antiAircraftOrder, betterAircraft, wantsAntiAircraft, wantsCarrier } from './air.ts'
import { colonistOf, coloniesFor } from './colonies.ts'
import { personalityOf, playbookOf, RANGERS_EVERY } from './playbook.ts'
import { fieldArmy, fieldTakesGuard, foesSeen, guardPlan } from './guard.ts'
import type { Playbook } from './playbook.ts'
import { weaponByKey } from '../../data/weapons.ts'
import type { AirPlan } from './air.ts'

// The numbers it decides by are in its playbook (playbook.ts).

/**
 * The type a nation the computer plays trains: the one of the four it has
 * most units of that are not yet Elite, and between equals the first.
 */
export function runDrillAi(game: GameState, nation: number): GameState {
  let best = -1
  let most = 0
  for (const type of FIGHTERS_FOUR) {
    const count = game.units.filter((unit) => unit.owner === nation && unit.soldier === type && unit.weapon !== null && unit.training < Training.Elite).length
    if (count > most) {
      most = count
      best = type
    }
  }
  return best < 0 ? game : setDrill(game, nation, best)
}

/** One thing a nation makes for: soldiers of a type armed with a weapon, and every discovery that takes. */
interface Aim {
  readonly soldier: SoldierDef
  readonly weapon: WeaponDef
  readonly needs: readonly string[]
  /** Raised only to hold cities (`city=` before the goal); the others are for the field, and hold cities until there is one of these. */
  readonly city: boolean
}

const AIMS = new WeakMap<Playbook, readonly Aim[]>()

/**
 * What a playbook makes for, in order: its `goals`, each `weapon` or
 * `soldier:weapon`, or else its one `rush`. With no soldier named, or one
 * that cannot be given the weapon: Operators for a machine, Defenders for a
 * goal that holds cities, and Attackers for the rest.
 */
function aimsOf(book: Playbook): readonly Aim[] {
  let aims = AIMS.get(book)
  if (aims) return aims
  const named = book.goals ?? (book.rush ? [book.rushSoldier ? `${book.rushSoldier}:${book.rush}` : book.rush] : [])
  aims = named.map((named) => {
    const city = named.startsWith('city=')
    const goal = city ? named.slice(5) : named
    const parts = goal.split(':')
    const weapon = weaponByKey(parts[parts.length - 1])
    const crew = crewFor(weapon.kind)
    const plain = soldierDef(city && crew === Soldier.Attacker ? Soldier.Defender : crew)
    const asked = parts.length > 1 ? SOLDIERS.find((one) => one.key === parts[0]) : undefined
    const soldier = asked && asked.carries.includes(weapon.kind) ? asked : plain
    const needs: string[] = []
    const add = (key: string | null): void => {
      if (key === null || needs.includes(key)) return
      needs.push(key)
      for (const need of discoveryDef(key).needs) add(need)
    }
    add(weapon.discovery)
    add(soldier.discovery)
    return { soldier, weapon, needs, city }
  })
  AIMS.set(book, aims)
  return aims
}

/**
 * The discoveries a nation that makes for weapons has still to make for
 * the first of its goals it cannot yet raise: the weapon's discovery, the
 * one for the soldiers, and everything those rest on, less what it knows.
 * None for a nation with no such aim, or one that has reached them all.
 */
export function rushNeeds(game: GameState, nation: number): string[] {
  const aims = aimsOf(playbookOf(game, nation))
  if (aims.length === 0) return []
  const known = new Set(scienceOf(game, nation).known)
  for (const aim of aims) {
    const needs = aim.needs.filter((key) => !known.has(key))
    if (needs.length > 0) return needs
  }
  return []
}

/**
 * The last of a nation's goals that it can raise now, or null: for the
 * field, or to hold a city. A city is held by the last goal marked for
 * cities, or by the field's until there is one.
 */
function rushArm(game: GameState, nation: number, want: 'attack' | 'defense'): Aim | null {
  const aims = aimsOf(playbookOf(game, nation))
  if (aims.length === 0) return null
  const known = new Set(scienceOf(game, nation).known)
  let field: Aim | null = null
  for (let at = aims.length - 1; at >= 0; at--) {
    if (!aims[at].needs.every((key) => known.has(key))) continue
    if (aims[at].city && want === 'defense') return aims[at]
    if (!aims[at].city && !field) field = aims[at]
  }
  return field
}

/**
 * The weapon of a kind a nation would give its soldiers: of those it can
 * make, the one that attacks best, or defends best; between equals the
 * cheaper. Null if it can make none of that kind. A nation that makes for
 * a weapon of the kind gives them that one, once it can make it.
 */
export function weaponFor(game: GameState, nation: number, kind: WeaponKind, want: 'attack' | 'defense'): WeaponDef | null {
  // The newest weapon of the kind that it makes for and knows.
  const aims = aimsOf(playbookOf(game, nation))
  for (const forCity of want === 'defense' ? [true, false] : [false]) {
    for (let at = aims.length - 1; at >= 0; at--) {
      const weapon = aims[at].weapon
      if (aims[at].city === forCity && weapon.kind === kind && knows(game, nation, weapon.discovery)) return weapon
    }
  }
  let best: WeaponDef | null = null
  for (const weapon of weaponsOf(game, nation)) {
    if (weapon.kind !== kind) continue
    if (!best || weapon[want] > best[want] || (weapon[want] === best[want] && weapon.cost < best.cost)) best = weapon
  }
  return best
}

/** The soldiers and weapon a nation would raise for a place on its shopping list, best first; the last is always soldiers on foot. */
function choicesFor(game: GameState, nation: number, wanted: Shopping): { soldier: number; weapon: WeaponDef }[] {
  const pick = (soldier: number, kind: WeaponKind, want: 'attack' | 'defense'): { soldier: number; weapon: WeaponDef }[] => {
    const weapon = weaponFor(game, nation, kind, want)
    return weapon ? [{ soldier, weapon }] : []
  }
  const foot = pick(Soldier.Attacker, 'hand', 'attack')
  if (wanted === 'guard') return [...pick(Soldier.Defender, 'hand', 'defense'), ...foot]
  if (wanted === 'guns') return [...pick(Soldier.Attacker, 'artillery', 'attack'), ...foot]
  if (wanted === 'ranger') return [...pick(Soldier.Ranger, 'hand', 'attack'), ...foot]
  if (wanted === 'fast') {
    // Horse or vehicle, whichever attacks harder as a unit.
    const fast = [...pick(Soldier.Attacker, 'horse', 'attack'), ...pick(Soldier.Operator, 'vehicle', 'attack')]
    fast.sort((a, b) => unitNumbers(b.soldier, b.weapon).attack - unitNumbers(a.soldier, a.weapon).attack)
    return [...fast, ...foot]
  }
  return foot
}

/** The order for a unit of a nation's shopping list, with the first soldiers and weapon it can raise, or null. */
function unitOrder(game: GameState, nation: number, hex: number, wanted: Shopping): BuildOrder | null {
  // A nation that makes for a weapon orders nothing but its soldiers armed with it, once it can.
  // Its cities' Defenders carry what defends best, not what its field army makes for, unless the goal is theirs.
  const arm = rushArm(game, nation, wanted === 'guard' ? 'defense' : 'attack')
  if (arm && (wanted !== 'guard' || arm.city || playbookOf(game, nation).mixed)) {
    // A city is held by Defenders, whoever carries the weapon in the field. Now and then the field gets Rangers with it.
    const soldier =
      wanted === 'guard' && carries(Soldier.Defender, arm.weapon.kind)
        ? Soldier.Defender
        : wanted === 'ranger' && arm.soldier.id === Soldier.Attacker && carries(Soldier.Ranger, arm.weapon.kind)
          ? Soldier.Ranger
          : arm.soldier.id
    const order: BuildOrder = { kind: 'unit', soldier, weapon: arm.weapon.id }
    if (orderBar(game, nation, hex, order) === '') return order
  }
  for (const choice of choicesFor(game, nation, wanted)) {
    const order: BuildOrder = { kind: 'unit', soldier: choice.soldier, weapon: choice.weapon.id }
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
  const book = playbookOf(game, nation)
  // Who else stands where, and the walk, are worked out only if some hex near is otherwise fit for a city: most
  // turns none is.
  let others: Set<number> | null = null
  const closed = (): Set<number> =>
    (others ??= new Set(game.units.filter((unit) => unit.owner !== nation).map((unit) => unit.hex)))
  let walk: Float64Array | null = null
  const costs = (): Float64Array =>
    (walk ??= new HexPathfinder(ground.map, ground.neighbors).spread(from, stepper(ground, 'foot'), book.siteReach * 2))
  let best = -1
  let bestScore = -Infinity
  forEachWithin(ground.neighbors, from, book.siteReach, (hex) => {
    if (!canFound(ground.map, ground.development, hex)) return
    const worth = siteWorth(ground, hex)
    if (worth < book.siteWorth || closed().has(hex)) return
    const cost = costs()
    if (cost[hex] === Infinity) return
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

/** How many Defenders of a nation stand on a hex: the soldiers a city is held by. */
function defendersIn(game: GameState, nation: number, hex: number): number {
  return game.units.filter((unit) => unit.owner === nation && unit.hex === hex && unit.soldier === Soldier.Defender && unit.weapon !== null).length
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
    const order: BuildOrder | null = weapon ? { kind: 'unit', soldier: Soldier.Operator, weapon: weapon.id } : null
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
  // A nation still making for its weapon puts all it may into science.
  const liked: Rates = rushNeeds(start, nation).length > 0 ? { tax: 0, science: 100, luxury: 0 } : personality.rates
  let rates: Rates = fitRates(liked, most)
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
  // A nation that makes for a weapon works only toward what leads there, and leaves anything else it was at.
  const needs = rushNeeds(start, nation)
  if (needs.length > 0) {
    const now = scienceOf(start, nation).researching
    if (now !== null && needs.includes(now)) return start
    const next = openDiscoveries(start, nation)
      .filter((one) => needs.includes(one.key))
      .sort((a, b) => a.age - b.age)[0]
    if (next) return setResearch(start, nation, next.key)
  }
  if (scienceOf(start, nation).researching !== null) return start
  const open = openDiscoveries(start, nation)
  if (open.length === 0) return start
  const worth = (key: string): number => (bringsOf(key).length > 0 ? 1 : 0)
  const choice = [...open].sort((a, b) => a.age - b.age || worth(b.key) - worth(a.key))[0]
  return setResearch(start, nation, choice.key)
}

/** With this much money in hand a nation raises Settlers even when its tax would not pay for another unit. */
const SETTLERS_PURSE = 20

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
  /** Is the city under threat with too little in it to answer (picture.ts)? */
  threatened = false,
  /** How many Defenders the city wants now (guard.ts), and whether the field army may have one more. */
  guard = personality.garrison,
  fieldGuard = false,
): BuildOrder | null {
  const can = (order: BuildOrder): boolean => orderBar(game, nation, town.hex, order) === ''
  const book = playbookOf(game, nation)
  const armed = game.units.filter((unit) => unit.owner === nation && !isUnarmed(unit) && isLandUnit(unit)).length
  const cities = game.cities[nation]?.length ?? 0

  // A city with nobody in it gets a defender first, and so does one with no Defenders: whoever holds it meanwhile
  // (the soldiers that took it, as a rule) is wanted in the field.
  if ((book.mixed ? heldBy(game, nation, town.hex) : defendersIn(game, nation, town.hex)) === 0) {
    const defender = unitOrder(game, nation, town.hex, 'guard')
    if (defender) return defender
  }
  // So does a city under threat with too few to hold it, while there is room in it.
  if (threatened && heldBy(game, nation, town.hex) < STACK_LIMIT) {
    const defender = unitOrder(game, nation, town.hex, 'guard')
    if (defender) return defender
  }
  // Settlers, from a city that can spare the citizen.
  const settlers: BuildOrder = { kind: 'unit', soldier: Soldier.Settlers, weapon: null }
  // Settlers pay their way: a new city keeps units for nothing, and improved land feeds a bigger one.
  // So the nation raises them while it has the money in hand to keep them a while, whatever its tax brings.
  if (wantsSettlers && (keep > 0 || (game.treasury[nation] ?? 0) >= SETTLERS_PURSE) && town.citizens >= book.settlersFrom && can(settlers)) return settlers
  // A city kept in order only by entertainers gets what makes its people content.
  const output = outputOf(ground, game, town)
  if (output.mood.entertainers > 0 || output.mood.disorder) {
    const calming = BUILDINGS.find((one) => one.content > 0 && can({ kind: 'building', building: one.id }))
    if (calming) return { kind: 'building', building: calming.id }
  }
  // The Defenders it keeps in each city, while it can pay for them. A city that other soldiers hold orders
  // Defenders too: they relieve the others, who go back to the field.
  if (keep > 0 && (book.mixed ? heldBy(game, nation, town.hex) < personality.garrison : defendersIn(game, nation, town.hex) < guard)) {
    const guard = unitOrder(game, nation, town.hex, 'guard')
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
  const most = book.fieldBesides + (book.fieldPerCity + personality.garrison + (atWar ? book.fieldAtWar : 0)) * cities
  const building = personality.builds.find((one) => can({ kind: 'building', building: one }) && spare >= buildingDef(one).upkeep)
  // One in every so many is Rangers: faster than the rest, and far stronger attacking from high ground.
  const rangers = book.rangersEvery ?? RANGERS_EVERY
  const listed = personality.shopping[armed % personality.shopping.length]
  // Defenders are for cities: where the list has them, the field gets soldiers on foot.
  // Unless its field army may have one more of them.
  const wanted: Shopping =
    rangers > 0 && armed % rangers === rangers - 1 ? 'ranger' : fieldGuard ? 'guard' : listed === 'guard' && !book.mixed ? 'foot' : listed
  const unit = armed < most && spare >= 0 && keep > 0 ? unitOrder(game, nation, town.hex, wanted) : null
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
  const personality = personalityOf(start, nation)
  const book = playbookOf(start, nation)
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
  const hasSettlers = settlers >= 1 + Math.floor((game.cities[nation]?.length ?? 0) / book.settlersEvery) + (colonies.length > 0 ? 1 : 0)
  const source = townsOf(game, nation)
    .filter((town) => town.citizens >= book.settlersFrom)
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
    Math.floor(Math.max(0, (game.treasury[nation] ?? 0) - book.inHand) / book.savingsPerUpkeep)
  const navy = navyPlan(ground, game, nation, colonies)
  const air = airPlan(game, nation)
  const peace = peacePlan(ground, game, nation)
  // The units it could keep besides those it has: what its cities keep for nothing, what its tax would pay for at
  // its highest, and one for every so much money it has put by.
  const most = governmentOf(game, nation).mostRate
  const flatOut = budgetOf(ground, setRates(game, nation, fitRates({ tax: 100, science: 0, luxury: 0 }, most)), nation).net
  const owned = game.units.filter((unit) => unit.owner === nation).length
  let keep = Math.floor(flatOut / UNIT_UPKEEP) + Math.max(0, freeUnitsOf(game, nation) - owned) + Math.floor((game.treasury[nation] ?? 0) / book.savingsPerUnit)
  // The cities under threat that have too little in them to answer it (for a nation that reacts).
  const react = (book.memoryTurns ?? 0) > 0 ? (book.reactRatio ?? 0) : 0
  const threatened = new Set(
    react > 0
      ? alarmsOf(game, nation)
          .filter((alarm) => shortfallAt(game, nation, alarm, react) > 0)
          .map((alarm) => alarm.city)
      : [],
  )
  // The Defenders each city wants now, and the field army as it stands.
  const guard = guardPlan(ground, game, nation)
  const army = fieldArmy(game, nation)
  for (const town of townsOf(game, nation)) {
    const wantedHere = guard.get(town.hex) ?? personality.garrison
    const fieldGuard = fieldTakesGuard(game, nation, army)
    const order = orderFor(
      ground,
      game,
      nation,
      town,
      personality,
      wanted && town.hex === source?.hex,
      spare,
      keep,
      navy,
      air,
      peace,
      threatened.has(town.hex),
      wantedHere,
      fieldGuard,
    )
    // Defenders ordered by a city that has its own are for the field.
    if (fieldGuard && order?.kind === 'unit' && order.soldier === Soldier.Defender && defendersIn(game, nation, town.hex) >= wantedHere) {
      army.defenders++
      army.all++
    }
    if (order?.kind === 'building') spare -= buildingDef(order.building).upkeep
    if (order?.kind === 'unit') keep--
    if (order && !sameOrder(order, town.build)) game = setBuild(game, nation, town.hex, order) ?? game
    else if (!order && town.build !== null && town.build.kind !== 'building') game = { ...game, towns: game.towns.map((one) => (one.hex === town.hex ? { ...one, build: null } : one)) }
  }

  // With money over, buy the orders that are cheapest to finish: a defender for an empty city, or for one under
  // threat with too few in it, before anything else.
  const money = (): number => game.treasury[nation] ?? 0
  const urgent = (town: Town): boolean =>
    heldBy(game, nation, town.hex) === 0 || (threatened.has(town.hex) && town.build?.kind === 'unit' && heldBy(game, nation, town.hex) < STACK_LIMIT)
  const buyable = townsOf(game, nation)
    .map((town) => ({ town, price: buyPrice(game, nation, town), empty: urgent(town) }))
    .filter((one) => one.price !== null && one.town.shields > 0)
    .sort((a, b) => Number(b.empty) - Number(a.empty) || (a.price as number) - (b.price as number) || a.town.hex - b.town.hex)
  for (const one of buyable.slice(0, book.mostBought)) {
    if (money() < (one.price as number) + (one.empty ? 0 : book.reserve)) break
    game = buy(game, nation, one.town.hex) ?? game
  }

  game = runDrillAi(game, nation)

  // A newer weapon for a unit that stands in one of its cities, one a turn, while there is money for it.
  for (const unit of game.units) {
    if (unit.owner !== nation || unit.weapon === null) continue
    const now = numbersOf(unit)
    const want = now.attack >= now.defense ? 'attack' : 'defense'
    const better = isShip(unit)
      ? betterShip(game, nation, unit)
      : isAircraft(unit)
        ? betterAircraft(game, nation, unit)
        : weaponFor(game, nation, weaponDef(unit.weapon).kind, want)
    if (!better || better.id === unit.weapon) continue
    const old = weaponsOf(game, nation).find((weapon) => weapon.id === unit.weapon)
    if (isLandUnit(unit) && old && old[want] >= better[want]) continue
    if (rearmBar(game, unit.id, better.id) !== '' || money() < rearmPrice(game, nation, better.id) + book.reserve) continue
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
  // Settlers keep out of a fight: the enemy units it sees, and how near them is too near.
  const shy = playbookOf(game, nation).settlersShy ?? 0
  const foes = shy > 0 ? foesSeen(ground, game, nation) : []
  const danger = (hex: number): boolean => foes.some((foe) => gridDistance(ground.map, hex, foe.hex) <= shy)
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
    // With an enemy too near they make for the nearest city of their nation, and wait there for the fight to pass.
    if (shy > 0 && !isWater(ground, unit.hex) && danger(unit.hex)) {
      let home = -1
      for (const city of game.cities[nation] ?? []) {
        if (home < 0 || gridDistance(ground.map, unit.hex, city) < gridDistance(ground.map, unit.hex, home)) home = city
      }
      if (home >= 0 && unit.hex !== home) {
        const move = marchToward(ground, game, unit, home)
        if (move) game = move.game
      }
      continue
    }
    const found = siteNear(ground, game, nation, unit.hex)
    // A site with an enemy too near it waits: meanwhile they improve the land, and are not disbanded.
    const waits = found >= 0 && shy > 0 && danger(found)
    const site = waits ? -1 : found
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
    if (waits) continue
    // Nowhere to found a city and nothing to improve.
    if (!landToImprove(ground, game, nation) || nearestCity(ground, game, nation, unit.hex) > playbookOf(game, nation).siteReach * 2) {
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
    if (cost[hex] === Infinity || closed.has(hex) || !canFound(ground.map, ground.development, hex)) continue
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
