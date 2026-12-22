/**
 * What a nation tells its cities to do: what to build, when to buy it
 * outright, which land to work, and how to split its Trade (PLAN.md,
 * section 0.3).
 *
 * - A city builds one thing at a time: a unit, a building or a wonder. Its Production
 *   fills the order turn by turn. Money can finish it at once: the price
 *   falls as the Production already put in rises.
 * - A unit costs its soldiers and its weapon. A nation can build what its
 *   discoveries allow.
 * - A unit standing in a city of its own can be given a newer weapon for
 *   money. The old weapon is gone.
 */

import { watched } from '../game/watch.ts'
import { Building, buildingDef, BUILDINGS } from '../../data/buildings.ts'
import {
  BUY_BUILDING,
  BUY_FROM_NOTHING_TIMES,
  BUY_UNIT,
  BUY_WONDER,
  RATE_STEP,
  REARM_MONEY,
  SETTLERS_MIN_CITIZENS,
} from '../../data/economy.ts'
import type { Rates } from '../../data/economy.ts'
import { carries, carriesNoWeapon, isShelved, Soldier, soldierDef, Training } from '../../data/soldiers.ts'
import { wonderDef, WONDERS } from '../../data/wonders.ts'
import { weaponDef } from '../../data/weapons.ts'
import { TUNING } from '../../data/tuning.ts'
import { groundSince, holderOf, ownsCity, townAt, unitById, withTown } from '../game/game.ts'
import type { BuildOrder, GameState, Ground, Town } from '../game/game.ts'
import { hasWeapon, knows, rivalKnows } from '../science/science.ts'
import { isAircraft, isShip, isUnarmed } from '../units/unit.ts'
import { complete, has, landClaims, landOf, outputOf, workBar } from './city.ts'
import { wonderCity, wonderSum } from './wonders.ts'

/** The Production a unit takes: its soldiers and its weapon. */
export function unitCost(soldier: number, weapon: number | null): number {
  const plain = soldierDef(soldier).cost + (weapon === null ? 0 : weaponDef(weapon).cost)
  // A balance study may price units otherwise (src/data/tuning.ts); the game itself never does.
  const factor = soldier === Soldier.Settlers ? TUNING.settlersCost : TUNING.unitCost
  return factor === 1 ? plain : Math.max(1, Math.round(plain * factor))
}

/** The Production a build order takes. It is the same for every nation: no difficulty level changes it. */
export function orderCost(_game: GameState, _nation: number, order: BuildOrder): number {
  const cost =
    order.kind === 'unit'
      ? unitCost(order.soldier, order.weapon)
      : order.kind === 'building'
        ? buildingDef(order.building).cost
        : wonderDef(order.wonder).cost
  return cost
}

/** "Infantry with musket", "Settlers", "Granary", "Royal Road". */
export function orderName(order: BuildOrder): string {
  if (order.kind === 'building') return buildingDef(order.building).name
  if (order.kind === 'wonder') return wonderDef(order.wonder).name
  const soldiers = soldierDef(order.soldier).name
  return order.weapon === null ? soldiers : `${soldiers} with ${weaponDef(order.weapon).name.toLowerCase()}`
}

export function sameOrder(a: BuildOrder | null, b: BuildOrder | null): boolean {
  if (a === null || b === null) return a === b
  if (a.kind === 'unit') return b.kind === 'unit' && a.soldier === b.soldier && a.weapon === b.weapon
  if (a.kind === 'wonder') return b.kind === 'wonder' && a.wonder === b.wonder
  return b.kind === 'building' && a.building === b.building
}

/** Why a city cannot be set to build this, in a few words, or '' if it can. */
export function orderBar(game: GameState, nation: number, hex: number, order: BuildOrder): string {
  const town = townAt(game, hex)
  if (!town || !ownsCity(game, nation, hex)) return 'not your city'
  if (order.kind === 'building') {
    const def = buildingDef(order.building)
    if (complete(town, def.id)) return 'already built'
    if (!knows(game, nation, def.discovery)) return 'not yet discovered'
    if (def.needs !== null && !has(town, def.needs)) return `needs a ${buildingDef(def.needs).name}`
    if (def.id === Building.Harbor && !town.port) return 'needs a city on the coast'
    return ''
  }
  if (order.kind === 'wonder') {
    const def = WONDERS[order.wonder]
    if (!def) return 'no such wonder'
    if (wonderCity(game, def.id) >= 0) return 'already built'
    if (!knows(game, nation, def.discovery)) return 'not yet discovered'
    // A wonder waits until another nation knows its discovery too.
    if (!rivalKnows(game, nation, def.discovery)) return 'no other nation has discovered it yet'
    // One city of a nation builds a wonder.
    const elsewhere = game.towns.some(
      (other) => other.hex !== hex && other.build?.kind === 'wonder' && other.build.wonder === def.id && ownsCity(game, nation, other.hex),
    )
    return elsewhere ? 'another of your cities is building it' : ''
  }
  if (isShelved(order.soldier)) return 'not in the game for now'
  const soldier = soldierDef(order.soldier)
  if (!knows(game, nation, soldier.discovery)) return 'not yet discovered'
  if (carriesNoWeapon(order.soldier)) return order.weapon === null ? '' : 'carries no weapon'
  if (order.weapon === null) return 'needs a weapon'
  if (!hasWeapon(game, nation, order.weapon)) return 'not yet discovered'
  // Operators run the machines, and nobody else does; they carry nothing else.
  const weapon = weaponDef(order.weapon)
  if (!carries(order.soldier, weapon.kind)) {
    return order.soldier === Soldier.Operator ? 'Operators run only vehicles, ships and aircraft' : 'only Operators run a machine'
  }
  if (weapon.travel === 'sea' && !town.port) return 'needs a city on the coast'
  return ''
}

/** Set what a city builds. What it has stored carries over. Null, changing nothing, if it cannot. */
export function setBuild(game: GameState, nation: number, hex: number, order: BuildOrder): GameState | null {
  const town = townAt(game, hex)
  if (!town || orderBar(game, nation, hex, order) !== '') return null
  return withTown(game, { ...town, build: order })
}

/** Does a city train its units as one with a Barracks does? It has one, or a wonder of its nation stands in for it. */
export function hasBarracks(game: GameState, town: Town): boolean {
  return has(town, Building.Barracks) || wonderSum(game, holderOf(game, town.hex), town.hex, 'barracks') > 0
}

/** Does a wonder of the city's nation do a Granary's work in it? Then a Granary of its own would add nothing. */
export function wonderGranary(game: GameState, town: Town): boolean {
  return wonderSum(game, holderOf(game, town.hex), town.hex, 'granary') > 0
}

/** How well trained a city's new units are: Conscripts, Regulars with a Barracks, Veterans with an Academy. */
export function trainingAt(game: GameState, town: Town): number {
  if (has(town, Building.Academy)) return Training.Veteran
  return hasBarracks(game, town) ? Training.Regular : Training.Conscript
}

/** The Production a city's order still lacks, or 0 with no order. */
export function missingOf(game: GameState, nation: number, town: Town): number {
  if (!town.build) return 0
  return Math.max(0, orderCost(game, nation, town.build) - town.shields)
}

/**
 * What it costs to finish a city's order at once: 3 money for each point of
 * Production a unit still lacks, 2 for a building, 4 for a wonder, and
 * double when nothing has gone into it yet. Null with no order, or nothing
 * missing.
 */
export function buyPrice(game: GameState, nation: number, town: Town): number | null {
  const missing = missingOf(game, nation, town)
  if (!town.build || missing <= 0) return null
  const rate = town.build.kind === 'unit' ? BUY_UNIT : town.build.kind === 'building' ? BUY_BUILDING : BUY_WONDER
  return missing * rate * (town.shields <= 0 ? BUY_FROM_NOTHING_TIMES : 1)
}

/** Why a nation cannot buy what a city is building, or '' if it can. */
export function buyBar(game: GameState, nation: number, hex: number): string {
  const town = townAt(game, hex)
  if (!town || !ownsCity(game, nation, hex)) return 'not your city'
  if (!town.build) return 'nothing in work'
  const price = buyPrice(game, nation, town)
  if (price === null) return 'ready next turn'
  if ((game.treasury[nation] ?? 0) < price) return 'not enough money'
  return ''
}

/** Buy what a city is building: it is ready at the start of the nation's next turn. Null if it cannot. */
function buyNow(game: GameState, nation: number, hex: number): GameState | null {
  if (buyBar(game, nation, hex) !== '') return null
  const town = townAt(game, hex) as Town
  const price = buyPrice(game, nation, town) as number
  const paid = { ...game, treasury: game.treasury.map((money, owner) => (owner === nation ? money - price : money)) }
  return withTown(paid, { ...town, shields: orderCost(game, nation, town.build as BuildOrder) })
}

/**
 * What a building sells for (21 December 2026, the user's): 1 money for each point of Production it cost, as in Civ 1. A
 * Fortress sells a part at a time, at a part's cost.
 */
export function sellPrice(building: number): number {
  return buildingDef(building).cost
}

/**
 * Why a nation cannot sell a building of a city, or '' if it can. A city sells one building a turn, whoever holds it. A
 * building another one there needs is not sold first, nor one the order in work needs. Wonders are never sold.
 */
export function sellBar(game: GameState, nation: number, hex: number, building: number): string {
  const town = townAt(game, hex)
  if (!town || !ownsCity(game, nation, hex)) return 'not your city'
  if (!BUILDINGS[building] || !has(town, building)) return 'the city has none'
  if (town.soldOn === game.turn) return 'one sale a turn'
  const needing = BUILDINGS.find((other) => other.needs === building && has(town, other.id))
  if (needing) return `its ${needing.name} needs it`
  if (town.build?.kind === 'building' && buildingDef(town.build.building).needs === building) return `the ${buildingDef(town.build.building).name} in work needs it`
  return ''
}

/** Sell a building of a city, or one part of its Fortress: the money comes at once. Null if it cannot. */
export function sell(game: GameState, nation: number, hex: number, building: number): GameState | null {
  if (sellBar(game, nation, hex, building) !== '') return null
  const town = townAt(game, hex) as Town
  const price = sellPrice(building)
  const paid = { ...game, treasury: game.treasury.map((money, owner) => (owner === nation ? money + price : money)) }
  return withTown(paid, { ...town, buildings: town.buildings.map((had, id) => (id === building ? Math.max(0, had - 1) : had)), soldOn: game.turn })
}

/** How many turns until a city's order is done at what it makes now, or null if it never will be. */
export function turnsLeft(ground: Ground, game: GameState, nation: number, town: Town): number | null {
  if (!town.build) return null
  const missing = missingOf(game, nation, town)
  if (missing <= 0) return 1
  const production = outputOf(ground, game, town).production
  return production <= 0 ? null : Math.ceil(missing / production)
}

/** Set how a nation splits its Trade. The three must be steps of ten that add up to a hundred; any government may put anything from 0 to 100% into each (PLAN.md, decision 171). */
export function setRates(game: GameState, nation: number, rates: Rates): GameState {
  const parts = [rates.tax, rates.science, rates.luxury]
  if (parts.some((part) => part < 0 || part % RATE_STEP !== 0) || rates.tax + rates.science + rates.luxury !== 100) return game
  return { ...game, rates: game.nations.map((_, owner) => (owner === nation ? rates : (game.rates[owner] ?? rates))) }
}

/**
 * Put a city on auto or take it off. Off auto it starts from where the
 * city had its citizens. On auto it takes at once the hexes within its
 * reach that it would work and no other city is working (`claimLand`).
 */
export function setAuto(ground: Ground, game: GameState, nation: number, hex: number, auto: boolean): GameState {
  const town = townAt(game, hex)
  if (!town || !ownsCity(game, nation, hex) || town.auto === auto) return game
  if (auto) return claimLand(ground, withTown(game, { ...town, auto: true, worked: [], taxmen: 0, scientists: 0 }), hex)
  return withTown(game, { ...town, auto: false, worked: outputOf(ground, game, town).worked, taxmen: 0, scientists: 0 })
}

/**
 * Every city of a nation put on auto. A city on auto keeps enough citizens
 * entertaining that it is never in disorder, so it never revolts
 * (src/engine/city/revolt.ts). The rivals do this at the start of every
 * turn of theirs: a city they took from a player who placed its citizens
 * by hand comes to them off auto.
 */
export function allOnAuto(land: Ground, start: GameState, nation: number): { game: GameState; ground: Ground } {
  let game = start
  let ground = land
  for (const hex of start.cities[nation] ?? []) {
    const set = setAuto(ground, game, nation, hex, true)
    if (set === game) continue
    ground = groundSince(ground, game, set)
    game = set
  }
  return { game, ground }
}

/**
 * The game after a city on auto has taken the hexes it would work from the
 * cities that have them and are not working them: the land's change is
 * added to the game's (`groundSince` brings a ground up to date with it).
 * The same game if it takes none.
 */
export function claimLand(ground: Ground, game: GameState, hex: number): GameState {
  const town = townAt(game, hex)
  const hexes = town ? landClaims(ground, game, town) : []
  return hexes.length > 0 ? { ...game, changes: [...game.changes, { kind: 'land', city: hex, hexes }] } : game
}

/**
 * Put a citizen on a hex within the city's reach, or take the one there
 * off it. Takes the city off auto. A hex another city has and is not
 * working goes to this city (the land's change is added to the game's); a
 * hex another city has a citizen on cannot be taken (`workBar`).
 */
export function toggleWork(ground: Ground, game: GameState, nation: number, hex: number, land: number): GameState {
  const town = townAt(game, hex)
  if (!town || !ownsCity(game, nation, hex)) return game
  const worked = [...outputOf(ground, game, town).worked]
  const at = worked.indexOf(land)
  let changes = game.changes
  if (at >= 0) worked.splice(at, 1)
  else {
    if (worked.length >= town.citizens || workBar(ground, game, hex, land) !== '') return game
    if (!landOf(ground, hex).includes(land)) changes = [...changes, { kind: 'land', city: hex, hexes: [land] }]
    worked.push(land)
  }
  const idle = town.citizens - worked.length
  const taxmen = town.auto ? 0 : Math.min(town.taxmen, idle)
  const scientists = town.auto ? 0 : Math.min(town.scientists, idle - taxmen)
  return withTown(changes === game.changes ? game : { ...game, changes }, { ...town, auto: false, worked, taxmen, scientists })
}

export type Trade = 'entertainer' | 'taxman' | 'scientist'

/** Give one of a city's specialists the next trade: entertainer, tax collector, scientist, and round again. Takes the city off auto. */
export function changeTrade(ground: Ground, game: GameState, nation: number, hex: number, from: Trade): GameState {
  const town = townAt(game, hex)
  if (!town || !ownsCity(game, nation, hex)) return game
  const output = outputOf(ground, game, town)
  let { taxmen, scientists } = output.mood
  if (from === 'entertainer') {
    if (output.mood.entertainers <= 0) return game
    taxmen++
  } else if (from === 'taxman') {
    if (taxmen <= 0) return game
    taxmen--
    scientists++
  } else {
    if (scientists <= 0) return game
    scientists--
  }
  return withTown(game, { ...town, auto: false, worked: output.worked, taxmen, scientists })
}

/** Why a unit cannot be given this weapon, in a few words, or '' if it can. */
export function rearmBar(game: GameState, unitId: number, weapon: number): string {
  const unit = unitById(game, unitId)
  if (!unit) return 'no such unit'
  if (isUnarmed(unit)) return 'carries no weapon'
  if (!ownsCity(game, unit.owner, unit.hex)) return 'must stand in a city of its own'
  if (unit.weapon === weapon) return 'carries it already'
  if (!hasWeapon(game, unit.owner, weapon)) return 'not yet discovered'
  if (!carries(unit.soldier, weaponDef(weapon).kind)) {
    return unit.soldier === Soldier.Operator ? 'Operators run only vehicles, ships and aircraft' : 'only Operators run a machine'
  }
  if ((weaponDef(weapon).travel === 'sea') !== isShip(unit)) return isShip(unit) ? 'a ship is re-armed as a ship' : 'a ship is built, not re-armed'
  if ((weaponDef(weapon).travel === 'air') !== isAircraft(unit)) return isAircraft(unit) ? 'an aircraft is re-armed as an aircraft' : 'an aircraft is built, not re-armed'
  if ((game.treasury[unit.owner] ?? 0) < rearmPrice(game, unit.owner, weapon)) return 'not enough money'
  return ''
}

/** What a new weapon for a unit costs: 2 money for each point of its cost. The same for every nation. */
export function rearmPrice(_game: GameState, _nation: number, weapon: number): number {
  return weaponDef(weapon).cost * REARM_MONEY
}

/** Give a unit a new weapon. The old one is gone. Null, changing nothing, if it cannot. */
function rearmNow(game: GameState, unitId: number, weapon: number): GameState | null {
  if (rearmBar(game, unitId, weapon) !== '') return null
  const unit = unitById(game, unitId)
  if (!unit) return null
  const price = rearmPrice(game, unit.owner, weapon)
  return {
    ...game,
    treasury: game.treasury.map((money, owner) => (owner === unit.owner ? money - price : money)),
    units: game.units.map((other) => (other.id === unitId ? { ...other, weapon } : other)),
  }
}

/** Why a unit cannot make the city it stands in its home, in a few words, or '' if it can. */
export function rehomeBar(game: GameState, unitId: number): string {
  const unit = unitById(game, unitId)
  if (!unit) return 'no such unit'
  if (!ownsCity(game, unit.owner, unit.hex)) return 'must stand in a city of its own'
  if (unit.home === unit.hex) return 'this is its home already'
  return ''
}

/**
 * Make the city a unit stands in its home, as in Civ 1: from now on that city
 * pays for it (and feeds it, if it is Settlers), and the unit is lost with it.
 * Null, changing nothing, if it cannot.
 */
function rehomeNow(game: GameState, unitId: number): GameState | null {
  if (rehomeBar(game, unitId) !== '') return null
  return { ...game, units: game.units.map((unit) => (unit.id === unitId ? { ...unit, home: unit.hex } : unit)) }
}

/** Disband a unit: it is gone, and costs nothing more. */
function disbandNow(game: GameState, nation: number, unitId: number): GameState {
  const unit = unitById(game, unitId)
  if (!unit || unit.owner !== nation) return game
  return { ...game, units: game.units.filter((other) => other.id !== unitId) }
}

/** May a city send out Settlers now? They take a citizen with them. */
export function canSendSettlers(town: Town): boolean {
  return town.citizens >= SETTLERS_MIN_CITIZENS
}

/** `buy`, told to whoever watches (game/watch.ts). */
export function buy(game: GameState, nation: number, hex: number): GameState | null {
  return watched(null, game, () => buyNow(game, nation, hex), () => ({ kind: 'buy', city: hex }))
}

/** `rearm`, told to whoever watches (game/watch.ts). */
export function rearm(game: GameState, unitId: number, weapon: number): GameState | null {
  return watched(null, game, () => rearmNow(game, unitId, weapon), () => ({ kind: 'rearm', unit: unitId, weapon }))
}

/** `rehome`, told to whoever watches (game/watch.ts). */
export function rehome(game: GameState, unitId: number): GameState | null {
  return watched(null, game, () => rehomeNow(game, unitId), () => ({ kind: 'rehome', unit: unitId }))
}

/** `disband`, told to whoever watches (game/watch.ts). */
export function disband(game: GameState, nation: number, unitId: number): GameState {
  const after = watched(null, game, () => {
    const done = disbandNow(game, nation, unitId)
    return done === game ? null : done
  }, () => ({ kind: 'disband', unit: unitId }))
  return after ?? game
}
