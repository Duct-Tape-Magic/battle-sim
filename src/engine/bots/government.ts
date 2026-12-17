/**
 * The government bot: what a nation finds out, how it is ruled, its rates,
 * and its wars (see table.ts for the three bots).
 *
 * - **Government.** It changes to the best government it knows, up to the
 *   one its table names.
 * - **Rates.** It sets the tax and the Luxury its table names for the age
 *   the nation is in (share.ts), and puts the rest into science. While the nation cannot pay its way and has too
 *   little put by, tax goes up a step at a time, out of science first and
 *   Luxury after, as far as its government allows.
 * - **Science.** Every discovery has a worth: for a weapon that attacks or
 *   defends better than the best it can make now, by how much better; for a
 *   government it means to have; for what lets Settlers improve the land;
 *   for a building or a wonder, by what the city bot thinks of it. It makes
 *   for the discovery whose way there is worth most for the science the
 *   whole way costs, and works at the open one on that way that is itself
 *   worth most.
 * - **War and peace.** It stands for war with a nation it can march to
 *   once it is as strong beside it as its table asks, and for peace
 *   otherwise (diplomacy.ts makes the war and the peace).
 *
 * The share of Production that goes to the military is its one number for
 * the other two bots: play.ts shares the cities out by it.
 */

import { BUILDINGS } from '../../data/buildings.ts'
import { DISCOVERIES, discoveryDef, priceOfDiscovery } from '../../data/discoveries.ts'
import type { DiscoveryDef } from '../../data/discoveries.ts'
import { RATE_STEP } from '../../data/economy.ts'
import type { Rates } from '../../data/economy.ts'
import { GOVERNMENTS } from '../../data/governments.ts'
import { Soldier } from '../../data/soldiers.ts'
import { attacksOf, FIGHTERS, hoversOf, isFlak, weaponsNow } from '../../data/weapons.ts'
import type { WeaponDef } from '../../data/weapons.ts'
import { WONDERS } from '../../data/wonders.ts'
import { setRates } from '../city/build.ts'
import { budgetOf } from '../city/city.ts'
import { chosenGovernment, governmentOf, governmentsOf, revolutionBar, startRevolution } from '../city/government.ts'
import { canLandNear, ferryFor, seaReach } from '../ai/navy.ts'
import { strengthBeside } from '../diplomacy/diplomacy.ts'
import { hasMet, inPlay, Relation, relationOf, scoreOf } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { openDiscoveries, scienceOf, setResearch } from '../science/science.ts'
import { routeTo, regionsOf } from '../units/movement.ts'
import { attacksLeft, countsAttacks, unitWeapon } from '../units/unit.ts'
import { unitNumbers } from '../units/numbers.ts'
import { buildingWorth, wonderWorth } from './cities.ts'
import { bestLuxury } from './civics.ts'
import { ageOf, armsTax, farAhead, luxuryInAge, taxInAge } from './share.ts'
import { shoreKnown } from './fleet.ts'
import { fuelDue, invades, invasionOf, isBomber, peaceFor, strikeTarget } from './invasion.ts'
import { knownOf, knownRoute } from './knows.ts'
import { byAge } from './table.ts'
import type { BotTable } from './table.ts'

/** The discoveries that let Settlers improve the land. */
const LAND: readonly string[] = ['farming', 'mining', 'railroad']

/** Start the revolution the nation should have, if any: toward the best government it knows, no higher than its table names. */
export function runRule(game: GameState, nation: number, table: BotTable): GameState {
  const now = chosenGovernment(game, nation).id
  let best = now
  for (const one of governmentsOf(game, nation)) if (one.id <= table.government.rule && one.id > best) best = one.id
  if (best === now || revolutionBar(game, nation, best) !== '') return game
  return startRevolution(game, nation, best) ?? game
}

/** A rate as the game takes it: a whole number of steps from 0 to 100. */
function whole(rate: number): number {
  return Math.max(0, Math.min(100, Math.round(rate / RATE_STEP) * RATE_STEP))
}

/** The turns of loss the money put by must cover before tax is left alone. */
const LOSS_TURNS = 10

/** Set the nation's rates for the turn. */
export function runRates(ground: Ground, start: GameState, nation: number, table: BotTable): GameState {
  const age = ageOf(start, nation)
  // While its invasion strikes, its tax is no less than the plan asks: the attacks of its bombers and tanks are paid in money.
  const striking = invades(table) && strikeTarget(start, nation) >= 0 && start.units.some((unit) => unit.owner === nation && countsAttacks(unit))
  // And while a bomber of the strike waits for fuel, the tax its table names for that: every attack from the air is worth its money.
  // The same in the turns before the strike, while its plan is made and the fuel it keeps money for is not there yet.
  const plan = invasionOf(start, nation)
  const short = invades(table) && plan !== null && plan.phase !== 'rest' && fuelDue(start, nation, table) > (start.treasury[nation] ?? 0)
  // (With the air plan the fuel it keeps money for is some turns' worth for all its bombers, `airChest`: its tax is up from the day the plan is made.)
  const dry = short || (striking && start.units.some((unit) => unit.owner === nation && isBomber(unit) && countsAttacks(unit) && attacksLeft(unit) <= 0))
  const tax = whole(Math.max(taxInAge(table, age), striking ? (table.military.invadeTax ?? 0) : 0, dry ? (table.military.airTax ?? 100) : 0, armsTax(start, nation, table)))
  // A government whose cities celebrate has a Luxury of its own.
  // And a table that works it out (`lovePlan`, civics.ts) sets what brings most this turn: high while its cities can celebrate and grow, low when not.
  const loves = (table.government.lovePlan ?? 0) > 0 && governmentOf(start, nation).celebrates
  // (With `loveAll` it may take the tax too, while no strike and no fuel asks for money.)
  const lowest = (table.government.loveAll ?? 0) >= 0.5 && !striking && !dry && armsTax(start, nation, table) <= 0 ? 0 : tax
  const luxury = loves ? bestLuxury(ground, start, nation, table, tax, table.government.lovePlan ?? 0, lowest) : Math.min(whole(governmentOf(start, nation).celebrates ? table.government.celebrate : luxuryInAge(table, age)), 100 - tax)
  let rates: Rates = { tax: Math.min(tax, 100 - luxury), luxury, science: 100 - Math.min(tax, 100 - luxury) - luxury }
  let game = setRates(start, nation, rates)
  const money = game.treasury[nation] ?? 0
  for (;;) {
    const net = budgetOf(ground, game, nation).net
    if (net >= 0 || money + net * LOSS_TURNS >= 0 || rates.tax >= 100 || (rates.science <= 0 && rates.luxury <= 0)) break
    rates =
      rates.science > 0
        ? { ...rates, tax: rates.tax + RATE_STEP, science: rates.science - RATE_STEP }
        : { ...rates, tax: rates.tax + RATE_STEP, luxury: rates.luxury - RATE_STEP }
    game = setRates(game, nation, rates)
  }
  return game
}

/**
 * What a nation would have over each turn with all its Trade put into tax:
 * what new units and new buildings can be kept out of.
 */
export function flatOutNet(ground: Ground, game: GameState, nation: number): number {
  return budgetOf(ground, setRates(game, nation, { tax: 100, science: 0, luxury: 0 }), nation).net
}

/** What a field unit is worth by its numbers: its Attack, and more for Movement as the military bot values it. */
export function fieldWorth(soldier: number, weapon: WeaponDef, speed: number): number {
  const numbers = unitNumbers(soldier, weapon)
  return numbers.attack * Math.max(0.1, 1 + (speed * (numbers.movement - 2)) / 2)
}

/** The soldiers who take a weapon into the field: Operators for a machine, Attackers for the rest. */
export function crewOf(weapon: WeaponDef): number {
  return weapon.kind === 'vehicle' ? Soldier.Operator : Soldier.Attacker
}

/** Is this a weapon for the land: no ship and no aircraft, and not a gun or an Air defense that is only for aircraft? */
export function forLand(weapon: WeaponDef): boolean {
  return weapon.travel !== 'sea' && weapon.travel !== 'air' && !isFlak(weapon)
}

/** Everything a discovery rests on, itself first. */
const RESTS = new Map<string, readonly string[]>()
function restsOn(key: string): readonly string[] {
  let all = RESTS.get(key)
  if (all) return all
  const list: string[] = []
  const add = (one: string): void => {
    if (list.includes(one)) return
    list.push(one)
    for (const need of discoveryDef(one).needs) add(need)
  }
  add(key)
  all = list
  RESTS.set(key, all)
  return all
}

/** What each discovery is worth to a nation now, by its key: how much better it could attack and defend with it, and everything else it brings. */
interface Worths {
  readonly attack: Map<string, number>
  readonly defense: Map<string, number>
  readonly rest: Map<string, number>
}

function worths(game: GameState, nation: number, table: BotTable, bySea: boolean, alone = false): Worths {
  const known = new Set(scienceOf(game, nation).known)
  const has = (key: string | null): boolean => key === null || known.has(key)
  const numbers = table.government
  // The best it can make now, to attack with and to hold a city with.
  let attackNow = 0
  let defenseNow = 0
  for (const weapon of weaponsNow()) {
    if (!forLand(weapon) || !has(weapon.discovery)) continue
    attackNow = Math.max(attackNow, fieldWorth(crewOf(weapon), weapon, table.military.speed))
    if (weapon.kind === 'hand') defenseNow = Math.max(defenseNow, unitNumbers(Soldier.Defender, weapon).defense)
  }
  const now = chosenGovernment(game, nation).id
  // A nation cut off gets at the others by sea: first any ship that carries, to look for them along the coast; and then one that
  // leaves the coast and carries enough for an invasion (a galley keeps to the coast and carries 2).
  const ferry = alone ? ferryFor(game, nation) : null
  const seekAny = alone && ferry === null
  const crosses = (weapon: WeaponDef): boolean => weapon.travel === 'sea' && weapon.carries >= CROSSING_CARRIES && weapon.deepWater
  const seekDeep = alone && !weaponsNow().some((weapon) => crosses(weapon) && has(weapon.discovery))
  const seek = numbers.aloneSea ?? 0
  const attack = new Map<string, number>()
  const defense = new Map<string, number>()
  const rest = new Map<string, number>()
  const most = (map: Map<string, number>, key: string | null, gain: number): void => {
    if (key !== null && gain > (map.get(key) ?? 0)) map.set(key, gain)
  }
  const add = (key: string | null, more: number): void => {
    if (key !== null && more > 0) rest.set(key, (rest.get(key) ?? 0) + more)
  }
  for (const weapon of weaponsNow()) {
    if (has(weapon.discovery)) continue
    // An aircraft is a weapon to attack with for a nation that keeps aircraft; a ship is worth what its table says to one with a port on open sea.
    if (weapon.travel === 'air' && table.military.aircraft > 0) most(attack, weapon.discovery, weapon.attack / Math.max(0.1, attackNow) - 1)
    // To a nation alone that can build no ship to carry soldiers, the discovery of one is worth what its table says (`aloneSea`).
    if (weapon.travel === 'sea' && bySea) add(weapon.discovery, Math.max(numbers.learnSea, weapon.carries > 0 && (seekAny || (seekDeep && crosses(weapon))) ? seek : 0))
    if (!forLand(weapon)) continue
    most(attack, weapon.discovery, fieldWorth(crewOf(weapon), weapon, table.military.speed) / Math.max(0.1, attackNow) - 1)
    if (weapon.kind === 'hand') most(defense, weapon.discovery, unitNumbers(Soldier.Defender, weapon).defense / Math.max(0.1, defenseNow) - 1)
  }
  for (const one of GOVERNMENTS) if (one.id > now && one.id <= numbers.rule) add(one.discovery, numbers.learnRule)
  for (const key of LAND) add(key, numbers.learnLand)
  for (const building of BUILDINGS) add(building.discovery, numbers.learnWorks * buildingWorth(table, building.id))
  for (const wonder of WONDERS) if ((game.wonders[wonder.id] ?? -1) < 0) add(wonder.discovery, numbers.learnWorks * wonderWorth(table))
  return { attack, defense, rest }
}

/**
 * Choose what the nation works toward. What it has stored carries over, so
 * it thinks again every turn. A way to a discovery is worth the best
 * weapon on it to attack with, the best to defend with, and everything
 * else the discoveries on it bring; and it is worth that for each point of
 * science the whole way costs.
 */
export function runScience(game: GameState, nation: number, table: BotTable, bySea = false, cutOff = false): GameState {
  const science = scienceOf(game, nation)
  // The choice comes of what the nation knows, its government, the wonders built and its table: while those are the same, so is the choice.
  const rule = chosenGovernment(game, nation).id
  const kept = CHOICES[nation]
  // Cut off: it knows of no city of another nation that it can march to (`cutOffBySea`). Then the sea is its only way.
  const alone = bySea && cutOff && (table.government.aloneSea ?? 0) > 0
  if (kept && kept.known === science.known && kept.wonders === game.wonders && kept.rule === rule && kept.table === table && kept.bySea === bySea && kept.alone === alone) {
    return kept.next === null || science.researching === kept.next ? game : setResearch(game, nation, kept.next)
  }
  const next = researchFor(game, nation, table, bySea, alone)
  CHOICES[nation] = { known: science.known, wonders: game.wonders, rule, table, bySea, alone, next }
  return next === null || science.researching === next ? game : setResearch(game, nation, next)
}
const CHOICES: ({ readonly known: readonly string[]; readonly wonders: GameState['wonders']; readonly rule: number; readonly table: BotTable; readonly bySea: boolean; readonly alone: boolean; readonly next: string | null } | undefined)[] = []

/** The discovery the nation should work toward now, or null with none open. */
function researchFor(game: GameState, nation: number, table: BotTable, bySea: boolean, alone = false): string | null {
  const open = openDiscoveries(game, nation)
  if (open.length === 0) return null
  const numbers = table.government
  const science = scienceOf(game, nation)
  const known = new Set(science.known)
  const worth = worths(game, nation, table, bySea, alone)
  const own = (key: string): number => numbers.learnAttack * (worth.attack.get(key) ?? 0) + numbers.learnDefense * (worth.defense.get(key) ?? 0) + (worth.rest.get(key) ?? 0)
  let best: readonly string[] = []
  let most = 0
  for (const one of DISCOVERIES) {
    if (known.has(one.key)) continue
    const way = restsOn(one.key).filter((key) => !known.has(key))
    let attack = 0
    let defense = 0
    let rest = 0
    let cost = 0
    way.forEach((key) => {
      attack = Math.max(attack, worth.attack.get(key) ?? 0)
      defense = Math.max(defense, worth.defense.get(key) ?? 0)
      rest += worth.rest.get(key) ?? 0
      cost += priceOfDiscovery(key)
    })
    const each = (numbers.learnAttack * attack + numbers.learnDefense * defense + rest) / cost
    if (each > most) {
      most = each
      best = way
    }
  }
  const onWay = open.filter((one) => best.includes(one.key))
  // On that way, the open discovery worth most itself; with none worth anything, the oldest there is.
  const pick = (list: readonly DiscoveryDef[]): DiscoveryDef => [...list].sort((a, b) => own(b.key) - own(a.key) || a.age - b.age)[0]
  return pick(onWay.length > 0 ? onWay : open).key
}

/** The least a ship must carry to take an invasion over the sea (invasion.ts asks the same of a ferry). */
const CROSSING_CARRIES = 3

/**
 * Is the nation cut off: so many turns into the game (`seaFrom`; without it `aloneFrom`), does it know of no city of a nation still in play that it can
 * march to? It may have met nobody, or only nations over the sea. Asked for a table that gives the sea a worth then (`aloneSea`).
 */
export function cutOffBySea(ground: Ground, game: GameState, nation: number, table: BotTable): boolean {
  const from = table.government.seaFrom ?? table.government.aloneFrom ?? 0
  if (from <= 0 || game.turn < from || (table.government.aloneSea ?? 0) <= 0) return false
  for (let other = 0; other < game.nations.length; other++) if (other !== nation && inPlay(game, other) && canMarchTo(ground, game, nation, other)) return false
  return true
}

/** Can the nation march from its first city to a city of another's? */
export function canMarchTo(ground: Ground, game: GameState, nation: number, other: number): boolean {
  const from = game.cities[nation]?.includes(game.home[nation]) ? game.home[nation] : game.cities[nation]?.[0]
  if (from === undefined || from < 0) return false
  // A nation that has not seen everything: to a city of the other's that it knows of, by the land it knows (knows.ts).
  const known = knownOf(ground, game, nation)
  if (!known.all) {
    const walk = knownRoute(ground, 'foot', from, known)
    return (game.cities[other] ?? []).some((hex) => known.explored[hex] === 1 && walk.at(hex) < Infinity)
  }
  // Whether there is a way does not change with the cost of it: the answers are kept for as long as no step by foot comes or goes,
  // which is as long as the parts of the map for a unit on foot are the same table.
  const parts = regionsOf(ground, 'foot')
  let kept = MARCHES.get(parts)
  if (!kept) {
    kept = new Map()
    MARCHES.set(parts, kept)
  }
  const n = parts.length
  for (const hex of game.cities[other] ?? []) {
    let can = kept.get(from * n + hex)
    if (can === undefined) {
      can = routeTo(ground, 'foot', from).at(hex) < Infinity
      kept.set(from * n + hex, can)
    }
    if (can) return true
  }
  return false
}
const MARCHES = new WeakMap<Int32Array, Map<number, boolean>>()

/** Can the nation's ferries land soldiers near a city of another's? */
export function canSailTo(ground: Ground, game: GameState, nation: number, other: number): boolean {
  const reach = seaReach(ground, game, nation)
  const known = knownOf(ground, game, nation)
  return reach !== null && (game.cities[other] ?? []).some((hex) => known.explored[hex] === 1 && canLandNear(ground, reach, hex) && shoreKnown(ground, game, nation, hex))
}

/** The bombers a nation has: its aircraft that are no fighters and make attacks. */
export function bombersOf(game: GameState, nation: number): number {
  let bombers = 0
  for (const unit of game.units) {
    if (unit.owner !== nation) continue
    const weapon = unitWeapon(unit)
    if (weapon && weapon.travel === 'air' && !FIGHTERS.includes(weapon.key) && !hoversOf(weapon) && attacksOf(weapon) > 0) bombers++
  }
  return bombers
}

/**
 * How strong beside another a nation must be to make war on it, in percent
 * of the other's strength: what its table asks in its age, and with a wing
 * of bombers of its own the share of that its table sets (`warAir`).
 */
export function warAtNow(game: GameState, nation: number, table: BotTable): number {
  const asked = byAge(table.government, 'warAt', ageOf(game, nation))
  const share = table.government.warAir ?? 100
  if (share === 100) return asked
  return bombersOf(game, nation) >= Math.max(1, Math.round(table.government.airWing ?? 1)) ? (asked * share) / 100 : asked
}

/** Does the nation stand for war with another now, or for peace? */
export function botStance(ground: Ground, game: GameState, nation: number, other: number, table: BotTable): 'war' | 'peace' {
  // The nation its invasion strikes: war until the strike is over (invasion.ts).
  if (invades(table) && strikeTarget(game, nation) === other) return 'war'
  // The nation it means to invade, while it is still at war with it: peace, to deploy beside its cities in.
  if (invades(table) && peaceFor(game, nation, table) === other) return 'peace'
  // Teaming up (`teamAt`): while another nation is far ahead, peace with every nation but that one.
  const ahead = farAhead(game, nation, table)
  if (ahead >= 0 && other !== ahead) return 'peace'
  if (!canMarchTo(ground, game, nation, other) && !canSailTo(ground, game, nation, other)) return 'peace'
  // And war with the one ahead, whatever the strengths and its other wars, for a table that says so (`teamWar`).
  if (ahead === other && (table.government.teamWar ?? 0) >= 0.5) return 'war'
  // The leader: a nation whose cities hold so much of the world is fought whatever the strengths.
  const leaderAt = table.government.leaderAt ?? 100
  if (leaderAt < 100) {
    // By the scores the Nations window shows a player: its own and those of the nations it has met.
    let all = 0
    for (let one = 0; one < game.nations.length; one++) if (inPlay(game, one) && (one === nation || hasMet(game, nation, one))) all += scoreOf(game, one)
    if (all > 0 && scoreOf(game, other) * 100 >= leaderAt * all) return 'war'
  }
  if (strengthBeside(game, nation, other) < warAtNow(game, nation, table)) return 'peace'
  let wars = 0
  for (let third = 0; third < game.nations.length; third++) {
    if (third === nation || third === other || !inPlay(game, third)) continue
    if (relationOf(game, nation, third) === Relation.War) wars++
  }
  return wars < table.government.wars ? 'war' : 'peace'
}
