/**
 * The military bot's invasion: one nation, every city of it that the
 * nation knows struck in the same turn by a small force of its strongest
 * units (see table.ts for the three bots, military.ts for how the army,
 * the ships and the aircraft move, and PLAN.md, the night of 13 December
 * 2026).
 *
 * A table with `invade` at 1 makes war this way; at 0 it plays as before.
 *
 * - **The force.** Its strongest field units, `invadeUnits` of them at
 *   most. The rest of its army plays as it always did.
 * - **The nation.** Of the nations it has met and can get at, by land or
 *   with ships, the one worth most for what it would cost: the citizens of
 *   the cities it knows there against the units the nation has, as every
 *   ruler knows them (the Nations window). It must stand `invadeAt` in 100
 *   as strong as the nation. It chooses none before it can make the lance,
 *   or a weapon that attacks as well.
 * - **The deployment.** While the two are still at peace, the force is
 *   shared out among the cities it knows of the nation, and each unit goes
 *   and stands beside its city: a unit may stand beside the city of a
 *   nation at peace, though not walk in. Over the sea its ships carry the
 *   force across first. Its bombers move to its base nearest those cities.
 * - **The strike.** When enough of the cities have beside them the units
 *   they take (`invadeCover`), it declares war and strikes them all in
 *   that turn: the bombers attack what holds the cities, then the units
 *   beside each city attack and walk in. The turns after, the force goes
 *   on to the cities left, its bombers ahead of it.
 * - **The end.** The nation is gone: it looks for the next. No city taken
 *   for `invadeTurns` turns: it gives the plan up and rests.
 * - **The air plan** (`airPlan`; the user's, 13 December 2026: "bomb until
 *   there are practically no units, then send in tanks"). In a strike its
 *   bombers attack what holds every city of the nation they reach, every
 *   turn, before anything else moves and whether a unit of the force is
 *   near or not; the force walks into the cities as they empty. Its
 *   support planes (`planes`) fly before the bombers: in the peace they
 *   find the nation's cities, in the strike they stay in the air where
 *   they see most of them, for a bomber attacks only what its nation
 *   sees. A second plane carries units of the force to cities nobody
 *   holds (`airlift`). The strike waits for the bombers to be based
 *   within a flight of the cities (`airWait`), and at war already with the
 *   bombers so based it begins at once (`airNow`). See military.ts for
 *   the flying and fleet.ts for what is built.
 */

import { CITY_POWER } from '../../data/nations.ts'
import { Soldier } from '../../data/soldiers.ts'
import { weaponDef } from '../../data/weapons.ts'
import { canLandNear, ferryFor, seaPorts, seaReach } from '../ai/navy.ts'
import { buyPrice } from '../city/build.ts'
import { townsOf } from '../city/city.ts'
import { declareWar, powerOf, strengthBeside, warBar } from '../diplomacy/diplomacy.ts'
import { hasMet, holderOf, inPlay, ownsCity, refuelPrice, Relation, relationOf, townAt } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { seesHex, sightOf } from '../game/sight.ts'
import { gridDistance } from '../hex/grid.ts'
import { weaponsOf } from '../science/science.ts'
import { defenseOf } from '../units/battle.ts'
import { isWater } from '../units/movement.ts'
import { attacksLeft, carriesOf, countsAttacks, hovers, isAircraft, isFighter, isLandUnit, isShip, isUnarmed, numbersOf, unitWeapon } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'
import { isFlak, shoreKnown } from './fleet.ts'
import { forLand } from './government.ts'
import { knownCities, knownOf, landsKnown } from './knows.ts'
import { farAhead } from './share.ts'
import type { BotTable } from './table.ts'

export interface Invasion {
  /** The nation it means to take; -1 while it rests. */
  readonly target: number
  /**
   * 'bomb' (a table with `invadeOpen` and bombers): at war, its bombers attack what holds the nation's cities every turn while the
   * force waits aboard its ships or in its own cities; the ground goes in ('strike') when enough of the cities stand open.
   */
  readonly phase: 'deploy' | 'bomb' | 'strike' | 'rest'
  /** In the deployment: the force keeps to its ships and its own cities this turn. */
  readonly hold?: boolean
  /** In the deployment: it has seen that too few of the cities stand open, and means to open them by bombing. Once decided it stands, until the cities open or the plan ends. */
  readonly siege?: boolean
  /** It has seen a unit of the nation with a rifle, an armored car or better: no nation to set units down beside from a support plane. */
  readonly armed?: boolean
  /** Its own city the force sets out from: a port on open sea if it goes by ship. */
  readonly muster: number
  /** No city of the nation's that it knows stands on a land where it has a city: the force goes by ship. */
  readonly bySea: boolean
  /** The units of the force. */
  readonly need: number
  /** The turn this phase began. */
  readonly since: number
  /** In the strike: the last turn the nation lost a city, and the cities it held then. */
  readonly gainAt: number
  readonly cities: number
  /** The cities that were its own when the strike began: what it has now besides, it took in the strike. */
  readonly home?: readonly number[]
  /**
   * What it remembers of the nation's cities it has seen into: for each, the units of its force the city took when it last
   * saw it (1: nobody held it; -1: the force was no match for it), the turn it saw that, and the units that held it.
   */
  readonly memo?: Readonly<Record<number, readonly [number, number, number]>>
}

/** A deployment that has not struck after this many turns is given up, by land and over the sea; and so long it rests after a plan it gave up. */
const DEPLOY_TURNS = 25
/** A strike that has taken no city for this many turns has nothing left to walk into: it deploys again, in a new peace if the nation will have one. */
const STALL_TURNS = 4
const DEPLOY_TURNS_SEA = 70
/** What it saw in a city it could not take, it goes by for this many turns; then a unit goes and looks again. */
const MEMO_TURNS = 10
/** Its bombers are reckoned to spend this many attacks on each unit that holds a city. */
const AIR_SPEND = 1.5
const REST_TURNS = 15
/** At war with the nation it means to invade, it tries this many turns for a peace to deploy in. */
const PEACE_WAIT = 20
/** With the air plan and a bomber, a strike goes this many turns without a city taken before it makes peace again. */
const AIR_STALL = 4
/** The bombing of a nation whose cities do not open is given up after this many turns; the plan rests and is made anew. */
const BOMB_TURNS = 40
/** Over the sea its force stays aboard this many turns for its support plane to look into the cities; then it lands as it always did. */
const LOOK_TURNS = 10
/** It judges how many of a nation's cities stand open once it has seen into this many in 100 of them. */
const OPEN_SEEN = 40
/** A unit of the force this near a city of the nation, in the open, is exposed when the war begins. */
const EXPOSED_NEAR = 3
/** The weapons of a nation that is no weak one: riflemen, armored cars and what came after. */
const ARMED_WITH: readonly string[] = ['rifle', 'machine-gun', 'assault-rifle', 'armored-car', 'tank', 'modern-tank']
/** A bomber based this near a city flies to it, attacks and can be back the next turn; nearer, the same turn. */
export const AIR_BASED = 6
/** It invades with no fewer units than this. */
const LEAST_FORCE = 4
/** Over the sea it goes only with a ship that carries this many. */
const LEAST_CARRIES = 3
/** A nation over the sea is worth this much of one it can march to. */
const SEA_WORTH = 0.7
/** The lance attacks at 12: with a weapon for the field that attacks as well, an invasion can be thought of. */
const LANCE_ATTACK = 12
/** With this share of the force beside cities and one city covered, it strikes whatever else is short, in percent. */
const IN_PLACE = 80
/** A city it cannot see into is taken to hold this many units, beaten at this chance. */
const BLIND_HOLDERS = 2
const BLIND_CHANCE = 0.5
/** The units beside a city must be good for this many times what holds it. */
const MARGIN = 1.2
/** It reckons a city's needs by this many of the force's strongest units. */
const SAMPLE = 6

export function invasionOf(game: GameState, nation: number): Invasion | null {
  return game.invasions?.[nation] ?? null
}

export function withInvasion(game: GameState, nation: number, invasion: Invasion | null): GameState {
  if (invasion === null && !game.invasions?.[nation]) return game
  return { ...game, invasions: game.nations.map((_, other) => (other === nation ? invasion : (game.invasions?.[other] ?? null))) }
}

/** Does this table make war by invasion? */
export function invades(table: BotTable): boolean {
  return (table.military.invade ?? 0) >= 0.5
}

/** The nation it is at war with and means to make peace with, to deploy beside its cities in the peace; or -1. */
export function peaceFor(game: GameState, nation: number, table: BotTable): number {
  const plan = invasionOf(game, nation)
  return plan && plan.phase === 'deploy' && (table.military.makePeace ?? 1) >= 0.5 && game.turn - plan.since < (table.military.peaceWait ?? PEACE_WAIT) ? plan.target : -1
}

/** The nation it is striking now, or -1. */
export function strikeTarget(game: GameState, nation: number): number {
  const plan = invasionOf(game, nation)
  return plan && (plan.phase === 'strike' || plan.phase === 'bomb') ? plan.target : -1
}

/** Is this one of the units that march and take cities: armed, on land, no Defender or Militia, no gun for aircraft? */
export function isFieldUnit(unit: Unit): boolean {
  return !isUnarmed(unit) && isLandUnit(unit) && unit.soldier !== Soldier.Defender && unit.soldier !== Soldier.Militia && !isFlak(unit)
}

/** The nation's field units. */
export function fieldOf(game: GameState, nation: number): Unit[] {
  return game.units.filter((unit) => unit.owner === nation && isFieldUnit(unit))
}

/**
 * The force of its invasion: its strongest field units, the fastest of
 * equals first, `invadeUnits` at most. With `invadeGrade` over 0, only
 * units that attack as well as the lance, and no worse than that many in
 * 100 of the best weapon for the field it can make.
 */
export function forceOf(game: GameState, nation: number, table: BotTable, can?: (unit: Unit) => boolean): Unit[] {
  const most = Math.max(0, Math.round(table.military.invadeUnits ?? 20))
  let best = 0
  for (const weapon of weaponsOf(game, nation)) if (forLand(weapon)) best = Math.max(best, weapon.attack)
  const grade = table.military.invadeGrade ?? 0
  const least = grade > 0 ? Math.max(LANCE_ATTACK, (best * grade) / 100) : 0
  return fieldOf(game, nation)
    .filter((unit) => (unitWeapon(unit)?.attack ?? 0) >= least && (can === undefined || can(unit)))
    .sort((a, b) => numbersOf(b).attack - numbersOf(a).attack || numbersOf(b).movement - numbersOf(a).movement || a.id - b.id)
    .slice(0, most)
}

/**
 * The force of the plan it has on. For a table with `invadeLand` and a plan
 * that goes by land, the strongest of the field units that stand on a land
 * where it knows a city of the nation: a unit on another land cannot walk
 * to any of them, and would only keep one that can out of the force.
 * Otherwise `forceOf` as it is.
 */
export function forceFor(ground: Ground, game: GameState, nation: number, table: BotTable): Unit[] {
  const plan = invasionOf(game, nation)
  if ((table.military.invadeLand ?? 0) < 0.5 || !plan || plan.phase === 'rest' || plan.bySea || plan.target < 0) return forceOf(game, nation, table)
  const lands = landsKnown(ground, knownOf(ground, game, nation))
  const theirs = new Set<number>()
  for (const hex of knownCities(ground, knownOf(ground, game, nation))) if (holderOf(game, hex) === plan.target) theirs.add(lands[hex])
  if (theirs.size === 0) return forceOf(game, nation, table)
  return forceOf(game, nation, table, (unit) => !isWater(ground, unit.hex) && theirs.has(lands[unit.hex]))
}

/** The cities of a nation that another knows of. */
export function citiesKnown(ground: Ground, game: GameState, nation: number, other: number): number[] {
  return knownCities(ground, knownOf(ground, game, nation)).filter((hex) => holderOf(game, hex) === other)
}

/**
 * The armed units of another nation, reckoned from its strength as every
 * ruler knows it (the Nations window): in units as strong as the nation's
 * own are on average.
 */
export function unitsBeside(game: GameState, nation: number, other: number): number {
  let mine = 0
  let power = 0
  for (const unit of game.units) {
    if (unit.owner !== nation || isUnarmed(unit)) continue
    const numbers = numbersOf(unit)
    mine++
    power += numbers.attack + numbers.defense
  }
  if (mine === 0 || power <= 0) return Infinity
  const theirs = Math.max(0, powerOf(game, other) - CITY_POWER * (game.cities[other] ?? []).length)
  return theirs / (power / mine)
}

/** How a nation would get at another: the cities it knows there, whether the force must go by ship, and the city of its own to set out from. Null if it cannot get at it. */
export function wayTo(ground: Ground, game: GameState, nation: number, other: number, force: readonly Unit[] = [], ashore = 0): { cities: number[]; bySea: boolean; muster: number } | null {
  const mine = game.cities[nation] ?? []
  const theirs = citiesKnown(ground, game, nation, other)
  if (mine.length === 0 || theirs.length === 0) return null
  const lands = landsKnown(ground, knownOf(ground, game, nation))
  const myLands = new Set(mine.map((hex) => lands[hex]))
  const nearest = (from: readonly number[], to: readonly number[]): number => {
    let best = -1
    let least = Infinity
    for (const hex of from) {
      for (const city of to) {
        const far = gridDistance(ground.map, hex, city)
        if (far < least || (far === least && hex < best)) {
          least = far
          best = hex
        }
      }
    }
    return best
  }
  const byLand = theirs.filter((hex) => myLands.has(lands[hex]))
  const marching = (): { cities: number[]; bySea: boolean; muster: number } | null => {
    if (byLand.length === 0) return null
    const shared = new Set(byLand.map((hex) => lands[hex]))
    const muster = nearest(mine.filter((hex) => shared.has(lands[hex])), byLand)
    return muster < 0 ? null : { cities: theirs, bySea: false, muster }
  }
  // A city it holds over there is a foothold and no way for an army that stands at home (`invadeAshore`).
  const there = new Set(theirs.map((hex) => lands[hex]))
  const over = ashore > 0 && force.length > 0 && force.filter((unit) => !isWater(ground, unit.hex) && there.has(lands[unit.hex])).length * 100 < force.length * ashore
  if (byLand.length > 0 && !over) return marching()
  const reach = seaReach(ground, game, nation)
  if (reach === null || (ferryFor(game, nation)?.carries ?? 0) < LEAST_CARRIES) return marching()
  const shores = theirs.filter((hex) => canLandNear(ground, reach, hex) && shoreKnown(ground, game, nation, hex))
  if (shores.length === 0) return marching()
  const muster = nearest(seaPorts(ground, game, nation), shores)
  return muster < 0 ? marching() : { cities: theirs, bySea: true, muster }
}

/** Can the nation make a weapon for the field that attacks as well as the lance? Before that it invades nobody. */
function armedFor(game: GameState, nation: number, table: BotTable): boolean {
  const least = table.military.invadeFrom ?? LANCE_ATTACK
  return weaponsOf(game, nation).some((weapon) => forLand(weapon) && weapon.attack >= least)
}

/** Is this one of the ships that carry its army: one that carries land units, and no aircraft carrier? */
function carriesArmy(unit: Unit): boolean {
  return isShip(unit) && carriesOf(unit) > 0 && unitWeapon(unit)?.key !== 'aircraft-carrier'
}

/** The ships that carry its army. */
export function ferriesOf(game: GameState, nation: number): number {
  return game.units.filter((unit) => unit.owner === nation && carriesArmy(unit)).length
}

/** The ferries an invasion over the sea asks for: enough to carry the force in one load, and no more than `lift`. */
export function liftAsked(table: BotTable, need: number, carries: number): number {
  return Math.max(1, Math.min(Math.round(table.military.lift ?? 4), Math.ceil(need / Math.max(1, carries))))
}

/** The armed land units that hold a city against a nation, as far as it sees: `BLIND_HOLDERS` for a city it cannot see into. */
export function holdersAt(ground: Ground, game: GameState, nation: number, city: number): number {
  if (!seesHex(ground, sightOf(ground, game, nation), city)) return BLIND_HOLDERS
  return game.units.filter((unit) => unit.hex === city && unit.owner !== nation && isLandUnit(unit) && !isUnarmed(unit)).length
}

/**
 * The units a unit beats in a city in the turn of the strike, on average:
 * it attacks while it wins, as often as it has Movement and attacks for.
 * Nothing if its chance is under the one the plan asks (`invadeOdds`, or
 * `bar` if that is given), in percent.
 */
export function killsAt(ground: Ground, game: GameState, table: BotTable, unit: Unit, city: number, bar?: number): number {
  const seen = seesHex(ground, sightOf(ground, game, unit.owner), city)
  const chance = seen ? (defenseOf(ground, game, unit, city)?.chance ?? 1) : BLIND_CHANCE
  if (chance * 100 < (bar ?? Math.min(table.military.invadeOdds ?? 40, table.military.attackAt))) return 0
  const goes = Math.max(1, Math.min(Math.floor(numbersOf(unit).movement), countsAttacks(unit) ? attacksLeft(unit) : Infinity))
  let sum = 0
  let all = 1
  for (let go = 0; go < goes; go++) {
    all *= chance
    sum += all
  }
  return sum
}

/**
 * The units of the force a city takes in the turn it is struck: enough to
 * beat what holds it, with something over, and one to walk in. Infinity
 * for a city the force is no match for. `force` is the units of the force.
 */
export function cityNeed(ground: Ground, game: GameState, nation: number, table: BotTable, city: number, force: readonly Unit[]): number {
  const holders = holdersAt(ground, game, nation, city)
  if (holders === 0) return 1
  const sample = [...force].sort((a, b) => numbersOf(b).attack - numbersOf(a).attack || a.id - b.id).slice(0, SAMPLE)
  let kills = 0
  for (const unit of sample) kills += killsAt(ground, game, table, unit, city)
  if (sample.length === 0 || kills / sample.length < 0.05) return Infinity
  return Math.ceil((MARGIN * holders) / (kills / sample.length)) + 1
}

/**
 * The money a table that invades keeps for fuel (`fuelFirst`): what it costs to refuel its units that wait with no attacks left,
 * its bombers at 1, all its aircraft at 2, its vehicles too at 3. Its cities buy nothing that would take from this: an
 * aircraft is refuelled at the start of a turn with the money that is there then, and one that waits for fuel attacks nothing.
 */
export function fuelDue(game: GameState, nation: number, table: BotTable): number {
  const first = Math.round(table.military.fuelFirst ?? 1)
  if (!invades(table) || first < 1) return 0
  let due = airChest(game, nation, table)
  for (const unit of game.units) {
    if (unit.owner !== nation || !countsAttacks(unit) || attacksLeft(unit) > 0) continue
    if (isAircraft(unit) ? first >= 2 || isBomber(unit) : first >= 3) due += refuelPrice(unit)
  }
  return due
}

/**
 * The fuel money a table with the air plan puts by while it has a plan on (`airChest`): what it costs to refuel all its bombers
 * that many times. A strike from the air is paid in money, attack by attack: with none put by, the bombers fly on the first turn
 * and wait for fuel on the rest. 0 for a table without the number, with no plan on, or with no bomber.
 */
export function airChest(game: GameState, nation: number, table: BotTable): number {
  const times = table.military.airChest ?? 0
  const plan = invasionOf(game, nation)
  if ((table.military.airPlan ?? 0) < 0.5 || !plan || plan.phase === 'rest') return 0
  // With a plan on, the price of the carrier it has in work is put by too (`carrierFirst`; the user's: "if they have a clear
  // attack that they should make, they need to purchase the carrier"): its cities buy nothing else out of it, and tax goes up for it.
  let carrier = 0
  if ((table.military.carrierFirst ?? 0) >= 0.5) {
    for (const town of townsOf(game, nation)) {
      if (town.build?.kind === 'unit' && town.build.weapon !== null && weaponDef(town.build.weapon).key === 'aircraft-carrier') carrier = Math.max(carrier, buyPrice(game, nation, town) ?? 0)
    }
  }
  if (times <= 0) return carrier
  let once = 0
  for (const unit of game.units) if (unit.owner === nation && isBomber(unit)) once += refuelPrice(unit)
  return Math.round(once * times) + carrier
}

/**
 * How many of the nation's cities stand open, as far as the plan has seen: nobody held them when it last looked; how many it has
 * seen into and still remembers; and all the cities the nation has (the Nations window). It judges by the ones it has seen, once
 * those are `OPEN_SEEN` in 100 of all: until then it does not know, and finds out (its force walks up in a peace, as it always
 * did, or its support plane looks).
 */
export function openCities(ground: Ground, game: GameState, nation: number): { readonly open: number; readonly seen: number; readonly all: number } {
  const plan = invasionOf(game, nation)
  if (!plan || plan.target < 0) return { open: 0, seen: 0, all: 0 }
  const known = citiesKnown(ground, game, nation, plan.target)
  let open = 0
  let seen = 0
  for (const hex of known) {
    const was = plan.memo?.[hex]
    if (!was) continue
    seen++
    if (was[2] === 0) open++
  }
  return { open, seen, all: Math.max(known.length, (game.cities[plan.target] ?? []).length) }
}

/** Does a table wait with the ground until enough of the nation's cities stand open (`invadeOpen`), as things are? With a bomber, or always if it says so. */
export function waitsOpen(game: GameState, nation: number, table: BotTable): boolean {
  const numbers = table.military
  if ((numbers.invadeOpen ?? 0) <= 0) return false
  if ((numbers.invadeOpenAlways ?? 0) >= 0.5) return true
  return (numbers.airPlan ?? 0) >= 0.5 && game.units.some((unit) => unit.owner === nation && isBomber(unit))
}

/** Is this one of a nation's bombers: an aircraft that attacks, and no fighter? */
export function isBomber(unit: Unit): boolean {
  return isAircraft(unit) && !isFighter(unit) && !hovers(unit) && numbersOf(unit).attack > 0
}

/**
 * The cities of the nation it invades that its bombers can open in a turn:
 * held by `airClears` units at most, as far as it sees or remembers, and
 * within a flight of a bomber that has attacks left. The fewest held come
 * first, and no more cities than its bombers have attacks for, at
 * `AIR_SPEND` attacks to a unit. A unit of its force that stands beside
 * such a city walks in when the bombers have been.
 */
export function lightCities(ground: Ground, game: GameState, nation: number, table: BotTable): Set<number> {
  const light = new Set<number>()
  const plan = invasionOf(game, nation)
  const most = Math.round(table.military.airClears ?? 2)
  if (!plan || plan.phase === 'rest' || most <= 0) return light
  const ready = game.units.filter((unit) => unit.owner === nation && isBomber(unit) && (!countsAttacks(unit) || attacksLeft(unit) > 0))
  if (ready.length === 0) return light
  let attacks = 0
  for (const unit of ready) attacks += countsAttacks(unit) ? attacksLeft(unit) : 1
  const sight = sightOf(ground, game, nation)
  const fits: { hex: number; holders: number }[] = []
  for (const hex of citiesKnown(ground, game, nation, plan.target)) {
    const holders = seesHex(ground, sight, hex) ? holdersAt(ground, game, nation, hex) : (plan.memo?.[hex]?.[2] ?? -1)
    if (holders < 1 || holders > most) continue
    if (!ready.some((unit) => gridDistance(ground.map, unit.hex, hex) <= numbersOf(unit).movement - 1)) continue
    fits.push({ hex, holders })
  }
  fits.sort((a, b) => a.holders - b.holders || a.hex - b.hex)
  for (const city of fits) {
    const spend = Math.ceil(city.holders * AIR_SPEND)
    if (spend > attacks) break
    attacks -= spend
    light.add(city.hex)
  }
  return light
}

/**
 * How far the force is in place: of what holds the cities it knows of the
 * nation, each city counted as one more, the part in cities that the units
 * beside them are good for (`covered` of `all`); and how many cities that
 * is.
 */
export function coverOf(ground: Ground, game: GameState, nation: number, table: BotTable, cities: readonly number[], force: readonly Unit[]): { covered: number; all: number; cities: number; inPlace: number } {
  let covered = 0
  let all = 0
  let count = 0
  const placed = new Set<number>()
  const light = lightCities(ground, game, nation, table)
  for (const city of cities) {
    const holders = holdersAt(ground, game, nation, city)
    all += holders + 1
    const beside = force.filter((unit) => gridDistance(ground.map, unit.hex, city) === 1 && !isWater(ground, unit.hex))
    for (const unit of beside) placed.add(unit.id)
    // A city its bombers can open is covered by one unit beside it: the bombers go first.
    if (light.has(city) && beside.length >= 1) {
      covered += holders + 1
      count++
      continue
    }
    if (beside.length < (holders > 0 ? 2 : 1)) continue
    let kills = 0
    for (const unit of beside) kills += killsAt(ground, game, table, unit, city)
    if (kills < MARGIN * holders) continue
    covered += holders + 1
    count++
  }
  return { covered, all, cities: count, inPlace: placed.size }
}

/**
 * Where its bombers are for a plan against these cities: 'none' with no bomber or no air plan; 'ready' with half of them or
 * more at a base (a city of its own or a carrier) within a flight of one of the cities; 'coming' otherwise.
 */
export function airStaged(ground: Ground, game: GameState, nation: number, table: BotTable, cities: readonly number[]): 'none' | 'ready' | 'coming' {
  if ((table.military.airPlan ?? 0) < 0.5) return 'none'
  const bombers = game.units.filter((unit) => unit.owner === nation && isBomber(unit))
  if (bombers.length === 0 || cities.length === 0) return 'none'
  const based = bombers.filter((unit) => unit.aloft === undefined && cities.some((city) => gridDistance(ground.map, unit.hex, city) <= AIR_BASED)).length
  return based * 2 >= bombers.length ? 'ready' : 'coming'
}

/** Choose a nation to invade, or null. */
function choose(ground: Ground, game: GameState, nation: number, table: BotTable, force: readonly Unit[]): Invasion | null {
  if (force.length < LEAST_FORCE || !armedFor(game, nation, table)) return null
  const numbers = table.military
  let best: Invasion | null = null
  let most = 0
  // While a nation is far ahead (`teamAt`) it invades that one or nobody.
  const ahead = farAhead(game, nation, table)
  for (let other = 0; other < game.nations.length; other++) {
    if (other === nation || !inPlay(game, other) || !hasMet(game, nation, other)) continue
    if (ahead >= 0 && other !== ahead) continue
    const war = relationOf(game, nation, other) === Relation.War
    // A peace its government holds it to cannot be broken yet: it looks elsewhere.
    if (!war && warBar(game, nation, other) !== '') continue
    const strength = strengthBeside(game, nation, other)
    if (strength < (numbers.invadeAt ?? 100)) continue
    const way = wayTo(ground, game, nation, other, force, numbers.invadeAshore)
    if (!way) continue
    let citizens = 0
    for (const hex of way.cities) citizens += 3 + (townAt(game, hex)?.citizens ?? 1)
    const far = Math.min(...way.cities.map((hex) => gridDistance(ground.map, way.muster, hex)))
    const cost = (game.cities[other] ?? []).length + unitsBeside(game, nation, other)
    const score = ((citizens * Math.min(3, strength / 100)) / (cost * (1 + far / 20))) * (way.bySea ? SEA_WORTH : 1) * (war ? 1.5 : 1)
    if (score > most) {
      most = score
      best = { target: other, phase: war && (numbers.makePeace ?? 1) < 0.5 ? 'strike' : 'deploy', muster: way.muster, bySea: way.bySea, need: force.length, since: game.turn, gainAt: game.turn, cities: (game.cities[other] ?? []).length }
    }
  }
  return best
}

/**
 * The invasion of a nation as it stands this turn: chosen, kept, set going
 * or given up. It declares the war itself when the force is in place. Run
 * at the start of the nation's turn, before its orders and its moves.
 */
export function runInvasion(ground: Ground, start: GameState, nation: number, table: BotTable): GameState {
  if (!invades(table)) return start
  let game = start
  const force = forceFor(ground, game, nation, table)
  let plan = invasionOf(game, nation)
  const numbers = table.military

  if (plan && plan.phase === 'rest') {
    if (game.turn - plan.since < (numbers.invadeRest ?? REST_TURNS)) return game
    plan = null
  }
  // The nation is gone, or it knows no city of it any more, or the city it set out from is lost: the plan is over.
  if (plan && (!inPlay(game, plan.target) || !ownsCity(game, nation, plan.muster) || citiesKnown(ground, game, nation, plan.target).length === 0)) plan = null
  // Another nation has come to be far ahead (`teamAt`): the plan against this one is dropped.
  if (plan) {
    const ahead = farAhead(game, nation, table)
    if (ahead >= 0 && plan.target !== ahead) plan = null
  }
  if (!plan) return withInvasion(game, nation, choose(ground, game, nation, table, force))

  const way = wayTo(ground, game, nation, plan.target, force, numbers.invadeAshore)
  const rest: Invasion = { ...plan, target: -1, phase: 'rest', since: game.turn }
  if (!way) return withInvasion(game, nation, rest)
  plan = { ...plan, need: force.length, bySea: way.bySea, muster: way.bySea === plan.bySea ? plan.muster : way.muster }
  // What it sees in the nation's cities now, it remembers: a unit that has looked into a city need not go back to look again.
  const sight = sightOf(ground, game, nation)
  const memo: Record<number, readonly [number, number, number]> = {}
  for (const hex of way.cities) {
    if (seesHex(ground, sight, hex)) {
      const takes = cityNeed(ground, game, nation, table, hex, force)
      memo[hex] = [takes === Infinity ? -1 : takes, game.turn, holdersAt(ground, game, nation, hex)]
    } else {
      const was = plan.memo?.[hex]
      if (was && (was[0] === 1 || game.turn - was[1] < MEMO_TURNS)) memo[hex] = was
    }
  }
  plan = { ...plan, memo }
  // A unit of the nation it sees with a rifle, an armored car or better: it remembers the nation is no weak one.
  if (!plan.armed) {
    const target = plan.target
    if (game.units.some((unit) => unit.owner === target && isLandUnit(unit) && ARMED_WITH.includes(unitWeapon(unit)?.key ?? '') && seesHex(ground, sight, unit.hex))) plan = { ...plan, armed: true }
  }
  const atWar = relationOf(game, nation, plan.target) === Relation.War
  game = withInvasion(game, nation, plan)
  // The cities that stand open (`invadeOpen`, in 100 of all the nation has; the user's, 13 December 2026: "The ground strike should
  // mostly wait until the enemy doesn't have a ton of units in their cities... it's about 70% of their cities being completely open").
  const stood = openCities(ground, game, nation)
  const openAt = numbers.invadeOpen ?? 0
  /** It has seen into enough of the cities to say. */
  const judged = stood.seen > 0 && stood.seen * 100 >= stood.all * OPEN_SEEN
  const openEnough = openAt <= 0 || (judged && stood.open * 100 >= stood.seen * openAt)
  /** It has seen enough, and too few stand open. */
  const heldFast = openAt > 0 && judged && stood.open * 100 < stood.seen * openAt
  const hasAir = (numbers.airPlan ?? 0) >= 0.5 && game.units.some((unit) => unit.owner === nation && isBomber(unit))
  const bombs = (numbers.invadeOpen ?? 0) > 0 && hasAir

  if (plan.phase === 'bomb') {
    const left = (game.cities[plan.target] ?? []).length
    if (left < plan.cities) plan = { ...plan, gainAt: game.turn, cities: left }
    else if (left > plan.cities) plan = { ...plan, cities: left }
    // Peace made over its head: it deploys in it.
    if (!atWar) return withInvasion(game, nation, { ...plan, phase: 'deploy', since: game.turn })
    // Enough of the cities stand open: the ground goes in, from its ships and its cities. And so it does when it no longer knows
    // (what it saw in the held cities is `MEMO_TURNS` old, and nothing of its own has looked since): it bombs on only while it
    // has seen that the cities are held.
    if (openEnough || !heldFast) return withInvasion(game, nation, { ...plan, phase: 'strike', hold: false, since: game.turn, gainAt: game.turn, cities: left, home: plan.home ?? [...(game.cities[nation] ?? [])] })
    // No bomber left, or the cities do not open: the plan is given up, and made anew after a rest.
    if (!hasAir || game.turn - plan.since > BOMB_TURNS) return withInvasion(game, nation, rest)
    return withInvasion(game, nation, plan)
  }

  if (plan.phase === 'deploy' && bombs) {
    // With bombers, and too few of the cities open: the force keeps to its ships and its own cities (military.ts), and the
    // bombing begins: at once if the two are at war; out of a peace when its bombers are based in reach of the cities and no
    // unit of the force stands in the open near them. ("At war they should wait on carriers and ships, at peace they should wait
    // next to the cities... The units should never sit exposed in the open.")
    // Until it has seen into enough of them it does not know. By land its force walks up in the peace, as it always did, and
    // sees. Over the sea, with a support plane, the force stays aboard while the plane looks: what has landed cannot come back.
    const looks = !judged && plan.bySea && !plan.siege && game.turn - plan.since < LOOK_TURNS && game.units.some((unit) => unit.owner === nation && (unitWeapon(unit)?.seats ?? 0) > 0)
    // The bombing is decided once: at war with the nation and too few cities open; or (below) in a peace, when the force stands
    // by the cities ready to strike and sees too few open. It is undone only if the cities are seen to open by themselves.
    let siege = plan.siege ?? false
    if (heldFast && atWar) siege = true
    if (siege && judged && openEnough && !atWar) siege = false
    const hold = siege || looks
    if (hold !== (plan.hold ?? false) || siege !== (plan.siege ?? false)) plan = { ...plan, hold, siege }
    if (hold) {
      const begun: Invasion = { ...plan, phase: 'bomb', hold: false, siege: false, since: game.turn, gainAt: game.turn, cities: (game.cities[plan.target] ?? []).length, home: plan.home ?? [...(game.cities[nation] ?? [])] }
      if (siege && atWar) return withInvasion(game, nation, begun)
      if (siege && !atWar && airStaged(ground, game, nation, table, way.cities) === 'ready' && !exposed(ground, game, nation, force, way.cities)) {
        const war = declareWar(game, nation, plan.target)
        if (war) return withInvasion(war, nation, begun)
      }
      if (game.turn - plan.since >= DEPLOY_TURNS_SEA) return withInvasion(game, nation, rest)
      return withInvasion(game, nation, plan)
    }
  } else if (plan.hold || plan.siege) plan = { ...plan, hold: false, siege: false }

  if (plan.phase === 'deploy') {
    // At war with the nation: it makes peace first, if the nation will have it (`peaceFor`), and deploys in the peace. With no peace
    // after a while, or for a table that makes none, the strike is on as it stands.
    // With the air plan and its bombers based in reach (`airNow`) it asks for no peace: the bombing begins, and the force goes in as the cities empty.
    const air = airStaged(ground, game, nation, table, way.cities)
    let strike = atWar && ((numbers.makePeace ?? 1) < 0.5 || game.turn - plan.since >= (numbers.peaceWait ?? PEACE_WAIT) || ((numbers.airNow ?? 0) >= 0.5 && air === 'ready'))
    if (atWar && !strike) return withInvasion(game, nation, plan)
    // A strike that is not launched because enough cities are covered (the time is up, most of the force is in place, or no
    // peace was to be had) still asks this share of all the nation's cities covered (`invadeLeast`): a first turn that takes
    // little leaves the nation whole and at war with it. Without the number, one city.
    const least = numbers.invadeLeast ?? 0
    const everyCity = Math.max(way.cities.length, (game.cities[plan.target] ?? []).length)
    const enough = (covered: number): boolean => (least > 0 ? covered * 100 >= everyCity * least : covered >= 1)
    if (strike && least > 0 && !enough(coverOf(ground, game, nation, table, way.cities, force).cities)) return withInvasion(game, nation, rest)
    if (!strike) {
      // It strikes when the units beside the cities are good for enough of what holds them all: what is left could take little back.
      const cover = coverOf(ground, game, nation, table, way.cities, force)
      const late = game.turn - plan.since >= (plan.bySea ? DEPLOY_TURNS_SEA : (numbers.invadeWait ?? DEPLOY_TURNS))
      const hold = numbers.invadeHold ?? 0
      // Of all the cities the nation has, as the Nations window says: so it finds the ones it does not know yet before it strikes.
      const asked = Math.max(1, Math.ceil((Math.max(way.cities.length, (game.cities[plan.target] ?? []).length) * (numbers.invadeCover ?? 60)) / 100))
      // Enough of the cities covered; or one, with most of the force in place or the time up. And, if its table asks it
      // (`invadeHold`), the units beside the cities good for that much of all that holds them: what is left could take little back.
      // The units that could be beside a city by now: those on a land where the nation has a city it knows, less the ones that explore.
      const lands = landsKnown(ground, knownOf(ground, game, nation))
      const theirs = new Set(way.cities.map((hex) => lands[hex]))
      const scouts = way.cities.length < (game.cities[plan.target] ?? []).length ? Math.max(0, Math.round(numbers.invadeScouts ?? 2)) : 0
      const able = Math.max(1, force.filter((unit) => !isWater(ground, unit.hex) && theirs.has(lands[unit.hex])).length - scouts)
      // With most of the force in place it waits no longer, if it knows enough of the nation's cities (`invadeKnow` in 100): the cities it does not know are not taken in the turn of the strike.
      const all = Math.max(way.cities.length, (game.cities[plan.target] ?? []).length)
      const knows = way.cities.length * 100 >= all * (numbers.invadeKnow ?? 75)
      strike = cover.cities >= asked || (enough(cover.cities) && hold <= 0 && (late || (knows && cover.inPlace * 100 >= able * IN_PLACE)))
      if (hold > 0 && cover.covered * 100 < cover.all * hold) strike = false
      // Its bombers are still on the way to a base in reach (`airWait`): the strike waits for them while there is time.
      if (strike && !late && (numbers.airWait ?? 0) >= 0.5 && air === 'coming') strike = false
      // Too few of the cities open, for a table that waits for that with no bomber too (`invadeOpenAlways`): no strike yet.
      if (strike && heldFast && waitsOpen(game, nation, table)) {
        strike = false
        // With bombers: the force is in place and sees too few cities open. It goes back to its ships and its own cities, and the
        // bombing begins when it is out of the open.
        if (bombs) return withInvasion(game, nation, { ...plan, hold: true, siege: true })
      }
      if (!strike && late) return withInvasion(game, nation, rest)
      if (strike) {
        const war = declareWar(game, nation, plan.target)
        if (!war) return withInvasion(game, nation, plan)
        game = war
      }
    }
    if (strike) plan = { ...plan, phase: 'strike', since: game.turn, gainAt: game.turn, cities: (game.cities[plan.target] ?? []).length, home: plan.home ?? [...(game.cities[nation] ?? [])] }
    return withInvasion(game, nation, plan)
  }

  // The strike.
  const left = (game.cities[plan.target] ?? []).length
  if (left < plan.cities) plan = { ...plan, gainAt: game.turn, cities: left }
  else if (left > plan.cities) plan = { ...plan, cities: left }
  // Peace made over its head: it deploys in it.
  if (!atWar) return withInvasion(game, nation, { ...plan, phase: 'deploy', since: game.turn })
  // No city taken for a few turns: what is left it is no match for. With a table that makes peace to deploy in, it does that again.
  // With the air plan and a bomber, no sooner than `AIR_STALL` turns: the bombing takes turns to empty the cities, and a peace ends it.
  const bombing = (numbers.airPlan ?? 0) >= 0.5 && game.units.some((unit) => unit.owner === nation && isBomber(unit))
  const stall = Math.max(bombing ? AIR_STALL : 1, Math.round(numbers.invadeStall ?? STALL_TURNS))
  if ((numbers.makePeace ?? 1) >= 0.5 && game.turn - plan.gainAt >= stall && game.turn - plan.since >= stall) {
    return withInvasion(game, nation, { ...plan, phase: 'deploy', since: game.turn })
  }
  // No city taken for too long: it gives the plan up and rests.
  if (game.turn - plan.gainAt > (numbers.invadeTurns ?? 25)) return withInvasion(game, nation, rest)
  return withInvasion(game, nation, plan)
}

/** Does a unit of the force stand in the open near a city of the nation: on land, in no city of its own, within `EXPOSED_NEAR`? */
function exposed(ground: Ground, game: GameState, nation: number, force: readonly Unit[], cities: readonly number[]): boolean {
  return force.some((unit) => !isWater(ground, unit.hex) && !ownsCity(game, nation, unit.hex) && cities.some((city) => gridDistance(ground.map, unit.hex, city) <= EXPOSED_NEAR))
}

/**
 * The cities of the nation it invades, shared out among the units of its
 * force: for each unit the city it goes for, or nothing for a unit with no
 * city it can get to. The cities are served in this order, each by the
 * free unit nearest it, the nearest pairs first: one unit for every city
 * nobody holds; one for every city it cannot see into; a second for the
 * cities nobody holds; the units a held city takes, where the force is a
 * match for it; then more for the cities nobody holds, up to `invadeDump`.
 * What is left over joins the nearest city of any of those. `turnsTo` says
 * how many turns a unit is from a city, or Infinity.
 */
export function shareCities(
  ground: Ground,
  game: GameState,
  nation: number,
  table: BotTable,
  units: readonly Unit[],
  turnsTo: (unit: Unit, city: number) => number,
): Map<number, number> {
  const plan = invasionOf(game, nation)
  const shares = new Map<number, number>()
  if (!plan || plan.phase === 'rest' || units.length === 0) return shares
  const known = citiesKnown(ground, game, nation, plan.target)
  if (known.length === 0) return shares
  const sight = sightOf(ground, game, nation)
  const open: number[] = []
  // The cities its bombers can open: one unit stands by each, to walk in when they have been.
  const light = lightCities(ground, game, nation, table)
  const lit: number[] = []
  const blind: number[] = []
  const held: number[] = []
  const strong: number[] = []
  const need = new Map<number, number>()
  for (const hex of known) {
    // A city it sees into, as it is; one it has seen into, as it was (the plan's memory); any other is blind.
    const was = plan.memo?.[hex]
    const takes = seesHex(ground, sight, hex) ? cityNeed(ground, game, nation, table, hex, units) : was ? (was[0] < 0 ? Infinity : was[0]) : null
    if (takes === null) blind.push(hex)
    else if (takes === 1) open.push(hex)
    else if (light.has(hex)) lit.push(hex)
    else if (takes === Infinity) strong.push(hex)
    else {
      held.push(hex)
      need.set(hex, takes)
    }
  }
  // How far each unit is from each city, reckoned once.
  const far = new Map<number, Map<number, number>>()
  for (const unit of units) {
    const row = new Map<number, number>()
    for (const hex of known) row.set(hex, turnsTo(unit, hex))
    far.set(unit.id, row)
  }
  const free = new Set(units.map((unit) => unit.id))
  const sent = new Map<number, number>()
  /** Each of these cities that has fewer units than `most` says gets the free unit nearest it, the nearest pairs first. */
  const round = (cities: readonly number[], most: (hex: number) => number): void => {
    for (;;) {
      let unit = -1
      let city = -1
      let least = Infinity
      for (const hex of cities) {
        if ((sent.get(hex) ?? 0) >= most(hex)) continue
        for (const id of free) {
          const turns = far.get(id)?.get(hex) ?? Infinity
          if (turns < least || (turns === least && turns < Infinity && (hex < city || (hex === city && id < unit)))) {
            least = turns
            unit = id
            city = hex
          }
        }
      }
      if (unit < 0 || least === Infinity) return
      shares.set(unit, city)
      free.delete(unit)
      sent.set(city, (sent.get(city) ?? 0) + 1)
    }
  }
  const dump = Math.max(1, Math.round(table.military.invadeDump ?? 3))
  round(open, () => 1)
  round(lit, () => 1)
  round(blind, () => 1)
  if (dump >= 2) round(open, () => 2)
  round(held, (hex) => need.get(hex) ?? 1)
  round(open, () => dump)
  const rest = [...open, ...lit, ...blind, ...held]
  round(rest.length > 0 ? rest : strong, () => Infinity)
  return shares
}

/**
 * The units of its force that stay in the cities it has taken since the
 * strike began, `invadeStay` to a city: of the units of the force in the
 * city, the ones that defend best.
 */
export function keepersOf(game: GameState, nation: number, table: BotTable, force: readonly Unit[]): Set<number> {
  const plan = invasionOf(game, nation)
  const keepers = new Set<number>()
  const stay = Math.max(0, Math.round(table.military.invadeStay ?? 1))
  if (!plan || plan.phase === 'rest' || !plan.home || stay === 0) return keepers
  const home = new Set(plan.home)
  for (const city of game.cities[nation] ?? []) {
    if (home.has(city)) continue
    const inside = force
      .filter((unit) => unit.hex === city)
      .sort((a, b) => numbersOf(b).defense - numbersOf(a).defense || a.id - b.id)
    for (const unit of inside.slice(0, stay)) keepers.add(unit.id)
  }
  return keepers
}
