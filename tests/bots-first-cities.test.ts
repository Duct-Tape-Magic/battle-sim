import { describe, expect, it } from 'vitest'
import { Soldier } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { atFirstCities, bestSite, firstCityPlan, raisesSettlers, runSettlers } from '../src/engine/bots/cities.ts'
import { knownOf } from '../src/engine/bots/knows.ts'
import { staffOf } from '../src/engine/bots/military.ts'
import { runOrders } from '../src/engine/bots/play.ts'
import { FIRST_BOTS, wholeTable } from '../src/engine/bots/table.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { TRAINED_BOTS } from '../src/engine/bots/trained.ts'
import { claimLand } from '../src/engine/city/build.ts'
import { outputOf } from '../src/engine/city/city.ts'
import { groundSince, Relation } from '../src/engine/game/game.ts'
import type { GameState, Ground, Town } from '../src/engine/game/game.ts'
import { gridDistance } from '../src/engine/hex/grid.ts'
import { isSettlers } from '../src/engine/units/unit.ts'
import { at, field, game, MIDDLE, settle, settlers, SIZE, town, unit } from './field.ts'

/**
 * A rival's first cities (14 December 2026). The user: "The rival needs to find a city location that can support immediate
 * production of a settler and produce settlers first... we need them to make their first few cities in spots that can support
 * immediate production of a settler." A table with `firstCities`: while it has fewer cities than that and fights nobody, its
 * Settlers found a city only where a city of one citizen would have the Food Settlers eat to spare and make 2 Production, its
 * cities make Settlers before anything else, and the military has none of them.
 */
const table = (cities: Partial<BotTable['cities']> = {}): BotTable => wholeTable({ ...FIRST_BOTS, cities: { ...FIRST_BOTS.cities, firstCities: 4, capitalWalk: 6, feedSettlers: 1.5, ...cities } })
const HOME = MIDDLE
const PEACE = [
  [Relation.Peace, Relation.Peace],
  [Relation.Peace, Relation.Peace],
]
const rich = field()
// Desert all round: a city there has no Food to spare.
const poor = field((map) => map.terrain.fill(Terrain.Desert))
// Desert in the west, good land from the sixth column on.
const mixed = field((map) => {
  for (let row = 0; row < SIZE; row++) for (let col = 0; col < 5; col++) map.terrain[at(col, row)] = Terrain.Desert
})

/** A world at peace with one city of the first nation, given the land its citizens work, and the units named. */
function world(land: Ground, home: Town, ...units: ReturnType<typeof unit>[]): { ground: Ground; game: GameState } {
  const bare: GameState = { ...game(...units), relations: PEACE, home: [HOME, -1], cities: [[HOME], []], towns: [home] }
  const claimed = claimLand(settle(land, HOME), bare, HOME)
  return { ground: groundSince(settle(land, HOME), bare, claimed), game: claimed }
}

describe('a place where a city could make Settlers at once', () => {
  const state = { ...game(), relations: PEACE }

  it('is one where a city of one citizen has 2 Food to spare and makes 2 Production', () => {
    expect(raisesSettlers(rich, state, 0, knownOf(rich, state, 0), MIDDLE, 2)).toBe(true)
    expect(raisesSettlers(poor, state, 0, knownOf(poor, state, 0), MIDDLE, 2)).toBe(false)
    // The land gives 1 Production a hex and the city 1: no place there makes 4.
    expect(raisesSettlers(rich, state, 0, knownOf(rich, state, 0), MIDDLE, 4)).toBe(false)
  })

  it('goes by the land the nation has seen', () => {
    const seen = new Uint8Array(SIZE * SIZE)
    seen[MIDDLE] = 1
    const blind = { ...state, explored: [seen, seen] }
    expect(raisesSettlers(rich, blind, 0, knownOf(rich, blind, 0), MIDDLE, 2)).toBe(false)
  })
})

describe('the installed rivals', () => {
  it('found first cities this way on levels 3 and 5, and not on level 1', () => {
    expect(TRAINED_BOTS.map((one) => one.cities.firstCities ?? 0)).toEqual([0, 6, 6])
    expect(TRAINED_BOTS.map((one) => one.cities.capitalWalk ?? 0)).toEqual([0, 10, 10])
  })
})

describe('a nation at its first cities', () => {
  const one = world(rich, town(HOME, 1)).game

  it('has fewer cities than its table says and fights nobody', () => {
    expect(atFirstCities(one, 0, table())).toBe(true)
    expect(atFirstCities(one, 0, table({ firstCities: 1 }))).toBe(false)
    expect(atFirstCities(one, 0, table({ firstCities: 0 }))).toBe(false)
    expect(atFirstCities(one, 0, wholeTable(FIRST_BOTS))).toBe(false)
    // At war with a nation still in the game.
    const met = { ...one, units: [unit(5, 1, at(0, 0))] }
    expect(atFirstCities(met, 0, table())).toBe(true)
    const war = { ...met, relations: [[Relation.War, Relation.War], [Relation.War, Relation.War]] }
    expect(atFirstCities(war, 0, table())).toBe(false)
  })

  it('founds its next city where Settlers can be made, and anywhere good only when it has seen no such place', () => {
    const there = world(mixed, town(HOME, 2))
    const known = knownOf(there.ground, there.game, 0)
    const site = bestSite(there.ground, there.game, 0, HOME, table())
    expect(site).toBeGreaterThanOrEqual(0)
    expect(raisesSettlers(there.ground, there.game, 0, known, site, 2)).toBe(true)
    // All desert: no place for Settlers, so the place its table would take anyway (none, if none is worth enough).
    const barren = world(poor, town(HOME, 2))
    expect(bestSite(barren.ground, barren.game, 0, HOME, table())).toBe(bestSite(barren.ground, barren.game, 0, HOME, table({ firstCities: 0 })))
  })
})

describe('what a city of a nation at its first cities does first', () => {
  const plan = (there: { ground: Ground; game: GameState }, settlersMay = true): string =>
    firstCityPlan(there.ground, there.game, 0, there.game.towns[0], table(), { output: outputOf(there.ground, there.game, there.game.towns[0]), settlers: settlersMay, claimed: [] })

  it('saves for Settlers with one citizen, and makes them with two', () => {
    expect(plan(world(rich, town(HOME, 1)))).toBe('save')
    expect(plan(world(rich, town(HOME, 2)))).toBe('settlers')
  })

  it('builds as any city does where it cannot keep Settlers, or may have no more', () => {
    expect(plan(world(poor, town(HOME, 1)))).toBe('other')
    expect(plan(world(rich, town(HOME, 2)), false)).toBe('other')
  })
})

describe('the orders of a nation at its first cities', () => {
  const orders = (there: { ground: Ground; game: GameState }, with_: BotTable): GameState => runOrders(there.ground, there.game, 0, with_, staffOf(there.ground, there.game, 0, with_))

  it('are Settlers in a city of two citizens, and nothing yet in a city of one: it saves', () => {
    const two = world(rich, town(HOME, 2))
    expect(orders(two, table()).towns[0].build).toEqual({ kind: 'unit', soldier: Soldier.Settlers, weapon: null })
    const one = world(rich, town(HOME, 1))
    expect(orders(one, table()).towns[0].build).toBeNull()
  })

  it('are no soldiers, where the same table without the number has the city raise one', () => {
    const one = world(rich, town(HOME, 1))
    const before = orders(one, table({ firstCities: 0 })).towns[0].build
    expect(before?.kind).toBe('unit')
    expect(before && before.kind === 'unit' && before.weapon !== null).toBe(true)
  })
})

describe('a nation with no place left for a city', () => {
  it('orders as a nation without the number does', () => {
    const barren = world(poor, town(HOME, 2))
    const with_ = table()
    const without = table({ firstCities: 0 })
    expect(bestSite(barren.ground, barren.game, 0, HOME, with_)).toBe(-1)
    const first = runOrders(barren.ground, barren.game, 0, with_, staffOf(barren.ground, barren.game, 0, with_)).towns[0].build
    const plain = runOrders(barren.ground, barren.game, 0, without, staffOf(barren.ground, barren.game, 0, without)).towns[0].build
    expect(first).toEqual(plain)
  })
})

describe('the first Settlers of a nation with first cities', () => {
  // On desert, with good land three hexes to the east.
  const start = at(2, 4)
  const state = (): GameState => ({ ...game(settlers(0, 0, start)), relations: PEACE })

  it('walk to a place where Settlers can be made and found the city there', () => {
    let ground = mixed
    let now = state()
    for (let turn = 0; turn < 6 && now.towns.length === 0; turn++) {
      const went = runSettlers(ground, { ...now, turn }, 0, table(), [])
      ground = went.ground
      now = { ...went.game, units: went.game.units.map((one) => (isSettlers(one) ? { ...one, movesLeft: 2 } : one)) }
    }
    expect(now.towns.length).toBe(1)
    const founded = now.towns[0].hex
    expect(founded).not.toBe(start)
    expect(raisesSettlers(mixed, state(), 0, knownOf(mixed, state(), 0), founded, 2)).toBe(true)
    expect(gridDistance(mixed.map, start, founded)).toBeLessThanOrEqual(4)
  })

  it('found where they stand when that is such a place, and without the number', () => {
    const good = { ...game(settlers(0, 0, MIDDLE)), relations: PEACE }
    expect(runSettlers(rich, good, 0, table(), []).game.towns[0]?.hex).toBe(MIDDLE)
    expect(runSettlers(mixed, state(), 0, wholeTable(FIRST_BOTS), []).game.towns[0]?.hex).toBe(start)
  })
})
