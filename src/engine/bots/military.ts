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
import { landsOf, LANDING_REACH, seaPorts } from '../ai/navy.ts'
import type { TurnStep } from '../ai/skirmishAi.ts'
import { strikesFor, wayHome } from '../ai/sortie.ts'
import type { Strike } from '../ai/sortie.ts'
import { buy, buyPrice, orderBar, rearm, rearmBar, unitCost } from '../city/build.ts'
import { townsOf } from '../city/city.ts'
import { talkFrom } from '../diplomacy/diplomacy.ts'
import { atWar, groundAfter, holderOf, inPlay, ownsCity, peacefulCities, Relation, relationOf, roomAboard, unitById, unitsByHex, winnerOf } from '../game/game.ts'
import type { BuildOrder, GameState, Ground, Town } from '../game/game.ts'
import { seesHex, seesUnit, sightOf } from '../game/sight.ts'
import { gridDistance } from '../hex/grid.ts'
import { forEachWithin } from '../hex/regions.ts'
import type { Spread } from '../hex/path.ts'
import { weaponsOf } from '../science/science.ts'
import { basesFor, bombCity, canFly } from '../units/air.ts'
import { attackHex, ATTACK_COST, defenseOf, oddsAgainst, targetsOf } from '../units/battle.ts'
import type { Odds } from '../units/battle.ts'
import { closedKey, isWater, knowledgeOf, moveUnit, reachBriefly, routeTo, SPENT } from '../units/movement.ts'
import { unitNumbers } from '../units/numbers.ts'
import { setDrill } from '../units/training.ts'
import { attacksLeft, carriesOf, countsAttacks, isAircraft, isAloft, isLandUnit, isSettlers, isShip, isUnarmed, mobilityOf, numbersOf, unitWeapon } from '../units/unit.ts'
import type { Mobility, Unit } from '../units/unit.ts'
import { wreck } from '../units/wreck.ts'
import { campaignOf, planCampaign, wallsAt, withCampaign } from './campaign.ts'
import { colonyFor, landToImprove } from './cities.ts'
import { colonySite, SHORE_REACH } from './colonies.ts'
import { betterCraft, countCraftOrder, craftOf, craftOrder, isFlak, liesOverseas } from './fleet.ts'
import type { Craft } from './fleet.ts'
import { crewOf, fieldWorth, forLand } from './government.ts'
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
/** Field units this near a port, in hexes, are waiting there for a ship. */
const BOARDING_REACH = 2
/** The chance a bomber takes itself to have at a city it cannot see into. */
const BLIND_ODDS = 0.5
/** An aircraft is asked no more often than this in one turn what it would strike next: more than it has attacks. */
const AIR_GOES = 8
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
}

/** How many Defenders a city wants now: more while an enemy unit is seen near it, and its first city what its table says for that one if that is more. */
function guardsFor(ground: Ground, city: number, table: BotTable, foes: readonly Unit[], home: number): number {
  const numbers = table.military
  const near = foes.some((foe) => gridDistance(ground.map, city, foe.hex) <= numbers.alarm)
  const usual = Math.max(0, Math.round(numbers.guards + (near ? numbers.guardsNear : 0)))
  return city === home ? Math.max(usual, Math.round(numbers.homeGuards)) : usual
}

export function staffOf(ground: Ground, game: GameState, nation: number, table: BotTable): Staff {
  const foes = foesSeen(ground, game, nation)
  const wanted = new Map<number, number>()
  const defenders = new Map<number, number>()
  for (const city of game.cities[nation] ?? []) {
    wanted.set(city, guardsFor(ground, city, table, foes, game.home[nation] ?? -1))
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
  return { foes, wanted, defenders, field, rangers, guns, atWar: war, siege, craft: craftOf(ground, game, nation, table) }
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
  // Its anti-aircraft guns, ships and aircraft come before a unit for the field, while it has fewer than it wants.
  return craftOrder(ground, game, nation, town, table, staff.craft, staff.field) ?? fieldOrder(game, nation, town.hex, table, staff)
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
  const needed = townsOf(game, nation)
    .filter((town) => isMilitaryOrder(town.build))
    .map((town) => ({ hex: town.hex, price: buyPrice(game, nation, town), short: shortOfGuards(staff, town.hex) && town.build?.kind === 'unit' && holdsCities(town.build.soldier) }))
    .filter((one): one is { hex: number; price: number; short: boolean } => one.price !== null && (one.short || staff.atWar))
    .sort((a, b) => Number(b.short) - Number(a.short) || a.price - b.price || a.hex - b.hex)
  for (const one of needed) {
    if ((game.treasury[nation] ?? 0) < one.price) continue
    game = buy(game, nation, one.hex) ?? game
  }
  const inCities = game.units
    .filter((unit) => unit.owner === nation && soldiers(unit) && ownsCity(game, nation, unit.hex))
    .sort((a, b) => Number(holdsCities(b.soldier)) - Number(holdsCities(a.soldier)) || a.id - b.id)
  for (const unit of inCities) {
    const better = betterWeapon(game, nation, unit, table)
    if (better && rearmBar(game, unit.id, better.id) === '') game = rearm(game, unit.id, better.id) ?? game
  }
  // And newer ships and aircraft for those in its cities.
  for (const unit of game.units.filter((one) => one.owner === nation && (isShip(one) || isAircraft(one)) && ownsCity(game, nation, one.hex))) {
    const better = betterCraft(game, nation, unit, table)
    if (better && rearmBar(game, unit.id, better.id) === '') game = rearm(game, unit.id, better.id) ?? game
  }
  return game
}

/** The soldiers the nation trains: the type it has most units of. */
export function militaryDrill(game: GameState, nation: number): GameState {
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
  const shutKey = closedKey(shutAt)
  const shutToShipsKey = closedKey(shutToShips)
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
  const record = (unit: Unit, move: NonNullable<ReturnType<typeof moveUnit>>): void => {
    ground = move.ground
    // Coming up beside a nation it had not met, it meets it.
    game = settleMeetings(ground, move.game)
    steps.push({ kind: 'move', unit, path: move.path, captured: move.captured, razed: move.razed, game })
  }

  /** Does an enemy hold this hex, with a city or with units? */
  const hostileAt = (hex: number): boolean => foe(holderOf(game, hex)) || (unitsByHex(game.units).get(hex) ?? []).some((other) => foe(other.owner))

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
  const dareAt = (hex: number): number => (ground.development.cityAt[hex] >= 0 && massed(hex) ? numbers.stormAt : numbers.attackAt) / 100

  /** The fight a unit weighs from where it stands: of the enemies it can attack, the one furthest over the chance it asks there. */
  const fightFor = (unit: Unit): { odds: Odds; over: number } | null => {
    let best: { odds: Odds; over: number } | null = null
    for (const hex of targetsOf(ground, game, unit)) {
      const odds = oddsAgainst(ground, game, unit, hex)
      if (!odds || !foe(odds.defender.owner)) continue
      const over = odds.chance - dareAt(hex)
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
      if (game.units.some((other) => other.hex === hex && other.owner !== nation)) continue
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
    for (const other of game.units) {
      if (other.owner === nation || !atWar(game, nation, other.owner)) continue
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
      for (const city of ground.development.cities) {
        const holder = holderOf(game, city.hex)
        if (holder < 0 || foe(holder)) prizes.push(city.hex)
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
    const prizes = prizesNow()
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
  for (const city of game.cities[nation] ?? []) {
    const wanted = guardsFor(ground, city, table, foesNow, game.home[nation] ?? -1)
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
    for (const city of ground.development.cities) if (foe(holderOf(game, city.hex))) nearest = Math.min(nearest, gridDistance(ground.map, hex, city.hex))
    fronts.set(hex, nearest)
    return nearest
  }

  // The aircraft fly first, the hardest hitters ahead, so that the ships and the army find the way cleared.
  const wing = game.units
    .filter((unit) => unit.owner === nation && isAircraft(unit))
    .sort((a, b) => numbersOf(b).attack - numbersOf(a).attack || a.id - b.id)
    .map((unit) => unit.id)
  for (const id of wing) {
    // It strikes while it has an attack and the Movement for it, and something is over the chance it asks: of the
    // enemies it can come beside this turn and the cities a bomber could bomb, each time the one furthest over.
    let struck = false
    for (let goes = 0; goes < AIR_GOES; goes++) {
      const unit = unitById(game, id)
      if (!unit || !canFly(unit) || winnerOf(game) !== null) break
      const sight = sightOf(ground, game, nation)
      let pick: Strike | null = null
      let over = -Infinity
      for (const strike of strikesFor(ground, game, unit, sight, BLIND_ODDS)) {
        if (!foe(strike.owner)) continue
        const here = strike.chance - (strike.bombs ? numbers.bombAt : numbers.attackAt) / 100
        if (here > over) {
          pick = strike
          over = here
        }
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
      const to = wayHome(ground, game, unit, sightOf(ground, game, nation))
      const move = to >= 0 ? moveUnit(ground, game, id, to) : null
      if (move && move.path.length >= 2) {
        game = move.game
        steps.push({ kind: 'move', unit, path: move.path, captured: move.captured, razed: move.razed, game })
      }
      continue
    }
    if (struck) continue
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
    const move = base >= 0 ? moveUnit(ground, game, id, base) : null
    if (move && move.path.length >= 2) {
      game = move.game
      steps.push({ kind: 'move', unit, path: move.path, captured: move.captured, razed: move.razed, game })
    }
  }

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
    ground.development.cities
      .map((city) => city.hex)
      .filter((hex) => holderOf(game, hex) < 0 || foe(holderOf(game, hex)))
      .sort((a, b) => gridDistance(ground.map, from, a) - gridDistance(ground.map, from, b) || a - b)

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
      // Nobody to fight and nowhere to lie: home.
      if (station < 0) return makePort(unit, sea)
      if (station === unit.hex || !sail(unit, station)) return
    }
  }

  /** Is a unit one that goes over the sea to fight: armed, for the field, and no guard? */
  const sails = (unit: Unit): boolean => unit.owner === nation && soldiers(unit) && !holdsCities(unit.soldier) && !isFlak(unit) && !guards.has(unit.id)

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
      for (const unit of game.units) if (unit.hex === near && ((sails(unit) && overseas()) || colonist(unit))) count++
    })
    return count
  }

  /** Where a ship lands the Settlers it carries: the water beside the shore from which the place is nearest on foot, or -1. */
  const colonyLanding = (sea: Spread): number => {
    if (colony < 0) return -1
    const land = landsOf(ground).label
    const walk = costTo(colony, 'foot')
    const held = new Set(game.units.filter((other) => other.owner !== nation).map((other) => other.hex))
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
    const held = new Set(game.units.filter((other) => other.owner !== nation).map((other) => other.hex))
    let best = -1
    let least = Infinity
    for (const city of prizesFrom(unit.hex).slice(0, FOES_WEIGHED)) {
      const walk = costTo(city, 'foot')
      forEachWithin(ground.neighbors, city, LANDING_REACH, (land) => {
        if (isWater(ground, land) || ground.development.cityAt[land] >= 0 || held.has(land) || walk.at(land) === Infinity) return
        const berth = berthBeside(land, sea)
        if (berth < 0) return
        const cost = sea.at(berth) + 3 * walk.at(land)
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
  const overseas = (): boolean => (overseasKnown ??= liesOverseas(ground, game, nation))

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
      const landing = settlers ? colonyLanding(sea) : landingFor(unit, sea)
      // Nowhere to land them: back to port, where they step off.
      if (landing < 0) return makePort(unit, sea)
      // There already: they land this turn.
      if (landing === unit.hex) return
      const atHome = ports.some((hex) => gridDistance(ground.map, unit.hex, hex) === 1)
      const waits = atHome && roomAboard(game, nation, unit.hex) > 0 && waitingNear(unit.hex) > 0 && (game.turn + unit.id) % FERRY_PATIENCE !== 0
      if (!waits) sail(unit, landing)
      return
    }
    if (colony >= 0 || overseas()) {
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
    makePort(unit, sea)
  }

  /** Put a field unit that waits for a ship aboard one beside it, or send it toward the nearest port on open sea it can get to. */
  const embark = (unit: Unit): void => {
    for (let d = 0; d < 6; d++) {
      const beside = ground.neighbors[unit.hex * 6 + d]
      if (beside < 0 || !isWater(ground, beside) || roomAboard(game, nation, beside) <= 0) continue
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
  for (const ship of fleet.filter((unit) => carriesOf(unit) === 0).sort((a, b) => numbersOf(b).attack - numbersOf(a).attack || a.id - b.id)) cruise(ship.id)
  for (const ship of fleet.filter((unit) => carriesOf(unit) > 0)) ferry(ship.id)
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
  campaign = planCampaign(ground, game, nation, table, fieldArmy, foe, shutAt)
  game = withCampaign(game, nation, campaign)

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
      const goal = goalFor(unit, seenNow())
      if (!goal) {
        if (afloat) break
        // Everything it could take lies over the sea: it waits at a port for a ship, and boards it.
        if (hasFerry && sails(unit) && overseas()) {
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
