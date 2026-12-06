import { describe, expect, it } from 'vitest'
import { Building } from '../src/data/buildings.ts'
import { Improvement } from '../src/data/improvements.ts'
import { Soldier, Training } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { weaponByKey } from '../src/data/weapons.ts'
import {
  autoWork,
  canGrow,
  growthNeed,
  harvestOf,
  incomeOf,
  landOf,
  moodOf,
  taxOf,
  unrestOf,
  upkeepOf,
  workedOf,
  yieldOf,
} from '../src/engine/city/city.ts'
import {
  buildingBar,
  buyBuilding,
  buyUnit,
  disband,
  recruitTraining,
  setAuto,
  setTax,
  toggleWork,
  unitBar,
  unitPrice,
} from '../src/engine/city/market.ts'
import { startSide } from '../src/engine/city/turn.ts'
import { turnName, END_TURN } from '../src/data/economy.ts'
import {
  groundAfter,
  inPlay,
  scoreOf,
  scorePartsOf,
  timeUp,
  townAt,
  unitById,
  winnerOf,
  withTown,
  wonAsSuperpower,
  wonOnScore,
} from '../src/engine/game/game.ts'
import type { GameState, Ground, Town } from '../src/engine/game/game.ts'
import { afterWin, attackHex, oddsBetween } from '../src/engine/units/battle.ts'
import { numbersOf, unitName } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { at, field, game, MIDDLE, NO_CABINET, settlers, toward, town, unit } from './field.ts'

const HOME = MIDDLE
const MUSKET = weaponByKey('musket').id

/** The field with a city in the middle that works the land around it. */
function country(change?: Parameters<typeof field>[0]): Ground {
  return groundAfter(field(change), { kind: 'city', hex: HOME, name: 'Home' })
}

/** A game in which the first nation holds the city in the middle. */
function realm(home: Town, ...units: Unit[]): GameState {
  return { ...game(...units), home: [HOME, -1], cities: [[HOME], []], towns: [home], treasury: [150, 150] }
}

const built = (home: Town, ...buildings: number[]): Town => ({
  ...home,
  buildings: home.buildings.map((level, id) => (buildings.includes(id) ? 1 : level)),
})

describe("a city's land", () => {
  const ground = country()

  it('is every hex within two of it that it works, nearest first, without its own', () => {
    const land = landOf(ground, HOME)
    expect(land).toHaveLength(18)
    expect(land).not.toContain(HOME)
    const beside = [0, 1, 2, 3, 4, 5].map((d) => toward(ground, HOME, d))
    expect([...land.slice(0, 6)].sort()).toEqual([...beside].sort())
    expect(landOf(ground, at(0, 0))).toEqual([])
  })

  it('gives 1 from a bare hex, by its land, and 3 from an improved one', () => {
    const forest = toward(ground, HOME, 0)
    const woods = country((map) => {
      map.terrain[forest] = Terrain.Forest
    })
    expect(yieldOf(ground, forest)).toEqual({ food: 1, materials: 0 })
    expect(yieldOf(woods, forest)).toEqual({ food: 0, materials: 1 })
    const farmed = groundAfter(ground, { kind: 'improve', hex: forest, improvement: Improvement.Farmland })
    expect(yieldOf(farmed, forest)).toEqual({ food: 3, materials: 0 })
    const camp = groundAfter(woods, { kind: 'improve', hex: forest, improvement: Improvement.LumberCamp })
    expect(yieldOf(camp, forest)).toEqual({ food: 0, materials: 3 })
  })

  it('is worked by one citizen a hex: on auto, the most Food first', () => {
    const far = landOf(ground, HOME)[17]
    const farmed = groundAfter(ground, { kind: 'improve', hex: far, improvement: Improvement.Farmland })
    const home = town(HOME, 3)
    expect(autoWork(farmed, home)).toHaveLength(3)
    expect(autoWork(farmed, home)[0]).toBe(far)
    // The city's own hex gives 2 Food, and each citizen eats 1.
    expect(harvestOf(farmed, home)).toEqual({ food: 2 + 3 + 1 + 1, materials: 2, eaten: 3, surplus: 4 })
    expect(harvestOf(ground, home)).toEqual({ food: 5, materials: 2, eaten: 3, surplus: 2 })
    // A Granary adds half again, rounded down.
    expect(harvestOf(ground, built(home, Building.Granary)).food).toBe(7)
  })

  it('is worked as the player says once the city is off auto', () => {
    const [a, b] = landOf(ground, HOME)
    const home: Town = { ...town(HOME, 3), auto: false, worked: [a, at(0, 0), a, b] }
    // Not its land, and the same hex twice, count for nothing.
    expect(workedOf(ground, home)).toEqual([a, b])
    expect(harvestOf(ground, home).food).toBe(4)
    // A citizen with no hex brings in nothing.
    expect(harvestOf(ground, { ...home, worked: [] })).toMatchObject({ food: 2, surplus: -1 })
  })
})

describe('putting citizens to work', () => {
  const ground = country()

  it('takes the city off auto, and needs a free citizen for a new hex', () => {
    const state = realm(town(HOME, 2))
    const land = landOf(ground, HOME)
    const picked = autoWork(ground, town(HOME, 2))
    const spare = land.find((hex) => !picked.includes(hex)) as number
    // Every citizen is at work: the click only takes the city off auto.
    const off = toggleWork(ground, state, 0, HOME, spare)
    expect(townAt(off, HOME)).toMatchObject({ auto: false, worked: picked })
    expect(toggleWork(ground, off, 0, HOME, spare)).toBe(off)
    // Free one, and the other hex can be worked.
    const freed = toggleWork(ground, off, 0, HOME, picked[0])
    expect(townAt(freed, HOME)!.worked).toEqual([picked[1]])
    expect(townAt(toggleWork(ground, freed, 0, HOME, spare), HOME)!.worked).toEqual([picked[1], spare])
    // Not its land, not its city.
    expect(toggleWork(ground, state, 0, HOME, at(0, 0))).toBe(state)
    expect(toggleWork(ground, state, 1, HOME, spare)).toBe(state)
  })

  it('goes back to auto when asked', () => {
    const state = realm(town(HOME, 2))
    const off = setAuto(ground, state, 0, HOME, false)
    expect(townAt(off, HOME)).toMatchObject({ auto: false, worked: autoWork(ground, town(HOME, 2)) })
    expect(townAt(setAuto(ground, off, 0, HOME, true), HOME)!.auto).toBe(true)
    expect(setAuto(ground, state, 0, HOME, true)).toBe(state)
  })
})

describe('growing', () => {
  it('needs a store of 20 Food for every citizen, and a Waterworks past ten', () => {
    expect(growthNeed(town(HOME, 1))).toBe(20)
    expect(growthNeed(town(HOME, 5))).toBe(100)
    expect(canGrow(town(HOME, 9))).toBe(true)
    expect(canGrow(town(HOME, 10))).toBe(false)
    expect(canGrow(built(town(HOME, 10), Building.Waterworks))).toBe(true)
  })
})

describe('unrest', () => {
  it('rises with size, high tax and a late change of hands', () => {
    expect(unrestOf(realm(town(HOME, 3)), town(HOME, 3))).toMatchObject({ points: 0, mood: 'calm' })
    expect(unrestOf(realm(town(HOME, 4)), town(HOME, 4))).toMatchObject({ points: 1, mood: 'calm' })
    expect(unrestOf(realm(town(HOME, 8)), town(HOME, 8))).toMatchObject({ points: 2, mood: 'restless' })
    expect(unrestOf(realm(town(HOME, 12)), town(HOME, 12))).toMatchObject({ points: 3, mood: 'revolt' })
    const taxed = { ...realm(town(HOME, 3)), tax: [50, 30] }
    expect(unrestOf(taxed, town(HOME, 3))).toMatchObject({ points: 2, mood: 'restless' })
    expect(unrestOf({ ...taxed, tax: [10, 30] }, town(HOME, 3)).points).toBe(0)
    // Taken on turn 5: unsettled for twenty turns.
    const taken = { ...town(HOME, 3), taken: 5 }
    expect(moodOf({ ...realm(taken), turn: 24 }, taken)).toBe('restless')
    expect(moodOf({ ...realm(taken), turn: 25 }, taken)).toBe('calm')
  })

  it('falls with fighting units stationed, up to two, and with a Courthouse, Theater or Stadium', () => {
    const big = town(HOME, 12)
    const one = realm(big, unit(0, 0, HOME))
    expect(unrestOf(one, big).points).toBe(2)
    const three = realm(big, unit(0, 0, HOME), unit(1, 0, HOME), unit(2, 0, HOME))
    expect(unrestOf(three, big).points).toBe(1)
    // Settlers keep no order, and nor do units of another nation or units outside.
    expect(unrestOf(realm(big, settlers(0, 0, HOME), unit(1, 0, at(0, 0))), big).points).toBe(3)
    expect(unrestOf(realm(built(big, Building.Courthouse)), built(big, Building.Courthouse)).points).toBe(1)
    const all = built(big, Building.Courthouse, Building.Theater, Building.Stadium)
    // Never below nothing.
    expect(unrestOf(realm(all), all)).toMatchObject({ points: 0, mood: 'calm' })
  })

  it('never troubles a free city', () => {
    const free = { ...realm(town(HOME, 12)), cities: [[], []] }
    expect(unrestOf(free, town(HOME, 12))).toEqual({ parts: [], points: 0, mood: 'calm' })
  })
})

describe('tax and upkeep', () => {
  it('is 2 from each citizen for every 10% of tax', () => {
    const home = town(HOME, 3)
    expect(taxOf(realm(home), home)).toBe(18)
    expect(taxOf({ ...realm(home), tax: [10, 30] }, home)).toBe(6)
    expect(taxOf(realm(built(home, Building.MarketHall)), built(home, Building.MarketHall))).toBe(27)
    // A free city pays nobody.
    expect(taxOf({ ...realm(home), cities: [[], []] }, home)).toBe(0)
  })

  it('is halved in a Restless city and nothing in a city in Revolt', () => {
    const home = town(HOME, 3)
    // 50% is two steps above 30%: Restless. 30 of tax becomes 15.
    expect(taxOf({ ...realm(home), tax: [50, 30] }, home)).toBe(15)
    expect(taxOf(realm(town(HOME, 12)), town(HOME, 12))).toBe(0)
  })

  it('adds up over a nation: its cities pay, and every unit costs 6', () => {
    const state = realm(town(HOME, 3), unit(0, 0, HOME), settlers(1, 0, HOME), unit(2, 1, at(0, 0)))
    expect(incomeOf(state, 0)).toBe(18)
    expect(incomeOf(state, 1)).toBe(0)
    expect(upkeepOf(state, 0)).toBe(12)
    expect(upkeepOf(state, 1)).toBe(6)
  })

  it('has five rates and no others', () => {
    const state = realm(town(HOME, 3))
    expect(setTax(state, 0, 50).tax).toEqual([50, 30])
    expect(setTax(state, 0, 60)).toBe(state)
    expect(setTax(state, 0, 35)).toBe(state)
    expect(setTax(state, 0, 30)).toBe(state)
  })
})

describe('buying a unit', () => {
  it('costs its soldiers, dearer the better trained, and its weapon', () => {
    expect(unitPrice(Soldier.Infantry, MUSKET, Training.Regular)).toBe(70)
    expect(unitPrice(Soldier.Infantry, MUSKET, Training.Conscript)).toBe(62)
    expect(unitPrice(Soldier.Infantry, MUSKET, Training.Veteran)).toBe(78)
    expect(unitPrice(Soldier.Militia, MUSKET, Training.Regular)).toBe(50)
    expect(unitPrice(Soldier.Settlers, null, Training.Regular)).toBe(60)
  })

  it('turns out Conscripts, Regulars with a Barracks and Veterans with an Academy', () => {
    const home = town(HOME)
    expect(recruitTraining(home)).toBe(Training.Conscript)
    expect(recruitTraining(built(home, Building.Barracks))).toBe(Training.Regular)
    expect(recruitTraining(built(home, Building.Barracks, Building.Academy))).toBe(Training.Veteran)
  })

  it('is paid for at once, and the unit is on order until the next turn', () => {
    const state = realm(town(HOME))
    const next = buyUnit(state, 0, HOME, Soldier.Infantry, MUSKET) as GameState
    expect(next.treasury).toEqual([88, 150])
    expect(next.units).toEqual([])
    expect(next.orders).toEqual([
      { nation: 0, hex: HOME, soldier: Soldier.Infantry, weapon: MUSKET, training: Training.Conscript, quirk: 0, commander: -1, inPerson: false },
    ])
    expect(state.orders).toEqual([])
  })

  it('is refused without the money, the room, the city or the goods', () => {
    const home = town(HOME)
    const state = realm(home)
    expect(unitBar(state, 0, HOME, Soldier.Infantry, MUSKET)).toBe('')
    expect(unitBar(state, 1, HOME, Soldier.Infantry, MUSKET)).toBe('not your city')
    expect(unitBar(state, 0, at(0, 0), Soldier.Infantry, MUSKET)).toBe('not your city')
    expect(unitBar({ ...state, treasury: [61, 0] }, 0, HOME, Soldier.Infantry, MUSKET)).toBe('not enough money')
    expect(unitBar(state, 0, HOME, Soldier.Sailors, MUSKET)).toBe('not for sale yet')
    expect(unitBar(state, 0, HOME, Soldier.Raiders, MUSKET)).toBe('needs the Ambush tactic')
    expect(unitBar(state, 0, HOME, Soldier.Infantry, weaponByKey('machine-gun').id)).toBe('not invented yet')
    expect(unitBar(state, 0, HOME, Soldier.Infantry, null)).toBe('pick a weapon')
    expect(unitBar(state, 0, HOME, Soldier.Settlers, MUSKET)).toBe('Settlers carry no weapon')
    expect(buyUnit(state, 1, HOME, Soldier.Infantry, MUSKET)).toBeNull()
    // Three units to a hex: those standing there and those on order both count.
    const full = realm(home, unit(0, 0, HOME), unit(1, 0, HOME))
    const third = buyUnit(full, 0, HOME, Soldier.Infantry, MUSKET) as GameState
    expect(unitBar(third, 0, HOME, Soldier.Infantry, MUSKET)).toBe('no room in the city')
    // A city in revolt raises nobody.
    expect(unitBar(realm(town(HOME, 12)), 0, HOME, Soldier.Infantry, MUSKET)).toBe('the city is in revolt')
  })

  it('takes a citizen for Settlers, from a city that has two', () => {
    const next = buyUnit(realm(town(HOME, 2)), 0, HOME, Soldier.Settlers, null) as GameState
    expect(townAt(next, HOME)!.citizens).toBe(1)
    expect(next.treasury[0]).toBe(90)
    expect(next.orders[0]).toMatchObject({ soldier: Soldier.Settlers, weapon: null })
    expect(unitBar(next, 0, HOME, Soldier.Settlers, null)).toBe('needs 2 citizens')
  })

  it('can be undone only by disbanding: the unit is gone, and only its owner may', () => {
    const state = realm(town(HOME), unit(0, 0, HOME), unit(1, 1, at(0, 0)))
    expect(disband(state, 0, 0).units.map((one) => one.id)).toEqual([1])
    expect(disband(state, 0, 1)).toBe(state)
    expect(disband(state, 0, 9)).toBe(state)
  })
})

describe('buying a building', () => {
  it('is paid for and stands at once, one to a city each turn', () => {
    const state = { ...realm(town(HOME)), treasury: [1000, 0] }
    const next = buyBuilding(state, 0, HOME, Building.Granary) as GameState
    expect(next.treasury[0]).toBe(880)
    expect(townAt(next, HOME)!.buildings[Building.Granary]).toBe(1)
    expect(buildingBar(next, 0, HOME, Building.Barracks)).toBe('one building a turn')
    const later = { ...next, turn: next.turn + 1 }
    expect(buildingBar(later, 0, HOME, Building.Barracks)).toBe('')
    expect(buildingBar(later, 0, HOME, Building.Granary)).toBe('already built')
  })

  it('is refused without the money, the city or the building it needs', () => {
    const state = realm(town(HOME))
    expect(buildingBar(state, 0, HOME, Building.Stadium)).toBe('not enough money')
    expect(buildingBar(state, 1, HOME, Building.Granary)).toBe('not your city')
    expect(buildingBar({ ...state, treasury: [1000, 0] }, 0, HOME, Building.Academy)).toBe('needs a Barracks')
    expect(buyBuilding(state, 0, HOME, Building.Stadium)).toBeNull()
    // A city in revolt can still be given what would calm it.
    expect(buildingBar({ ...realm(town(HOME, 12)), treasury: [1000, 0] }, 0, HOME, Building.Courthouse)).toBe('')
  })

  it('raises a Fortress three times, each level a quarter more Defense for a unit in the city', () => {
    let state: GameState = { ...realm(town(HOME), unit(0, 0, HOME), unit(1, 1, toward(country(), HOME, 0))), treasury: [1000, 0] }
    for (let level = 1; level <= 3; level++) {
      state = { ...(buyBuilding(state, 0, HOME, Building.Fortress) as GameState), turn: state.turn + 1 }
      expect(townAt(state, HOME)!.buildings[Building.Fortress]).toBe(level)
    }
    expect(buildingBar(state, 0, HOME, Building.Fortress)).toBe('already built')
    expect(state.treasury[0]).toBe(550)
    const ground = country()
    const odds = oddsBetween(ground, unitById(state, 1)!, unitById(state, 0)!, state)
    expect(odds.bonuses).toContainEqual({ label: 'Fortress', percent: 75 })
    // Without the game the fight is weighed without it.
    expect(oddsBetween(ground, unitById(state, 1)!, unitById(state, 0)!).bonuses).not.toContainEqual({ label: 'Fortress', percent: 75 })
  })
})

describe('the start of a turn', () => {
  const ground = country()

  it('brings in the tax and pays 6 for every unit', () => {
    const state = realm(town(HOME, 3), unit(0, 0, HOME), unit(1, 0, HOME))
    const turn = startSide(ground, state, 0)
    expect(turn).toMatchObject({ income: 18, upkeep: 12 })
    expect(turn.game.treasury).toEqual([156, 150])
    // The other nation has no city and no unit: nothing changes for it.
    expect(startSide(ground, state, 1).game.treasury).toEqual([150, 150])
  })

  it('empties the treasury of a nation that cannot pay, and its newest unit deserts', () => {
    const state = { ...realm(town(HOME, 1), unit(0, 0, HOME), unit(1, 0, HOME), unit(2, 0, at(0, 0))), treasury: [5, 0] }
    const turn = startSide(ground, state, 0)
    expect(turn.game.treasury[0]).toBe(0)
    expect(turn.game.units.map((one) => one.id)).toEqual([0, 1])
    expect(turn.events).toContainEqual({ kind: 'deserted', unit: unitById(state, 2) })
  })

  it('stores what the citizens do not eat, and a full store makes a new citizen', () => {
    const home = town(HOME, 3)
    const fed = startSide(ground, realm(home), 0)
    expect(townAt(fed.game, HOME)).toMatchObject({ citizens: 3, food: 2 })
    const grown = startSide(ground, realm({ ...home, food: 58 }), 0)
    expect(townAt(grown.game, HOME)).toMatchObject({ citizens: 4, food: 0 })
    expect(grown.events).toContainEqual({ kind: 'grew', hex: HOME, citizens: 4 })
    // At ten citizens with no Waterworks the store stays full.
    const capped = startSide(ground, realm({ ...town(HOME, 10), food: 199 }), 0)
    expect(townAt(capped.game, HOME)).toMatchObject({ citizens: 10, food: 200 })
  })

  it('empties the store of a city short of Food, and then takes a citizen', () => {
    const idle: Town = { ...town(HOME, 3), auto: false, worked: [], food: 1 }
    const short = startSide(ground, realm(idle), 0)
    expect(townAt(short.game, HOME)).toMatchObject({ citizens: 3, food: 0 })
    const starved = startSide(ground, short.game, 0)
    expect(townAt(starved.game, HOME)).toMatchObject({ citizens: 2, food: 0 })
    expect(starved.events).toContainEqual({ kind: 'starved', hex: HOME, citizens: 2 })
  })

  it('leaves a free city as it is', () => {
    const state = { ...realm({ ...town(HOME, 3), food: 58 }), cities: [[], []] }
    expect(startSide(ground, state, 0).game.towns).toEqual(state.towns)
  })

  it('musters the units bought the turn before, with their training and all their Movement', () => {
    const state = realm(built(town(HOME), Building.Barracks), unit(4, 1, at(0, 0)))
    const bought = buyUnit(state, 0, HOME, Soldier.Cavalry, weaponByKey('sabre-and-lance').id) as GameState
    const turn = startSide(ground, bought, 0)
    expect(turn.game.orders).toEqual([])
    const made = unitById(turn.game, 5) as Unit
    expect(made).toMatchObject({ owner: 0, hex: HOME, soldier: Soldier.Cavalry, training: Training.Regular })
    expect(made.movesLeft).toBe(numbersOf(made).movement)
    expect(turn.game.nextId).toBe(6)
    expect(turn.events).toContainEqual({ kind: 'mustered', unit: made })
    // The other nation's turn leaves the order alone.
    expect(startSide(ground, bought, 1).game.orders).toHaveLength(1)
  })

  it('keeps a unit waiting while its city is full', () => {
    const state = realm(town(HOME), unit(0, 0, HOME))
    const bought = buyUnit(buyUnit(state, 0, HOME, Soldier.Infantry, MUSKET) as GameState, 0, HOME, Soldier.Infantry, MUSKET) as GameState
    // A third unit walks in before the turn ends.
    const crowded = { ...bought, units: [...bought.units, unit(1, 0, HOME), unit(2, 0, HOME)] }
    const turn = startSide(ground, crowded, 0)
    expect(turn.game.orders).toHaveLength(2)
    expect(turn.game.units).toHaveLength(3)
  })

  it('tells of a city whose mood has changed', () => {
    const state = realm(town(HOME, 8))
    expect(moodOf(state, town(HOME, 8))).toBe('restless')
    const bought = buyUnit(state, 0, HOME, Soldier.Infantry, MUSKET) as GameState
    const turn = startSide(ground, bought, 0)
    expect(turn.events).toContainEqual({ kind: 'mood', hex: HOME, mood: 'calm' })
  })
})

describe('training', () => {
  it('multiplies Attack and Defense, and is part of the name', () => {
    const regular = unit(0, 0, HOME)
    expect(numbersOf(regular)).toMatchObject({ attack: 6, defense: 4 })
    expect(numbersOf({ ...regular, training: Training.Conscript })).toMatchObject({ attack: 4.8, defense: 3.2 })
    const elite = numbersOf({ ...regular, training: Training.Elite })
    expect(elite.attack).toBeCloseTo(8.4)
    expect(elite.defense).toBeCloseTo(5.6)
    expect(elite.movement).toBe(numbersOf(regular).movement)
    expect(unitName(regular)).toBe('Infantry with musket')
    expect(unitName({ ...regular, training: Training.Veteran })).toBe('Veteran Infantry with musket')
  })

  it('goes up a level with every second fight won, as far as Elite', () => {
    const fresh = unit(0, 0, HOME)
    const once = afterWin(fresh)
    expect(once).toMatchObject({ training: Training.Regular, wins: 1 })
    expect(afterWin(once)).toMatchObject({ training: Training.Veteran, wins: 0 })
    const elite = { ...fresh, training: Training.Elite }
    expect(afterWin(elite)).toBe(elite)
  })

  it('is earned by whoever wins the fight, attacker or defender', () => {
    const ground = field()
    const state = game({ ...unit(0, 0, MIDDLE), wins: 1 }, { ...unit(1, 1, toward(ground, MIDDLE, 0)), wins: 1 })
    const battle = attackHex(ground, state, 0, toward(ground, MIDDLE, 0))!
    const winner = battle.report.won ? 0 : 1
    expect(unitById(battle.game, winner)).toMatchObject({ training: Training.Veteran, wins: 0 })
    expect(battle.report.promoted?.id).toBe(winner)
    // One win is not enough.
    const first = attackHex(ground, game(unit(0, 0, MIDDLE), unit(1, 1, toward(ground, MIDDLE, 0))), 0, toward(ground, MIDDLE, 0))!
    expect(first.report.promoted).toBeNull()
    expect(first.game.units[0]).toMatchObject({ training: Training.Regular, wins: 1 })
  })
})

describe('winning', () => {
  const five = [at(1, 1), at(7, 1), at(1, 7), at(7, 7), MIDDLE]
  const world = (mine: number[], theirs: number[], ...units: Unit[]): GameState => ({
    ...game(...units),
    home: [mine[0] ?? -1, theirs[0] ?? -1],
    cities: [mine, theirs],
    towns: five.map((hex) => town(hex)),
  })

  it('comes to the nation that holds four cities in five, though the other still stands', () => {
    const most = world(five.slice(0, 3), [five[4]], unit(0, 0, five[0]), unit(1, 1, five[4]))
    expect(winnerOf(most)).toBeNull()
    expect(wonAsSuperpower(most)).toBe(false)
    const super4 = world(five.slice(0, 4), [five[4]], unit(0, 0, five[0]), unit(1, 1, five[4]))
    expect(winnerOf(super4)).toBe(0)
    expect(wonAsSuperpower(super4)).toBe(true)
  })

  it('counts the cities founded since the game began', () => {
    const state = world(five.slice(0, 4), [five[4]], unit(0, 0, five[0]), unit(1, 1, five[4]))
    // A sixth city, the enemy's: four of six is not four in five.
    const more = { ...state, towns: [...state.towns, town(at(4, 0))], cities: [state.cities[0], [five[4], at(4, 0)]] }
    expect(winnerOf(more)).toBeNull()
  })

  it('keeps a nation in play while it holds a city, even with no units left', () => {
    const state = world([five[0]], [five[4]], unit(0, 0, five[0]))
    expect(inPlay(state, 1)).toBe(true)
    expect(winnerOf(state)).toBeNull()
    // With its last city gone and no units, it is out.
    const out = { ...state, cities: [[five[0], five[4]], []] }
    expect(inPlay(out, 1)).toBe(false)
    expect(winnerOf(out)).toBe(0)
    expect(wonAsSuperpower(out)).toBe(false)
    expect(withTown(out, town(five[0], 9)).towns[0].citizens).toBe(9)
  })

  it('scores 10 for each city, invention and tactic, and 1 for each citizen and armed unit', () => {
    const plain = world([five[0], five[1]], [five[4]], unit(0, 0, five[0]), unit(1, 0, five[1]), settlers(2, 0, five[0]), unit(3, 1, five[4]))
    const state: GameState = {
      ...plain,
      towns: plain.towns.map((one) => (one.hex === five[0] ? town(five[0], 7) : one)),
      cabinets: [
        { ...NO_CABINET, invented: [{ key: 'rifled-musket', by: 'A', quirk: 0 }], tactics: [0, 1] },
        NO_CABINET,
      ],
    }
    // Settlers are not part of the army.
    expect(scorePartsOf(state, 0)).toEqual({ cities: 2, citizens: 10, units: 2, inventions: 1, tactics: 2 })
    expect(scoreOf(state, 0)).toBe(20 + 10 + 2 + 10 + 20)
    expect(scoreOf(state, 1)).toBe(10 + 3 + 1)
  })

  it('comes to the highest score when turn 600 ends, and not a turn sooner', () => {
    const state = world([five[0], five[1]], [five[4]], unit(0, 0, five[0]), unit(1, 1, five[4]))
    expect(END_TURN).toBe(600)
    expect(turnName(END_TURN - 1)).toBe('Turn 600')
    expect(turnName(0)).toBe('Turn 1')
    const last = { ...state, turn: END_TURN - 1 }
    expect(timeUp(last)).toBe(false)
    expect(winnerOf(last)).toBeNull()
    const ended = { ...state, turn: END_TURN }
    expect(timeUp(ended)).toBe(true)
    expect(winnerOf(ended)).toBe(0)
    expect(wonOnScore(ended)).toBe(true)
    expect(wonAsSuperpower(ended)).toBe(false)
    // The other way round, the other nation wins.
    const theirs = { ...world([five[4]], [five[0], five[1]], unit(0, 0, five[4]), unit(1, 1, five[0])), turn: END_TURN }
    expect(winnerOf(theirs)).toBe(1)
    // Equal scores go to the nation that moves first.
    expect(winnerOf({ ...world([five[0]], [five[4]], unit(0, 0, five[0]), unit(1, 1, five[4])), turn: END_TURN })).toBe(0)
    // A game saved after the end is over as well.
    expect(winnerOf({ ...theirs, turn: END_TURN + 48 })).toBe(1)
  })

  it('names no Dominant Superpower while a nation in play has yet to found its first city', () => {
    // One nation has a city and the other only its Settlers: one city of one is not four in five of the world.
    const early = { ...world([five[0]], [], unit(0, 0, five[0]), unit(1, 1, five[4])), towns: [town(five[0])] }
    expect(winnerOf(early)).toBeNull()
    // The same city would be the whole world's if the other nation were gone.
    expect(winnerOf({ ...early, units: early.units.filter((one) => one.owner === 0) })).toBe(0)
    // Once the other has founded, the share counts: four of five wins.
    expect(winnerOf(world(five.slice(0, 4), [five[4]], unit(0, 0, five[0]), unit(1, 1, five[4])))).toBe(0)
    // A nation that is out of the game does not hold the count up.
    expect(winnerOf(world([five[0]], [], unit(0, 0, five[0])))).toBe(0)
  })

  it('still calls a Dominant Superpower or a last nation left what it is when turn 600 ends', () => {
    const super4 = { ...world(five.slice(0, 4), [five[4]], unit(0, 0, five[0]), unit(1, 1, five[4])), turn: END_TURN }
    expect(winnerOf(super4)).toBe(0)
    expect(wonAsSuperpower(super4)).toBe(true)
    expect(wonOnScore(super4)).toBe(false)
    const alone = { ...world([five[0]], [], unit(0, 0, five[0])), turn: END_TURN }
    expect(winnerOf(alone)).toBe(0)
    expect(wonOnScore(alone)).toBe(false)
  })
})
