/**
 * The military bot: every military unit a nation raises, the money it
 * spends on them, and every move and fight (see table.ts for the three
 * bots). In this first form it raises and moves land units only: no ships
 * and no aircraft.
 *
 * - **Orders.** A city it has taken for itself (play.ts shares the cities
 *   out) builds Defenders with the weapon that defends best while the city
 *   has fewer of them than it wants; after that a unit for the field: so
 *   many in a hundred Rangers, so many guns, and for the rest the soldiers
 *   and weapon that give the most Attack, with Movement and cost counted
 *   as its table says. It raises field units only while the nation can pay
 *   for them.
 * - **Money.** The money put by goes to the units it needs: first the
 *   Defenders of a city that is short of them, then, at war, every other
 *   unit in work, the cheapest first; then better weapons for the units
 *   that stand in its cities.
 * - **Guards.** In each city the units that defend best stay, as many as
 *   the city wants. Defenders over that number go to the nearest city that
 *   is short.
 * - **The field.** Every other unit attacks an enemy beside it when its
 *   chance is good enough: in the open at `attackAt`, and a city at
 *   `stormAt` once enough of its units are near (`mass`). Rangers go up to
 *   a hill or a mountain first when the fight is likelier won from there.
 *   Otherwise it makes for what is worth most for the turns it takes to
 *   get there: an enemy unit it would attack, more if that is near one of
 *   its cities, or a city that is free or an enemy's. Choosing where to
 *   stop on the way it counts the Movement, the ground (better where it
 *   defends better, and for Rangers on high ground) and whether others of
 *   its nation already stand there in the open. Until it has massed for a
 *   city it waits two hexes off. With nothing to make for it goes to the
 *   nearest city of its nation.
 */

import { Improvement } from '../../data/improvements.ts'
import { Soldier } from '../../data/soldiers.ts'
import { Terrain, terrainDef } from '../../data/terrain.ts'
import { weaponDef } from '../../data/weapons.ts'
import type { WeaponDef } from '../../data/weapons.ts'
import { settleMeetings } from '../ai/diplomacyAi.ts'
import { LANDING_REACH, seaPorts } from '../ai/navy.ts'
import type { TurnStep } from '../ai/skirmishAi.ts'
import { strikesFor, wayHome } from '../ai/sortie.ts'
import type { Strike } from '../ai/sortie.ts'
import { buy, buyPrice, disband, orderBar, rearm, rearmBar, unitCost } from '../city/build.ts'
import { townsOf } from '../city/city.ts'
import { talkFrom } from '../diplomacy/diplomacy.ts'
import { atWar, groundAfter, holderOf, inPlay, ownsCity, peacefulCities, raidsOn, Relation, relationOf, roomAboard, roomToLand, unitById, unitsByHex, winnerOf } from '../game/game.ts'
import type { BuildOrder, GameState, Ground, Town } from '../game/game.ts'
import { seesHex, seesUnit, sightOf } from '../game/sight.ts'
import { gridDistance } from '../hex/grid.ts'
import { forEachWithin } from '../hex/regions.ts'
import type { Spread } from '../hex/path.ts'
import { weaponsOf } from '../science/science.ts'
import { basesFor, basesOf, bombCity, canFly, getsHome } from '../units/air.ts'
import { board, getOff } from '../units/airlift.ts'
import { attackHex, ATTACK_COST, defenseOf, oddsAgainst, targetsOf } from '../units/battle.ts'
import { shellCity, shellTargets } from '../units/shelling.ts'
import type { Odds } from '../units/battle.ts'
import { closedKey, isWater, knowledgeOf, moveUnit, reachBriefly, routeTo, SPENT } from '../units/movement.ts'
import { unitNumbers } from '../units/numbers.ts'
import { setDrill } from '../units/training.ts'
import { airTurns, attacksLeft, carriesOf, countsAttacks, fliesAway, hangarOf, hovers, isAircraft, isAloft, isFighter, isLandUnit, isSettlers, isShip, isUnarmed, mobilityOf, numbersOf, seatsOf, shellRange, unitWeapon } from '../units/unit.ts'
import type { Mobility, Unit } from '../units/unit.ts'
import { wreck } from '../units/wreck.ts'
import { campaignOf, planCampaign, wallsAt, withCampaign } from './campaign.ts'
import { colonyFor, landToImprove } from './cities.ts'
import { colonySite, SHORE_REACH } from './colonies.ts'
import { betterCraft, countCraftOrder, craftOf, craftOrder, isFlak, liesAbroad, liesOverseas } from './fleet.ts'
import type { Craft } from './fleet.ts'
import { crewOf, fieldWorth, forLand } from './government.ts'
import { citiesKnown, forceFor, fuelDue, holdersAt, invades, invasionOf, keepersOf, killsAt, shareCities } from './invasion.ts'
import { knownCities, knownOf, knownRoute, landsKnown, landsWithEdge, nearestEdge, othersSeen } from './knows.ts'
import { fixed } from './table.ts'
import { isAlone, isSeeking, seaScoutsOf } from './share.ts'
import type { BotTable } from './table.ts'

/** A unit waits this far from a city its nation has not massed for, and counts as massed within this. */
const STANDOFF = 2
const MASS_REACH = 3
/** A fight must be this much likelier won from high ground for Rangers to climb to it first. */
const CLIMB_GAIN = 0.05
/** No unit is given more orders than this in one turn. */
const MOST_ORDERS = 8
/** A unit weighs this many enemy units and this many cities, the nearest. */
const FOES_WEIGHED = 4
const CITIES_WEIGHED = 3
/** A spare Defender goes to a city short of them no further off than this. */
const POST_REACH = 8
/** A ferry that waits for more to board sails anyway every this many turns. */
const FERRY_PATIENCE = 6
/** A ferry that waits for its landing force sails anyway every this many turns. */
const FORCE_PATIENCE = 20
/** Field units this near a port, in hexes, are waiting there for a ship. */
const BOARDING_REACH = 2
/** The chance a bomber takes itself to have at a city it cannot see into. */
const BLIND_ODDS = 0.5
/** An aircraft is asked no more often than this in one turn what it would strike next: more than it has attacks. */
const AIR_GOES = 8
/** The ships of an invasion land its force by this many different cities, the nearest. */
const LANDINGS = 3
/** In a strike an aircraft attacks what holds a city at this chance or better, where no gun for aircraft stands. */
const AIR_ODDS = 0.1
/** A city the force comes to only next turn is worth this much less to a bomber than one a unit walks into now: those are served first. */
const AHEAD_LESS = 0.8
/** With the air plan a bomber attacks what holds a city at this chance in 100 or better: it loses nothing but the fuel. */
const AIR_PLAN_ODDS = 20
/** A support plane looks again into a city it saw this many turns ago; and a hex of land not yet seen counts this much of a city. */
const PLANE_FRESH = 6
const PLANE_DARK = 0.05
/** A unit of the force goes by air when the city of its share is further off than this, in hexes; and a support plane makes this many drops in a turn at most. */
const LIFT_FAR = 5
const LIFT_DROPS = 3
/** What a waiting unit wrecks: the land a city lives on. */
const RAIDED: readonly number[] = [Improvement.Farmland, Improvement.Mine, Improvement.LumberCamp]

/** Is this nation an enemy to fight now? One it is not at peace with, the player left alone while an answer to something it said is awaited. */
export function isFoe(game: GameState, nation: number, other: number): boolean {
  return other !== nation && other >= 0 && atWar(game, nation, other) && !(other === game.player && talkFrom(game, nation) !== null)
}

/** The enemy units on land that the nation sees. */
export function foesSeen(ground: Ground, game: GameState, nation: number): Unit[] {
  const sight = sightOf(ground, game, nation)
  const foes = game.nations.map((_, other) => isFoe(game, nation, other))
  const seen: Unit[] = []
  for (const unit of game.units) {
    if (sight.visible[unit.hex] !== 1 || !foes[unit.owner] || isWater(ground, unit.hex) || !seesUnit(ground, sight, unit)) continue
    seen.push(unit)
  }
  return seen
}

/** Does the unit hold cities and march: armed, and no ship or aircraft? */
function soldiers(unit: Unit): boolean {
  return !isUnarmed(unit) && isLandUnit(unit)
}

/** What the military bot knows of the nation when it gives its orders. The counts go up as it orders more. */
export interface Staff {
  /** The enemy units on land it sees. */
  readonly foes: readonly Unit[]
  /** The Defenders each of its cities wants, and has. */
  readonly wanted: Map<number, number>
  readonly defenders: Map<number, number>
  /** Its units for the field, with those in work: all of them, the Rangers and the guns. */
  field: number
  rangers: number
  guns: number
  /** Is it at war with a nation it has met? */
  readonly atWar: boolean
  /** Has the city its campaign goes for a Fortress? It wants more guns while it has. */
  readonly siege: boolean
  /** Its ships, aircraft and anti-aircraft guns (fleet.ts). */
  readonly craft: Craft
  /** Is there land on the edge of what it has seen that a scout of its could walk to from its first city? */
  readonly landEdge: boolean
}

/** Is there land for a scout of the nation's to explore: on the edge of what it has seen, a walk from its first city, and no further from a city of its own than its table lets a scout go? */
export function landToExplore(ground: Ground, game: GameState, nation: number, table: BotTable): boolean {
  const known = knownOf(ground, game, nation)
  const mine = game.cities[nation] ?? []
  if (known.all || mine.length === 0) return false
  const from = mine.includes(game.home[nation]) ? game.home[nation] : mine[0]
  const reach = table.military.scoutReach ?? 20
  return nearestEdge(ground, known, knownRoute(ground, 'foot', from, known), false, from, (hex) => mine.some((city) => gridDistance(ground.map, city, hex) <= reach)) >= 0
}

/** A unit to explore with: of the units for the field it can make, the fastest, and the cheapest between equals. */
function scoutOrder(game: GameState, nation: number, hex: number): BuildOrder | null {
  let order: BuildOrder | null = null
  let speed = 0
  let cost = Infinity
  for (const weapon of weaponsOf(game, nation)) {
    if (!forLand(weapon) || weapon.kind === 'artillery') continue
    const one: BuildOrder = { kind: 'unit', soldier: crewOf(weapon), weapon: weapon.id }
    if (holdsCities(one.soldier)) continue
    const moves = unitNumbers(one.soldier, weapon).movement
    if ((moves > speed || (moves === speed && weapon.cost < cost)) && orderBar(game, nation, hex, one) === '') {
      order = one
      speed = moves
      cost = weapon.cost
    }
  }
  return order
}

/** A carrier lies within this many hexes of a city of the nation it invades, where most cities are within this many (a city that takes no more units than `CARRIER_EASY` counts double), and this far from another carrier. */
const CARRIER_NEAR = 3
const CARRIER_REACH = 4
const CARRIER_EASY = 4
const CARRIER_APART = 6
/** A city it remembers this many units in is a stronghold: a carrier lies by it. */
const STRONGHOLD = 4
/** A carrier waits this many turns off its port for the rest of its bombers. */
const CARRIER_PATIENCE = 6

/** An aircraft that looks for the cities of a nation flies within this many hexes of the ones it knows, this far from where another looks; so many fly a turn. */
const AIR_RING = 12
/** In a strike led from the air the units beside a city go in when between them they beat this many times what holds it, on average. */
const FINISH = 1.2
const AIR_APART = 5
const AIR_SCOUTS = 6

/** A scout of a deployment looks first within this many hexes of the cities it knows of the nation, and this far from where another scout is going. */
const SCOUT_RING = 8
const SCOUT_APART = 4

/** A wary table guards a city while a stranger's armed land unit is this near it. */
const WARY_REACH = 2

/**
 * The cities it knows of the nation it has an invasion on against, for a table that guards its border meanwhile (`invadeGuard`):
 * almost every city that changes hands in a strike is one with nobody in it, the invader's own as well.
 */
export function borderOf(ground: Ground, game: GameState, nation: number, table: BotTable): readonly number[] {
  if ((table.military.invadeGuard ?? 0) <= 0 || !invades(table)) return []
  const plan = invasionOf(game, nation)
  return plan && plan.phase !== 'rest' && plan.target >= 0 ? citiesKnown(ground, game, nation, plan.target) : []
}

/** How many Defenders a city wants now: more while an enemy unit is seen near it, and its first city what its table says for that one if that is more. */
function guardsFor(ground: Ground, game: GameState, nation: number, city: number, table: BotTable, foes: readonly Unit[], home: number, front: readonly number[] = []): number {
  const numbers = table.military
  const near = foes.some((foe) => gridDistance(ground.map, city, foe.hex) <= numbers.alarm)
  // A wary table keeps one unit in a city while armed land units of a nation it is at peace with stand within two hexes of it:
  // a city nobody holds is walked into the turn the peace is broken.
  let strangers = false
  if ((numbers.wary ?? 0) >= 0.5) {
    const sight = sightOf(ground, game, nation)
    strangers = game.units.some((unit) => unit.owner !== nation && isLandUnit(unit) && !isUnarmed(unit) && gridDistance(ground.map, city, unit.hex) <= WARY_REACH && seesUnit(ground, sight, unit))
  }
  // A table that guards its border in an invasion (`invadeGuard`): a city of its own that near a city of the nation it invades keeps one unit.
  const reach = numbers.invadeGuard ?? 0
  const border = reach > 0 && front.some((hex) => gridDistance(ground.map, city, hex) <= reach)
  const usual = Math.max(strangers || border ? 1 : 0, Math.round(numbers.guards + (near ? numbers.guardsNear : 0)))
  if (city === home) return Math.max(usual, Math.round(numbers.homeGuards))
  // A city on another land than its first city's: what its table has such a city held with, if that is more.
  const abroad = table.cities.colonyGuards ?? 0
  if (abroad > 0 && home >= 0) {
    const land = landsKnown(ground, knownOf(ground, game, nation))
    if (land[city] !== land[home]) return Math.max(usual, Math.round(abroad))
  }
  return usual
}

export function staffOf(ground: Ground, game: GameState, nation: number, table: BotTable): Staff {
  const foes = foesSeen(ground, game, nation)
  const wanted = new Map<number, number>()
  const defenders = new Map<number, number>()
  const front = borderOf(ground, game, nation, table)
  for (const city of game.cities[nation] ?? []) {
    wanted.set(city, guardsFor(ground, game, nation, city, table, foes, game.home[nation] ?? -1, front))
    defenders.set(city, 0)
  }
  let field = 0
  let rangers = 0
  let guns = 0
  const count = (soldier: number, weapon: WeaponDef | null): void => {
    if (!weapon || !forLand(weapon) || holdsCities(soldier)) return
    field++
    if (soldier === Soldier.Ranger) rangers++
    if (weapon.kind === 'artillery') guns++
  }
  for (const unit of game.units) {
    if (unit.owner !== nation || !soldiers(unit)) continue
    if (holdsCities(unit.soldier) && !isFlak(unit) && defenders.has(unit.hex)) defenders.set(unit.hex, (defenders.get(unit.hex) ?? 0) + 1)
    count(unit.soldier, unitWeapon(unit))
  }
  const war = game.nations.some((_, other) => other !== nation && inPlay(game, other) && relationOf(game, nation, other) === Relation.War)
  const siege = table.military.campaign >= 0.5 && wallsAt(game, campaignOf(game, nation))
  return { foes, wanted, defenders, field, rangers, guns, atWar: war, siege, craft: craftOf(ground, game, nation, table), landEdge: Math.round(table.military.scouts ?? 2) > 0 && landToExplore(ground, game, nation, table) }
}

/** Are these the soldiers that hold cities: Defenders, and Militia, which a table may raise in their place? */
export function holdsCities(soldier: number): boolean {
  return soldier === Soldier.Defender || soldier === Soldier.Militia
}

/** Is the city short of Defenders? */
export function shortOfGuards(staff: Staff, city: number): boolean {
  return (staff.defenders.get(city) ?? 0) < (staff.wanted.get(city) ?? 0)
}

/** Is this an order of the military bot's: a unit that carries a weapon? */
export function isMilitaryOrder(order: BuildOrder | null): boolean {
  return order !== null && order.kind === 'unit' && order.weapon !== null
}

/**
 * The units that hold a city, with the weapon that defends best of those the nation can make, the cheaper between
 * equals; or null. They are Defenders, or Militia for a table that says so (`militia`).
 */
function defenderOrder(game: GameState, nation: number, hex: number, table: BotTable): BuildOrder | null {
  let best: WeaponDef | null = null
  for (const weapon of weaponsOf(game, nation)) {
    if (weapon.kind !== 'hand') continue
    if (!best || weapon.defense > best.defense || (weapon.defense === best.defense && weapon.cost < best.cost)) best = weapon
  }
  const order: BuildOrder | null = best ? { kind: 'unit', soldier: table.military.militia >= 0.5 ? Soldier.Militia : Soldier.Defender, weapon: best.id } : null
  return order && orderBar(game, nation, hex, order) === '' ? order : null
}

/** What a field unit of these soldiers with this weapon is worth to the nation for what it costs. */
function fieldScore(soldier: number, weapon: WeaponDef, table: BotTable): number {
  return fieldWorth(soldier, weapon, table.military.speed) / Math.pow(unitCost(soldier, weapon.id), table.military.thrift)
}

/** A unit for the field: Rangers or guns while it has fewer of them than its share, or else the best it can raise. Null if it can raise none. */
function fieldOrder(game: GameState, nation: number, hex: number, table: BotTable, staff: Staff): BuildOrder | null {
  const numbers = table.military
  const weapons = weaponsOf(game, nation).filter(forLand)
  const best = (soldier: (weapon: WeaponDef) => number, fits: (weapon: WeaponDef) => boolean, score: (soldier: number, weapon: WeaponDef) => number): BuildOrder | null => {
    let order: BuildOrder | null = null
    let most = 0
    for (const weapon of weapons) {
      if (!fits(weapon)) continue
      const worth = score(soldier(weapon), weapon)
      const one: BuildOrder = { kind: 'unit', soldier: soldier(weapon), weapon: weapon.id }
      if (worth > most && orderBar(game, nation, hex, one) === '') {
        most = worth
        order = one
      }
    }
    return order
  }
  const byScore = (soldier: number, weapon: WeaponDef): number => fieldScore(soldier, weapon, table)
  if (staff.rangers < Math.floor((numbers.rangers * (staff.field + 1)) / 100)) {
    const rangers = best(() => Soldier.Ranger, (weapon) => weapon.kind === 'hand' || weapon.kind === 'horse', byScore)
    if (rangers) return rangers
  }
  const gunShare = staff.siege ? Math.max(numbers.guns, numbers.siege) : numbers.guns
  if (staff.guns < Math.floor((gunShare * (staff.field + 1)) / 100)) {
    const guns = best(() => Soldier.Attacker, (weapon) => weapon.kind === 'artillery', (soldier, weapon) => unitNumbers(soldier, weapon).attack)
    if (guns) return guns
  }
  return best(crewOf, (weapon) => weapon.kind !== 'artillery', byScore)
}

/**
 * What the military bot would have a city build, or null if it wants
 * nothing there. `mayKeep` says whether the nation can pay for one more
 * unit: a Defender for a city short of them is ordered all the same.
 */
export function militaryOrder(ground: Ground, game: GameState, nation: number, town: Town, table: BotTable, staff: Staff, mayKeep: boolean): BuildOrder | null {
  if (shortOfGuards(staff, town.hex)) {
    const defender = defenderOrder(game, nation, town.hex, table)
    if (defender) return defender
  }
  if (!mayKeep) return null
  // A unit to explore with, while it has fewer units for the field than it keeps exploring and there is land for one to explore.
  if (staff.landEdge && staff.field < Math.round(table.military.scouts ?? 2)) {
    const scout = scoutOrder(game, nation, town.hex)
    if (scout) return scout
  }
  // Its anti-aircraft guns, ships and aircraft come before a unit for the field, while it has fewer than it wants.
  const craft = craftOrder(ground, game, nation, town, table, staff.craft, staff.field)
  if (craft) return craft
  // At peace with all it has met, it raises field units only up to its standing army.
  const standing = table.military.standing ?? 0
  if (standing > 0 && !staff.atWar && staff.field >= Math.round(standing) * (game.cities[nation]?.length ?? 0)) return null
  return fieldOrder(game, nation, town.hex, table, staff)
}

/** Count a unit the military bot has just ordered among those it has. */
export function countOrder(staff: Staff, order: BuildOrder, city: number): void {
  if (order.kind !== 'unit' || order.weapon === null) return
  if (!forLand(weaponDef(order.weapon))) return countCraftOrder(staff.craft, order, city)
  if (holdsCities(order.soldier)) return
  staff.field++
  if (order.soldier === Soldier.Ranger) staff.rangers++
  if (weaponDef(order.weapon).kind === 'artillery') staff.guns++
}

/** The weapon a unit in one of its cities should carry instead of its own, or null. */
function betterWeapon(game: GameState, nation: number, unit: Unit, table: BotTable): WeaponDef | null {
  const now = unitWeapon(unit)
  if (!now || !forLand(now)) return null
  let best: WeaponDef | null = null
  let most = holdsCities(unit.soldier) ? now.defense : fieldWorth(unit.soldier, now, table.military.speed)
  for (const weapon of weaponsOf(game, nation)) {
    if (weapon.kind !== now.kind || !forLand(weapon)) continue
    const worth = holdsCities(unit.soldier) ? weapon.defense : fieldWorth(unit.soldier, weapon, table.military.speed)
    if (worth > most) {
      most = worth
      best = weapon
    }
  }
  return best
}

/**
 * Spend the money put by on the units the military bot needs: the
 * Defenders of cities short of them, at war every other unit in work, and
 * better weapons for the units in its cities, Defenders first.
 */
export function militarySpends(start: GameState, nation: number, table: BotTable, staff: Staff): GameState {
  let game = start
  // A table that answers bombing buys what its cities have ordered while it remembers an attack from the air, at war or not.
  const bombed = (table.military.respond ?? 0) >= 0.5 && raidsOn(game, nation).length > 0
  const needed = townsOf(game, nation)
    .filter((town) => isMilitaryOrder(town.build))
    .map((town) => ({ hex: town.hex, price: buyPrice(game, nation, town), short: shortOfGuards(staff, town.hex) && town.build?.kind === 'unit' && holdsCities(town.build.soldier) }))
    .filter((one): one is { hex: number; price: number; short: boolean } => one.price !== null && (one.short || staff.atWar || bombed))
    .sort((a, b) => Number(b.short) - Number(a.short) || a.price - b.price || a.hex - b.hex)
  // The money for the fuel of a table that invades is left alone, but for a unit a city is short of to hold it.
  const fuel = fuelDue(game, nation, table)
  const spare = (after: GameState | null): boolean => !!after && (fuel <= 0 || (after.treasury[nation] ?? 0) >= fuel)
  // With the air plan and a plan on, the carriers, bombers and support planes its cities have ordered are bought first, the dearest
  // first, at peace or at war and out of the fuel money too: a carrier takes a city fifty turns to build, and until it lies off
  // the nation's coast the bombers reach nothing and need no fuel.
  const plan = invasionOf(game, nation)
  if ((table.military.airPlan ?? 0) >= 0.5 && (table.military.airBuys ?? 0) >= 0.5 && plan !== null && plan.phase !== 'rest') {
    const craft = townsOf(game, nation)
      .filter((town) => town.build?.kind === 'unit' && town.build.weapon !== null && (weaponDef(town.build.weapon).travel === 'air' || weaponDef(town.build.weapon).key === 'aircraft-carrier'))
      .map((town) => ({ hex: town.hex, price: buyPrice(game, nation, town) }))
      .filter((one): one is { hex: number; price: number } => one.price !== null)
      .sort((a, b) => b.price - a.price || a.hex - b.hex)
    for (const one of craft) {
      if ((game.treasury[nation] ?? 0) < one.price) continue
      game = buy(game, nation, one.hex) ?? game
    }
  }
  for (const one of needed) {
    if ((game.treasury[nation] ?? 0) < one.price || (!one.short && (game.treasury[nation] ?? 0) - one.price < fuel)) continue
    game = buy(game, nation, one.hex) ?? game
  }
  const inCities = game.units
    .filter((unit) => unit.owner === nation && soldiers(unit) && ownsCity(game, nation, unit.hex))
    .sort((a, b) => Number(holdsCities(b.soldier)) - Number(holdsCities(a.soldier)) || a.id - b.id)
  for (const unit of inCities) {
    const better = betterWeapon(game, nation, unit, table)
    if (better && rearmBar(game, unit.id, better.id) === '') {
      const after = rearm(game, unit.id, better.id)
      if (spare(after)) game = after ?? game
    }
  }
  // A table that lets its outdated units go (`retire`): a unit in one of its cities costs its city a point of Production every
  // turn, and one that carries a weapon the nation has left far behind, with no money to give it a new one, is not worth that.
  const retire = table.military.retire ?? 0
  if (retire > 0 && !((table.military.retirePeace ?? 0) >= 0.5 && staff.atWar)) {
    const all = (table.military.retireAll ?? 0) >= 0.5
    const held = new Map<number, number>()
    for (const unit of game.units) if (unit.owner === nation && soldiers(unit) && holdsCities(unit.soldier)) held.set(unit.hex, (held.get(unit.hex) ?? 0) + 1)
    for (const unit of inCities) {
      const mine = game.units.find((one) => one.id === unit.id)
      const now = mine ? unitWeapon(mine) : null
      if (!mine || !now) continue
      const better = betterWeapon(game, nation, mine, table)
      if (!better) continue
      const guard = holdsCities(mine.soldier)
      // A unit that holds its city goes only for a table that says so, and never the last one there.
      if (guard && (!all || (held.get(mine.hex) ?? 0) < 2)) continue
      const was = guard ? now.defense : fieldWorth(mine.soldier, now, table.military.speed)
      const could = guard ? better.defense : fieldWorth(mine.soldier, better, table.military.speed)
      if (could < retire * was) continue
      game = disband(game, nation, mine.id)
      if (guard) held.set(mine.hex, (held.get(mine.hex) ?? 0) - 1)
    }
  }
  // And newer ships and aircraft for those in its cities.
  for (const unit of game.units.filter((one) => one.owner === nation && (isShip(one) || isAircraft(one)) && ownsCity(game, nation, one.hex))) {
    const better = betterCraft(game, nation, unit, table)
    if (better && rearmBar(game, unit.id, better.id) === '') {
      const after = rearm(game, unit.id, better.id)
      if (spare(after)) game = after ?? game
    }
  }
  return game
}

/** The soldiers the nation trains: the type it has most units of. A table that makes war by invasion trains Operators once it has a tank, an armored car or an aircraft: they do the fighting from then on. */
export function militaryDrill(game: GameState, nation: number, table?: BotTable): GameState {
  if (table && invades(table) && game.units.some((unit) => unit.owner === nation && unit.soldier === Soldier.Operator && countsAttacks(unit))) return setDrill(game, nation, Soldier.Operator)
  const counts = new Map<number, number>()
  for (const unit of game.units) if (unit.owner === nation && soldiers(unit)) counts.set(unit.soldier, (counts.get(unit.soldier) ?? 0) + 1)
  let best = -1
  let most = 0
  for (const [soldier, count] of counts) {
    if (count > most || (count === most && soldier < best)) {
      most = count
      best = soldier
    }
  }
  return best < 0 ? game : setDrill(game, nation, best)
}

/** Move and fight with every land unit of the nation. What it did goes on `steps`, for the screen to play back. */
export function moveArmy(land: Ground, start: GameState, nation: number, table: BotTable, steps: TurnStep[]): { game: GameState; ground: Ground } {
  let ground = land
  let game = start
  const numbers = table.military
  const foe = (other: number): boolean => isFoe(game, nation, other)

  // The cities shut to it: those of the nations it is at peace with. No way leads through them.
  const shutAt = new Uint8Array(ground.map.width * ground.map.height)
  for (const hex of peacefulCities(game, nation)) shutAt[hex] = 1
  // A ship enters no city but its own nation's.
  const shutToShips = shutAt.slice()
  for (const city of ground.development.cities) if (!ownsCity(game, nation, city.hex)) shutToShips[city.hex] = 1
  // Neither table changes from here on: each is written out once for `routeTo`.
  // And no way leads over land or water the nation has not seen (knows.ts), as it stood when its turn began.
  const knownAtStart = knownOf(ground, game, nation)
  const shutKey = closedKey(shutAt) + knownAtStart.key
  const shutToShipsKey = closedKey(shutToShips) + knownAtStart.key
  if (knownAtStart.closed) {
    for (let hex = 0; hex < shutAt.length; hex++) {
      if (knownAtStart.closed[hex] === 1) {
        shutAt[hex] = 1
        shutToShips[hex] = 1
      }
    }
  }
  /** The lands as it knew them when its turn began, and those of them with something left to explore. */
  const edgeLands = landsWithEdge(ground, knownAtStart)
  const landAtStart = landsKnown(ground, knownAtStart)
  const costs = new Map<Mobility, Map<number, Spread>>()
  const costTo = (target: number, mobility: Mobility): Spread => {
    let byTarget = costs.get(mobility)
    if (!byTarget) {
      byTarget = new Map()
      costs.set(mobility, byTarget)
    }
    let cost = byTarget.get(target)
    if (!cost) {
      const ships = mobility === 'sea' || mobility === 'coast'
      cost = routeTo(ground, mobility, target, ships ? shutToShips : shutAt, ships ? shutToShipsKey : shutKey)
      byTarget.set(target, cost)
    }
    return cost
  }
  /** What it costs a unit to get where `cost` leads. For soldiers aboard a ship, from the shore beside it: they step off first. */
  const costFor = (unit: Unit, cost: Spread): number => {
    if (isShip(unit) || !isWater(ground, unit.hex)) return cost.at(unit.hex)
    let least = Infinity
    for (let d = 0; d < 6; d++) {
      const beside = ground.neighbors[unit.hex * 6 + d]
      if (beside >= 0 && !isWater(ground, beside)) least = Math.min(least, cost.at(beside) + 1)
    }
    return least
  }

  const high = (hex: number): boolean => {
    const terrain = ground.map.terrain[hex]
    return terrain === Terrain.Hills || terrain === Terrain.Mountain
  }
  /** The units that have walked into a city and taken it this turn. */
  const tookNow = new Set<number>()
  const record = (unit: Unit, move: NonNullable<ReturnType<typeof moveUnit>>): void => {
    if (move.captured.length > 0) tookNow.add(unit.id)
    ground = move.ground
    // Coming up beside a nation it had not met, it meets it.
    game = settleMeetings(ground, move.game)
    steps.push({ kind: 'move', unit, path: move.path, captured: move.captured, razed: move.razed, game })
  }

  /** Does an enemy hold this hex, with a city or with units? */
  const hostileAt = (hex: number): boolean =>
    foe(holderOf(game, hex)) || (othersSeen(ground, game, nation).has(hex) && (unitsByHex(game.units).get(hex) ?? []).some((other) => foe(other.owner)))

  /** How many of its field units stand within reach of a city: enough, and it has massed for it. */
  const guards = new Set<number>()
  /** The campaign it is on, if its table fights by one (worked out below, once the guards are told off). */
  let campaign: ReturnType<typeof campaignOf> = null
  let fieldUnits = 0
  const massed = (city: number): boolean => {
    let near = 0
    for (const unit of game.units) {
      if (unit.owner === nation && soldiers(unit) && !guards.has(unit.id) && gridDistance(ground.map, unit.hex, city) <= MASS_REACH) near++
    }
    // On a campaign: as many as it reckoned the city takes, or all it has left.
    if (campaign && campaign.city === city) return near >= Math.min(campaign.need, fieldUnits)
    return near >= numbers.mass
  }

  /** Is a city held against it, as far as it can see? A free city is not, nor one it sees to be empty. */
  const defended = (city: number): boolean => {
    if (!foe(holderOf(game, city))) return false
    const sight = sightOf(ground, game, nation)
    return !(seesHex(ground, sight, city) && !unitsByHex(game.units).has(city))
  }

  /** The chance at which it attacks a hex. */
  /** For a table that answers bombing: does an enemy aircraft that it sees stand on this hex, on the ground or on a carrier, or fly over it? */
  const aircraftAt = (hex: number): boolean =>
    (numbers.respond ?? 0) >= 0.5 && othersSeen(ground, game, nation).has(hex) && game.units.some((other) => other.hex === hex && isAircraft(other) && foe(other.owner))
  const dareAt = (hex: number): number => (aircraftAt(hex) ? Math.min(dareFor(hex), (numbers.bomberOdds ?? 25) / 100) : dareFor(hex))
  const dareFor = (hex: number): number =>
    strikeAt(hex)
      ? (ground.development.cityAt[hex] >= 0 ? cityBar(hex) : Math.min(numbers.invadeOdds ?? 40, numbers.attackAt)) / 100
      : (ground.development.cityAt[hex] >= 0 && massed(hex) ? numbers.stormAt : numbers.attackAt) / 100

  /** The fight a unit weighs from where it stands: of the enemies it can attack, the one furthest over the chance it asks there. */
  const fightFor = (unit: Unit): { odds: Odds; over: number } | null => {
    let best: { odds: Odds; over: number } | null = null
    for (const hex of targetsOf(ground, game, unit)) {
      const odds = oddsAgainst(ground, game, unit, hex)
      if (!odds || !foe(odds.defender.owner)) continue
      // A ship that shells the land loses nothing by a lost attack: it fires at whatever it can.
      const over = shellRange(unit) > 0 ? odds.chance : odds.chance - dareAt(hex)
      if (!best || over > best.over) best = { odds, over }
    }
    return best
  }

  /** The most of its units it lets stand on one hex in the open, or 0 for as many as come. */
  const stackMost = Math.max(0, Math.round(numbers.stackMost ?? 0))

  /** The hexes where units of the nation stand in the open, not counting this one: a stack there falls together. */
  const crowdFor = (unit: Unit): Map<number, number> => {
    const crowd = new Map<number, number>()
    if (numbers.spread <= 0 && stackMost <= 0) return crowd
    for (const other of game.units) {
      if (other.owner !== nation || other.id === unit.id || !isLandUnit(other) || ground.development.cityAt[other.hex] >= 0) continue
      crowd.set(other.hex, (crowd.get(other.hex) ?? 0) + 1)
    }
    return crowd
  }

  /** What a hex is worth to a unit as a place to stop, in Movement: less is better. */
  const groundAt = (unit: Unit, hex: number, crowd: Map<number, number>): number =>
    -(numbers.cover * terrainDef(ground.map.terrain[hex]).defensePercent) / 100 -
    (unit.soldier === Soldier.Ranger && high(hex) ? numbers.perch : 0) +
    numbers.spread * (crowd.get(hex) ?? 0)

  /**
   * The high ground beside an enemy that Rangers would attack it from: the
   * hill or mountain there they can get to soonest, with nobody else's unit
   * on it. The hex itself with none.
   */
  const perchBeside = (unit: Unit, target: number): number => {
    let best = target
    let least = Infinity
    for (let d = 0; d < 6; d++) {
      const hex = ground.neighbors[target * 6 + d]
      if (hex < 0 || !high(hex) || ground.development.cityAt[hex] >= 0) continue
      if (othersSeen(ground, game, nation).has(hex)) continue
      const far = costTo(hex, mobilityOf(unit) ?? 'foot').at(unit.hex) - (ground.map.terrain[hex] === Terrain.Mountain ? 0.5 : 0)
      if (far < least) {
        least = far
        best = hex
      }
    }
    return best
  }

  /**
   * Move a unit toward a hex, to the place it can reach this turn that is
   * best for it: nearer than it is now, and then by the Movement still to
   * go and the ground. With `standoff`, no nearer the hex than that. Says
   * whether it moved.
   */
  const advance = (unit: Unit, target: number, standoff = 0): boolean => {
    const mobility = mobilityOf(unit)
    if (mobility === null || unit.movesLeft < SPENT) return false
    const goal = unit.soldier === Soldier.Ranger && standoff === 0 && hostileAt(target) ? perchBeside(unit, target) : target
    if (unit.hex === goal) return false
    const cost = costTo(goal, mobility)
    const from = costFor(unit, cost)
    if (from === Infinity) return false
    const reach = reachBriefly(ground, game, unit, knowledgeOf(ground, game, nation))
    const crowd = crowdFor(unit)
    let best = -1
    let least = Infinity
    for (const hex of reach.stops) {
      if (hex === unit.hex) continue
      const far = cost.at(hex)
      if (!(far < from)) continue
      if (standoff > 0 && gridDistance(ground.map, hex, target) < standoff) continue
      // A hex in the open that already holds as many of its units as it lets stand together is no place to stop.
      if (stackMost > 0 && (crowd.get(hex) ?? 0) >= stackMost) continue
      const worth = far + groundAt(unit, hex, crowd)
      if (worth < least || (worth === least && reach.left[hex] > reach.left[best])) {
        least = worth
        best = hex
      }
    }
    if (best < 0) return false
    const move = moveUnit(ground, game, unit.id, best)
    if (!move || move.path.length < 2) return false
    record(unit, move)
    return true
  }

  /**
   * The high ground beside a unit of a nation it is at war with, 1 on each
   * such hex, or null with none: the only places a fight could be had from.
   * Worked out once for the game as it stands.
   */
  let perchesOf: GameState | null = null
  let perchesMap: Ground['map'] | null = null
  let perchesKept: Uint8Array | null = null
  const perchesNow = (): Uint8Array | null => {
    if (perchesOf === game && perchesMap === ground.map) return perchesKept
    perchesOf = game
    perchesMap = ground.map
    perchesKept = null
    let marks: Uint8Array | null = null
    const seen = othersSeen(ground, game, nation)
    for (const other of game.units) {
      if (other.owner === nation || !atWar(game, nation, other.owner) || !seen.has(other.hex)) continue
      for (let d = 0; d < 6; d++) {
        const beside = ground.neighbors[other.hex * 6 + d]
        if (beside < 0 || !high(beside)) continue
        if (!marks) marks = new Uint8Array(ground.map.width * ground.map.height)
        marks[beside] = 1
      }
    }
    perchesKept = marks
    return marks
  }

  /** Rangers go up to high ground they can reach with Movement left to attack from, if a fight from there is likelier won. Says whether they moved. */
  const climbs = (unit: Unit, now: Odds | null): boolean => {
    if (unit.soldier !== Soldier.Ranger || unit.movesLeft < SPENT) return false
    // Only from beside a unit of a nation it is at war with is there anything to attack: with no high ground so placed, no reach is worked out.
    const perches = perchesNow()
    if (perches === null) return false
    const reach = reachBriefly(ground, game, unit, knowledgeOf(ground, game, nation))
    let perch = -1
    let chance = (now ? now.chance : 0) + CLIMB_GAIN
    for (const hex of reach.stops) {
      if (perches[hex] !== 1 || hex === unit.hex || reach.left[hex] < ATTACK_COST) continue
      const there = fightFor({ ...unit, hex, movesLeft: reach.left[hex] })
      if (there && there.over >= 0 && there.odds.chance > chance) {
        perch = hex
        chance = there.odds.chance
      }
    }
    if (perch < 0) return false
    const move = moveUnit(ground, game, unit.id, perch)
    if (!move || move.path.length < 2) return false
    record(unit, move)
    return true
  }

  /** Wreck the land the unit stands on, if it feeds a city of an enemy. */
  const raid = (unit: Unit): void => {
    if (numbers.raids < 0.5) return
    const improvement = ground.development.improvements[unit.hex]
    const city = ground.development.cities[ground.development.workedBy[unit.hex]]
    if (!RAIDED.includes(improvement) || !city || !foe(holderOf(game, city.hex))) return
    const wrecked = wreck(ground, game, unit.id)
    if (!wrecked) return
    game = wrecked
    ground = groundAfter(ground, { kind: 'wreck', hex: unit.hex })
    steps.push({ kind: 'wreck', unit, improvement, city: city.hex, game })
  }

  /** The nearest city of the nation to a hex, or -1. */
  const homeFor = (hex: number): number => {
    let best = -1
    let least = Infinity
    for (const city of game.cities[nation] ?? []) {
      const far = gridDistance(ground.map, hex, city)
      if (far < least) {
        least = far
        best = city
      }
    }
    return best
  }

  /** The enemy units it sees, and the cities it could take (free, or an enemy's): worked out once for the game as it stands. Nobody may change the lists. */
  let seenOf: GameState | null = null
  let seenGround: Ground | null = null
  let seenKept: readonly Unit[] = []
  const seenNow = (): readonly Unit[] => {
    if (seenOf !== game || seenGround !== ground) {
      seenKept = foesSeen(ground, game, nation)
      seenOf = game
      seenGround = ground
    }
    return seenKept
  }
  let prizesOf: GameState | null = null
  let prizesCities: Ground['development']['cities'] | null = null
  let prizesKept: readonly number[] = []
  const prizesNow = (): readonly number[] => {
    if (prizesOf !== game || prizesCities !== ground.development.cities) {
      const prizes: number[] = []
      for (const hex of knownCities(ground, knownOf(ground, game, nation))) {
        const holder = holderOf(game, hex)
        if (holder < 0 || foe(holder)) prizes.push(hex)
      }
      prizesKept = prizes
      prizesOf = game
      prizesCities = ground.development.cities
    }
    return prizesKept
  }

  /** What a unit makes for: the hex, and whether it is a city held against it. Null with nothing. */
  const goalFor = (unit: Unit, foes: readonly Unit[]): { hex: number; city: boolean } | null => {
    const mobility = mobilityOf(unit)
    if (mobility === null) return null
    const pace = Math.max(1, numbersOf(unit).movement)
    let best: { hex: number; city: boolean } | null = null
    let most = 0
    const weigh = (hex: number, weight: number, city: boolean): void => {
      if (weight <= 0) return
      const far = costFor(unit, costTo(hex, mobility))
      if (far === Infinity) return
      const score = weight / (1 + far / pace)
      if (score > most) {
        most = score
        best = { hex, city }
      }
    }
    const nearest = <T>(list: readonly T[], at: (one: T) => number, count: number): T[] =>
      [...list].sort((a, b) => gridDistance(ground.map, unit.hex, at(a)) - gridDistance(ground.map, unit.hex, at(b)) || at(a) - at(b)).slice(0, count)
    const mine = game.cities[nation] ?? []
    for (const other of nearest(foes, (one) => one.hex, FOES_WEIGHED)) {
      // Only an enemy it would attack as things stand.
      const odds = defenseOf(ground, game, unit, other.hex)
      if (!odds || odds.chance < numbers.attackAt / 100) continue
      const threat = mine.some((city) => gridDistance(ground.map, city, other.hex) <= numbers.alarm)
      weigh(other.hex, threat ? numbers.defend : numbers.hunt, false)
    }
    // The cities it weighs are the nearest on the land it stands on: one over the water is no place to walk to. (Until 11 December 2026
    // they were the nearest as the crow flies, and a unit with three enemy cities over a strait made for none on its own land.)
    const lands = landsKnown(ground, knownOf(ground, game, nation))
    const here = fixed(table) ? lands[unit.hex] : -1
    const prizes = boundOver(unit) ? [] : here >= 0 ? prizesNow().filter((hex) => lands[hex] === here) : prizesNow()
    const byCampaign = numbers.campaign >= 0.5
    for (const hex of nearest(prizes, (one) => one, CITIES_WEIGHED)) {
      const held = defended(hex)
      // A table that fights by campaign leaves a city held against it to the campaign.
      if (!(byCampaign && held)) weigh(hex, numbers.cities, held)
    }
    if (campaign) {
      // Set out: the city. Still gathering: its own city nearest it.
      if (campaign.marching) weigh(campaign.city, numbers.cities, true)
      else if (gridDistance(ground.map, unit.hex, campaign.muster) > 0) weigh(campaign.muster, numbers.cities, false)
    }
    return best
  }

  // -- Guards ------------------------------------------------------------------

  const foesNow = foesSeen(ground, game, nation)
  /** The cities short of Defenders, and how many each is short. */
  const short = new Map<number, number>()
  /** The Defenders over what their city wants. */
  const spare: Unit[] = []
  const frontNow = borderOf(ground, game, nation, table)
  for (const city of game.cities[nation] ?? []) {
    const wanted = guardsFor(ground, game, nation, city, table, foesNow, game.home[nation] ?? -1, frontNow)
    const here = game.units
      .filter((unit) => unit.owner === nation && unit.hex === city && soldiers(unit) && !isFlak(unit))
      .sort((a, b) => numbersOf(b).defense - numbersOf(a).defense || Number(holdsCities(b.soldier)) - Number(holdsCities(a.soldier)) || a.id - b.id)
    for (const unit of here.slice(0, wanted)) guards.add(unit.id)
    for (const unit of here.slice(wanted)) if (holdsCities(unit.soldier) && !isFlak(unit)) spare.push(unit)
    if (here.length < wanted) short.set(city, wanted - here.length)
  }
  // Defenders outside any city of the nation are spare too.
  for (const unit of game.units) {
    if (unit.owner === nation && soldiers(unit) && holdsCities(unit.soldier) && !ownsCity(game, nation, unit.hex) && !isWater(ground, unit.hex)) spare.push(unit)
  }
  /** Where each spare Defender is sent: the nearest city short of them that it can get to. */
  const posted = new Map<number, number>()
  for (const unit of spare) {
    let post = -1
    let least = Infinity
    for (const [city, lack] of short) {
      const far = gridDistance(ground.map, unit.hex, city)
      if (lack <= 0 || far > POST_REACH || far >= least || costTo(city, 'foot').at(unit.hex) === Infinity) continue
      least = far
      post = city
    }
    if (post < 0) continue
    posted.set(unit.id, post)
    short.set(post, (short.get(post) ?? 0) - 1)
  }

  // -- The invasion ---------------------------------------------------------------

  /** The nation it means to take whole, if its table makes war that way (invasion.ts): chosen and set going at the start of its turn. */
  const invasion = invades(table) ? invasionOf(game, nation) : null
  // It deploys only in a peace with the nation: at war with it still, its units fight as they always did.
  const deploying = invasion !== null && invasion.phase === 'deploy' && !foe(invasion.target)
  /** The units of its force, while it has an invasion on. */
  const forceIds = new Set<number>(invasion !== null && invasion.phase !== 'rest' ? forceFor(ground, game, nation, table).map((unit) => unit.id) : [])
  const striking = invasion !== null && invasion.phase === 'strike'
  /** The bombing (invasion.ts): at war, its bombers make the war while the force keeps to its ships and its own cities. */
  const bombing = invasion !== null && invasion.phase === 'bomb' && foe(invasion.target)
  /** The force keeps out of the open: in the bombing, and in a deployment where the bombers must open the cities first. */
  const holding = invasion !== null && (invasion.phase === 'bomb' || (invasion.phase === 'deploy' && invasion.hold === true))
  /** Its aircraft make war on the nation: in the strike and in the bombing. */
  const airWar = striking || bombing
  /** Is this hex held by the nation it strikes: a city of its, or units of its that it sees? */
  const strikeAt = (hex: number): boolean => {
    if (!striking || !invasion) return false
    if (holderOf(game, hex) === invasion.target) return true
    return othersSeen(ground, game, nation).has(hex) && (unitsByHex(game.units).get(hex) ?? []).some((other) => other.owner === invasion.target)
  }
  /** With a bomber, its strike is led from the air: the bombers clear the cities, every turn before anything else moves, and the units of the force walk in. */
  const airLed = striking && game.units.some((unit) => unit.owner === nation && isAircraft(unit) && !isFighter(unit) && !hovers(unit) && numbersOf(unit).attack > 0)
  /** The chance at which a unit of the force attacks a city of the nation it strikes, in percent. */
  const strikeBar = airLed ? (numbers.groundOdds ?? 75) : Math.min(numbers.invadeOdds ?? 40, numbers.attackAt)
  /** The chance at which a unit of the force attacks a city in a strike with no bombers, in percent. */
  const plainBar = Math.min(numbers.invadeOdds ?? 40, numbers.attackAt)
  /** Is a bomber of the nation based within a flight of this hex? */
  const bomberBy = (hex: number): boolean => game.units.some((unit) => unit.owner === nation && isAircraft(unit) && !isFighter(unit) && !hovers(unit) && numbersOf(unit).attack > 0 && gridDistance(ground.map, unit.hex, hex) <= numbersOf(unit).movement - 1)
  /**
   * In a strike led from the air: are the units of the force that stand beside this city enough to beat what the bombers have left
   * in it? Each is counted for the units it beats on average at the chance a strike without bombers asks, and together they must
   * beat `FINISH` times what holds the city.
   */
  const finishes = (city: number): boolean => {
    const holders = holdersAt(ground, game, nation, city)
    if (holders <= 0) return true
    let kills = 0
    for (const unit of game.units) {
      if (unit.owner !== nation || !forceIds.has(unit.id) || isWater(ground, unit.hex) || gridDistance(ground.map, unit.hex, city) > 1) continue
      kills += killsAt(ground, game, table, unit, city)
      if (kills >= FINISH * holders) return true
    }
    return false
  }
  /**
   * The chance at which a unit of the force attacks this city of the nation it strikes, in percent. With bombers in reach of the
   * city the force leaves the fighting to them (`groundOdds`), until the units beside the city can finish it between them: then, and
   * with no bomber in reach, it attacks as a strike without bombers does.
   */
  const cityBar = (city: number): number => (airLed && bomberBy(city) && !finishes(city) ? strikeBar : plainBar)
  /** Can a unit of the force walk into this city this turn, when nobody holds it any more? */
  const walkerNear = (hex: number): boolean => {
    for (const unit of game.units) {
      if (forceIds.has(unit.id) && !isWater(ground, unit.hex) && gridDistance(ground.map, unit.hex, hex) <= Math.max(1, Math.floor(numbersOf(unit).movement / 2))) return true
    }
    return false
  }
  /** How many turns ahead of the force its bombers work (`airAhead`): 0, only where a unit of the force walks in this turn. */
  const ahead = Math.max(0, numbers.airAhead ?? 0)
  /** Can a unit of the force be beside this city within the turns its bombers work ahead? What holds it then is theirs to clear before it comes. */
  const walkerSoon = (hex: number): boolean => {
    if (ahead <= 0) return false
    for (const unit of game.units) {
      if (!forceIds.has(unit.id) || isWater(ground, unit.hex)) continue
      const movement = numbersOf(unit).movement
      if (gridDistance(ground.map, unit.hex, hex) <= Math.floor(movement * ahead) + Math.max(1, Math.floor(movement / 2))) return true
    }
    return false
  }
  /** What a bomber of the strike gains by a city: more where a unit of the force can walk in this turn, and where little is left to clear. */
  const cityFirst = (hex: number): number => {
    if (ground.development.cityAt[hex] < 0) return 0
    const holders = (unitsByHex(game.units).get(hex) ?? []).filter((other) => other.owner !== nation && isLandUnit(other)).length
    let near = false
    for (const unit of game.units) {
      if (forceIds.has(unit.id) && gridDistance(ground.map, unit.hex, hex) <= numbersOf(unit).movement) {
        near = true
        break
      }
    }
    return (near ? 0.5 : 0) + 0.3 / Math.max(1, holders)
  }
  /** Is this unit one of the invasion's force, and no guard of a city? */
  const invader = (unit: Unit): boolean => forceIds.has(unit.id) && !guards.has(unit.id) && !posted.has(unit.id)

  // -- The carriers ----------------------------------------------------------------

  const carrierPlan = (numbers.carrierPlan ?? 0) >= 0.5
  /** Its aircraft carriers. */
  const carriers = game.units.filter((unit) => unit.owner === nation && hangarOf(unit) > 0).sort((a, b) => a.id - b.id)
  /** Is this one of its bombers: an aircraft that attacks, and no fighter? */
  const isBomber = (unit: Unit): boolean => isAircraft(unit) && !isFighter(unit) && !hovers(unit) && numbersOf(unit).attack > 0
  /** The bombers on the deck of a carrier at sea. */
  const aboardOf = (carrier: Unit): number =>
    isWater(ground, carrier.hex) ? game.units.filter((unit) => unit.owner === nation && unit.hex === carrier.hex && isBomber(unit) && !isAloft(unit)).length : 0
  /**
   * Where each carrier lies for the invasion: the water it can sail to, within `CARRIER_NEAR` of a city it knows of the nation it
   * invades, with the most of those cities within `CARRIER_REACH` (a bomber flies there, attacks and is back aboard the same turn);
   * a city that few units hold counts double, for those are the ones its bombers open. Two carriers lie apart.
   */
  const stations = new Map<number, number>()
  if (invasion && invasion.phase !== 'rest' && carriers.length > 0) {
    const theirs = citiesKnown(ground, game, nation, invasion.target)
    const weight = (city: number): number => {
      const was = invasion.memo?.[city]
      return was && was[0] >= 1 && was[0] <= CARRIER_EASY ? 2 : 1
    }
    // With the carrier plan (`carrierPlan`; the user's, 13 December 2026: "If the enemy builds a city that has a huge number of
    // troops in it, you should put the carrier close to that city so that the planes don't have to fly as far to attack it"): each
    // carrier lies in the water nearest one of the cities it remembers `STRONGHOLD` units or more in, the most first.
    const holds = carrierPlan
      ? theirs
          .map((city) => [city, invasion.memo?.[city]?.[2] ?? 0] as const)
          .filter((one) => one[1] >= STRONGHOLD)
          .sort((a, b) => b[1] - a[1] || a[0] - b[0])
          .map((one) => one[0])
      : []
    let hold = 0
    for (const carrier of carriers) {
      const mobility = mobilityOf(carrier)
      if (mobility === null) continue
      const sea = costTo(carrier.hex, mobility)
      let lies = -1
      while (lies < 0 && hold < holds.length) {
        const city = holds[hold++]
        let nearest = Infinity
        forEachWithin(ground.neighbors, city, CARRIER_NEAR, (hex) => {
          if (!isWater(ground, hex) || sea.at(hex) === Infinity) return
          for (const other of stations.values()) if (other === hex) return
          const far = gridDistance(ground.map, hex, city) * 1000 + sea.at(hex)
          if (far < nearest) {
            nearest = far
            lies = hex
          }
        })
      }
      if (lies >= 0) {
        stations.set(carrier.id, lies)
        continue
      }
      const tried = new Set<number>()
      let best = -1
      let most = 0
      let least = Infinity
      for (const city of theirs) {
        forEachWithin(ground.neighbors, city, CARRIER_NEAR, (hex) => {
          if (tried.has(hex)) return
          tried.add(hex)
          if (!isWater(ground, hex) || sea.at(hex) === Infinity) return
          for (const other of stations.values()) if (gridDistance(ground.map, other, hex) < CARRIER_APART) return
          let count = 0
          for (const other of theirs) if (gridDistance(ground.map, other, hex) <= CARRIER_REACH) count += weight(other)
          const far = sea.at(hex)
          if (count > most || (count === most && far < least)) {
            most = count
            least = far
            best = hex
          }
        })
      }
      if (best >= 0) stations.set(carrier.id, best)
    }
  }
  const carrierWing = Math.max(1, Math.round(numbers.carrierWing ?? 3))

  // -- The air -------------------------------------------------------------------

  /** How far a hex is from the nearest city of an enemy, or Infinity with none. */
  let frontOf: GameState | null = null
  let frontCities: Ground['development']['cities'] | null = null
  const fronts = new Map<number, number>()
  const frontFrom = (hex: number): number => {
    // Worked out once for each hex, for the game as it stands.
    if (frontOf !== game || frontCities !== ground.development.cities) {
      fronts.clear()
      frontOf = game
      frontCities = ground.development.cities
    }
    const kept = fronts.get(hex)
    if (kept !== undefined) return kept
    let nearest = Infinity
    // The cities of the nation its invasion is deploying against count as the enemy's: its aircraft move up before the strike.
    const aimed = invasion !== null && invasion.phase !== 'rest' ? invasion.target : -1
    for (const city of knownCities(ground, knownOf(ground, game, nation))) {
      const holder = holderOf(game, city)
      if (foe(holder) || (holder >= 0 && holder === aimed)) nearest = Math.min(nearest, gridDistance(ground.map, hex, city))
    }
    fronts.set(hex, nearest)
    return nearest
  }

  /** Does it see a gun made for aircraft on this hex? */
  const flakAt = (hex: number): boolean => othersSeen(ground, game, nation).has(hex) && (unitsByHex(game.units).get(hex) ?? []).some((other) => other.owner !== nation && isFlak(other))

  /** With an invasion on and cities of the nation it invades still to find: its aircraft look for them. */
  const airLooks = invasion !== null && invasion.phase !== 'rest' && (numbers.invadeScouts ?? 2) > 0 && citiesKnown(ground, game, nation, invasion.target).length < (game.cities[invasion.target] ?? []).length
  const hasFighter = game.units.some((unit) => unit.owner === nation && isFighter(unit))
  /** Where its aircraft are flying to look this turn. */
  const flights: number[] = []
  /**
   * Where an aircraft flies to look: the hex it has not seen that is furthest from it within its Movement, so that it is back at
   * the base it left in one more turn; within `AIR_RING` of a city it knows of the nation, and apart from where another is looking.
   */
  const flightFor = (unit: Unit): number => {
    if (!invasion) return -1
    const known = knownOf(ground, game, nation)
    if (known.all) return -1
    const theirs = citiesKnown(ground, game, nation, invasion.target)
    const reach = Math.floor(numbersOf(unit).movement)
    let best = -1
    let most = -1
    forEachWithin(ground.neighbors, unit.hex, reach, (hex) => {
      if (known.explored[hex] === 1) return
      const far = gridDistance(ground.map, unit.hex, hex)
      if (far <= most) return
      if (!theirs.some((city) => gridDistance(ground.map, city, hex) <= AIR_RING)) return
      if (flights.some((goal) => gridDistance(ground.map, goal, hex) < AIR_APART)) return
      most = far
      best = hex
    })
    return best
  }

  /**
   * The air plan (`airPlan`, PLAN.md, 13 December 2026): in a strike its bombers attack what holds every city of the nation they
   * reach, every turn, whether a unit of the force is near or not, until nothing holds them; the force walks into what is empty.
   */
  const airPlan = (numbers.airPlan ?? 0) >= 0.5
  /**
   * Its support planes that carry units of the force (`airlift`): every one with units aboard; and of the empty ones all but the
   * first, which watches; the first too in a peace with no city of the nation left to find.
   */
  const lifterIds = new Set<number>()
  if ((numbers.airlift ?? 0) >= 0.5 && invasion !== null && invasion.phase !== 'rest' && invasion.target >= 0) {
    const found = citiesKnown(ground, game, nation, invasion.target).length >= (game.cities[invasion.target] ?? []).length
    game.units
      .filter((unit) => unit.owner === nation && seatsOf(unit) > 0 && !hovers(unit))
      .sort((a, b) => a.id - b.id)
      .forEach((unit, index) => {
        if ((unit.cargo ?? []).length > 0 || index >= 1 || (deploying && found)) lifterIds.add(unit.id)
      })
  }
  /**
   * With the air plan and a plan on: where an aircraft at a base flies now to move up to a base it cannot reach this turn, the city
   * of its own nearest the nation's cities that it can be at within the turns it may stay in the air. The hex of its reach nearest
   * that city from which it still gets home; -1 with no such city, or none nearer the nation than where it is.
   */
  const ferryStop = (unit: Unit): number => {
    if (!airPlan || !invasion || invasion.phase === 'rest') return -1
    const span = numbersOf(unit).movement * airTurns(unit)
    let goal = -1
    let least = frontFrom(unit.hex)
    for (const city of game.cities[nation] ?? []) {
      const far = frontFrom(city)
      if (far >= least || gridDistance(ground.map, unit.hex, city) > span || roomToLand(game, nation, city) <= 0) continue
      least = far
      goal = city
    }
    if (goal < 0) return -1
    const bases = basesOf(game, nation)
    const reach = reachBriefly(ground, game, unit, knowledgeOf(ground, game, nation))
    let to = -1
    let gap = gridDistance(ground.map, unit.hex, goal)
    for (const hex of reach.stops) {
      const far = gridDistance(ground.map, hex, goal)
      if (far >= gap || !getsHome(ground, game, unit, hex, reach.left[hex], bases)) continue
      gap = far
      to = hex
    }
    return to
  }
  /** Where its support planes are watching from this turn: the next one watches somewhere else. */
  const watches: number[] = []
  /**
   * A support plane's turn. It carries no weapon and sees six hexes: over the land of the nation its nation invades it finds the
   * cities not yet known, in the peace before the strike, and in the strike it shows the bombers what holds the cities, which
   * they must see to attack. It stays in the air over the place that shows most while it has the turns for it, and is back at a
   * base in time. One with units aboard is on an errand of its own (the airlift, below).
   */
  const planeTurn = (id: number): void => {
    const unit = unitById(game, id)
    if (!unit || !canFly(unit) || (unit.cargo ?? []).length > 0 || lifterIds.has(id)) return
    const fly = (to: number): void => {
      const move = to >= 0 && to !== unit.hex ? moveUnit(ground, game, id, to) : null
      if (move && move.path.length >= 2) {
        game = move.game
        steps.push({ kind: 'move', unit, path: move.path, captured: move.captured, razed: move.razed, game })
      }
    }
    const home = (): void => {
      if (!isAloft(unit)) return
      // Of the cities of its own it reaches now, the one nearest the nation's cities: it moves up as it lands.
      let front = -1
      let least = Infinity
      for (const hex of basesFor(ground, game, unit, knowledgeOf(ground, game, nation))) {
        if (!ownsCity(game, nation, hex)) continue
        const far = frontFrom(hex)
        if (far < least) {
          least = far
          front = hex
        }
      }
      fly(front >= 0 ? front : wayHome(ground, game, unit, sightOf(ground, game, nation)))
    }
    if (!invasion || invasion.phase === 'rest' || invasion.target < 0) return home()
    // Its last turn in the air: it lands.
    if (isAloft(unit) && airTurns(unit) - 1 - (unit.aloft ?? 0) <= 0) return home()
    const theirs = citiesKnown(ground, game, nation, invasion.target)
    const unknown = Math.max(0, (game.cities[invasion.target] ?? []).length - theirs.length)
    const far = Math.max(1, unitWeapon(unit)?.sight ?? 1)
    const known = knownOf(ground, game, nation)
    const bombers = game.units.filter((other) => other.owner === nation && isBomber(other))
    const bases = basesOf(game, nation)
    const reach = reachBriefly(ground, game, unit, knowledgeOf(ground, game, nation))
    /** What it would show from a hex: the cities of the nation, those its bombers reach counted double in a strike; and while cities are unknown, the land not yet seen near the ones it knows. */
    const shows = (hex: number): number => {
      if (watches.some((other) => gridDistance(ground.map, other, hex) < far)) return 0
      let sum = 0
      for (const city of theirs) {
        if (gridDistance(ground.map, city, hex) > far) continue
        const inReach = airWar && bombers.some((bomber) => gridDistance(ground.map, bomber.hex, city) <= numbersOf(bomber).movement - 1)
        // In the peace a city it has looked into of late needs no second look.
        const fresh = !airWar && invasion.memo?.[city] !== undefined && game.turn - invasion.memo[city][1] < PLANE_FRESH
        sum += fresh ? 0 : inReach ? 2 : 1
      }
      if (unknown > 0 && !known.all) {
        let dark = 0
        forEachWithin(ground.neighbors, hex, far, (other) => {
          if (known.explored[other] !== 1 && theirs.some((city) => gridDistance(ground.map, city, other) <= AIR_RING)) dark++
        })
        sum += dark * PLANE_DARK
      }
      return sum
    }
    let best = -1
    let most = 0
    let room = -1
    for (const hex of [unit.hex, ...reach.stops]) {
      const left = hex === unit.hex ? unit.movesLeft : reach.left[hex]
      // Over a hex where it cannot land it must still get home in the turns it has.
      if (hex !== unit.hex && !getsHome(ground, game, unit, hex, left, bases)) continue
      const sum = shows(hex)
      if (sum > most || (sum === most && sum > 0 && left > room)) {
        best = hex
        most = sum
        room = left
      }
    }
    if (best >= 0 && most > 0) {
      watches.push(best)
      return fly(best)
    }
    // Nothing to show from anywhere it reaches. From a base it moves up: to the city of its own in reach that is nearest the
    // nation's cities, if that is nearer than where it is; or out toward them as far as it still gets home from, to look next turn.
    if (isAloft(unit)) return home()
    let base = -1
    let least = frontFrom(unit.hex)
    for (const hex of basesFor(ground, game, unit, knowledgeOf(ground, game, nation))) {
      if (!ownsCity(game, nation, hex)) continue
      const far = frontFrom(hex)
      if (far < least) {
        least = far
        base = hex
      }
    }
    if (base >= 0) return fly(base)
    const ferry = ferryStop(unit)
    if (ferry >= 0) return fly(ferry)
    if (theirs.length === 0) return
    const nearest = (hex: number): number => Math.min(...theirs.map((city) => gridDistance(ground.map, city, hex)))
    let out = -1
    let gap = nearest(unit.hex)
    for (const hex of reach.stops) {
      const far = nearest(hex)
      if (far >= gap || !getsHome(ground, game, unit, hex, reach.left[hex], bases)) continue
      gap = far
      out = hex
    }
    // Only if it comes to where it sees one of them within the turns it has in the air.
    if (out >= 0 && gap <= far + numbersOf(unit).movement) fly(out)
  }

  // -- Anti-aircraft fire -------------------------------------------------------

  /**
   * Does it pay a gun to fire: what it stands to shoot down, by its chance, against what it stands to lose? A gun that loses is
   * lost, so each is weighed by what it costs to build.
   */
  const paysToFire = (odds: Odds): boolean => odds.chance * (unitWeapon(odds.defender)?.cost ?? 0) >= (1 - odds.chance) * (unitWeapon(odds.attacker)?.cost ?? 0)
  /** The aircraft in the air that a gun could fire on from where it stands, and would: the one it has the best chance against. */
  const fireFrom = (gun: Unit): Odds | null => {
    let best: Odds | null = null
    for (const hex of targetsOf(ground, game, gun)) {
      const odds = oddsAgainst(ground, game, gun, hex)
      if (!odds || !foe(odds.defender.owner) || !isAloft(odds.defender) || !paysToFire(odds)) continue
      if (!best || odds.chance > best.chance) best = odds
    }
    return best
  }
  /**
   * An anti-aircraft gun's turn (the user, 14 December 2026: "As far as I can tell, the enemies have no counter to the attack
   * helicopter"). Until then its guns only stood in their cities: an aircraft that kept off their hex was never at risk. Now a gun
   * fires on an enemy aircraft in the air beside it, as the rules have always let it. And one with an enemy aircraft in the air
   * that it sees within its Movement drives up beside it and fires, if no enemy land unit that it sees stands beside the hex it
   * would fire from: against an aircraft a gun defends well, against a land unit it does not.
   */
  const gunTurn = (id: number): void => {
    for (let order = 0; order < MOST_ORDERS; order++) {
      const gun = unitById(game, id)
      if (!gun || winnerOf(game) !== null || isWater(ground, gun.hex) || gun.movesLeft < SPENT) return
      const fire = fireFrom(gun)
      if (fire) {
        const battle = attackHex(ground, game, id, fire.defender.hex)
        if (!battle) return
        steps.push({ kind: 'fight', report: battle.report, game: battle.game })
        game = battle.game
        continue
      }
      // Is there an aircraft to drive out for? Only one that it sees, in the air, of a nation it is at war with.
      const seen = othersSeen(ground, game, nation)
      const far = Math.floor(numbersOf(gun).movement)
      const prey = game.units.some((other) => foe(other.owner) && isAloft(other) && seen.has(other.hex) && gridDistance(ground.map, gun.hex, other.hex) <= far)
      if (!prey) return
      const reach = reachBriefly(ground, game, gun, knowledgeOf(ground, game, nation))
      const byHex = unitsByHex(game.units)
      const exposed = (hex: number): boolean => {
        for (let d = 0; d < 6; d++) {
          const beside = ground.neighbors[hex * 6 + d]
          if (beside < 0 || !seen.has(beside)) continue
          if ((byHex.get(beside) ?? []).some((other) => foe(other.owner) && isLandUnit(other) && !isAloft(other))) return true
        }
        return false
      }
      let stand = -1
      let chance = 0
      for (const hex of reach.stops) {
        if (hex === gun.hex || reach.left[hex] < ATTACK_COST || isWater(ground, hex)) continue
        const there = fireFrom({ ...gun, hex, movesLeft: reach.left[hex] })
        if (!there || there.chance <= chance) continue
        // A city of its own is as safe a place to fire from as the one it left.
        if (!ownsCity(game, nation, hex) && exposed(hex)) continue
        stand = hex
        chance = there.chance
      }
      if (stand < 0) return
      const move = moveUnit(ground, game, id, stand)
      if (!move || move.path.length < 2) return
      record(gun, move)
    }
  }
  // The guns fire before anything else of the nation moves: an aircraft shot down attacks nothing after.
  for (const id of game.units.filter((unit) => unit.owner === nation && isFlak(unit)).map((unit) => unit.id)) gunTurn(id)

  // The aircraft fly first, the hardest hitters ahead, so that the ships and the army find the way cleared. Its support planes
  // go before them all: what they show, the bombers can attack.
  // (An attack helicopter it flies nowhere: it builds none, and has one only from a game saved when there were fighters.)
  const wing = game.units
    .filter((unit) => unit.owner === nation && isAircraft(unit) && !hovers(unit))
    .sort((a, b) => Math.sign(seatsOf(b)) - Math.sign(seatsOf(a)) || numbersOf(b).attack - numbersOf(a).attack || a.id - b.id)
    .map((unit) => unit.id)
  for (const id of wing) {
    const plane = unitById(game, id)
    if (plane && seatsOf(plane) > 0) {
      planeTurn(id)
      continue
    }
    // It strikes while it has an attack and the Movement for it, and something is over the chance it asks: of the
    // enemies it can come beside this turn and the cities a bomber could bomb, each time the one furthest over.
    let struck = false
    for (let goes = 0; goes < AIR_GOES; goes++) {
      const unit = unitById(game, id)
      if (!unit || !canFly(unit) || winnerOf(game) !== null) break
      const sight = sightOf(ground, game, nation)
      let pick: Strike | null = null
      let over = -Infinity
      /** A city of the nation it strikes that it cannot see into: with nothing to attack it flies there and looks. */
      let look: Strike | null = null
      for (const strike of strikesFor(ground, game, unit, sight, BLIND_ODDS)) {
        if (!foe(strike.owner)) continue
        // In a strike its aircraft go for what holds the nation's cities, at any chance worth an attack: nothing on the ground harms
        // them but a gun made for aircraft. They leave the citizens of a city it means to take alone.
        const planned = airWar && invasion !== null && strike.owner === invasion.target
        if (planned && strike.bombs) {
          if (!seesHex(ground, sight, strike.target) && (look === null || gridDistance(ground.map, unit.hex, strike.target) < gridDistance(ground.map, unit.hex, look.target))) look = strike
          continue
        }
        // What holds a city of the nation: only where a unit of the force can walk in this turn, and at the chance its table asks.
        // An attack from the air costs fuel, and fuel money: each one is spent on a city that falls by it.
        const inCity = planned && ground.development.cityAt[strike.target] >= 0
        const walksIn = inCity && walkerNear(strike.target)
        // With the air plan: every city of the nation it reaches, every turn, at any chance worth the fuel (`airOdds`); where what
        // defends would shoot it down, a gun made for aircraft or a fighter that comes up, only at the chance it asks of any attack.
        let deadly = false
        // The chance it asks where the defender shoots it down: its table's for any attack, or the one named for this (`airDeadlyAt`).
        const dareAt = numbers.airDeadlyAt ?? numbers.attackAt
        if (inCity && airPlan) {
          const odds = defenseOf(ground, game, unit, strike.target)
          deadly = odds !== null && !fliesAway(unit, odds.defender)
          if (strike.chance * 100 < (deadly ? dareAt : (numbers.airOdds ?? AIR_PLAN_ODDS))) continue
        } else if (inCity && ((!walksIn && !walkerSoon(strike.target)) || strike.chance * 100 < (numbers.bomberMin ?? 50))) continue
        const safe = planned && (airPlan && inCity ? !deadly : !flakAt(strike.target))
        // A ship that cannot shoot it down: a failed attack costs the fuel alone, and it asks less (`shipAt`). What it strikes for its invasion comes first.
        const atShip = !safe && !strike.bombs && numbers.shipAt !== undefined && isWater(ground, strike.target) ? defenseOf(ground, game, unit, strike.target) : null
        const free = atShip !== null && isShip(atShip.defender) && fliesAway(unit, atShip.defender)
        // A fighter of a table that answers bombing goes for an enemy aircraft it sees before anything else, at the chance its table names for that.
        const hunts = isFighter(unit) && !strike.bombs && aircraftAt(strike.target)
        const here = hunts
          ? strike.chance - (numbers.bomberOdds ?? 25) / 100 + 2
          : strike.chance - (safe ? AIR_ODDS : (strike.bombs ? numbers.bombAt : deadly ? dareAt : free ? (numbers.shipAt ?? numbers.attackAt) : numbers.attackAt) / 100) + (safe ? 1 + cityFirst(strike.target) : 0) - (inCity && !walksIn ? AHEAD_LESS : 0)
        if (here > over) {
          pick = strike
          over = here
        }
      }
      if ((!pick || over < 0) && look && look.from !== unit.hex) {
        const move = moveUnit(ground, game, id, look.from)
        if (!move || move.path.length < 2) break
        game = move.game
        steps.push({ kind: 'move', unit, path: move.path, captured: move.captured, razed: move.razed, game })
        continue
      }
      if (!pick || over < 0) break
      if (pick.from !== unit.hex) {
        const move = moveUnit(ground, game, id, pick.from)
        if (!move || move.path.length < 2) break
        game = move.game
        steps.push({ kind: 'move', unit, path: move.path, captured: move.captured, razed: move.razed, game })
        // Stopped short by something it had not seen: it looks again from where it is.
        if (move.path[move.path.length - 1] !== pick.from) continue
      }
      if (pick.bombs) {
        const bombing = bombCity(ground, game, id, pick.target)
        if (!bombing) break
        steps.push({ kind: 'bomb', report: bombing.report, game: bombing.game })
        game = bombing.game
        ground = bombing.ground
      } else {
        const battle = attackHex(ground, game, id, pick.target)
        if (!battle) break
        steps.push({ kind: 'fight', report: battle.report, game: battle.game })
        game = battle.game
      }
      struck = true
    }
    const unit = unitById(game, id)
    if (!unit || !canFly(unit) || winnerOf(game) !== null) continue
    // In the air it makes for a base: the one it reaches now, or as near one as it gets.
    if (isAloft(unit)) {
      // In a strike it lands as far forward as it can: in the city of its nation nearest the enemy's cities that it reaches now and
      // that a land unit of its own holds, one taken this turn as well. From seven hexes off a bomber has the Movement for one
      // attack a turn; from two or three, for all it carries.
      let forward = -1
      // (With the air plan, in the peace before the strike too: so it moves up to a base it could not reach in one turn.)
      if ((airWar || (airPlan && deploying)) && (numbers.landForward ?? 1) >= 0.5) {
        let least = Infinity
        for (const hex of basesFor(ground, game, unit, knowledgeOf(ground, game, nation))) {
          if (!ownsCity(game, nation, hex) || (striking && !(unitsByHex(game.units).get(hex) ?? []).some((other) => other.owner === nation && isLandUnit(other)))) continue
          const far = frontFrom(hex)
          if (far < least) {
            least = far
            forward = hex
          }
        }
      }
      const to = forward >= 0 ? forward : wayHome(ground, game, unit, sightOf(ground, game, nation))
      const move = to >= 0 ? moveUnit(ground, game, id, to) : null
      if (move && move.path.length >= 2) {
        game = move.game
        steps.push({ kind: 'move', unit, path: move.path, captured: move.captured, razed: move.razed, game })
      }
      continue
    }
    if (struck) continue
    // A bomber on land goes aboard a carrier of its nation that has water to lie in off the cities of the nation it invades, while
    // the carrier has fewer bombers than it takes: the carrier brings it within reach of them.
    if (isBomber(unit) && !isWater(ground, unit.hex) && stations.size > 0) {
      let deck = -1
      for (const hex of basesFor(ground, game, unit, knowledgeOf(ground, game, nation))) {
        if (!isWater(ground, hex)) continue
        const ship = carriers.map((carrier) => unitById(game, carrier.id)).find((carrier) => !!carrier && carrier.hex === hex && stations.has(carrier.id))
        if (!ship || aboardOf(ship) >= carrierWing) continue
        if (deck < 0 || gridDistance(ground.map, unit.hex, hex) < gridDistance(ground.map, unit.hex, deck)) deck = hex
      }
      if (deck >= 0) {
        const move = moveUnit(ground, game, id, deck)
        if (move && move.path.length >= 2) {
          game = move.game
          steps.push({ kind: 'move', unit, path: move.path, captured: move.captured, razed: move.razed, game })
          continue
        }
      }
    }
    // No deck in reach, and a carrier of its nation waits on the water with room (`carrierPlan`): to the city of its own nearest it.
    if (carrierPlan && isBomber(unit) && !isWater(ground, unit.hex) && stations.size > 0) {
      const waiting = carriers
        .map((carrier) => unitById(game, carrier.id))
        .filter((carrier): carrier is Unit => !!carrier && stations.has(carrier.id) && isWater(ground, carrier.hex) && aboardOf(carrier) < carrierWing)
      let to = -1
      let least = Math.min(...waiting.map((carrier) => gridDistance(ground.map, unit.hex, carrier.hex)))
      // Not when it is as near the nation's cities where it stands as the carrier will lie.
      const useful = waiting.some((carrier) => frontFrom(stations.get(carrier.id) ?? carrier.hex) < frontFrom(unit.hex))
      if (useful && least > numbersOf(unit).movement) {
        for (const hex of basesFor(ground, game, unit, knowledgeOf(ground, game, nation))) {
          if (!ownsCity(game, nation, hex)) continue
          const far = Math.min(...waiting.map((carrier) => gridDistance(ground.map, hex, carrier.hex)))
          if (far < least) {
            least = far
            to = hex
          }
        }
        if (to >= 0) {
          const move = moveUnit(ground, game, id, to)
          if (move && move.path.length >= 2) {
            game = move.game
            steps.push({ kind: 'move', unit, path: move.path, captured: move.captured, razed: move.razed, game })
            continue
          }
        }
      }
    }
    // A bomber aboard a carrier stays aboard: the carrier is its way to the front.
    if (isBomber(unit) && isWater(ground, unit.hex)) continue
    // With an invasion on and cities of the nation still to find, a fighter flies out over its land to look, and comes back next turn.
    // With no fighter, in the peace before the strike, a bomber does.
    if (airLooks && (isFighter(unit) || (!hasFighter && !airWar)) && flights.length < AIR_SCOUTS) {
      const goal = flightFor(unit)
      if (goal >= 0) {
        const move = moveUnit(ground, game, id, goal)
        if (move && move.path.length >= 2) {
          flights.push(goal)
          game = move.game
          steps.push({ kind: 'move', unit, path: move.path, captured: move.captured, razed: move.razed, game })
          continue
        }
      }
    }
    // Nothing to attack: to the city of its nation it can reach that is nearest an enemy city, if that is nearer than where it is.
    let base = -1
    let least = frontFrom(unit.hex)
    for (const hex of basesFor(ground, game, unit, knowledgeOf(ground, game, nation))) {
      if (!ownsCity(game, nation, hex)) continue
      const far = frontFrom(hex)
      if (far < least) {
        least = far
        base = hex
      }
    }
    if (base < 0) base = ferryStop(unit)
    // With the air plan, in a strike, a bomber that reaches nothing from any base it has (`airForward`): it flies out toward the
    // nearest city of the nation that somebody holds, as far as it still gets home from, and stays in the air there. Next turn the
    // cities its force took this turn are bases of its own: it attacks from where it is and lands in one of them; with none, it
    // flies home. A turn is lost at worst.
    if (base < 0 && airPlan && airWar && invasion && isBomber(unit) && attacksLeft(unit) > 0 && (numbers.airForward ?? 0) >= 0.5) {
      const sight = sightOf(ground, game, nation)
      let goal = -1
      let near = Infinity
      for (const city of citiesKnown(ground, game, nation, invasion.target)) {
        const holders = seesHex(ground, sight, city) ? holdersAt(ground, game, nation, city) : (invasion.memo?.[city]?.[2] ?? 1)
        const far = gridDistance(ground.map, unit.hex, city)
        if (holders > 0 && far < near) {
          near = far
          goal = city
        }
      }
      if (goal >= 0) {
        const bases = basesOf(game, nation)
        const reach = reachBriefly(ground, game, unit, knowledgeOf(ground, game, nation))
        let gap = near
        for (const hex of reach.stops) {
          const far = gridDistance(ground.map, hex, goal)
          if (far < 1 || far >= gap || !getsHome(ground, game, unit, hex, reach.left[hex], bases)) continue
          gap = far
          base = hex
        }
      }
    }
    const move = base >= 0 ? moveUnit(ground, game, id, base) : null
    if (move && move.path.length >= 2) {
      game = move.game
      steps.push({ kind: 'move', unit, path: move.path, captured: move.captured, razed: move.razed, game })
    }
  }

  // -- Exploring -----------------------------------------------------------------

  /**
   * Where a unit that explores goes: the hex on the edge of what the nation has seen that it can get to soonest (land for a unit on
   * land, water for a ship), for a unit on land no further than `scoutReach` from a city of the nation. -1 with nothing left to see.
   */
  const edgeFor = (unit: Unit): number => {
    const mobility = mobilityOf(unit)
    if (mobility === null) return -1
    const known = knownOf(ground, game, nation)
    if (known.all) return -1
    const ship = isShip(unit)
    const mine = game.cities[nation] ?? []
    const reach = numbers.scoutReach ?? 20
    // On a land where it has a city, that is. On any other land a scout goes as far as there is land to see.
    const lands = landsKnown(ground, known)
    const near = (hex: number): boolean => !mine.some((city) => lands[city] === lands[hex]) || mine.some((city) => gridDistance(ground.map, city, hex) <= reach)
    const cost = costTo(unit.hex, mobility)
    // A hut it knows of, no further off than its table has a scout go for one, comes before the edge: the nearest it can get to.
    const hutReach = numbers.hutReach ?? 6
    if (!ship && hutReach > 0) {
      let hut = -1
      for (const hex of game.huts ?? []) {
        if (known.explored[hex] !== 1 || gridDistance(ground.map, unit.hex, hex) > hutReach || cost.at(hex) === Infinity) continue
        if (hut < 0 || cost.at(hex) < cost.at(hut)) hut = hex
      }
      if (hut >= 0) return hut
    }
    if (ship && spreads) {
      const apart = (hex: number): boolean => {
        for (const [other, edge] of seaEdges) if (other !== unit.id && gridDistance(ground.map, edge, hex) < SCOUTS_APART) return false
        return true
      }
      const own = nearestEdge(ground, known, cost, true, unit.hex, apart)
      const edge = own >= 0 ? own : nearestEdge(ground, known, cost, true, unit.hex)
      if (edge >= 0) seaEdges.set(unit.id, edge)
      return edge
    }
    return nearestEdge(ground, known, cost, ship, unit.hex, ship ? undefined : near)
  }
  /** Does it look for a nation it has met and not found, or is it alone (share.ts)? Then its ships that explore spread out, each to an edge of the known sea of its own. */
  const seeking = isSeeking(ground, game, nation, table)
  const spreads = seeking || isAlone(game, nation, table)
  /** Its warship that explores does that first, and lies beside an enemy only with nothing left to explore (`seekScouts`). */
  const looksFirst = (numbers.seekScouts ?? 0) >= 0.5
  const SCOUTS_APART = 8
  const seaEdges = new Map<number, number>()
  /** Its ships that explore: the first `seaScouts` of them. */
  const seaScoutIds = new Set(
    game.units
      .filter((unit) => unit.owner === nation && isShip(unit) && !(looksFirst && hangarOf(unit) > 0))
      // The oldest; for a nation alone or seeking another, its ships for deep water before those that keep to the coast.
      .sort((a, b) => (spreads ? Number(unitWeapon(b)?.deepWater === true) - Number(unitWeapon(a)?.deepWater === true) : 0) || a.id - b.id)
      .map((unit) => unit.id)
      .slice(0, knownAtStart.all ? 0 : seaScoutsOf(game, nation, table, seeking)),
  )

  // -- The sea -------------------------------------------------------------------

  /** The water beside a hex that a ship can get to soonest, or -1. `sea` is what it costs the ship to sail everywhere. */
  const berthBeside = (hex: number, sea: Spread): number => {
    let best = -1
    for (let d = 0; d < 6; d++) {
      const beside = ground.neighbors[hex * 6 + d]
      if (beside < 0 || !isWater(ground, beside) || sea.at(beside) === Infinity) continue
      if (best < 0 || sea.at(beside) < sea.at(best)) best = beside
    }
    return best
  }

  /** Move a ship as near a hex as it can get this turn. Says whether it moved. */
  const sail = (unit: Unit, target: number): boolean => {
    const mobility = mobilityOf(unit)
    if (mobility === null || unit.movesLeft < SPENT || unit.hex === target) return false
    const cost = costTo(target, mobility)
    const from = cost.at(unit.hex)
    if (from === Infinity) return false
    const reach = reachBriefly(ground, game, unit, knowledgeOf(ground, game, nation))
    let best = -1
    for (const hex of reach.stops) {
      if (hex === unit.hex || !(cost.at(hex) < from)) continue
      if (best < 0 || cost.at(hex) < cost.at(best) || (cost.at(hex) === cost.at(best) && reach.left[hex] > reach.left[best])) best = hex
    }
    if (best < 0) return false
    const move = moveUnit(ground, game, unit.id, best)
    if (!move || move.path.length < 2) return false
    record(unit, move)
    return true
  }

  /** Send a ship to the nearest port of its nation on open sea. */
  const makePort = (unit: Unit, sea: Spread): void => {
    if (ownsCity(game, nation, unit.hex)) return
    let best = -1
    for (const hex of seaPorts(ground, game, nation)) {
      if (sea.at(hex) < Infinity && (best < 0 || sea.at(hex) < sea.at(best))) best = hex
    }
    if (best >= 0) sail(unit, best)
  }

  /** The cities it could take, free or an enemy's, nearest a hex first. */
  const prizesFrom = (from: number): number[] =>
    knownCities(ground, knownOf(ground, game, nation))
      .filter((hex) => holderOf(game, hex) < 0 || foe(holderOf(game, hex)))
      .sort((a, b) => gridDistance(ground.map, from, a) - gridDistance(ground.map, from, b) || a - b)

  /** The ferry a warship escorts, by the hex it is on, or -1: the first `escorts` warships, each the ferry at sea with soldiers aboard nearest it. */
  const escortOf = (unit: Unit): number => {
    const escorts = Math.round(numbers.escorts ?? 0)
    if (escorts <= 0) return -1
    const warships = game.units.filter((other) => other.owner === nation && isShip(other) && carriesOf(other) === 0).map((other) => other.id).sort((a, b) => a - b)
    if (warships.indexOf(unit.id) >= escorts) return -1
    let best = -1
    for (const other of game.units) {
      if (other.owner !== nation || !isShip(other) || carriesOf(other) === 0 || !isWater(ground, other.hex)) continue
      if (seaPorts(ground, game, nation).some((port) => gridDistance(ground.map, other.hex, port) <= 1)) continue
      if (!game.units.some((aboard) => aboard.owner === nation && aboard.hex === other.hex && soldiers(aboard))) continue
      if (best < 0 || gridDistance(ground.map, unit.hex, other.hex) < gridDistance(ground.map, unit.hex, best)) best = other.hex
    }
    return best
  }

  /**
   * A ship fires on a city beside it with nobody in it. As its bombers do, it leaves the citizens of a nation it invades alone:
   * it means to have them. Says whether it fired.
   */
  const shells = (unit: Unit): boolean => {
    if ((numbers.shells ?? 1) < 0.5) return false
    const city = shellTargets(ground, game, unit).find((hex) => foe(holderOf(game, hex)) && !(invasion !== null && invasion.phase !== 'rest' && holderOf(game, hex) === invasion.target))
    const shelling = city === undefined ? null : shellCity(ground, game, unit.id, city)
    if (!shelling) return false
    steps.push({ kind: 'bomb', report: shelling.report, game: shelling.game })
    game = shelling.game
    return true
  }

  /** A warship's turn: it fights what is beside it at the chance it asks, and otherwise lies beside the nearest enemy it sees, or off the nearest enemy city on the coast. */
  const cruise = (id: number): void => {
    for (let order = 0; order < MOST_ORDERS; order++) {
      const unit = unitById(game, id)
      const mobility = unit ? mobilityOf(unit) : null
      if (!unit || mobility === null || winnerOf(game) !== null) return
      const fight = fightFor(unit)
      if (fight && fight.over >= 0) {
        const battle = attackHex(ground, game, id, fight.odds.defender.hex)
        if (!battle) return
        steps.push({ kind: 'fight', report: battle.report, game: battle.game })
        game = battle.game
        continue
      }
      if (unit.movesLeft < SPENT) return
      const sea = costTo(unit.hex, mobility)
      // An escort keeps beside a ferry of its nation that is at sea with soldiers aboard.
      const convoy = escortOf(unit)
      if (convoy >= 0) {
        if (gridDistance(ground.map, unit.hex, convoy) <= 1) return
        const beside = berthBeside(convoy, sea)
        if (beside < 0 || !sail(unit, beside)) return
        continue
      }
      // A ship that explores looks on: beside an enemy it cannot beat it would lie for good.
      if (looksFirst && seaScoutIds.has(unit.id)) {
        const edge = edgeFor(unit)
        if (edge >= 0) {
          if (!sail(unit, edge)) return
          continue
        }
      }
      if (shells(unit)) continue
      const sight = sightOf(ground, game, nation)
      const seen = game.units
        .filter((other) => foe(other.owner) && sight.visible[other.hex] === 1 && seesUnit(ground, sight, other))
        .sort((a, b) => gridDistance(ground.map, unit.hex, a.hex) - gridDistance(ground.map, unit.hex, b.hex) || a.id - b.id)
      let station = -1
      for (const other of seen.slice(0, FOES_WEIGHED)) {
        station = berthBeside(other.hex, sea)
        if (station >= 0) break
      }
      if (station < 0) {
        for (const city of prizesFrom(unit.hex).filter((hex) => holderOf(game, hex) >= 0).slice(0, CITIES_WEIGHED)) {
          station = berthBeside(city, sea)
          if (station >= 0) break
        }
      }
      // Nobody to fight and nowhere to lie: a ship that explores makes for the edge of the sea it knows, and any other for home.
      if (station < 0) {
        const edge = seaScoutIds.has(unit.id) ? edgeFor(unit) : -1
        if (edge < 0) return makePort(unit, sea)
        if (!sail(unit, edge)) return
        continue
      }
      if (station === unit.hex || !sail(unit, station)) return
    }
  }

  /** Is a unit one that goes over the sea to fight: armed, for the field, and no guard? */
  const sails = (unit: Unit): boolean => unit.owner === nation && soldiers(unit) && !holdsCities(unit.soldier) && !isFlak(unit) && !guards.has(unit.id)

  /**
   * Its soldiers for over the sea while it has cities to march to as well (`seaShare`): so many in a hundred of its field units, the
   * same ones from turn to turn, while its ferries can land soldiers near a city to take on another land than its first city's.
   */
  const seaShare = numbers.seaShare ?? 0
  const homeLand = (): number => {
    const from = ownsCity(game, nation, game.home[nation] ?? -1) ? game.home[nation] : (game.cities[nation]?.[0] ?? -1)
    return from >= 0 ? landsKnown(ground, knownOf(ground, game, nation))[from] : -2
  }
  let seaWarKnown: boolean | null = null
  const seaWar = (): boolean => (seaWarKnown ??= seaShare > 0 && liesAbroad(ground, game, nation))
  const marine = (unit: Unit): boolean => seaShare > 0 && sails(unit) && (unit.id * 37) % 100 < seaShare
  /** Is this one of them, still on the land of its first city with a war over the sea to go to? */
  const boundOver = (unit: Unit): boolean => marine(unit) && !isWater(ground, unit.hex) && landsKnown(ground, knownOf(ground, game, nation))[unit.hex] === homeLand() && seaWar()

  /** The lands where the nation it strikes has a city that it knows of. */
  const strikeLands = new Set<number>()
  if (invasion && invasion.phase !== 'rest') {
    const lands = landsKnown(ground, knownOf(ground, game, nation))
    for (const hex of citiesKnown(ground, game, nation, invasion.target)) strikeLands.add(lands[hex])
  }
  /** Is this a unit of a strike over the sea that stands on a land with no city of the nation's to go for: it waits for a ship. */
  const seaBound = (unit: Unit): boolean =>
    invasion !== null && invasion.phase !== 'rest' && invasion.bySea && invader(unit) && !isWater(ground, unit.hex) && !strikeLands.has(landsKnown(ground, knownOf(ground, game, nation))[unit.hex])

  /** The place over the sea its Settlers go for, or -1; and whether a unit is Settlers bound there. */
  const colony = colonySite(ground, game, nation, table)
  const improveLeft = colony >= 0 && landToImprove(ground, game, nation)
  const colonist = (unit: Unit): boolean =>
    colony >= 0 && unit.owner === nation && isSettlers(unit) && !unit.job && colonyFor(ground, game, nation, table, unit.hex, improveLeft) >= 0

  /** The units that wait near a hex for a ship, on land within two hexes: field units while every city to take lies over the sea, and Settlers bound over it. */
  const waitingNear = (hex: number): number => {
    let count = 0
    forEachWithin(ground.neighbors, hex, BOARDING_REACH, (near) => {
      if (isWater(ground, near)) return
      for (const unit of game.units) if (unit.hex === near && ((sails(unit) && overseas()) || boundOver(unit) || seaBound(unit) || colonist(unit) || explorerIds.has(unit.id))) count++
    })
    return count
  }

  /** Where a ship lands the Settlers it carries: the water beside the shore from which the place is nearest on foot, or -1. */
  const colonyLanding = (sea: Spread): number => {
    if (colony < 0) return -1
    const land = landsKnown(ground, knownOf(ground, game, nation))
    const walk = costTo(colony, 'foot')
    const held = othersSeen(ground, game, nation)
    let best = -1
    let least = Infinity
    forEachWithin(ground.neighbors, colony, SHORE_REACH, (hex) => {
      if (land[hex] !== land[colony] || ground.development.cityAt[hex] >= 0 || held.has(hex) || walk.at(hex) === Infinity) return
      const berth = berthBeside(hex, sea)
      if (berth < 0) return
      const cost = sea.at(berth) + 3 * walk.at(hex)
      if (cost < least) {
        least = cost
        best = berth
      }
    })
    return best
  }

  /** Where a ferry lands the soldiers it carries: the water beside the shore nearest a city they can take, or -1. */
  const landingFor = (unit: Unit, sea: Spread): number => {
    const held = othersSeen(ground, game, nation)
    let best = -1
    let least = Infinity
    // Soldiers sent over the sea with cities to march to at home are not landed on their own land again.
    const lands = landsKnown(ground, knownOf(ground, game, nation))
    const home = seaShare > 0 && !overseas() ? homeLand() : -2
    // The force of an invasion is landed by the cities of the nation it is for, at peace or at war: each ship by another of the nearest.
    let struck: number[] = []
    if (invasion !== null && invasion.phase !== 'rest' && invasion.bySea) {
      struck = citiesKnown(ground, game, nation, invasion.target).sort((a, b) => gridDistance(ground.map, unit.hex, a) - gridDistance(ground.map, unit.hex, b) || a - b)
      const turn = unit.id % Math.max(1, Math.min(struck.length, LANDINGS))
      struck = [...struck.slice(turn), ...struck.slice(0, turn)]
    }
    for (const city of (struck.length > 0 ? struck : prizesFrom(unit.hex).filter((hex) => lands[hex] !== home)).slice(0, FOES_WEIGHED)) {
      // The city of a nation at peace is closed, and no way is reckoned to it: the land it stands on is taken for the way.
      const walk = struck.length > 0 ? null : costTo(city, 'foot')
      forEachWithin(ground.neighbors, city, LANDING_REACH, (land) => {
        if (isWater(ground, land) || ground.development.cityAt[land] >= 0 || held.has(land)) return
        const steps = walk ? walk.at(land) : lands[land] === lands[city] ? gridDistance(ground.map, land, city) : Infinity
        if (steps === Infinity) return
        const berth = berthBeside(land, sea)
        if (berth < 0) return
        const cost = sea.at(berth) + 3 * steps
        if (cost < least) {
          least = cost
          best = berth
        }
      })
      if (best >= 0) break
    }
    return best
  }

  /** Do all the cities it could take lie over the sea? Worked out once a turn, and only if it has a ferry. */
  let overseasKnown: boolean | null = null
  const overseas = (): boolean => (overseasKnown ??= liesOverseas(ground, game, nation, table))

  /**
   * Its explorers: field units it ships to a land where it has no city and there is something to explore, as its table says
   * (`explorers`), once its scouts have nothing left to explore from its first city. The fastest of those at home, and those at sea already; none
   * while it has as many units on such lands as it keeps there, or an army to carry over.
   */
  const ownLands = new Set((game.cities[nation] ?? []).map((city) => landAtStart[city]))
  /** The shores it knows of lands where it has no city that have something to explore. */
  const farShores: number[] = []
  const explorerIds = new Set<number>()
  const explorers = knownAtStart.all ? 0 : Math.max(0, Math.round(numbers.explorers ?? 1))
  if (explorers > 0 && game.units.some((unit) => unit.owner === nation && isShip(unit) && carriesOf(unit) > 0) && edgeLands.size > 0 && !landToExplore(ground, game, nation, table)) {
    for (let hex = 0; hex < landAtStart.length; hex++) {
      const land = landAtStart[hex]
      if (land < 0 || ownLands.has(land) || !edgeLands.has(land) || ground.development.cityAt[hex] >= 0) continue
      for (let d = 0; d < 6; d++) {
        const beside = ground.neighbors[hex * 6 + d]
        if (beside >= 0 && isWater(ground, beside) && knownAtStart.explored[beside] === 1) {
          farShores.push(hex)
          break
        }
      }
    }
    if (farShores.length > 0 && !overseas() && !seaWar()) {
      const mine = game.units.filter((unit) => unit.owner === nation && sails(unit))
      const abroad = mine.filter((unit) => !isWater(ground, unit.hex) && !ownLands.has(landAtStart[unit.hex])).length
      const fit = mine
        .filter((unit) => isWater(ground, unit.hex) || ownLands.has(landAtStart[unit.hex]))
        .sort((a, b) => Number(isWater(ground, b.hex)) - Number(isWater(ground, a.hex)) || numbersOf(b).movement - numbersOf(a).movement || a.id - b.id)
      for (const unit of fit.slice(0, Math.max(0, explorers - abroad))) explorerIds.add(unit.id)
    }
  }
  /** Where a ship lands the explorers it carries: the water beside the nearest such shore that nobody it sees holds, or -1. */
  const exploreLanding = (sea: Spread): number => {
    const held = othersSeen(ground, game, nation)
    let best = -1
    let least = Infinity
    for (const hex of farShores) {
      if (held.has(hex)) continue
      const berth = berthBeside(hex, sea)
      if (berth >= 0 && sea.at(berth) < least) {
        least = sea.at(berth)
        best = berth
      }
    }
    return best
  }

  /**
   * A ferry's turn. With soldiers aboard it sails for the shore nearest a
   * city they can take; beside its own port with room to spare it waits
   * for those still on their way, but not for ever. Empty, it lies off the
   * port where the most field units wait, while every city to take lies
   * over the sea. With nothing to do it goes home.
   */
  const ferry = (id: number): void => {
    const unit = unitById(game, id)
    const mobility = unit ? mobilityOf(unit) : null
    if (!unit || mobility === null || unit.movesLeft < SPENT || winnerOf(game) !== null) return
    const sea = costTo(unit.hex, mobility)
    const ports = seaPorts(ground, game, nation)
    const aboard = isWater(ground, unit.hex) ? game.units.filter((other) => other.owner === nation && other.hex === unit.hex && isLandUnit(other)).length : 0
    if (aboard > 0) {
      // Settlers aboard: for the place over the sea. Soldiers only: for the shore nearest a city they can take.
      const settlers = game.units.some((other) => other.owner === nation && other.hex === unit.hex && isSettlers(other))
      // Explorers only: for the nearest shore of a land with something to explore.
      const exploring = !settlers && game.units.every((other) => other.owner !== nation || other.hex !== unit.hex || !isLandUnit(other) || explorerIds.has(other.id))
      if (holding && !settlers && !exploring) {
        // The force waits aboard (invasion.ts): off its port until the war, then with the first carrier off the nation's coast.
        const station = bombing ? ([...stations.values()][0] ?? -1) : -1
        if (station >= 0 && unit.hex !== station) sail(unit, station)
        return
      }
      const landing = settlers ? colonyLanding(sea) : exploring ? exploreLanding(sea) : landingFor(unit, sea)
      // Nowhere to land them: back to port, where they step off.
      if (landing < 0) return makePort(unit, sea)
      // There already: they land this turn.
      if (landing === unit.hex) return
      const atHome = ports.some((hex) => gridDistance(ground.map, unit.hex, hex) === 1)
      const room = roomAboard(game, nation, unit.hex) > 0
      const waits = atHome && room && waitingNear(unit.hex) > 0 && (game.turn + unit.id) % FERRY_PATIENCE !== 0
      // With soldiers: until it has the landing force its table asks, or is full.
      const short = atHome && room && !settlers && !exploring && aboard < Math.round(numbers.landing ?? 1) && (game.turn + unit.id) % FORCE_PATIENCE !== 0
      if (!waits && !short) sail(unit, landing)
      return
    }
    if (colony >= 0 || overseas() || seaWar() || explorerIds.size > 0 || (invasion !== null && invasion.bySea && invasion.phase !== 'rest')) {
      let muster = -1
      let most = 0
      for (const hex of ports) {
        const waiting = waitingNear(hex)
        const berth = waiting > most ? berthBeside(hex, sea) : -1
        if (berth >= 0) {
          most = waiting
          muster = berth
        }
      }
      if (muster >= 0) {
        if (unit.hex !== muster) sail(unit, muster)
        return
      }
    }
    // Nobody to carry: a ship that explores makes for the edge of the sea it knows.
    if (seaScoutIds.has(unit.id)) {
      for (let order = 0; order < MOST_ORDERS; order++) {
        const now = unitById(game, id)
        const edge = now && now.movesLeft >= SPENT ? edgeFor(now) : -1
        if (!now || edge < 0 || !sail(now, edge)) break
      }
      if (unitById(game, id)?.hex !== unit.hex) return
    }
    makePort(unit, sea)
  }

  /**
   * Has a carrier on this water a place for one more land unit of the force (`carrierPlan`)? Its eight places are shared: the
   * places of its bombers, aboard or still to come, are kept for them. ("At war they should wait on carriers and ships.")
   */
  const deckRoom = (hex: number): boolean => {
    if (!carrierPlan || !holding) return false
    const decks = game.units.filter((other) => other.owner === nation && other.hex === hex && hangarOf(other) > 0).length
    if (decks === 0) return false
    const bombers = game.units.filter((other) => other.owner === nation && other.hex === hex && isAircraft(other) && !isAloft(other)).length
    return roomToLand(game, nation, hex) - Math.max(0, decks * carrierWing - bombers) > 0
  }

  /** Put a field unit that waits for a ship aboard one beside it, or send it toward the nearest port on open sea it can get to. */
  const embark = (unit: Unit): void => {
    for (let d = 0; d < 6; d++) {
      const beside = ground.neighbors[unit.hex * 6 + d]
      if (beside < 0 || !isWater(ground, beside) || (roomAboard(game, nation, beside) <= 0 && !deckRoom(beside))) continue
      const move = moveUnit(ground, game, unit.id, beside)
      if (!move || move.path.length < 2) continue
      record(unit, move)
      return
    }
    const mobility = mobilityOf(unit)
    if (mobility === null) return
    const near = seaPorts(ground, game, nation).sort((a, b) => gridDistance(ground.map, unit.hex, a) - gridDistance(ground.map, unit.hex, b) || a - b)
    for (const port of near.slice(0, CITIES_WEIGHED)) {
      if (port === unit.hex) return
      if (costTo(port, mobility).at(unit.hex) < Infinity) {
        advance(unit, port)
        return
      }
    }
  }

  const fleet = game.units.filter((unit) => unit.owner === nation && isShip(unit))
  // The warships first, the hardest hitters ahead, so that the ferries find the way cleared.
  /**
   * A carrier's turn. With bombers aboard it sails to the water where it lies for the invasion, and stays there. Empty, it sails to
   * the water beside the city of its nation where most bombers stand, and takes them aboard: they fly to it at the start of the
   * next turn. With no invasion on, or no water to lie in, it makes for port.
   */
  const carrierTurn = (id: number): void => {
    const unit = unitById(game, id)
    const mobility = unit ? mobilityOf(unit) : null
    if (!unit || mobility === null || unit.movesLeft < SPENT) return
    const sea = costTo(unit.hex, mobility)
    const station = stations.get(id) ?? -1
    if (station < 0) return makePort(unit, sea)
    // With land units of the force aboard, in the strike, it puts them ashore as a ferry does, and comes back to where it lies.
    if (carrierPlan && striking && isWater(ground, unit.hex) && game.units.some((other) => other.owner === nation && other.hex === unit.hex && isLandUnit(other))) {
      const landing = landingFor(unit, sea)
      if (landing >= 0) {
        if (landing !== unit.hex) sail(unit, landing)
        return
      }
    }
    if (aboardOf(unit) > 0) {
      // It waits a few turns off its port for the bombers still to come, in a peace.
      const wanted = Math.min(carrierWing, game.units.filter((other) => other.owner === nation && isBomber(other)).length)
      const atHome = seaPorts(ground, game, nation).some((hex) => gridDistance(ground.map, unit.hex, hex) === 1)
      if (carrierPlan && !airWar && atHome && aboardOf(unit) < wanted && (game.turn + id) % CARRIER_PATIENCE !== 0) return
      if (unit.hex !== station) sail(unit, station)
      return
    }
    let berth = -1
    let most = 0
    for (const city of game.cities[nation] ?? []) {
      const count = game.units.filter((other) => other.owner === nation && other.hex === city && isBomber(other) && !isAloft(other)).length
      if (count === 0) continue
      const beside = berthBeside(city, sea)
      if (beside < 0) continue
      if (count > most || (count === most && sea.at(beside) < sea.at(berth))) {
        most = count
        berth = beside
      }
    }
    // No bomber stands in a city by the sea: with the carrier plan it lies off its port nearest the bombers, on the water, where
    // they can come aboard (a carrier in port is a city to them, and takes nobody anywhere).
    if (berth < 0 && carrierPlan) {
      const wing = game.units.filter((other) => other.owner === nation && isBomber(other) && !isWater(ground, other.hex))
      let least = Infinity
      for (const port of seaPorts(ground, game, nation)) {
        const beside = berthBeside(port, sea)
        if (beside < 0) continue
        let far = sea.at(beside) / 1000
        for (const bomber of wing) far += gridDistance(ground.map, port, bomber.hex)
        if (far < least) {
          least = far
          berth = beside
        }
      }
    }
    if (berth < 0) return makePort(unit, sea)
    if (unit.hex !== berth) sail(unit, berth)
  }
  for (const ship of fleet.filter((unit) => hangarOf(unit) > 0)) carrierTurn(ship.id)
  for (const ship of fleet.filter((unit) => carriesOf(unit) === 0 && hangarOf(unit) === 0).sort((a, b) => numbersOf(b).attack - numbersOf(a).attack || a.id - b.id)) cruise(ship.id)
  /** A ship that carries and can fight (the frigate), with nobody aboard: it attacks what a warship would, at the same chance (`broadside`). */
  const broadside = (id: number): void => {
    if ((numbers.broadside ?? 1) < 0.5) return
    for (let order = 0; order < MOST_ORDERS; order++) {
      const unit = unitById(game, id)
      if (!unit || unit.movesLeft < SPENT || numbersOf(unit).attack <= 0 || winnerOf(game) !== null) return
      // With soldiers aboard it risks them too: it carries them where they are going.
      if (isWater(ground, unit.hex) && game.units.some((other) => other.owner === nation && other.hex === unit.hex && isLandUnit(other))) return
      const fight = fightFor(unit)
      if (!fight || fight.over < 0) {
        if (shells(unit)) continue
        return
      }
      const battle = attackHex(ground, game, id, fight.odds.defender.hex)
      if (!battle) return
      steps.push({ kind: 'fight', report: battle.report, game: battle.game })
      game = battle.game
    }
  }
  for (const ship of fleet.filter((unit) => carriesOf(unit) > 0)) {
    broadside(ship.id)
    ferry(ship.id)
  }
  const hasFerry = fleet.some((unit) => carriesOf(unit) > 0)

  // -- The field -----------------------------------------------------------------

  const army = game.units
    // An anti-aircraft gun stays in the city it was built for.
    .filter((unit) => unit.owner === nation && soldiers(unit) && !guards.has(unit.id) && !(isFlak(unit) && ownsCity(game, nation, unit.hex)))
    // The hardest hitters go first, so the others find the way cleared.
    .sort((a, b) => numbersOf(b).attack - numbersOf(a).attack || a.id - b.id)
    .map((unit) => unit.id)

  // The campaign: chosen, kept or given up, by what the field army is now.
  const fieldArmy = army.map((id) => unitById(game, id)).filter((unit): unit is Unit => !!unit && !isFlak(unit) && !posted.has(unit.id))
  fieldUnits = fieldArmy.length
  campaign = planCampaign(ground, game, nation, table, fieldArmy, foe, shutAt, shutKey)
  game = withCampaign(game, nation, campaign)

  // Its scouts: the fastest of its field units that stand on a land with something left to explore, as many as its table keeps
  // exploring. Each explores while there is an edge for it.
  const scoutIds = new Set(
    fieldArmy
      .filter((unit) => !holdsCities(unit.soldier) && !isWater(ground, unit.hex) && edgeLands.has(landAtStart[unit.hex]))
      .sort((a, b) => numbersOf(b).movement - numbersOf(a).movement || a.id - b.id)
      .slice(0, knownAtStart.all ? 0 : Math.max(0, Math.round(numbers.scouts ?? 2)))
      .map((unit) => unit.id),
  )

  /** The land a unit of the force stands on; aboard a ship, the land of the nation it invades that the ship lies beside, or -1. */
  const landUnder = (unit: Unit): number => {
    const lands = landsKnown(ground, knownOf(ground, game, nation))
    if (!isWater(ground, unit.hex)) return lands[unit.hex]
    for (let d = 0; d < 6; d++) {
      const beside = ground.neighbors[unit.hex * 6 + d]
      if (beside >= 0 && !isWater(ground, beside) && strikeLands.has(lands[beside])) return lands[beside]
    }
    return -1
  }
  /** The units of the force that stay in the cities it has taken in the strike. */
  const keepers = invasion !== null ? keepersOf(game, nation, table, fieldArmy.filter(invader)) : new Set<number>()
  /** With an invasion on: the city each unit of its force goes for (invasion.ts). A unit goes for a city on the land it stands on. */
  const shares =
    invasion !== null && invasion.phase !== 'rest'
      ? shareCities(ground, game, nation, table, fieldArmy.filter((unit) => invader(unit) && !keepers.has(unit.id)), (unit, city) => {
          const land = landUnder(unit)
          if (land < 0 || land !== landsKnown(ground, knownOf(ground, game, nation))[city]) return Infinity
          return gridDistance(ground.map, unit.hex, city) / Math.max(1, numbersOf(unit).movement)
        })
      : new Map<number, number>()
  /** While it deploys and does not know all the nation's cities: the units of the force that explore its land, the fastest of those that stand on it. */
  const deployScouts = new Set<number>()
  /** The cities of the nation it invades that it does not know yet: the Nations window says how many the nation has. */
  const unknownCities = invasion && invasion.phase !== 'rest' ? Math.max(0, (game.cities[invasion.target] ?? []).length - citiesKnown(ground, game, nation, invasion.target).length) : 0
  if (invasion && unknownCities > 0) {
    const fit = fieldArmy
      // Not the scouts and explorers it has anyway: they look where they always did.
      .filter((unit) => invader(unit) && !scoutIds.has(unit.id) && !explorerIds.has(unit.id) && !isWater(ground, unit.hex) && strikeLands.has(landsKnown(ground, knownOf(ground, game, nation))[unit.hex]))
      .sort((a, b) => numbersOf(b).movement - numbersOf(a).movement || a.id - b.id)
    // One scout for every two cities still to find, no fewer than its table says and no more than a third of the units that could go.
    const asked = Math.round(numbers.invadeScouts ?? 2)
    // With `scoutsThird` the third is the most whatever its table asks: a force of four has one scout, not four units that all look about.
    const count =
      asked <= 0
        ? 0
        : (numbers.scoutsThird ?? 0) >= 0.5
          ? Math.min(Math.max(asked, Math.ceil(unknownCities / 2)), Math.max(1, Math.floor(fit.length / 3)))
          : Math.max(Math.min(asked, fit.length), Math.min(Math.ceil(unknownCities / 2), Math.floor(fit.length / 3)))
    for (const unit of fit.slice(0, count)) if (!keepers.has(unit.id)) deployScouts.add(unit.id)
  }
  /** Where the scouts of the deployment are going this turn: the next one looks somewhere else. */
  const scoutGoals: number[] = []
  /**
   * In a strike, for a table that asks it (`scoutsGoIn`): has this unit of the force a city of the nation for its share that it can
   * be at this turn? Then it goes for it, scout or not. A scout that stood beside a city nobody held walked off to look about on
   * the turn of the strike, and the strike took nothing.
   */
  const goesIn = (unit: Unit): boolean => {
    if (!invasion || !striking || (numbers.scoutsGoIn ?? 0) < 0.5 || !invader(unit)) return false
    const city = shares.get(unit.id)
    if (city === undefined || holderOf(game, city) !== invasion.target) return false
    return gridDistance(ground.map, unit.hex, city) <= Math.max(1, Math.floor(numbersOf(unit).movement))
  }
  /**
   * Where a scout of the deployment goes: the nearest edge of what the nation has seen that lies within `SCOUT_RING` of a city it knows
   * of the nation it invades, and not where another scout is going; with none, the nearest edge of all. A nation's cities stand near
   * each other: the ones it does not know are found around the ones it does.
   */
  const scoutFor = (unit: Unit): number => {
    const mobility = mobilityOf(unit)
    if (mobility === null || !invasion) return -1
    const known = knownOf(ground, game, nation)
    if (known.all) return -1
    const theirs = citiesKnown(ground, game, nation, invasion.target)
    const cost = costTo(unit.hex, mobility)
    const apart = (hex: number): boolean => !scoutGoals.some((goal) => gridDistance(ground.map, goal, hex) < SCOUT_APART)
    const ring = nearestEdge(ground, known, cost, false, unit.hex, (hex) => apart(hex) && theirs.some((city) => gridDistance(ground.map, city, hex) <= SCOUT_RING))
    if (ring >= 0) return ring
    const wide = nearestEdge(ground, known, cost, false, unit.hex, apart)
    return wide >= 0 ? wide : edgeFor(unit)
  }
  /** The hex beside a city for a unit to stand on while the two nations are at peace: on land, free of others, with room, the nearest to it. -1 for none. */
  const standBeside = (unit: Unit, city: number): number => {
    const held = othersSeen(ground, game, nation)
    const crowd = crowdFor(unit)
    let best = -1
    let least = Infinity
    for (let d = 0; d < 6; d++) {
      const hex = ground.neighbors[city * 6 + d]
      if (hex < 0 || isWater(ground, hex) || ground.development.cityAt[hex] >= 0 || held.has(hex)) continue
      if (stackMost > 0 && (crowd.get(hex) ?? 0) >= stackMost) continue
      const far = gridDistance(ground.map, unit.hex, hex)
      if (far < least) {
        least = far
        best = hex
      }
    }
    return best
  }

  // -- The airlift ---------------------------------------------------------------

  /** May this unit of the force go by air: one in the field with no city of its share within `LIFT_FAR` hexes of it? */
  const liftable = (unit: Unit): boolean => {
    if (!invasion || !invader(unit) || keepers.has(unit.id) || deployScouts.has(unit.id) || unit.movesLeft < SPENT || isWater(ground, unit.hex)) return false
    const city = shares.get(unit.id)
    return city === undefined || holderOf(game, city) !== invasion.target || gridDistance(ground.map, unit.hex, city) > LIFT_FAR
  }
  /** Does a unit wait in a city of its nation for the support plane that stands there with a place left? */
  const waitsForPlane = (unit: Unit): boolean =>
    lifterIds.size > 0 &&
    ownsCity(game, nation, unit.hex) &&
    liftable(unit) &&
    game.units.some((plane) => lifterIds.has(plane.id) && plane.hex === unit.hex && !isAloft(plane) && seatsOf(plane) > (plane.cargo ?? []).length)
  // -- Settlers by air (`airColony`; the user's, 13 December 2026: support planes are "incredibly useful for colonization") --
  // With no invasion on, a support plane in a city of its own where Settlers bound over the sea stand takes one aboard, if the
  // place is within its flight out and back; flies there, a turn or two; and sets them down on the place itself. One unit of
  // Settlers a flight: a place takes one city.
  if ((numbers.airColony ?? 0) >= 0.5 && colony >= 0) {
    const noPlan = !invasion || invasion.phase === 'rest'
    const flyTo = (id: number, to: number): boolean => {
      const unit = unitById(game, id)
      const move = unit && to >= 0 && to !== unit.hex ? moveUnit(ground, game, id, to) : null
      if (!unit || !move || move.path.length < 2) return false
      game = move.game
      steps.push({ kind: 'move', unit, path: move.path, captured: move.captured, razed: move.razed, game })
      return true
    }
    for (const id of game.units.filter((unit) => unit.owner === nation && seatsOf(unit) > 0 && !hovers(unit)).map((unit) => unit.id).sort((a, b) => a - b)) {
      let plane = unitById(game, id)
      if (!plane || !canFly(plane)) continue
      const carrying = (plane.cargo ?? []).some((one) => isSettlers(one))
      if (!carrying && (!noPlan || (plane.cargo ?? []).length > 0 || isAloft(plane))) continue
      const out = Math.floor(airTurns(plane) / 2) * numbersOf(plane).movement
      if (!carrying) {
        const here = plane.hex
        const waits = (hex: number): Unit | undefined => game.units.find((unit) => unit.hex === hex && colonist(unit))
        const settler = ownsCity(game, nation, here) && gridDistance(ground.map, here, colony) <= out ? waits(here) : undefined
        if (settler) {
          const aboard = board(game, settler.id, id)
          if (aboard) game = aboard
        } else {
          // Nobody to carry from here: to the city of its own in reach where such Settlers stand, the nearest.
          let best = -1
          for (const hex of basesFor(ground, game, plane, knowledgeOf(ground, game, nation))) {
            if (!ownsCity(game, nation, hex) || gridDistance(ground.map, hex, colony) > out || !waits(hex)) continue
            if (best < 0 || gridDistance(ground.map, here, hex) < gridDistance(ground.map, here, best)) best = hex
          }
          if (best >= 0) flyTo(id, best)
          continue
        }
        plane = unitById(game, id)
        if (!plane || (plane.cargo ?? []).length === 0) continue
      }
      const bases = basesOf(game, nation)
      const reach = reachBriefly(ground, game, plane, knowledgeOf(ground, game, nation))
      const leftThere = colony === plane.hex ? plane.movesLeft : reach.canStop[colony] === 1 ? reach.left[colony] : -1
      if (leftThere >= 0 && getsHome(ground, game, plane, colony, leftThere, bases) && !othersSeen(ground, game, nation).has(colony)) {
        if (colony !== plane.hex && !flyTo(id, colony)) continue
        const over = unitById(game, id)
        const who = (over?.cargo ?? []).find((one) => isSettlers(one))
        const down = over && who && over.hex === colony ? getOff(ground, game, id, who.id) : null
        if (down) game = down
        continue
      }
      // Not there this turn: as near the place as it still gets home from; with no way on, home, where they get off.
      let to = -1
      let least = gridDistance(ground.map, plane.hex, colony)
      for (const hex of reach.stops) {
        const far = gridDistance(ground.map, hex, colony)
        if (far >= least || !getsHome(ground, game, plane, hex, reach.left[hex], bases)) continue
        least = far
        to = hex
      }
      if (to >= 0) flyTo(id, to)
      else if (isAloft(plane)) flyTo(id, wayHome(ground, game, plane, sightOf(ground, game, nation)))
    }
  }

  // The airlift is for a nation with no riflemen and no armored cars, as far as it has seen (`invasion.armed`; the user's, 13
  // December 2026: "incredibly useful for ... attack on nations that are weaker and don't have riflemen or armored cars"): a unit
  // set down moves no more that turn, and such a nation has little to reach it with. And never while the force keeps out of the open.
  const lifts = invasion !== null && (!invasion.armed || (numbers.airliftArmed ?? 0) >= 0.5) && !holding
  if (invasion && lifterIds.size > 0 && lifts && (deploying || striking)) {
    /** The cities it has set a unit down by this turn. */
    const served = new Set<number>()
    /** The hexes it has set a unit down on this turn: never two on one ("they shouldn't set all the units down on one square"). */
    const dropped = new Set<number>()
    /**
     * The cities of the nation to set a unit down by: nobody holds them, as far as it sees or remembers (in the peace, or it
     * has never seen into them), and no unit of the force stands beside them yet. The nearest to the plane first.
     */
    const openFor = (plane: Unit): number[] => {
      const sight = sightOf(ground, game, nation)
      return citiesKnown(ground, game, nation, invasion.target)
        .filter((city) => {
          if (served.has(city)) return false
          const holders = seesHex(ground, sight, city) ? holdersAt(ground, game, nation, city) : (invasion.memo?.[city]?.[2] ?? -1)
          // In the peace a city it has never seen into will do as well: a unit beside it sees who holds it.
          if (holders !== 0 && !(deploying && holders < 0)) return false
          return !game.units.some((unit) => unit.owner === nation && forceIds.has(unit.id) && gridDistance(ground.map, unit.hex, city) <= 1)
        })
        .sort((a, b) => gridDistance(ground.map, plane.hex, a) - gridDistance(ground.map, plane.hex, b) || a - b)
    }
    const flyTo = (id: number, to: number): boolean => {
      const unit = unitById(game, id)
      const move = unit && to >= 0 && to !== unit.hex ? moveUnit(ground, game, id, to) : null
      if (!unit || !move || move.path.length < 2) return false
      game = move.game
      steps.push({ kind: 'move', unit, path: move.path, captured: move.captured, razed: move.razed, game })
      return true
    }
    for (const id of [...lifterIds].sort((a, b) => a - b)) {
      let plane = unitById(game, id)
      if (!plane || !canFly(plane) || (plane.cargo ?? []).some((one) => isSettlers(one))) continue
      if ((plane.cargo ?? []).length === 0) {
        // On the ground in a city of its own: the units of the force there that have far to go come aboard, as many as it has
        // cities to set them down by.
        if (!isAloft(plane) && ownsCity(game, nation, plane.hex)) {
          const here = plane.hex
          const waiting = game.units
            .filter((unit) => unit.owner === nation && unit.hex === here && liftable(unit))
            .sort((a, b) => numbersOf(b).attack - numbersOf(a).attack || a.id - b.id)
          // As far as it flies in all but the last of its turns in the air: each leg of the way is one it still gets home from, and
          // with no way on it comes back and they get off where they began.
          const open = openFor(plane).filter((city) => gridDistance(ground.map, here, city) <= Math.max(2, airTurns(plane!) - 1) * numbersOf(plane!).movement)
          for (const unit of waiting.slice(0, Math.min(seatsOf(plane), open.length))) {
            const aboard = board(game, unit.id, id)
            if (aboard) game = aboard
          }
        }
        plane = unitById(game, id)
        if (!plane) continue
        if ((plane.cargo ?? []).length === 0) {
          // Nobody to carry from here: to the city of its own in reach where most units of the force wait with far to go.
          let best = -1
          let most = game.units.filter((unit) => unit.owner === nation && unit.hex === plane!.hex && liftable(unit)).length
          for (const hex of basesFor(ground, game, plane, knowledgeOf(ground, game, nation))) {
            if (!ownsCity(game, nation, hex)) continue
            const count = game.units.filter((unit) => unit.owner === nation && unit.hex === hex && liftable(unit)).length
            if (count > most) {
              most = count
              best = hex
            }
          }
          if (best >= 0) flyTo(id, best)
          else if (isAloft(plane)) flyTo(id, wayHome(ground, game, plane, sightOf(ground, game, nation)))
          continue
        }
      }
      // With units aboard: to a hex beside a city nobody holds, one unit to a city, while it has the Movement and gets home after.
      for (let drops = 0; drops < LIFT_DROPS; drops++) {
        plane = unitById(game, id)
        if (!plane || (plane.cargo ?? []).length === 0 || !canFly(plane)) break
        const bases = basesOf(game, nation)
        const reach = reachBriefly(ground, game, plane, knowledgeOf(ground, game, nation))
        const seen = othersSeen(ground, game, nation)
        let drop = -1
        let by = -1
        let most = -1
        for (const city of openFor(plane)) {
          for (let d = 0; d < 6; d++) {
            const hex = ground.neighbors[city * 6 + d]
            if (hex < 0 || isWater(ground, hex) || ground.development.cityAt[hex] >= 0 || seen.has(hex)) continue
            // Not where a unit of its own stands, and not on a railroad: what comes down the line finds a unit that cannot move.
            if (dropped.has(hex) || ground.development.rails[hex] === 1 || game.units.some((other) => other.owner === nation && other.hex === hex && isLandUnit(other))) continue
            const left = hex === plane.hex ? plane.movesLeft : reach.canStop[hex] === 1 ? reach.left[hex] : -1
            if (left < 0 || left <= most || !getsHome(ground, game, plane, hex, left, bases)) continue
            drop = hex
            by = city
            most = left
          }
          if (drop >= 0) break
        }
        if (drop < 0) break
        if (drop !== plane.hex && !flyTo(id, drop)) break
        plane = unitById(game, id)
        if (!plane || plane.hex !== drop) break
        served.add(by)
        dropped.add(drop)
        const down = getOff(ground, game, id, (plane.cargo ?? [])[0].id)
        if (down) game = down
      }
      plane = unitById(game, id)
      if (!plane || !canFly(plane)) continue
      if ((plane.cargo ?? []).length > 0) {
        // Still carrying: on toward the nearest city nobody holds, as far as it gets home from; with none left, home, where they get off.
        const next = openFor(plane)[0] ?? -1
        if (next < 0) {
          if (isAloft(plane)) flyTo(id, wayHome(ground, game, plane, sightOf(ground, game, nation)))
          continue
        }
        const bases = basesOf(game, nation)
        const reach = reachBriefly(ground, game, plane, knowledgeOf(ground, game, nation))
        let to = -1
        let least = gridDistance(ground.map, plane.hex, next)
        for (const hex of reach.stops) {
          const far = gridDistance(ground.map, hex, next)
          if (far >= least || !getsHome(ground, game, plane, hex, reach.left[hex], bases)) continue
          least = far
          to = hex
        }
        if (to >= 0) flyTo(id, to)
        else if (isAloft(plane)) flyTo(id, wayHome(ground, game, plane, sightOf(ground, game, nation)))
      } else if (isAloft(plane)) {
        flyTo(id, wayHome(ground, game, plane, sightOf(ground, game, nation)))
      }
    }
  }

  for (const id of army) {
    const post = posted.get(id)
    for (let order = 0; order < MOST_ORDERS; order++) {
      const unit = unitById(game, id)
      if (!unit || winnerOf(game) !== null || unit.movesLeft < SPENT) break
      // Aboard a ship it goes where the ship goes, until there is a shore beside it that leads somewhere.
      const afloat = isWater(ground, unit.hex)

      // Attack the enemy beside it that it has the best chance against, if that is good enough. Rangers take the high ground first.
      const fight = fightFor(unit)
      if (!afloat && climbs(unit, fight ? fight.odds : null)) continue
      if (fight && fight.over >= 0) {
        const battle = attackHex(ground, game, id, fight.odds.defender.hex)
        if (!battle) break
        steps.push({ kind: 'fight', report: battle.report, game: battle.game })
        game = battle.game
        continue
      }
      // A Defender sent to a city that is short of them goes there.
      if (post !== undefined) {
        if (!ownsCity(game, nation, post) || !advance(unit, post)) break
        continue
      }
      // A vehicle with no attacks left turns for home, to be refilled: it did the same when its supply ran short (decision 203).
      if (countsAttacks(unit) && attacksLeft(unit) <= 0 && !afloat) {
        if (ownsCity(game, nation, unit.hex)) break
        const home = homeFor(unit.hex)
        if (home >= 0) {
          advance(unit, home)
          break
        }
      }
      // A scout explores while there is land on the edge of what the nation has seen.
      // A scout of the force that has just taken its city in a strike stays in it this turn (`scoutsGoIn`, with `invadeStay`): the city is held when the nation's turn comes.
      if (striking && tookNow.has(id) && (numbers.scoutsGoIn ?? 0) >= 0.5 && (numbers.invadeStay ?? 1) >= 0.5 && (scoutIds.has(id) || explorerIds.has(id) || deployScouts.has(id)) && ownsCity(game, nation, unit.hex)) break
      if ((scoutIds.has(id) || explorerIds.has(id)) && !afloat && !goesIn(unit)) {
        const edge = edgeFor(unit)
        if (edge >= 0) {
          if (!advance(unit, edge)) break
          continue
        }
      }
      if (explorerIds.has(id)) {
        // An explorer waits at a port for a ship, and boards it. Aboard, it steps off onto a shore with something to explore.
        if (!afloat) {
          embark(unit)
          break
        }
        const lands = landsKnown(ground, knownOf(ground, game, nation))
        let shore = -1
        for (let d = 0; d < 6 && shore < 0; d++) {
          const beside = ground.neighbors[unit.hex * 6 + d]
          if (beside >= 0 && farShores.includes(beside) && lands[beside] >= 0 && !othersSeen(ground, game, nation).has(beside)) shore = beside
        }
        if (shore < 0) break
        const move = moveUnit(ground, game, id, shore)
        if (!move || move.path.length < 2) break
        record(unit, move)
        continue
      }
      if (invasion && deployScouts.has(id) && !afloat && !goesIn(unit)) {
        // A scout of the invasion: it looks for the cities of the nation that it does not know yet, in the peace and in the war.
        const edge = scoutFor(unit)
        if (edge >= 0) {
          scoutGoals.push(edge)
          if (!advance(unit, edge)) break
          continue
        }
      }
      if (invasion && invader(unit) && holding) {
        // The bombers must open the cities first: the force keeps out of the open. Over the sea it waits aboard a ship, off its
        // port and then with the carrier off the nation's coast; by land in the city it sets out from.
        if (afloat || keepers.has(id)) break
        const mobility = mobilityOf(unit)
        if (seaBound(unit)) {
          const port = invasion.muster
          if (gridDistance(ground.map, unit.hex, port) > 1 && mobility !== null && costTo(port, mobility).at(unit.hex) < Infinity) advance(unit, port)
          else embark(unit)
          break
        }
        const to = !invasion.bySea && mobility !== null && costTo(invasion.muster, mobility).at(unit.hex) < Infinity ? invasion.muster : ownsCity(game, nation, unit.hex) ? -1 : homeFor(unit.hex)
        if (to >= 0 && to !== unit.hex) advance(unit, to)
        break
      }
      if (invasion && invader(unit) && (deploying || striking)) {
        // It holds a city taken in the strike.
        if (keepers.has(id)) break
        // It waits for the support plane that stands in its city: it has far to go.
        if (!afloat && waitsForPlane(unit)) break
        const city = shares.get(id)
        const aimed = city !== undefined && holderOf(game, city) === invasion.target
        if (aimed && striking && !afloat && airLed && holdersAt(ground, game, nation, city) > 0 && cityBar(city) > plainBar && killsAt(ground, game, table, unit, city, strikeBar) <= 0) {
          // A city its bombers are in reach of, held by more than the units beside it can beat: it stands beside it while the bombers
          // bring that down, turn by turn, and goes in when the units beside it are enough or nobody holds it.
          if (gridDistance(ground.map, unit.hex, city) <= 1) break
          const stand = standBeside(unit, city)
          if (stand >= 0 && advance(unit, stand)) continue
          break
        }
        if (aimed && striking && !afloat && (airLed || (numbers.invadeKeep ?? 0) >= 0.5) && holdersAt(ground, game, nation, city) > 0 && killsAt(ground, game, table, unit, city, cityBar(city)) <= 0) {
          // No match for what holds its city: it keeps to a city of its own, the nearest, and holds that.
          if (ownsCity(game, nation, unit.hex)) break
          const home = homeFor(unit.hex)
          if (home >= 0) advance(unit, home)
          break
        }
        if (aimed && striking) {
          // Its city of the nation it strikes: it goes there and walks in, with no waiting to mass.
          if (!advance(unit, city)) {
            if (!afloat) raid(unit)
            break
          }
          continue
        }
        if (aimed && deploying) {
          // At peace still: it goes and stands beside its city, and waits there for the turn of the strike.
          if (!afloat && gridDistance(ground.map, unit.hex, city) <= 1) break
          const stand = standBeside(unit, city)
          if (stand >= 0 && advance(unit, stand)) continue
          if (afloat) break
        }
        // No city it can get to from here: it goes to the port the force sets out from, waits there for a ship, and boards it.
        if (!afloat && seaBound(unit)) {
          const port = invasion.muster
          const mobility = mobilityOf(unit)
          if (gridDistance(ground.map, unit.hex, port) > 1 && mobility !== null && costTo(port, mobility).at(unit.hex) < Infinity) advance(unit, port)
          else embark(unit)
          break
        }
        // On a land of the nation's with no city it knows the way to: it looks for the way.
        if (!afloat && strikeLands.has(landsKnown(ground, knownOf(ground, game, nation))[unit.hex])) {
          const edge = edgeFor(unit)
          if (edge >= 0) {
            if (!advance(unit, edge)) break
            continue
          }
          if (deploying) break
        }
        if (afloat) break
      }
      const goal = goalFor(unit, seenNow())
      if (!goal) {
        if (afloat) break
        // Everything it could take lies over the sea: it waits at a port for a ship, and boards it.
        if (hasFerry && sails(unit) && (overseas() || boundOver(unit))) {
          embark(unit)
          break
        }
        // Nothing to make for: into the nearest city of its nation.
        const home = ownsCity(game, nation, unit.hex) ? -1 : homeFor(unit.hex)
        if (home >= 0) advance(unit, home)
        break
      }
      // Until its nation has massed for a city that is held against it, it comes no nearer than two hexes.
      const waits = goal.city && !massed(goal.hex)
      if (waits && !afloat && gridDistance(ground.map, unit.hex, goal.hex) <= STANDOFF) {
        raid(unit)
        break
      }
      if (!advance(unit, goal.hex, waits ? STANDOFF : 0)) {
        // Beside what it will not attack, or with the way barred: it holds, and lays waste to the land underfoot.
        if (!afloat) raid(unit)
        break
      }
    }
  }
  return { game, ground }
}
