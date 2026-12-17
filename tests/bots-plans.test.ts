import { describe, expect, it } from 'vitest'
import { DISCOVERIES } from '../src/data/discoveries.ts'
import { Soldier } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { playSide } from '../src/engine/ai/skirmishAi.ts'
import { campaignOf, needFor, planCampaign } from '../src/engine/bots/campaign.ts'
import { bestSite, colonistsWaiting, colonyFor } from '../src/engine/bots/cities.ts'
import { colonySite } from '../src/engine/bots/colonies.ts'
import { craftOf, craftOrder } from '../src/engine/bots/fleet.ts'
import { runRates } from '../src/engine/bots/government.ts'
import { shortOfGuards, staffOf } from '../src/engine/bots/military.ts'
import { ageOf, luxuryInAge, shareInAge, shareNow, taxInAge } from '../src/engine/bots/share.ts'
import { TRAINED_BOTS } from '../src/engine/bots/trained.ts'
import { cityGapOf, FIRST_BOTS, wholeTable } from '../src/engine/bots/table.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { ratesOf } from '../src/engine/city/city.ts'
import { LOSS_MEMORY, lossesOf, razeCity, Relation, restSide, takeCity, townAt } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { gridDistance } from '../src/engine/hex/grid.ts'
import { defenseOf } from '../src/engine/units/battle.ts'
import { isWater } from '../src/engine/units/movement.ts'
import { isSettlers } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { at, field, game, settle, settlers, SIZE, town, unit } from './field.ts'

const withGovernment = (more: Partial<BotTable['government']>): BotTable => ({ ...FIRST_BOTS, government: { ...FIRST_BOTS.government, ...more } })
const withMilitary = (more: Partial<BotTable['military']>): BotTable => ({ ...FIRST_BOTS, military: { ...FIRST_BOTS.military, ...more } })
const withCities = (more: Partial<BotTable['cities']>): BotTable => ({ ...FIRST_BOTS, cities: { ...FIRST_BOTS.cities, ...more } })

/** The same game with what the first nation knows set to exactly these discoveries. */
const knowing = (state: GameState, ...keys: string[]): GameState => ({
  ...state,
  science: state.science.map((one, nation) => (nation === 0 ? { ...one, known: keys } : one)),
})
const firstOf = (age: number): string => DISCOVERIES.find((one) => one.age === age)!.key

const WEST = at(0, 4)
const SOUTH = at(0, 8)
const EAST = at(8, 4)
/** Nation 0 holds two cities in the west and nation 1 one in the east, with land all the way between. */
function twoRealms(...units: Unit[]): { ground: Ground; state: GameState } {
  return {
    ground: settle(field(), WEST, SOUTH, EAST),
    state: { ...game(...units), player: -1, home: [WEST, EAST], cities: [[WEST, SOUTH], [EAST]], towns: [town(WEST), town(SOUTH), town(EAST)] },
  }
}

describe('the rates a table names', () => {
  const ages = withGovernment({ tax: 10, tax2: 20, tax3: 30, tax4: 40, tax5: 50, tax6: 60, luxury: 30, luxury2: 20, luxury3: 10, luxury4: 0, luxury5: 10, luxury6: 40 })
  const LUXURY = [30, 20, 10, 0, 10, 40]

  it('go by the age of the newest discovery a nation has: tax, Luxury, and science as the rest', () => {
    const { ground, state } = twoRealms()
    expect([1, 2, 3, 4, 5, 6].map((age) => taxInAge(ages, age))).toEqual([10, 20, 30, 40, 50, 60])
    expect([1, 2, 3, 4, 5, 6].map((age) => luxuryInAge(ages, age))).toEqual(LUXURY)
    for (const age of [1, 2, 3, 4, 5, 6]) {
      const now = knowing(state, firstOf(1), firstOf(age))
      const luxury = LUXURY[age - 1]
      expect(ratesOf(runRates(ground, now, 0, ages), 0)).toEqual({ tax: age * 10, luxury, science: 100 - age * 10 - luxury })
    }
  })

  it('are the one tax and the one Luxury of a table from before the ages, in every age', () => {
    const { tax2: _2, tax3: _3, tax4: _4, tax5: _5, tax6: _6, luxury2: _l2, luxury3: _l3, luxury4: _l4, luxury5: _l5, luxury6: _l6, ...old } = FIRST_BOTS.government
    const saved = { ...FIRST_BOTS, government: { ...old, tax: 20, luxury: 10 } as BotTable['government'] }
    // Read from a file, and as a game saved before the change carries it.
    for (const table of [wholeTable(saved), saved]) {
      expect([1, 2, 3, 4, 5, 6].map((age) => taxInAge(table, age))).toEqual([20, 20, 20, 20, 20, 20])
      expect([1, 2, 3, 4, 5, 6].map((age) => luxuryInAge(table, age))).toEqual([10, 10, 10, 10, 10, 10])
    }
  })
})

describe("the military's share of Production", () => {
  const ages = withGovernment({ share: 10, share2: 20, share3: 30, share4: 40, share5: 50, share6: 60, shareLost: 15 })

  it('goes by the age of the newest discovery a nation has', () => {
    const state = game()
    expect(ageOf(knowing(state), 0)).toBe(1)
    expect([1, 2, 3, 4, 5, 6].map((age) => shareInAge(ages, age))).toEqual([10, 20, 30, 40, 50, 60])
    for (const age of [2, 3, 4, 5, 6]) {
      const now = knowing(state, firstOf(1), firstOf(age))
      expect(ageOf(now, 0)).toBe(age)
      expect(shareNow(now, 0, ages)).toBe(age * 10)
    }
  })

  it('is the one share of a table from before the ages, in every age', () => {
    const { share2: _2, share3: _3, share4: _4, share5: _5, share6: _6, shareLost: _lost, ...old } = FIRST_BOTS.government
    const read = wholeTable({ ...FIRST_BOTS, government: { ...old, share: 35 } as BotTable['government'] })
    expect([1, 2, 3, 4, 5, 6].map((age) => shareInAge(read, age))).toEqual([35, 35, 35, 35, 35, 35])
    expect(read.government.shareLost).toBe(0)
  })

  it('rises for each city lost in the last twenty turns, taken or destroyed', () => {
    const { ground, state } = twoRealms()
    const now = knowing({ ...state, turn: 50 }, firstOf(1))
    expect(lossesOf(now, 0)).toBe(0)
    expect(shareNow(now, 0, ages)).toBe(10)
    const taken = takeCity(now, 1, SOUTH)
    expect(lossesOf(taken, 0)).toBe(1)
    expect(lossesOf(taken, 1)).toBe(0)
    expect(shareNow(taken, 0, ages)).toBe(25)
    const razed = razeCity(ground, taken, WEST).game
    expect(lossesOf(razed, 0)).toBe(2)
    expect(shareNow(razed, 0, ages)).toBe(40)
    // A free city taken is nobody's loss, and a loss is forgotten after twenty turns.
    expect(lossesOf(takeCity({ ...now, cities: [[WEST], [EAST]] }, 1, SOUTH), 0)).toBe(0)
    expect(lossesOf({ ...taken, turn: 50 + LOSS_MEMORY - 1 }, 0)).toBe(1)
    expect(shareNow({ ...taken, turn: 50 + LOSS_MEMORY }, 0, ages)).toBe(10)
    // Never over all of it.
    expect(shareNow(razed, 0, withGovernment({ share: 90, shareLost: 15 }))).toBe(100)
  })
})

describe('a rival that arms after losing a city', () => {
  const arms = withGovernment({ tax: 30, luxury: 0, taxLost: 60 })
  const { ground, state } = twoRealms()
  const now = knowing({ ...state, turn: 50 }, firstOf(1))
  const taken = takeCity(now, 1, SOUTH)

  it('sets its tax no lower than its table says for ten turns, and then goes back', () => {
    expect(ratesOf(runRates(ground, now, 0, arms), 0).tax).toBe(30)
    expect(ratesOf(runRates(ground, taken, 0, arms), 0)).toEqual({ tax: 60, luxury: 0, science: 40 })
    expect(ratesOf(runRates(ground, { ...taken, turn: 59 }, 0, arms), 0).tax).toBe(60)
    expect(ratesOf(runRates(ground, { ...taken, turn: 60 }, 0, arms), 0).tax).toBe(30)
    // The nation that took it does not, and neither does a rival without the number.
    expect(ratesOf(runRates(ground, taken, 1, arms), 1).tax).toBe(30)
    expect(ratesOf(runRates(ground, taken, 0, withGovernment({ tax: 30, luxury: 0 })), 0).tax).toBe(30)
  })

  it('is every rival of the levels', () => {
    expect(TRAINED_BOTS.map((one) => [one.government.shareLost, one.government.taxLost])).toEqual([[15, 60], [15, 60], [15, 60]])
  })
})

describe('a rival that keeps a city held while a stranger stands by', () => {
  const peace = [[Relation.Unmet, Relation.Peace], [Relation.Peace, Relation.Unmet]]
  const beside = (hex: number): { ground: Ground; state: GameState } => {
    const { ground, state } = twoRealms(unit(0, 1, hex))
    return { ground, state: { ...state, relations: peace } }
  }
  const short = (hex: number, wary: number): boolean => {
    const { ground, state } = beside(hex)
    return shortOfGuards(staffOf(ground, state, 0, withMilitary({ guards: 0, guardsNear: 0, homeGuards: 0, wary })), SOUTH)
  }

  it('wants a unit in a city with an army of a nation at peace within two hexes, and not for one further off', () => {
    expect(short(at(2, 8), 1)).toBe(true)
    expect(short(at(4, 8), 1)).toBe(false)
    expect(short(at(2, 8), 0)).toBe(false)
  })

  it('is the level 5 rival only', () => {
    expect(TRAINED_BOTS.map((one) => one.military.wary ?? 0)).toEqual([0, 0, 1])
  })
})

describe('a campaign', () => {
  const beside = at(7, 4)
  const byCampaign = withMilitary({ campaign: 1, force: 100 })

  it('reckons what a city takes from the defenders it sees and its chance against each', () => {
    const scout = unit(0, 0, beside)
    const { ground, state } = twoRealms(scout, unit(10, 1, EAST, Soldier.Defender, 'pike'), unit(11, 1, EAST, Soldier.Defender, 'pike'))
    const chance = defenseOf(ground, state, scout, EAST)!.chance
    expect(needFor(ground, state, 0, byCampaign, EAST, [scout])).toBe(Math.ceil(2 / chance))
    // Half the force, half the number; and a city seen to be empty takes nothing.
    expect(needFor(ground, state, 0, withMilitary({ campaign: 1, force: 50 }), EAST, [scout])).toBe(Math.ceil(1 / chance))
    expect(needFor(ground, { ...state, units: [scout] }, 0, byCampaign, EAST, [scout])).toBe(0)
    // A city it cannot see into: held as it holds its own, at an even chance.
    const far = unit(0, 0, WEST)
    const unseen = { ...state, units: [far, ...state.units.slice(1)] }
    expect(needFor(ground, unseen, 0, withMilitary({ campaign: 1, guards: 2, guardsNear: 1 }), EAST, [far])).toBe(6)
  })

  it('gathers at its own nearest city, sets out with enough, and is none for a table without', () => {
    const army = [0, 1, 2].map((id) => unit(id, 0, WEST))
    const { ground, state } = twoRealms(...army, unit(10, 1, EAST, Soldier.Defender, 'pike'))
    const foe = (other: number): boolean => other === 1
    expect(planCampaign(ground, state, 0, FIRST_BOTS, army, foe)).toBeNull()
    // Unseen, with one guard and one more near: 2 at an even chance, so 4 units. Three have gathered.
    const first = planCampaign(ground, state, 0, byCampaign, army, foe)!
    expect(first).toMatchObject({ city: EAST, muster: WEST, need: 4, marching: false, known: false })
    const four = [...army, unit(3, 0, WEST)]
    const ready = planCampaign(ground, { ...state, units: [...four, state.units[3]], campaigns: [first, null] }, 0, byCampaign, four, foe)!
    expect(ready).toMatchObject({ city: EAST, marching: true, since: first.since })
    // Peace with its holder ends it.
    expect(planCampaign(ground, { ...state, campaigns: [ready, null] }, 0, byCampaign, army, () => false)).toBeNull()
  })

  it('keeps the field units of a table that fights by one at home until enough have gathered', () => {
    const army = [0, 1, 2].map((id) => unit(id, 0, WEST))
    const guard = unit(9, 0, WEST, Soldier.Defender, 'pike')
    const { ground, state } = twoRealms(...army, guard, unit(8, 0, SOUTH, Soldier.Defender, 'pike'), unit(10, 1, EAST, Soldier.Defender, 'pike'))
    const march = (table: BotTable): GameState => {
      // Enough in hand to pay the 2 money a turn of each unit outside its cities for the four turns, and no more.
      let now: GameState = { ...state, bots: [table, null], treasury: [24, 0] }
      for (let turn = 0; turn < 4; turn++) now = restSide(playSide(ground, { ...now, turn: now.turn + 1 }, 0).game, 0)
      return now
    }
    const nearest = (now: GameState): number => Math.min(...now.units.filter((one) => one.owner === 0 && one.id < 3).map((one) => gridDistance(ground.map, one.hex, EAST)))
    // By campaign it wants 4 and has 3: nobody sets out, and it knows the city it is gathering for.
    const waiting = march(byCampaign)
    expect(campaignOf(waiting, 0)).toMatchObject({ city: EAST, muster: WEST, marching: false })
    expect(nearest(waiting)).toBeGreaterThanOrEqual(gridDistance(ground.map, WEST, EAST) - 3)
    // Asking half as much, three are enough: they march.
    const gone = march(withMilitary({ campaign: 1, force: 50 }))
    expect(campaignOf(gone, 0)?.marching).toBe(true)
    expect(nearest(gone)).toBeLessThan(nearest(waiting))
    // Without a campaign every unit makes for the city by itself.
    expect(nearest(march(FIRST_BOTS))).toBeLessThan(nearest(waiting))
  })
})

describe('the room a rival leaves round its cities', () => {
  const nearest = (ground: Ground, state: GameState, hex: number): number => Math.min(...state.cities.flat().map((city) => gridDistance(ground.map, hex, city)))

  it('is a number of its table: the game itself lets a city stand beside another', () => {
    const { ground, state } = twoRealms()
    expect(FIRST_BOTS.cities.cityGap).toBe(4)
    // By its table it founds no nearer than 4 hexes to any city, its own or the other nation's.
    const apart = bestSite(ground, state, 0, WEST, withCities({ siteWorth: 0 }))
    expect(apart).toBeGreaterThanOrEqual(0)
    expect(nearest(ground, state, apart)).toBeGreaterThanOrEqual(4)
    // With the number at 1 it takes the nearest good land, which the rules allow.
    const packed = bestSite(ground, state, 0, WEST, withCities({ siteWorth: 0, cityGap: 1 }))
    expect(packed).toBeGreaterThanOrEqual(0)
    expect(nearest(ground, state, packed)).toBeLessThan(4)
  })

  it('is 4 for a table from before the number', () => {
    const { cityGap: _gap, ...old } = FIRST_BOTS.cities
    expect(cityGapOf({ ...FIRST_BOTS, cities: old as BotTable['cities'] })).toBe(4)
    expect(wholeTable({ ...FIRST_BOTS, cities: old as BotTable['cities'] }).cities.cityGap).toBe(4)
  })
})

describe('colonies over the sea', () => {
  const HOME = at(1, 4)
  /**
   * A small island in the west, just the city and three hexes of mountain beside it, where no city can stand (a city
   * may be founded on the hex beside another, so open land there would be a place for one), and a shore in the east:
   * water between.
   */
  const islands = (): Ground => {
    const plain = field()
    const ring = new Set<number>([HOME])
    for (let d = 0; d < 3; d++) ring.add(plain.neighbors[HOME * 6 + d])
    return field((map) => {
      for (const hex of ring) if (hex !== HOME) map.terrain[hex] = Terrain.Mountain
      for (let hex = 0; hex < SIZE * SIZE; hex++) if (!ring.has(hex) && hex % SIZE < 6) map.terrain[hex] = Terrain.Coast
    })
  }
  const table = withCities({ siteWorth: 0, colonies: 1, colonyReach: 20 })
  function world(...units: Unit[]): { ground: Ground; state: GameState } {
    const ground = settle(islands(), HOME)
    const state: GameState = {
      ...game(...units),
      player: -1,
      bots: [table, null],
      home: [HOME, -1],
      cities: [[HOME], []],
      towns: [{ ...town(HOME, 2), port: true }],
      treasury: [0, 0],
    }
    return { ground, state }
  }
  const eastern = (hex: number): boolean => hex % SIZE >= 6

  it('are a place the nation cannot walk to and its ships can land beside, for a table that founds them', () => {
    const { ground, state } = world(settlers(1, 0, HOME))
    const site = colonySite(ground, state, 0, table)
    expect(site).toBeGreaterThanOrEqual(0)
    expect(eastern(site)).toBe(true)
    expect(colonySite(ground, state, 0, withCities({ siteWorth: 0, colonies: 0 }))).toBe(-1)
    // Too far for a table that looks no further than two hexes from its port.
    expect(colonySite(ground, state, 0, withCities({ siteWorth: 0, colonyReach: 2 }))).toBe(-1)
    // With no ship that carries, none.
    expect(colonySite(ground, knowing(state), 0, table)).toBe(-1)
    // Settlers with no place on their island go for it, and wait at the port: the military keeps one ship for them.
    expect(colonyFor(ground, state, 0, table, HOME, false)).toBe(site)
    expect(colonistsWaiting(ground, state, 0, table)).toBe(1)
    const craft = craftOf(ground, state, 0, table)
    expect(craft.colonists).toBe(true)
    const order = craftOrder(ground, state, 0, townAt(state, HOME)!, table, craft, 0)
    expect(order).toMatchObject({ kind: 'unit', soldier: Soldier.Operator })
    expect(craftOf(ground, { ...state, units: [] }, 0, table).colonists).toBe(false)
  })

  it('are founded by Settlers a ship carries over: they board, are landed and build the city', () => {
    // The other nation is in the game, far off in the north-east, and at peace: a game with one nation left is over.
    const { ground: start, state: lone } = world(
      settlers(1, 0, HOME),
      unit(2, 0, HOME, Soldier.Operator, 'galley'),
      unit(3, 0, HOME, Soldier.Defender, 'pike'),
      unit(4, 1, at(8, 0), Soldier.Defender, 'pike'),
    )
    const state: GameState = { ...lone, relations: [[Relation.Peace, Relation.Peace], [Relation.Peace, Relation.Peace]] }
    let ground = start
    let now = state
    let afloat = false
    for (let turn = 0; turn < 30 && now.cities[0].length < 2; turn++) {
      const side = playSide(ground, { ...now, turn: now.turn + 1 }, 0)
      ground = side.ground
      now = restSide(side.game, 0)
      if (now.units.some((one) => isSettlers(one) && isWater(ground, one.hex))) afloat = true
    }
    expect(afloat).toBe(true)
    expect(now.cities[0]).toHaveLength(2)
    expect(eastern(now.cities[0][1])).toBe(true)
  })
})
