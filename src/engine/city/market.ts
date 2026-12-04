/**
 * What a nation does with its money: buy units and buildings in its cities,
 * set its tax, and tell its cities which land to work (PLAN.md, sections
 * 3.6 and 3.7).
 *
 * Prices are fixed for now. Moving prices, stocks and foreign designs come
 * with the trading economy.
 */

import { Building, BUILDINGS, buildingDef } from '../../data/buildings.ts'
import { SETTLERS_MIN_CITIZENS, TAX_RATES } from '../../data/economy.ts'
import { INFANTRY_PRICE, Soldier, soldierDef, Training, trainingDef } from '../../data/soldiers.ts'
import type { SoldierId } from '../../data/soldiers.ts'
import { startingWeapons, weaponDef } from '../../data/weapons.ts'
import type { WeaponDef } from '../../data/weapons.ts'
import { ownsCity, STACK_LIMIT, townAt, withTown } from '../game/game.ts'
import type { GameState, Ground, Town } from '../game/game.ts'
import { autoWork, landOf, levelOf, moodOf } from './city.ts'

/** The soldier types a city can raise now. Raiders wait for their tactic, Sailors and Aircrew for ships and aircraft. */
export const SOLDIERS_FOR_SALE: readonly SoldierId[] = [
  Soldier.Militia,
  Soldier.Infantry,
  Soldier.Assault,
  Soldier.Guards,
  Soldier.Scouts,
  Soldier.Cavalry,
  Soldier.Gunners,
  Soldier.Settlers,
]

/** The weapons a city can sell now: the land weapons every nation has from the start. */
export function weaponsForSale(): WeaponDef[] {
  return startingWeapons().filter((weapon) => weapon.travel !== 'sea' && weapon.travel !== 'air')
}

/** The training of the units a city turns out: Conscripts, Regulars with a Barracks, Veterans with an Academy. */
export function recruitTraining(town: Town): number {
  if (levelOf(town, Building.Academy) > 0) return Training.Veteran
  return levelOf(town, Building.Barracks) > 0 ? Training.Regular : Training.Conscript
}

/** The price of a unit: its soldiers, dearer the better trained, and its weapon. Settlers carry none. */
export function unitPrice(soldier: number, weapon: number | null, training: number): number {
  const men = INFANTRY_PRICE * soldierDef(soldier).priceFactor
  if (weapon === null) return Math.round(men)
  return Math.round((men * trainingDef(training).percent) / 100) + weaponDef(weapon).price
}

/** Units standing in a city or due to muster there. */
function crowdAt(game: GameState, nation: number, hex: number): number {
  return (
    game.units.filter((unit) => unit.hex === hex && unit.owner === nation).length +
    game.orders.filter((order) => order.hex === hex).length
  )
}

/** Why a nation cannot buy this unit in this city, in a few words, or '' if it can. */
export function unitBar(game: GameState, nation: number, hex: number, soldier: number, weapon: number | null): string {
  const town = townAt(game, hex)
  if (!town || !ownsCity(game, nation, hex)) return 'not your city'
  if (!SOLDIERS_FOR_SALE.includes(soldier as SoldierId)) return 'not for sale yet'
  const settlers = soldier === Soldier.Settlers
  if (settlers !== (weapon === null)) return settlers ? 'Settlers carry no weapon' : 'pick a weapon'
  if (weapon !== null && !weaponsForSale().some((one) => one.id === weapon)) return 'not for sale yet'
  if (moodOf(game, town) === 'revolt') return 'the city is in revolt'
  if (settlers && town.citizens < SETTLERS_MIN_CITIZENS) return `needs ${SETTLERS_MIN_CITIZENS} citizens`
  if (crowdAt(game, nation, hex) >= STACK_LIMIT) return 'no room in the city'
  const price = unitPrice(soldier, weapon, recruitTraining(town))
  if ((game.treasury[nation] ?? 0) < price) return 'not enough money'
  return ''
}

/**
 * Buy a unit in a city. It is paid for at once and musters there at the
 * start of the nation's next turn. Settlers take a citizen with them.
 * Returns null, and changes nothing, if the nation cannot buy it.
 */
export function buyUnit(
  game: GameState,
  nation: number,
  hex: number,
  soldier: number,
  weapon: number | null,
): GameState | null {
  if (unitBar(game, nation, hex, soldier, weapon) !== '') return null
  const town = townAt(game, hex) as Town
  const training = weapon === null ? Training.Regular : recruitTraining(town)
  const price = unitPrice(soldier, weapon, training)
  const paid = {
    ...game,
    treasury: game.treasury.map((money, owner) => (owner === nation ? money - price : money)),
    orders: [...game.orders, { nation, hex, soldier, weapon, training }],
  }
  return weapon === null ? withTown(paid, { ...town, citizens: town.citizens - 1 }) : paid
}

/** Why a nation cannot buy this building, or its next level, in this city, or '' if it can. */
export function buildingBar(game: GameState, nation: number, hex: number, building: number): string {
  const town = townAt(game, hex)
  if (!town || !ownsCity(game, nation, hex)) return 'not your city'
  const def = BUILDINGS[building]
  if (!def) return 'no such building'
  if (levelOf(town, building) >= def.levels) return 'already built'
  if (def.needs !== null && levelOf(town, def.needs) === 0) return `needs a ${buildingDef(def.needs).name}`
  if (town.bought === game.turn) return 'one building a turn'
  if ((game.treasury[nation] ?? 0) < def.price) return 'not enough money'
  return ''
}

/** Buy a building, or its next level, in a city. It stands at once. One purchase per city per turn. */
export function buyBuilding(game: GameState, nation: number, hex: number, building: number): GameState | null {
  if (buildingBar(game, nation, hex, building) !== '') return null
  const town = townAt(game, hex) as Town
  const buildings = BUILDINGS.map((def) => levelOf(town, def.id) + (def.id === building ? 1 : 0))
  return withTown(
    {
      ...game,
      treasury: game.treasury.map((money, owner) => (owner === nation ? money - buildingDef(building).price : money)),
    },
    { ...town, buildings, bought: game.turn },
  )
}

/** Set a nation's tax rate. Only the five rates of TAX_RATES are allowed. */
export function setTax(game: GameState, nation: number, percent: number): GameState {
  if (!TAX_RATES.includes(percent) || game.tax[nation] === percent) return game
  return { ...game, tax: game.tax.map((rate, owner) => (owner === nation ? percent : rate)) }
}

/** Put a city on auto, or take it off. Taken off, it keeps working the hexes auto had picked until told otherwise. */
export function setAuto(ground: Ground, game: GameState, nation: number, hex: number, auto: boolean): GameState {
  const town = townAt(game, hex)
  if (!town || !ownsCity(game, nation, hex) || town.auto === auto) return game
  return withTown(game, { ...town, auto, worked: auto ? town.worked : autoWork(ground, town) })
}

/**
 * Put a citizen on a hex of the city's land, or take the citizen off it.
 * Doing so takes the city off auto. A city with every citizen at work must
 * free one before another hex can be worked.
 */
export function toggleWork(ground: Ground, game: GameState, nation: number, hex: number, land: number): GameState {
  const town = townAt(game, hex)
  if (!town || !ownsCity(game, nation, hex) || !landOf(ground, hex).includes(land)) return game
  const now = town.auto ? autoWork(ground, town) : town.worked.filter((one) => landOf(ground, hex).includes(one))
  let worked: number[]
  if (now.includes(land)) worked = now.filter((one) => one !== land)
  else if (now.length < town.citizens) worked = [...now, land]
  else return town.auto ? withTown(game, { ...town, auto: false, worked: now }) : game
  return withTown(game, { ...town, auto: false, worked })
}

/** Disband a unit: it is gone, and so is its upkeep. */
export function disband(game: GameState, nation: number, unitId: number): GameState {
  const unit = game.units.find((one) => one.id === unitId)
  if (!unit || unit.owner !== nation) return game
  return { ...game, units: game.units.filter((one) => one.id !== unitId) }
}
