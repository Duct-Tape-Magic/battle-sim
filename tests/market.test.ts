import { describe, expect, it } from 'vitest'
import { Building, BUILDINGS } from '../src/data/buildings.ts'
import { OfficialKind, Portfolio, Quirk } from '../src/data/cabinet.ts'
import { FIRST_YEAR, Industry } from '../src/data/cities.ts'
import { MERCENARY_TURNS, RECRUIT_TURNS } from '../src/data/economy.ts'
import { Soldier, Training } from '../src/data/soldiers.ts'
import { weaponByKey } from '../src/data/weapons.ts'
import { runEconomy } from '../src/engine/ai/economy.ts'
import { holdsSample, runCabinet, workNeeded } from '../src/engine/cabinet/cabinet.ts'
import type { Official } from '../src/engine/cabinet/cabinet.ts'
import { inventionDef } from '../src/data/cabinet.ts'
import { harvestOf } from '../src/engine/city/city.ts'
import {
  buyArms,
  buyArmsBar,
  buyBuilding,
  buyUnit,
  disband,
  hireMercenaries,
  industriesOf,
  ladderPercent,
  marketPrice,
  mercenaryBar,
  mercenaryPrice,
  normalStock,
  offerTo,
  openMarket,
  priceFor,
  priceLadder,
  rearm,
  rearmPrice,
  recruitsMost,
  restock,
  sellArms,
  sellArmsBar,
  sellPrice,
  sourceOf,
  unitBar,
} from '../src/engine/city/market.ts'
import { startSide } from '../src/engine/city/turn.ts'
import { Rng, seedFromString } from '../src/engine/core/rng.ts'
import { countIn, groundAfter, takeCity, townAt, unitById, withLots } from '../src/engine/game/game.ts'
import type { GameState, Ground, Lot, Offer, Town } from '../src/engine/game/game.ts'
import { loadGame, saveGame, SAVE_VERSION } from '../src/engine/game/save.ts'
import { attackHex } from '../src/engine/units/battle.ts'
import type { Battle } from '../src/engine/units/battle.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { battleText } from '../src/ui/battleText.ts'
import { at, field, game, MIDDLE, NO_CABINET, town, unit } from './field.ts'

const HOME = MIDDLE
const EAST = at(5, 4)
const FAR = at(1, 1)
const MUSKET = weaponByKey('musket').id
const RIFLED = weaponByKey('rifled-musket').id
const SABRE = weaponByKey('sabre-and-lance').id
const FIELD_GUN = weaponByKey('field-gun').id

/** The field with a city in the middle whose industry is this one. */
function country(industry: number = Industry.Gunsmiths): Ground {
  const ground = groundAfter(field(), { kind: 'city', hex: HOME, name: 'Home' })
  const cities = ground.development.cities.map((city) => (city.hex === HOME ? { ...city, industry } : city))
  return { ...ground, development: { ...ground.development, cities: cities as typeof ground.development.cities } }
}

/** A city with this stock and these recruits, and nothing in its depot. */
function market(stock: Lot[], recruits = 5, citizens = 5): Town {
  return { ...town(HOME, citizens), stock, recruits, depot: [] }
}

const muskets = (count: number): Lot[] => [{ weapon: MUSKET, quirk: 0, count }]

/** A game in which the first nation holds the city in the middle. */
function realm(home: Town, ...units: Unit[]): GameState {
  return { ...game(...units), home: [HOME, -1], cities: [[HOME], []], towns: [home], treasury: [1000, 1000] }
}

function official(id: number, kind: number, more: Partial<Official> = {}): Official {
  return { id, name: `Person ${id}`, kind, born: FIRST_YEAR - 40, ability: 1, specialty: 0, trait: 0, experience: 0, project: null, ...more }
}

/** The same fight with other luck, until it goes the way the test needs. */
function fight(ground: Ground, state: GameState, unitId: number, hex: number, wanted: (battle: Battle) => boolean): Battle {
  for (let k = 0; k < 500; k++) {
    const battle = attackHex(ground, { ...state, rng: seedFromString(`luck ${k}`) }, unitId, hex)
    if (!battle) throw new Error('the attack was refused')
    if (wanted(battle)) return battle
  }
  throw new Error('the fight never went that way')
}

describe('a city\'s market on the first day', () => {
  it('keeps four of each weapon, eight of what its industry makes, and has a recruit for each citizen', () => {
    const smiths = openMarket(country(Industry.Gunsmiths), town(HOME, 5))
    expect(countIn(smiths.stock, MUSKET, 0)).toBe(8)
    expect(countIn(smiths.stock, SABRE, 0)).toBe(4)
    expect(countIn(smiths.stock, FIELD_GUN, 0)).toBe(4)
    expect(smiths.recruits).toBe(5)
    expect(smiths.depot).toEqual([])
    const foundry = openMarket(country(Industry.Foundry), town(HOME, 5))
    expect(countIn(foundry.stock, FIELD_GUN, 0)).toBe(8)
    expect(countIn(foundry.stock, MUSKET, 0)).toBe(4)
  })

  it('has twice the recruits, and the horse weapons, in a Farming city', () => {
    const farms = openMarket(country(Industry.Farming), town(HOME, 5))
    expect(farms.recruits).toBe(10)
    expect(countIn(farms.stock, SABRE, 0)).toBe(8)
    expect(recruitsMost(country(Industry.Gunsmiths), town(HOME, 5))).toBe(5)
  })
})

describe('the price of a weapon', () => {
  it('depends only on how many are left: its price with four or more, and double for the last', () => {
    expect([9, 4, 3, 2, 1].map(ladderPercent)).toEqual([100, 100, 120, 150, 200])
    // A musket is 30.
    const priceAt = (count: number): number | null => marketPrice(realm(market(muskets(count))), market(muskets(count)), MUSKET, 0)
    expect([8, 4, 3, 2, 1].map(priceAt)).toEqual([30, 30, 36, 45, 60])
    expect(priceAt(0)).toBeNull()
    const state = realm(market(muskets(5)))
    expect(priceLadder(state, state.towns[0], MUSKET, 0, 9)).toEqual([30, 30, 36, 45, 60])
  })

  it('goes up as units are bought, and a city with none left sells none', () => {
    let state = realm(market(muskets(3), 9))
    // Conscripts: 32 for the soldiers, and the musket at 36, 45 and 60.
    const paid: number[] = []
    for (let k = 0; k < 3; k++) {
      paid.push(priceFor(state, 0, HOME, Soldier.Infantry, MUSKET, Training.Conscript))
      state = { ...(buyUnit(state, 0, HOME, Soldier.Infantry, MUSKET) as GameState), orders: [] }
    }
    expect(paid).toEqual([68, 77, 92])
    expect(state.treasury[0]).toBe(1000 - 68 - 77 - 92)
    expect(unitBar(state, 0, HOME, Soldier.Infantry, MUSKET)).toBe('none in stock here')
    expect(buyUnit(state, 0, HOME, Soldier.Infantry, MUSKET)).toBeNull()
    // A weapon the nation has not invented, and the city has none of.
    expect(unitBar(state, 0, HOME, Soldier.Infantry, RIFLED)).toBe('not invented yet')
  })

  it('is 4% lower for each point of a Trade advocate\'s Skill', () => {
    const state = realm(market(muskets(8)))
    const trading = { ...state, cabinets: [{ ...NO_CABINET, officials: [official(0, OfficialKind.Advocate, { specialty: Portfolio.Trade, ability: 5 })] }, NO_CABINET] }
    expect(marketPrice(trading, trading.towns[0], MUSKET, 0)).toBe(24)
    // Soldiers cost what they did: 32 and 24.
    expect(priceFor(trading, 0, HOME, Soldier.Infantry, MUSKET, Training.Conscript)).toBe(56)
  })
})

describe('recruits', () => {
  it('are taken one for each unit, and a city with none raises no soldiers', () => {
    let state = realm(market(muskets(8), 2))
    state = buyUnit(state, 0, HOME, Soldier.Infantry, MUSKET) as GameState
    expect(state.towns[0].recruits).toBe(1)
    state = { ...(buyUnit(state, 0, HOME, Soldier.Infantry, MUSKET) as GameState), orders: [] }
    expect(state.towns[0].recruits).toBe(0)
    expect(unitBar(state, 0, HOME, Soldier.Infantry, MUSKET)).toBe('no recruits left here')
    // Settlers take a citizen, not a recruit.
    expect(unitBar(state, 0, HOME, Soldier.Settlers, null)).toBe('')
    const settled = buyUnit(state, 0, HOME, Soldier.Settlers, null) as GameState
    expect(settled.towns[0]).toMatchObject({ citizens: 4, recruits: 0 })
  })

  it('come back one every third turn, up to one for each citizen', () => {
    const ground = country()
    const state = realm(market(muskets(8), 3))
    const after = (turn: number, recruits: number): number =>
      restock(ground, { ...state, turn }, { ...state.towns[0], recruits }).recruits
    expect(after(RECRUIT_TURNS, 3)).toBe(4)
    expect(after(RECRUIT_TURNS + 1, 3)).toBe(3)
    expect(after(RECRUIT_TURNS * 2, 5)).toBe(5)
  })
})

describe('the depot', () => {
  it('takes weapons bought ahead, and arms units for nothing before the market does', () => {
    let state = realm(market(muskets(4)))
    state = buyArms(state, 0, HOME, MUSKET, 0) as GameState
    expect(state.treasury[0]).toBe(970)
    expect(state.towns[0].stock).toEqual(muskets(3))
    expect(state.towns[0].depot).toEqual(muskets(1))
    expect(sourceOf(state, state.towns[0], MUSKET)).toEqual({ from: 'depot', quirk: 0 })
    // The unit costs only its soldiers, and the market is left alone.
    expect(priceFor(state, 0, HOME, Soldier.Infantry, MUSKET, Training.Conscript)).toBe(32)
    const bought = buyUnit(state, 0, HOME, Soldier.Infantry, MUSKET) as GameState
    expect(bought.towns[0].depot).toEqual([])
    expect(bought.towns[0].stock).toEqual(muskets(3))
    expect(buyArmsBar({ ...state, treasury: [10, 0] }, 0, HOME, MUSKET, 0)).toBe('not enough money')
    expect(buyArmsBar(state, 0, HOME, RIFLED, 0)).toBe('none in stock here')
    expect(buyArmsBar(state, 1, HOME, MUSKET, 0)).toBe('not your city')
  })

  it('sells to the market for 70% of what the market would then ask, or 85% with an Exchange', () => {
    const stored = { ...market(muskets(1)), depot: muskets(3) }
    let state = realm(stored)
    // One left: the next is the second, at 45. The market pays 70% of that, then of 36, then of 30.
    expect(sellPrice(state, state.towns[0], MUSKET, 0)).toBe(31)
    const got: number[] = []
    for (let k = 0; k < 3; k++) {
      const before = state.treasury[0]
      state = sellArms(state, 0, HOME, MUSKET, 0) as GameState
      got.push(state.treasury[0] - before)
    }
    expect(got).toEqual([31, 25, 21])
    expect(state.towns[0]).toMatchObject({ stock: muskets(4), depot: [] })
    expect(sellArmsBar(state, 0, HOME, MUSKET, 0)).toBe('none in the depot here')
    expect(sellArms(state, 0, HOME, MUSKET, 0)).toBeNull()
    const exchange = { ...stored, buildings: BUILDINGS.map((one) => (one.id === Building.Exchange ? 1 : 0)) }
    expect(sellPrice(realm(exchange), exchange, MUSKET, 0)).toBe(38)
  })

  it('takes the old weapon of a unit that is re-armed, and the weapon of one disbanded in the city', () => {
    const home = { ...market([...muskets(4), { weapon: RIFLED, quirk: Quirk.Sturdy, count: 2 }]) }
    const state = realm(home, unit(0, 0, HOME), unit(1, 0, EAST))
    // Two left: the rifled musket, 50, is half as dear again.
    expect(rearmPrice(state, 0, RIFLED)).toBe(75)
    const armed = rearm(state, 0, RIFLED) as GameState
    expect(armed.treasury[0]).toBe(925)
    expect(unitById(armed, 0)).toMatchObject({ weapon: RIFLED, quirk: Quirk.Sturdy })
    expect(armed.towns[0].depot).toEqual(muskets(1))
    expect(countIn(armed.towns[0].stock, RIFLED, Quirk.Sturdy)).toBe(1)
    // Back again: the musket comes out of the depot, for nothing, and the rifled musket goes in.
    expect(rearmPrice(armed, 0, MUSKET)).toBe(0)
    const back = rearm(armed, 0, MUSKET) as GameState
    expect(back.treasury[0]).toBe(925)
    expect(back.towns[0].depot).toEqual([{ weapon: RIFLED, quirk: Quirk.Sturdy, count: 1 }])
    // Disbanded at home, a unit hands in its weapon. In the field it is lost.
    expect(disband(state, 0, 0).towns[0].depot).toEqual(muskets(1))
    expect(disband(state, 0, 1).towns[0].depot).toEqual([])
  })

  it('goes with the city to whoever takes it, with whatever designs lie in it', () => {
    const home = { ...market([{ weapon: RIFLED, quirk: Quirk.Precise, count: 2 }]), depot: muskets(2) }
    const taken = takeCity(realm(home), 1, HOME)
    expect(townAt(taken, HOME)).toMatchObject({ depot: muskets(2), stock: [{ weapon: RIFLED, quirk: Quirk.Precise, count: 2 }] })
    // The captor has not invented the rifled musket, but can arm a unit with the ones it found.
    expect(unitBar(taken, 1, HOME, Soldier.Infantry, RIFLED)).toBe('the city is in revolt')
    const settled = { ...taken, turn: 100 }
    expect(unitBar(settled, 1, HOME, Soldier.Infantry, RIFLED)).toBe('')
    expect((buyUnit(settled, 1, HOME, Soldier.Infantry, RIFLED) as GameState).orders[0]).toMatchObject({ weapon: RIFLED, quirk: Quirk.Precise })
  })
})

describe('the greedy trader', () => {
  it('always loses by buying a weapon and selling it back', () => {
    for (const count of [1, 2, 3, 4, 8]) {
      let state = realm(market(muskets(count)))
      for (let k = 0; k < count; k++) state = buyArms(state, 0, HOME, MUSKET, 0) as GameState
      const spent = 1000 - state.treasury[0]
      for (let k = 0; k < count; k++) state = sellArms(state, 0, HOME, MUSKET, 0) as GameState
      // It gets back no more than 70% of what it paid.
      expect(1000 - state.treasury[0]).toBeGreaterThanOrEqual(Math.floor(spent * 0.3))
      expect(state.towns[0]).toMatchObject({ stock: muskets(count), depot: [] })
    }
  })

  it('cannot come out ahead by any run of trades, with an Exchange and a Trade advocate, while the market makes weapons', () => {
    const ground = country(Industry.Gunsmiths)
    const rng = new Rng('greedy trader')
    const designs: [number, number][] = [
      [MUSKET, 0],
      [SABRE, 0],
      [FIELD_GUN, 0],
    ]
    for (let trial = 0; trial < 40; trial++) {
      const home = {
        ...openMarket(ground, town(HOME, 8)),
        buildings: BUILDINGS.map((one) => (one.id === Building.Exchange ? 1 : 0)),
      }
      let state: GameState = {
        ...realm(home),
        treasury: [100_000, 0],
        cabinets: [{ ...NO_CABINET, officials: [official(0, OfficialKind.Advocate, { specialty: Portfolio.Trade, ability: 5 })] }, NO_CABINET],
      }
      let net = 0
      const trade = (next: GameState | null): void => {
        if (!next) return
        net += next.treasury[0] - state.treasury[0]
        state = next
      }
      for (let turn = 1; turn <= 60; turn++) {
        // The market makes weapons each turn, as it does in a game.
        state = { ...state, turn, towns: [restock(ground, { ...state, turn }, state.towns[0])] }
        for (let k = rng.int(6); k > 0; k--) {
          const [weapon, quirk] = rng.pick(designs)
          trade(rng.chance(0.5) ? buyArms(state, 0, HOME, weapon, quirk) : sellArms(state, 0, HOME, weapon, quirk))
        }
      }
      // What is left in the depot is sold at the end: it is the trader's to keep.
      for (const lot of state.towns[0].depot) {
        for (let k = 0; k < lot.count; k++) trade(sellArms(state, 0, HOME, lot.weapon, lot.quirk))
      }
      expect(net).toBeLessThanOrEqual(0)
    }
  })
})

describe('making weapons', () => {
  it('turns Materials into the weapon furthest below its stock: 3 for what the industry makes, 6 for the rest', () => {
    const ground = country(Industry.Gunsmiths)
    // A city of nobody: 2 Materials a turn from its own workshops.
    const empty = { ...town(HOME, 0), stock: [], recruits: 0, materials: 0 }
    expect(harvestOf(ground, empty).materials).toBe(2)
    const state = realm(empty)
    // Muskets are 8 short, the others 4: muskets first, at 3 Materials each.
    let now = restock(ground, state, { ...empty, materials: 5 })
    expect(now.stock).toEqual(muskets(2))
    expect(now.materials).toBe(1)
    // With the muskets nearly full, the others take their turn, at 6 each.
    now = restock(ground, state, { ...empty, stock: muskets(7), materials: 10 })
    expect(countIn(now.stock, FIELD_GUN, 0)).toBe(1)
    expect(countIn(now.stock, SABRE, 0)).toBe(1)
    expect(now.materials).toBe(0)
  })

  it('keeps no more Materials than one weapon takes once every stock is full', () => {
    const ground = country(Industry.Gunsmiths)
    const full = openMarket(ground, town(HOME, 0))
    const now = restock(ground, realm(full), { ...full, materials: 30 })
    expect(now.stock).toEqual(full.stock)
    expect(now.materials).toBe(6)
  })

  it('makes a weapon the nation has invented, with the quirk of its design', () => {
    const ground = country(Industry.Gunsmiths)
    const full = openMarket(ground, town(HOME, 0))
    const state = {
      ...realm(full),
      cabinets: [{ ...NO_CABINET, invented: [{ key: 'rifled-musket', by: 'X', quirk: Quirk.Frugal }] }, NO_CABINET],
    }
    const now = restock(ground, state, { ...full, materials: 4 })
    expect(countIn(now.stock, RIFLED, Quirk.Frugal)).toBe(2)
  })

  it('is helped by a Sawmill and forge, an Arsenal and a Factory', () => {
    const ground = country(Industry.Gunsmiths)
    const built = (id: number): Town => ({ ...town(HOME, 0), buildings: BUILDINGS.map((one) => (one.id === id ? 1 : 0)) })
    expect(harvestOf(ground, built(Building.Sawmill)).materials).toBe(3)
    expect(normalStock(ground, built(Building.Arsenal), MUSKET)).toBe(12)
    expect(normalStock(ground, built(Building.Arsenal), FIELD_GUN)).toBe(8)
    // A Factory gives a Gunsmiths city a Foundry too.
    expect(industriesOf(ground, built(Building.Factory))).toEqual([Industry.Gunsmiths, Industry.Foundry])
    expect(normalStock(ground, built(Building.Factory), FIELD_GUN)).toBe(8)
    expect(normalStock(ground, town(HOME, 0), FIELD_GUN)).toBe(4)
    // The Factory needs an Arsenal first.
    const state = realm(town(HOME, 3))
    expect(buyBuilding(state, 0, HOME, Building.Factory)).toBeNull()
    const arsenal = buyBuilding(state, 0, HOME, Building.Arsenal) as GameState
    expect(buyBuilding({ ...arsenal, turn: 1 }, 0, HOME, Building.Factory)).not.toBeNull()
  })

  it('happens at the start of the holder\'s turn', () => {
    const ground = country(Industry.Gunsmiths)
    const state = { ...realm({ ...market(muskets(1), 1), materials: 1 }), turn: RECRUIT_TURNS }
    const home = startSide(ground, state, 0).game.towns[0]
    // 1 stored and 2 from the city make one musket; and a recruit is back.
    expect(home.stock).toEqual(muskets(2))
    expect(home.materials).toBe(0)
    expect(home.recruits).toBe(2)
  })
})

describe('loot', () => {
  const ground = country()
  const state = realm({ ...market(muskets(4)) }, unit(0, 0, EAST), { ...unit(1, 1, at(6, 4), Soldier.Cavalry, 'sabre-and-lance'), quirk: Quirk.Precise })

  it('goes to the depot of the winner\'s nearest city, half the time', () => {
    const won = fight(ground, state, 0, at(6, 4), (battle) => battle.report.won && battle.report.loot !== null)
    expect(won.report.loot).toEqual({ weapon: SABRE, quirk: Quirk.Precise, hex: HOME })
    expect(won.game.towns[0].depot).toEqual([{ weapon: SABRE, quirk: Quirk.Precise, count: 1 }])
    expect(battleText(won.report, 0, 'city', 'Home').outcome).toContain('You took its weapons: a sabre and lance for one unit lies in your depot at Home.')
    const none = fight(ground, state, 0, at(6, 4), (battle) => battle.report.won && battle.report.loot === null)
    expect(none.game.towns[0].depot).toEqual([])
    let took = 0
    let wins = 0
    for (let k = 0; k < 400; k++) {
      const battle = attackHex(ground, { ...state, rng: seedFromString(`loot ${k}`) }, 0, at(6, 4)) as Battle
      if (!battle.report.won) continue
      wins++
      if (battle.report.loot) took++
    }
    expect(took / wins).toBeGreaterThan(0.4)
    expect(took / wins).toBeLessThan(0.6)
  })

  it('is lost to a winner who holds no city', () => {
    const lost = fight(ground, state, 0, at(6, 4), (battle) => !battle.report.won)
    expect(lost.report.loot).toBeNull()
    expect(battleText(lost.report, 0, 'city').outcome).not.toContain('weapons')
  })

  it('gives a nation a weapon to study: an invention it holds a sample of takes half the work', () => {
    const invention = inventionDef('rifled-musket')
    if (!invention) throw new Error('no such invention')
    const plain = realm(market(muskets(4)))
    expect(holdsSample(plain, 0, RIFLED)).toBe(false)
    expect(workNeeded(plain, 0, invention)).toBe(40)
    const captured = realm({ ...market(muskets(4)), depot: [{ weapon: RIFLED, quirk: Quirk.Sturdy, count: 1 }] })
    expect(holdsSample(captured, 0, RIFLED)).toBe(true)
    expect(holdsSample(captured, 1, RIFLED)).toBe(false)
    expect(workNeeded(captured, 0, invention)).toBe(20)
    // In the hands of a unit it counts as well.
    expect(holdsSample(realm(market(muskets(4)), unit(0, 0, FAR, Soldier.Infantry, 'rifled-musket')), 0, RIFLED)).toBe(true)
    // An inventor with 19 done finishes it this turn with the sample, and not without.
    const working = (base: GameState): GameState => ({
      ...base,
      cabinets: [
        { ...NO_CABINET, officials: [official(0, OfficialKind.Inventor, { project: 'rifled-musket' })], progress: { 'rifled-musket': 19 } },
        NO_CABINET,
      ],
    })
    expect(runCabinet(working(captured), 0).events.map((event) => event.kind)).toEqual(['invented'])
    expect(runCabinet(working(plain), 0).events).toEqual([])
  })
})

describe('mercenaries', () => {
  const ground = country()
  const offer: Offer = { nation: 0, hex: HOME, soldier: Soldier.Guards, weapon: MUSKET, quirk: 0, until: 8 }

  it('offer themselves at the turn of a year, about one year in four, in a city of the nation\'s', () => {
    const state = realm(market(muskets(4)))
    let offers = 0
    for (let turn = 1; turn <= 400; turn++) {
      const began = startSide(ground, { ...state, turn }, 0)
      const news = began.events.filter((event) => event.kind === 'mercenaries')
      if (news.length === 0) continue
      offers++
      expect(turn % 4).toBe(0)
      expect(began.game.offers).toHaveLength(1)
      expect(began.game.offers[0]).toMatchObject({ nation: 0, hex: HOME, until: turn + MERCENARY_TURNS })
    }
    // A hundred years: about 25 offers.
    expect(offers).toBeGreaterThan(12)
    expect(offers).toBeLessThan(40)
  })

  it('are Veterans with their own weapons, for half as much again, and take no recruit', () => {
    const state = { ...realm(market(muskets(1), 0)), offers: [offer], turn: 5 }
    expect(offerTo(state, 0)).toEqual(offer)
    expect(offerTo(state, 1)).toBeNull()
    // Veteran Guards with muskets: 40 × 2 × 1.2 = 96 for the soldiers, 30 for the muskets, and half as much again.
    expect(mercenaryPrice(offer)).toBe(189)
    expect(mercenaryBar(state, 0)).toBe('')
    const hired = hireMercenaries(state, 0) as GameState
    expect(hired.treasury[0]).toBe(1000 - 189)
    expect(hired.offers).toEqual([])
    expect(hired.orders).toEqual([
      { nation: 0, hex: HOME, soldier: Soldier.Guards, weapon: MUSKET, training: Training.Veteran, quirk: 0, commander: -1, inPerson: false },
    ])
    // Nothing came out of the market, and no recruit was needed.
    expect(hired.towns[0]).toMatchObject({ stock: muskets(1), recruits: 0 })
    const mustered = startSide(ground, { ...hired, turn: 6 }, 0).game
    expect(mustered.units[0]).toMatchObject({ soldier: Soldier.Guards, training: Training.Veteran, hex: HOME })
    expect(mercenaryBar({ ...state, treasury: [100, 0] }, 0)).toBe('not enough money')
  })

  it('go their way when the offer runs out, or their city is lost', () => {
    const state = { ...realm(market(muskets(4))), offers: [offer] }
    expect(offerTo({ ...state, turn: 7 }, 0)).toEqual(offer)
    expect(offerTo({ ...state, turn: 8 }, 0)).toBeNull()
    expect(mercenaryBar({ ...state, turn: 8 }, 0)).toBe('no mercenaries on offer')
    expect(startSide(ground, { ...state, turn: 9 }, 0).game.offers).toEqual([])
    expect(takeCity(state, 1, HOME).offers).toEqual([])
  })
})

describe('the computer in the market', () => {
  const ground = country()
  const capital = (stock: Lot[], recruits = 9, depot: Lot[] = []): Town => ({ ...town(HOME, 7), stock, recruits, depot })
  const ruled = (home: Town, ...units: Unit[]): GameState => ({ ...realm(home, ...units), treasury: [400, 0] })

  it('buys what its cities have: an older weapon when the newest is sold out, and nothing with no recruits', () => {
    const invented = { ...NO_CABINET, invented: [{ key: 'rifled-musket', by: 'X', quirk: Quirk.None }] }
    const stock = [...muskets(8), { weapon: SABRE, quirk: 0, count: 8 }, { weapon: FIELD_GUN, quirk: 0, count: 8 }]
    const state = { ...ruled(capital(stock)), cabinets: [invented, NO_CABINET] }
    // No rifled musket in the market: muskets will do.
    const bought = runEconomy(ground, state, 0).orders.filter((order) => order.weapon !== null)
    expect(bought.length).toBeGreaterThan(0)
    expect(bought[0]).toMatchObject({ soldier: Soldier.Infantry, weapon: MUSKET })
    const none = runEconomy(ground, { ...state, towns: [capital(stock, 0)] }, 0)
    expect(none.orders.filter((order) => order.weapon !== null)).toEqual([])
  })

  it('arms a unit from its depot before its market, and sells the weapons it has outgrown', () => {
    const invented = { ...NO_CABINET, invented: [{ key: 'rifled-musket', by: 'X', quirk: Quirk.None }] }
    const stock = [{ weapon: RIFLED, quirk: 0, count: 8 }, { weapon: SABRE, quirk: 0, count: 8 }, { weapon: FIELD_GUN, quirk: 0, count: 8 }]
    const state = { ...ruled(capital(stock, 9, muskets(2))), cabinets: [invented, NO_CABINET] }
    const after = runEconomy(ground, state, 0)
    // The old muskets in the depot are sold: 70% of 60 and of 45.
    expect(countIn(after.towns[0].depot, MUSKET, 0)).toBe(0)
    expect(countIn(after.towns[0].stock, MUSKET, 0)).toBe(2)
    const armed = (now: GameState) => now.orders.filter((order) => order.weapon !== null)
    expect(armed(after)[0]).toMatchObject({ soldier: Soldier.Infantry, weapon: RIFLED })
    // A newest weapon lying in the depot is issued, not sold, and the market keeps its own.
    const stored = { ...ruled(capital(stock, 9, [{ weapon: RIFLED, quirk: 0, count: 1 }])), cabinets: [invented, NO_CABINET] }
    const issued = runEconomy(ground, stored, 0)
    expect(armed(issued)[0]).toMatchObject({ weapon: RIFLED })
    expect(countIn(issued.towns[0].depot, RIFLED, 0)).toBe(0)
  })

  it('hires the mercenaries who offer themselves, when it can pay for them', () => {
    const stock = [...muskets(8), { weapon: SABRE, quirk: 0, count: 8 }, { weapon: FIELD_GUN, quirk: 0, count: 8 }]
    const offer: Offer = { nation: 0, hex: HOME, soldier: Soldier.Guards, weapon: MUSKET, quirk: 0, until: 8 }
    const state = { ...ruled(capital(stock)), offers: [offer], treasury: [700, 0] }
    const after = runEconomy(ground, state, 0)
    expect(after.offers).toEqual([])
    expect(after.orders.some((order) => order.soldier === Soldier.Guards && order.training === Training.Veteran)).toBe(true)
    const poor = runEconomy(ground, { ...state, treasury: [100, 0] }, 0)
    expect(poor.offers).toEqual([offer])
  })
})

describe('saving a market', () => {
  it('comes back as it was', () => {
    const home = { ...market([...muskets(3), { weapon: RIFLED, quirk: Quirk.Sturdy, count: 2 }], 4), depot: muskets(2), materials: 5 }
    const state = { ...realm(home), offers: [{ nation: 0, hex: HOME, soldier: Soldier.Guards, weapon: MUSKET, quirk: 0, until: 8 }] }
    const saved = saveGame(state, 'seed', 'small')
    expect(saved.version).toBe(SAVE_VERSION)
    expect(loadGame(JSON.parse(JSON.stringify(saved)))).toEqual(state)
  })

  it('reads a save from before there were markets: a recruit for each citizen, and a few of each first weapon', () => {
    const state = realm(town(HOME, 4))
    const { recruits: _recruits, materials: _materials, stock: _stock, depot: _depot, ...oldTown } = state.towns[0]
    const { offers: _offers, ...oldGame } = state
    const old = { ...saveGame(state, 'seed', 'small'), version: 2, game: { ...oldGame, towns: [oldTown], explored: [[81], [81]] } }
    const back = loadGame(JSON.parse(JSON.stringify(old))) as GameState
    expect(back.offers).toEqual([])
    expect(back.towns[0]).toMatchObject({ citizens: 4, recruits: 4, materials: 0, depot: [] })
    expect(back.towns[0].stock.map((lot) => [lot.weapon, lot.count])).toEqual([
      [MUSKET, 4],
      [SABRE, 4],
      [FIELD_GUN, 4],
    ])
    expect(withLots(back.towns[0].stock, MUSKET, 0, -4).some((lot) => lot.weapon === MUSKET)).toBe(false)
  })
})
