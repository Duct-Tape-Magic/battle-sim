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

import { Building, buildingDef } from '../../data/buildings.ts'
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
import { difficultyDef } from '../../data/nations.ts'
import { carriesNoWeapon, Soldier, soldierDef, Training } from '../../data/soldiers.ts'
import { wonderDef, WONDERS } from '../../data/wonders.ts'
import { weaponDef } from '../../data/weapons.ts'
import { canRaise } from '../cabinet/cabinet.ts'
import { holderOf, ownsCity, townAt, unitById, withTown } from '../game/game.ts'
import type { BuildOrder, GameState, Ground, Town } from '../game/game.ts'
import { hasWeapon, knows } from '../science/science.ts'
import { isAircraft, isShip, isUnarmed } from '../units/unit.ts'
import { has, landOf, outputOf } from './city.ts'
import { governmentOf } from './government.ts'
import { wonderCity, wonderSum } from './wonders.ts'

/** The Production a unit takes: its soldiers and its weapon. */
export function unitCost(soldier: number, weapon: number | null): number {
  return soldierDef(soldier).cost + (weapon === null ? 0 : weaponDef(weapon).cost)
}

/** What something costs a nation: the difficulty level makes it dearer or cheaper for one the computer plays. */
function costTo(game: GameState, nation: number, cost: number): number {
  if (nation === game.player) return cost
  return Math.max(1, Math.round((cost * difficultyDef(game.difficulty).pricePercent) / 100))
}

/** The Production a build order takes. */
export function orderCost(game: GameState, nation: number, order: BuildOrder): number {
  const cost =
    order.kind === 'unit'
      ? unitCost(order.soldier, order.weapon)
      : order.kind === 'building'
        ? buildingDef(order.building).cost
        : wonderDef(order.wonder).cost
  return costTo(game, nation, cost)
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
    if (has(town, def.id)) return 'already built'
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
    // One city of a nation builds a wonder; its caravans help.
    const elsewhere = game.towns.some(
      (other) => other.hex !== hex && other.build?.kind === 'wonder' && other.build.wonder === def.id && ownsCity(game, nation, other.hex),
    )
    return elsewhere ? 'another of your cities is building it' : ''
  }
  const soldier = soldierDef(order.soldier)
  if (!knows(game, nation, soldier.discovery)) return 'not yet discovered'
  if (!canRaise(game, nation, order.soldier)) return 'needs the Ambush tactic'
  if (carriesNoWeapon(order.soldier)) return order.weapon === null ? '' : 'carries no weapon'
  if (order.weapon === null) return 'needs a weapon'
  if (!hasWeapon(game, nation, order.weapon)) return 'not yet discovered'
  // Sailors crew ships, and nobody else does.
  const ship = weaponDef(order.weapon).travel === 'sea'
  if (ship !== (order.soldier === Soldier.Sailors)) return ship ? 'only Sailors crew a ship' : 'Sailors need a ship'
  if (ship && !town.port) return 'needs a city on the coast'
  // Aircrew fly aircraft, and nobody else does.
  const aircraft = weaponDef(order.weapon).travel === 'air'
  if (aircraft !== (order.soldier === Soldier.Aircrew)) return aircraft ? 'only Aircrew fly an aircraft' : 'Aircrew need an aircraft'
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
export function buy(game: GameState, nation: number, hex: number): GameState | null {
  if (buyBar(game, nation, hex) !== '') return null
  const town = townAt(game, hex) as Town
  const price = buyPrice(game, nation, town) as number
  const paid = { ...game, treasury: game.treasury.map((money, owner) => (owner === nation ? money - price : money)) }
  return withTown(paid, { ...town, shields: orderCost(game, nation, town.build as BuildOrder) })
}

/** How many turns until a city's order is done at what it makes now, or null if it never will be. */
export function turnsLeft(ground: Ground, game: GameState, nation: number, town: Town): number | null {
  if (!town.build) return null
  const missing = missingOf(game, nation, town)
  if (missing <= 0) return 1
  const production = outputOf(ground, game, town).production
  return production <= 0 ? null : Math.ceil(missing / production)
}

/** Set how a nation splits its Trade. The three must be steps of ten that add up to a hundred, none above what its government allows. */
export function setRates(game: GameState, nation: number, rates: Rates): GameState {
  const parts = [rates.tax, rates.science, rates.luxury]
  const most = governmentOf(game, nation).mostRate
  if (parts.some((part) => part < 0 || part > most || part % RATE_STEP !== 0) || rates.tax + rates.science + rates.luxury !== 100) return game
  return { ...game, rates: game.nations.map((_, owner) => (owner === nation ? rates : (game.rates[owner] ?? rates))) }
}

/** Put a city on auto or take it off. Off auto it starts from where the city had its citizens. */
export function setAuto(ground: Ground, game: GameState, nation: number, hex: number, auto: boolean): GameState {
  const town = townAt(game, hex)
  if (!town || !ownsCity(game, nation, hex) || town.auto === auto) return game
  if (auto) return withTown(game, { ...town, auto: true, worked: [], taxmen: 0, scientists: 0 })
  return withTown(game, { ...town, auto: false, worked: outputOf(ground, game, town).worked, taxmen: 0, scientists: 0 })
}

/** Put a citizen on a hex of the city's land, or take the one there off it. Takes the city off auto. */
export function toggleWork(ground: Ground, game: GameState, nation: number, hex: number, land: number): GameState {
  const town = townAt(game, hex)
  if (!town || !ownsCity(game, nation, hex) || !landOf(ground, hex).includes(land)) return game
  const worked = [...outputOf(ground, game, town).worked]
  const at = worked.indexOf(land)
  if (at >= 0) worked.splice(at, 1)
  else if (worked.length < town.citizens) worked.push(land)
  else return game
  const idle = town.citizens - worked.length
  const taxmen = town.auto ? 0 : Math.min(town.taxmen, idle)
  const scientists = town.auto ? 0 : Math.min(town.scientists, idle - taxmen)
  return withTown(game, { ...town, auto: false, worked, taxmen, scientists })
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
  if ((weaponDef(weapon).travel === 'sea') !== isShip(unit)) return isShip(unit) ? 'a ship is re-armed as a ship' : 'only Sailors crew a ship'
  if ((weaponDef(weapon).travel === 'air') !== isAircraft(unit)) return isAircraft(unit) ? 'an aircraft is re-armed as an aircraft' : 'only Aircrew fly an aircraft'
  if ((game.treasury[unit.owner] ?? 0) < rearmPrice(game, unit.owner, weapon)) return 'not enough money'
  return ''
}

/** What a new weapon for a unit costs: 2 money for each point of its cost. */
export function rearmPrice(game: GameState, nation: number, weapon: number): number {
  return costTo(game, nation, weaponDef(weapon).cost) * REARM_MONEY
}

/** Give a unit a new weapon. The old one is gone. Null, changing nothing, if it cannot. */
export function rearm(game: GameState, unitId: number, weapon: number): GameState | null {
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

/** Disband a unit: it is gone, and costs nothing more. */
export function disband(game: GameState, nation: number, unitId: number): GameState {
  const unit = unitById(game, unitId)
  if (!unit || unit.owner !== nation) return game
  return { ...game, units: game.units.filter((other) => other.id !== unitId) }
}

/** May a city send out Settlers now? They take a citizen with them. */
export function canSendSettlers(town: Town): boolean {
  return town.citizens >= SETTLERS_MIN_CITIZENS
}
