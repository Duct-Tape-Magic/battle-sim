/**
 * What a nation does with its money: buy units and buildings in its cities,
 * trade weapons with their markets, set its tax, and tell its cities which
 * land to work (PLAN.md, sections 3.6 and 3.7).
 *
 * A nation trades only inside itself: each of its cities has a market, and
 * nobody else buys or sells there.
 *
 * - **Stock.** A market holds a few of each weapon. The price of a weapon
 *   depends only on how many are left: it costs its price while there are
 *   four or more, and double for the last one. A city keeps more of what its
 *   industry makes, and its Materials make new ones.
 * - **Recruits.** Every unit takes one of the city's recruits, who come back
 *   slowly. Settlers take a citizen instead.
 * - **Depot.** What a nation owns and has not issued lies in the depot of
 *   the city it came to: weapons bought ahead, handed in or captured. A unit
 *   raised or re-armed there takes from the depot first, for nothing. The
 *   market buys a weapon back for less than it would then sell it for, so
 *   buying and selling in a ring always loses money.
 * - **Mercenaries** offer themselves now and then: trained men with their
 *   own weapons, for more money.
 *
 * A nation's cabinet changes what it pays: a Frugal design is cheaper, a
 * Trade advocate brings down the price of weapons and a Recruiting advocate
 * the price of soldiers.
 */

import { Building, BUILDINGS, buildingDef } from '../../data/buildings.ts'
import { Portfolio, quirkDef } from '../../data/cabinet.ts'
import { Industry } from '../../data/cities.ts'
import {
  ARSENAL_STOCK,
  EXCHANGE_SELL_PERCENT,
  FARMING_RECRUITS_TIMES,
  INDUSTRY_MAKES,
  INDUSTRY_REFILL_MATERIALS,
  INDUSTRY_STOCK,
  MERCENARY_PRICE_PERCENT,
  NORMAL_STOCK,
  PLENTY_PERCENT,
  PRICE_LADDER,
  RECRUIT_TURNS,
  REFILL_MATERIALS,
  SECOND_INDUSTRY,
  SELL_PERCENT,
  SETTLERS_MIN_CITIZENS,
  TAX_RATES,
} from '../../data/economy.ts'
import { difficultyDef } from '../../data/nations.ts'
import { INFANTRY_PRICE, Soldier, soldierDef, Training, trainingDef } from '../../data/soldiers.ts'
import type { SoldierId } from '../../data/soldiers.ts'
import { startingWeapons, weaponDef } from '../../data/weapons.ts'
import type { WeaponDef } from '../../data/weapons.ts'
import { advocateBonus, canRaise, freeToLead, generalsOf, quirkFor, weaponsOf } from '../cabinet/cabinet.ts'
import { countIn, holderOf, ownsCity, STACK_LIMIT, townAt, unitById, withLots, withTown } from '../game/game.ts'
import type { GameState, Ground, Lot, Offer, Order, Town } from '../game/game.ts'
import { numbersOf } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'
import { autoWork, harvestOf, landOf, levelOf, moodOf } from './city.ts'

/** The soldier types a city can raise now. Raiders need the Ambush tactic. Sailors and Aircrew wait for ships and aircraft. */
export const SOLDIERS_FOR_SALE: readonly SoldierId[] = [
  Soldier.Militia,
  Soldier.Infantry,
  Soldier.Assault,
  Soldier.Guards,
  Soldier.Scouts,
  Soldier.Raiders,
  Soldier.Cavalry,
  Soldier.Gunners,
  Soldier.Settlers,
]

/** The weapons a nation's cities sell: the land weapons every nation has from the start, and those it has invented. */
export function weaponsForSale(game: GameState, nation: number): WeaponDef[] {
  return weaponsOf(game, nation)
}

/** The training of the units a city turns out: Conscripts, Regulars with a Barracks, Veterans with an Academy. */
export function recruitTraining(town: Town): number {
  if (levelOf(town, Building.Academy) > 0) return Training.Veteran
  return levelOf(town, Building.Barracks) > 0 ? Training.Regular : Training.Conscript
}

// ---------------------------------------------------------------------------
// Industry, stock and recruits
// ---------------------------------------------------------------------------

/** The industries of a city: the one it has from the land, and with a Factory a second. */
export function industriesOf(ground: Ground, town: Town): number[] {
  const first = ground.development.cities[ground.development.cityAt[town.hex]]?.industry ?? Industry.Farming
  return levelOf(town, Building.Factory) > 0 ? [first, SECOND_INDUSTRY[first] ?? first] : [first]
}

/** Does the city's industry make this weapon? */
export function madeHere(ground: Ground, town: Town, weapon: number): boolean {
  const kind = weaponDef(weapon).kind
  return industriesOf(ground, town).some((industry) => (INDUSTRY_MAKES[industry] ?? []).includes(kind))
}

/** How many of a weapon the city's market keeps: more of what its industry makes, and more with an Arsenal. */
export function normalStock(ground: Ground, town: Town, weapon: number): number {
  return (
    (madeHere(ground, town, weapon) ? INDUSTRY_STOCK : NORMAL_STOCK) +
    (levelOf(town, Building.Arsenal) > 0 ? ARSENAL_STOCK : 0)
  )
}

/** The most recruits a city can have: one for each citizen, and twice that in a Farming city. */
export function recruitsMost(ground: Ground, town: Town): number {
  return town.citizens * (industriesOf(ground, town).includes(Industry.Farming) ? FARMING_RECRUITS_TIMES : 1)
}

/** Turns until the city's next recruit comes back, or null with none to come. */
export function recruitIn(ground: Ground, game: GameState, town: Town): number | null {
  if (town.recruits >= recruitsMost(ground, town)) return null
  return RECRUIT_TURNS - (game.turn % RECRUIT_TURNS)
}

/** The land weapons every nation starts with, as designs with no quirk. */
function firstWeapons(): { weapon: number; quirk: number }[] {
  return startingWeapons()
    .filter((weapon) => weapon.travel !== 'sea' && weapon.travel !== 'air')
    .map((weapon) => ({ weapon: weapon.id, quirk: 0 }))
}

/** The weapons a market makes: those of the nation that holds the city, or the weapons every nation starts with in a free city. */
function madeBy(game: GameState, town: Town): { weapon: number; quirk: number }[] {
  const holder = holderOf(game, town.hex)
  if (holder < 0) return firstWeapons()
  return weaponsOf(game, holder).map((weapon) => ({ weapon: weapon.id, quirk: quirkFor(game, holder, weapon.id) }))
}

/** A city's market on the first day: all its recruits, and its normal stock of the weapons every nation starts with. */
export function openMarket(ground: Ground, town: Town): Town {
  return {
    ...town,
    recruits: recruitsMost(ground, town),
    materials: 0,
    stock: firstWeapons().map((one) => ({ ...one, count: normalStock(ground, town, one.weapon) })),
    depot: [],
  }
}

/** The Materials one more of a weapon takes here. */
export function refillCost(ground: Ground, town: Town, weapon: number): number {
  return madeHere(ground, town, weapon) ? INDUSTRY_REFILL_MATERIALS : REFILL_MATERIALS
}

/** The weapon the market makes next: the one furthest below what it keeps, the newest of them. Null with every stock full. */
export function nextMade(ground: Ground, game: GameState, town: Town): { weapon: number; quirk: number } | null {
  let best: { weapon: number; quirk: number } | null = null
  let most = 0
  for (const one of madeBy(game, town)) {
    const short = normalStock(ground, town, one.weapon) - countIn(town.stock, one.weapon, one.quirk)
    if (short > 0 && short >= most) {
      most = short
      best = one
    }
  }
  return best
}

/**
 * A turn of a city's market: its Materials make weapons, the one furthest
 * below its normal stock first, and every third turn a recruit comes back.
 * With every stock full the Materials are kept only up to the price of one
 * weapon.
 */
export function restock(ground: Ground, game: GameState, town: Town): Town {
  let materials = town.materials + harvestOf(ground, town).materials
  let stock: readonly Lot[] = town.stock
  for (;;) {
    const next = nextMade(ground, game, { ...town, stock })
    if (!next) {
      materials = Math.min(materials, REFILL_MATERIALS)
      break
    }
    const cost = refillCost(ground, town, next.weapon)
    if (materials < cost) break
    materials -= cost
    stock = withLots(stock, next.weapon, next.quirk, 1)
  }
  const back = game.turn % RECRUIT_TURNS === 0 && town.recruits < recruitsMost(ground, town) ? 1 : 0
  return { ...town, materials, stock, recruits: town.recruits + back }
}

// ---------------------------------------------------------------------------
// Prices
// ---------------------------------------------------------------------------

/** What a weapon costs by how many are left, in percent of its price. */
export function ladderPercent(count: number): number {
  return PRICE_LADDER[Math.max(0, count)] ?? PLENTY_PERCENT
}

/**
 * The price of a weapon, with what the quirk of its design takes off.
 * `percent` is its place on the price ladder, and `less` the percentage a
 * Trade advocate takes off.
 */
export function weaponPrice(weapon: number, quirk = 0, percent = PLENTY_PERCENT, less = 0): number {
  return Math.round((weaponDef(weapon).price * (100 + quirkDef(quirk).pricePercent) * percent * (100 - less)) / 1_000_000)
}

/**
 * What a price comes to for a nation. The player pays it as it stands; a
 * nation the computer plays pays more or less by the difficulty level.
 */
export function priceTo(game: GameState, nation: number, price: number): number {
  if (nation === game.player) return price
  return Math.round((price * difficultyDef(game.difficulty).pricePercent) / 100)
}

/** What a city's market asks its holder for one of a weapon now, or null with none left. */
export function marketPrice(game: GameState, town: Town, weapon: number, quirk: number): number | null {
  const count = countIn(town.stock, weapon, quirk)
  if (count <= 0) return null
  const holder = holderOf(game, town.hex)
  const less = advocateBonus(game, holder, Portfolio.Trade)
  return priceTo(game, holder, weaponPrice(weapon, quirk, ladderPercent(count), less))
}

/** The prices of the next weapons of a design in a market, one after another, as far as its stock goes. */
export function priceLadder(game: GameState, town: Town, weapon: number, quirk: number, most = 4): number[] {
  const holder = holderOf(game, town.hex)
  const less = advocateBonus(game, holder, Portfolio.Trade)
  const prices: number[] = []
  for (let count = countIn(town.stock, weapon, quirk); count > 0 && prices.length < most; count--) {
    prices.push(priceTo(game, holder, weaponPrice(weapon, quirk, ladderPercent(count), less)))
  }
  return prices
}

/**
 * What a city's market pays its holder for one of a weapon: 70% of what it
 * would then sell it for, or 85% with an Exchange. Selling makes the next
 * one cheaper, and buying a weapon back always costs more than it fetched.
 */
export function sellPrice(game: GameState, town: Town, weapon: number, quirk: number): number {
  const holder = holderOf(game, town.hex)
  const less = advocateBonus(game, holder, Portfolio.Trade)
  const then = priceTo(game, holder, weaponPrice(weapon, quirk, ladderPercent(countIn(town.stock, weapon, quirk) + 1), less))
  const share = levelOf(town, Building.Exchange) > 0 ? EXCHANGE_SELL_PERCENT : SELL_PERCENT
  return Math.floor((then * share) / 100)
}

/** Where a unit's weapon would come from: the city's depot, for nothing, or its market. */
export interface Source {
  readonly from: 'depot' | 'market'
  readonly quirk: number
}

/**
 * Where a city would get one of a weapon for a unit: its depot first, then
 * its market, and the nation's own design before another's. With `quirk`,
 * only that design will do. Null if the city has none.
 */
export function sourceOf(game: GameState, town: Town, weapon: number, quirk?: number): Source | null {
  const own = quirkFor(game, holderOf(game, town.hex), weapon)
  const order = (lots: readonly Lot[]): Lot[] =>
    lots
      .filter((lot) => lot.weapon === weapon && lot.count > 0 && (quirk === undefined || lot.quirk === quirk))
      .sort((a, b) => Number(b.quirk === own) - Number(a.quirk === own))
  const stored = order(town.depot)[0]
  if (stored) return { from: 'depot', quirk: stored.quirk }
  const sold = order(town.stock)[0]
  return sold ? { from: 'market', quirk: sold.quirk } : null
}

/** What one of a weapon costs a unit here: nothing from the depot, the market's price otherwise. Null with none to be had. */
export function armsPrice(game: GameState, town: Town, weapon: number, quirk?: number): number | null {
  const source = sourceOf(game, town, weapon, quirk)
  if (!source) return null
  return source.from === 'depot' ? 0 : marketPrice(game, town, weapon, source.quirk)
}

/** The price of soldiers, dearer the better trained. `less` is the percentage a Recruiting advocate takes off. Settlers are not trained. */
export function soldiersPrice(soldier: number, training: number | null, less = 0): number {
  const men = (INFANTRY_PRICE * soldierDef(soldier).priceFactor * (100 - less)) / 100
  return Math.round(training === null ? men : (men * trainingDef(training).percent) / 100)
}

/**
 * The price of a unit with nothing scarce about it: its soldiers, dearer the
 * better trained, and its weapon at its price. Settlers carry none. `quirk`
 * is the quirk of the weapon's design, and `less` the percentage a
 * Recruiting advocate takes off the soldiers.
 */
export function unitPrice(soldier: number, weapon: number | null, training: number, quirk = 0, less = 0): number {
  if (weapon === null) return soldiersPrice(soldier, null, less)
  return soldiersPrice(soldier, training, less) + weaponPrice(weapon, quirk)
}

/**
 * What a nation pays for a unit in a city: the soldiers, and the weapon at
 * what the city's market asks for it now, or nothing if the depot has one.
 * With none to be had, the price it would be with plenty in stock.
 */
export function priceFor(
  game: GameState,
  nation: number,
  hex: number,
  soldier: number,
  weapon: number | null,
  training: number,
  quirk?: number,
): number {
  const less = advocateBonus(game, nation, Portfolio.Recruiting)
  if (weapon === null) return priceTo(game, nation, soldiersPrice(soldier, null, less))
  const town = townAt(game, hex)
  const arms = town ? armsPrice(game, town, weapon, quirk) : null
  const fallback = priceTo(
    game,
    nation,
    weaponPrice(weapon, quirk ?? quirkFor(game, nation, weapon), PLENTY_PERCENT, advocateBonus(game, nation, Portfolio.Trade)),
  )
  return priceTo(game, nation, soldiersPrice(soldier, training, less)) + (arms ?? fallback)
}

/** Units standing in a city or due to muster there. */
function crowdAt(game: GameState, nation: number, hex: number): number {
  return (
    game.units.filter((unit) => unit.hex === hex && unit.owner === nation).length +
    game.orders.filter((order) => order.hex === hex).length
  )
}

/** Why a nation cannot buy this unit in this city, in a few words, or '' if it can. With `quirk`, only that design of the weapon will do. */
export function unitBar(
  game: GameState,
  nation: number,
  hex: number,
  soldier: number,
  weapon: number | null,
  quirk?: number,
): string {
  const town = townAt(game, hex)
  if (!town || !ownsCity(game, nation, hex)) return 'not your city'
  if (!SOLDIERS_FOR_SALE.includes(soldier as SoldierId)) return 'not for sale yet'
  const settlers = soldier === Soldier.Settlers
  if (settlers !== (weapon === null)) return settlers ? 'Settlers carry no weapon' : 'pick a weapon'
  if (!canRaise(game, nation, soldier)) return 'needs the Ambush tactic'
  if (weapon !== null && !sourceOf(game, town, weapon, quirk)) {
    return weaponsForSale(game, nation).some((one) => one.id === weapon) ? 'none in stock here' : 'not invented yet'
  }
  if (moodOf(game, town) === 'revolt') return 'the city is in revolt'
  if (settlers && town.citizens < SETTLERS_MIN_CITIZENS) return `needs ${SETTLERS_MIN_CITIZENS} citizens`
  if (crowdAt(game, nation, hex) >= STACK_LIMIT) return 'no room in the city'
  if (!settlers && town.recruits < 1) return 'no recruits left here'
  const price = priceFor(game, nation, hex, soldier, weapon, recruitTraining(town), quirk)
  if ((game.treasury[nation] ?? 0) < price) return 'not enough money'
  return ''
}

/** The game with a nation's treasury changed by an amount. */
function paid(game: GameState, nation: number, amount: number): GameState {
  return { ...game, treasury: game.treasury.map((money, owner) => (owner === nation ? money - amount : money)) }
}

/** A city with one weapon taken from where a unit would get it. */
function issued(town: Town, weapon: number, source: Source): Town {
  return source.from === 'depot'
    ? { ...town, depot: withLots(town.depot, weapon, source.quirk, -1) }
    : { ...town, stock: withLots(town.stock, weapon, source.quirk, -1) }
}

/**
 * Buy a unit in a city. It is paid for at once and musters there at the
 * start of the nation's next turn. It takes one of the city's recruits and
 * a weapon from its depot or, failing that, its market; Settlers take a
 * citizen with them instead. The unit can be bought with a commander: a
 * general of the nation's in person, or that general's subordinate. Returns
 * null, and changes nothing, if the nation cannot buy it.
 */
export function buyUnit(
  game: GameState,
  nation: number,
  hex: number,
  soldier: number,
  weapon: number | null,
  commander = -1,
  inPerson = false,
  quirk?: number,
): GameState | null {
  if (unitBar(game, nation, hex, soldier, weapon, quirk) !== '') return null
  const town = townAt(game, hex) as Town
  const training = weapon === null ? Training.Regular : recruitTraining(town)
  const price = priceFor(game, nation, hex, soldier, weapon, training, quirk)
  const source = weapon === null ? null : sourceOf(game, town, weapon, quirk)
  const led = weapon !== null && generalsOf(game, nation).some((general) => general.id === commander)
  const order: Order = {
    nation,
    hex,
    soldier,
    weapon,
    training,
    quirk: source ? source.quirk : 0,
    commander: led ? commander : -1,
    // A general leads one unit in person: with one already, the new unit gets a subordinate.
    inPerson: led && inPerson && freeToLead(game, nation, commander),
  }
  const bought = { ...paid(game, nation, price), orders: [...game.orders, order] }
  if (weapon === null || !source) return withTown(bought, { ...town, citizens: town.citizens - 1 })
  return withTown(bought, { ...issued(town, weapon, source), recruits: town.recruits - 1 })
}

// ---------------------------------------------------------------------------
// Trading weapons
// ---------------------------------------------------------------------------

/** Why a nation cannot buy a weapon from a city's market for its depot there, or '' if it can. */
export function buyArmsBar(game: GameState, nation: number, hex: number, weapon: number, quirk: number): string {
  const town = townAt(game, hex)
  if (!town || !ownsCity(game, nation, hex)) return 'not your city'
  if (moodOf(game, town) === 'revolt') return 'the city is in revolt'
  const price = marketPrice(game, town, weapon, quirk)
  if (price === null) return 'none in stock here'
  if ((game.treasury[nation] ?? 0) < price) return 'not enough money'
  return ''
}

/** Buy one weapon from a city's market and lay it in the depot there, to issue or sell later. */
export function buyArms(game: GameState, nation: number, hex: number, weapon: number, quirk: number): GameState | null {
  if (buyArmsBar(game, nation, hex, weapon, quirk) !== '') return null
  const town = townAt(game, hex) as Town
  const price = marketPrice(game, town, weapon, quirk) as number
  return withTown(paid(game, nation, price), {
    ...town,
    stock: withLots(town.stock, weapon, quirk, -1),
    depot: withLots(town.depot, weapon, quirk, 1),
  })
}

/** Why a nation cannot sell a weapon from its depot in a city to the market there, or '' if it can. */
export function sellArmsBar(game: GameState, nation: number, hex: number, weapon: number, quirk: number): string {
  const town = townAt(game, hex)
  if (!town || !ownsCity(game, nation, hex)) return 'not your city'
  if (moodOf(game, town) === 'revolt') return 'the city is in revolt'
  if (countIn(town.depot, weapon, quirk) < 1) return 'none in the depot here'
  return ''
}

/** Sell one weapon from the depot in a city to the market there. */
export function sellArms(game: GameState, nation: number, hex: number, weapon: number, quirk: number): GameState | null {
  if (sellArmsBar(game, nation, hex, weapon, quirk) !== '') return null
  const town = townAt(game, hex) as Town
  return withTown(paid(game, nation, -sellPrice(game, town, weapon, quirk)), {
    ...town,
    depot: withLots(town.depot, weapon, quirk, -1),
    stock: withLots(town.stock, weapon, quirk, 1),
  })
}

/** A weapon laid in the depot of a city, for nothing: handed in, or captured. */
export function stored(game: GameState, hex: number, weapon: number, quirk: number): GameState {
  const town = townAt(game, hex)
  return town ? withTown(game, { ...town, depot: withLots(town.depot, weapon, quirk, 1) }) : game
}

// ---------------------------------------------------------------------------
// Mercenaries
// ---------------------------------------------------------------------------

/** The mercenaries on offer to a nation now, or null. */
export function offerTo(game: GameState, nation: number): Offer | null {
  return game.offers.find((offer) => offer.nation === nation && game.turn < offer.until && ownsCity(game, nation, offer.hex)) ?? null
}

/** What mercenaries ask: half as much again as the same unit raised at home, as Veterans, with nothing scarce about it. */
export function mercenaryPrice(offer: Offer): number {
  return Math.round((unitPrice(offer.soldier, offer.weapon, Training.Veteran, offer.quirk) * MERCENARY_PRICE_PERCENT) / 100)
}

/** Why a nation cannot hire the mercenaries on offer to it, or '' if it can. */
export function mercenaryBar(game: GameState, nation: number): string {
  const offer = offerTo(game, nation)
  if (!offer) return 'no mercenaries on offer'
  if (crowdAt(game, nation, offer.hex) >= STACK_LIMIT) return 'no room in the city'
  if ((game.treasury[nation] ?? 0) < mercenaryPrice(offer)) return 'not enough money'
  return ''
}

/**
 * Hire the mercenaries on offer: Veterans with their own weapons, who take
 * no recruit and nothing from the market, and muster in their city at the
 * start of the nation's next turn.
 */
export function hireMercenaries(game: GameState, nation: number): GameState | null {
  if (mercenaryBar(game, nation) !== '') return null
  const offer = offerTo(game, nation) as Offer
  const order: Order = {
    nation,
    hex: offer.hex,
    soldier: offer.soldier,
    weapon: offer.weapon,
    training: Training.Veteran,
    quirk: offer.quirk,
    commander: -1,
    inPerson: false,
  }
  return {
    ...paid(game, nation, mercenaryPrice(offer)),
    orders: [...game.orders, order],
    offers: game.offers.filter((one) => one !== offer),
  }
}

/** What a building, or its next level, costs a nation. */
export function buildingPrice(game: GameState, nation: number, building: number): number {
  return priceTo(game, nation, buildingDef(building).price)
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
  if ((game.treasury[nation] ?? 0) < buildingPrice(game, nation, building)) return 'not enough money'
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
      treasury: game.treasury.map((money, owner) => (owner === nation ? money - buildingPrice(game, nation, building) : money)),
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

/** Why a unit cannot be given this weapon in place of its own, or '' if it can. With `quirk`, only that design will do. */
export function rearmBar(game: GameState, unitId: number, weapon: number, quirk?: number): string {
  const unit = unitById(game, unitId)
  if (!unit) return 'no such unit'
  if (unit.weapon === null) return 'Settlers carry no weapon'
  const town = townAt(game, unit.hex)
  if (!town || !ownsCity(game, unit.owner, unit.hex)) return 'only in a city of yours'
  const source = sourceOf(game, town, weapon, quirk)
  if (!source) {
    return weaponsForSale(game, unit.owner).some((one) => one.id === weapon) ? 'none in stock here' : 'not invented yet'
  }
  if (unit.weapon === weapon && unit.quirk === source.quirk) return 'it has this weapon'
  if ((game.treasury[unit.owner] ?? 0) < (rearmPrice(game, unitId, weapon, quirk) ?? 0)) return 'not enough money'
  return ''
}

/** What a nation pays to give a unit a weapon where it stands: nothing from the depot, the market's price otherwise. Null with none to be had. */
export function rearmPrice(game: GameState, unitId: number, weapon: number, quirk?: number): number | null {
  const unit = unitById(game, unitId)
  const town = unit ? townAt(game, unit.hex) : null
  return town ? armsPrice(game, town, weapon, quirk) : null
}

/**
 * Give a unit standing in one of its nation's cities another weapon the city
 * has, from its depot or its market. The old weapon goes into the depot.
 * The unit keeps its soldiers, its training, its wins and its commander.
 * Null, changing nothing, if it cannot.
 */
export function rearm(game: GameState, unitId: number, weapon: number, quirk?: number): GameState | null {
  if (rearmBar(game, unitId, weapon, quirk) !== '') return null
  const unit = unitById(game, unitId) as Unit
  const town = townAt(game, unit.hex) as Town
  const source = sourceOf(game, town, weapon, quirk) as Source
  const price = rearmPrice(game, unitId, weapon, quirk) ?? 0
  const armed: Unit = { ...unit, weapon, quirk: source.quirk }
  // A slower weapon cannot spend Movement the old one had left.
  const now = { ...armed, movesLeft: Math.min(unit.movesLeft, numbersOf(armed).movement) }
  const taken = issued(town, weapon, source)
  return withTown(
    { ...paid(game, unit.owner, price), units: game.units.map((other) => (other.id === unitId ? now : other)) },
    { ...taken, depot: withLots(taken.depot, unit.weapon as number, unit.quirk, 1) },
  )
}

/** Disband a unit: it is gone, and so is its upkeep. In a city of its nation's, its weapon goes into the depot there. */
export function disband(game: GameState, nation: number, unitId: number): GameState {
  const unit = game.units.find((one) => one.id === unitId)
  if (!unit || unit.owner !== nation) return game
  const gone = { ...game, units: game.units.filter((one) => one.id !== unitId) }
  return unit.weapon !== null && ownsCity(game, nation, unit.hex) ? stored(gone, unit.hex, unit.weapon, unit.quirk) : gone
}
