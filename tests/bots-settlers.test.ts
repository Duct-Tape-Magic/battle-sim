import { describe, expect, it } from 'vitest'
import { Soldier } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { keepSettlers } from '../src/engine/ai/support.ts'
import { feedsSettlers } from '../src/engine/bots/cities.ts'
import { FIRST_BOTS } from '../src/engine/bots/table.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { claimLand } from '../src/engine/city/build.ts'
import { outputOf } from '../src/engine/city/city.ts'
import { groundSince } from '../src/engine/game/game.ts'
import type { GameState, Ground, Town } from '../src/engine/game/game.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { at, field, game, MIDDLE, settle, settlers, town, unit } from './field.ts'

/**
 * Settlers a city can keep (13 December 2026). Settlers eat 2 Food from the
 * city that built them and cost it 1 Production; a city that cannot feed
 * them, or cannot pay for its units, loses them. A rival whose table has
 * `feedSettlers` orders them only from a city that can keep them on their
 * way, and lets a soldier go before it loses them.
 */
const CARES: BotTable['cities'] = { ...FIRST_BOTS.cities, feedSettlers: 1 }
const HOME = MIDDLE

/** A world with one city of the first nation, given the land its citizens work, and the units named. */
function world(land: Ground, home: Town, ...units: Unit[]): { ground: Ground; game: GameState; home: Town } {
  const bare: GameState = { ...game(...units), cities: [[HOME], []], towns: [home] }
  const claimed = claimLand(land, bare, HOME)
  return { ground: groundSince(land, bare, claimed), game: claimed, home }
}
const asks = (at: { ground: Ground; game: GameState; home: Town }, far: number, numbers: BotTable['cities'] = CARES): boolean => feedsSettlers(at.ground, at.game, at.home, far, numbers)

describe('whether a city can keep Settlers on their way', () => {
  const rich = settle(field(), HOME)
  // Desert all round: a city there makes little Food.
  const poor = settle(field((map) => map.terrain.fill(Terrain.Desert)), HOME)

  it('is not asked by a table without the number', () => {
    expect(asks(world(poor, town(HOME, 2)), -1, FIRST_BOTS.cities)).toBe(true)
  })

  it('is yes for a city on good land, however far they go', () => {
    const there = world(rich, town(HOME, 3))
    expect(outputOf(there.ground, there.game, there.home).worked.length).toBe(3)
    expect(asks(there, 9)).toBe(true)
    expect(asks(there, -1)).toBe(true)
  })

  it('is no for a city of one citizen, which has none to give', () => {
    expect(asks(world(rich, town(HOME, 1)), 2)).toBe(false)
  })

  it('goes by the store of a city that would be short of Food: one turn of the shortfall for each hex of the walk', () => {
    const empty = world(poor, town(HOME, 2))
    // The city a citizen smaller, with the Settlers to feed: this is what it is short by each turn.
    const smaller = { ...empty.home, citizens: 1 }
    const fed = outputOf(empty.ground, { ...empty.game, units: [{ ...settlers(9, 0, HOME), home: HOME }] }, smaller)
    expect(fed.surplus).toBeLessThan(0)
    expect(fed.unpaid).toBe(0)
    const short = -fed.surplus
    expect(asks(empty, 3)).toBe(false)
    const stocked = { ...empty, home: { ...empty.home, food: 3 * short }, game: { ...empty.game, towns: [{ ...empty.home, food: 3 * short }] } }
    expect(asks(stocked, 3)).toBe(true)
    expect(asks(stocked, 4)).toBe(false)
    // With no place to walk to they would be out for good: no store is enough.
    expect(asks(stocked, -1)).toBe(false)
    // A table that asks for half as much again.
    expect(asks(stocked, 3, { ...CARES, feedSettlers: 1.5 })).toBe(false)
  })

  it('is no for a city whose Production would not pay for one unit more', () => {
    // Ten soldiers in the field that this city keeps: more than it makes.
    const army = Array.from({ length: 10 }, (_, k) => ({ ...unit(20 + k, 0, at(0, k % 9), Soldier.Attacker, 'musket'), home: HOME }))
    const few = world(rich, town(HOME, 3))
    const many = world(rich, town(HOME, 3), ...army)
    expect(asks(few, 2)).toBe(true)
    expect(asks(many, 2)).toBe(false)
  })
})

describe('a city that cannot pay for its units and would lose its Settlers', () => {
  const land = settle(field(), HOME)
  const soldier = (id: number, hex: number, weapon = 'musket'): Unit => ({ ...unit(id, 0, hex, Soldier.Attacker, weapon), home: HOME })
  const newest = { ...settlers(50, 0, at(6, 4)), home: HOME }
  const field5 = [soldier(1, at(0, 0)), soldier(2, at(1, 0)), soldier(3, at(2, 0)), soldier(4, at(3, 0)), soldier(5, at(4, 0))]

  it('lets its weakest soldier in the field go, until it can pay', () => {
    const before = world(land, town(HOME, 1), ...field5, newest)
    expect(outputOf(before.ground, before.game, before.home).unpaid).toBeGreaterThan(0)
    const after = keepSettlers(before.ground, before.game, 0)
    expect(after.units.some((other) => other.id === 50)).toBe(true)
    expect(after.units.length).toBeLessThan(before.game.units.length)
    expect(outputOf(before.ground, after, before.home).unpaid).toBe(0)
  })

  it('leaves alone a city whose newest unit is a soldier, and the soldiers that stand in the city', () => {
    const noSettlers = world(land, town(HOME, 1), ...field5)
    expect(keepSettlers(noSettlers.ground, noSettlers.game, 0)).toBe(noSettlers.game)
    const allHome = world(land, town(HOME, 1), ...field5.map((one) => ({ ...one, hex: HOME })), newest)
    expect(keepSettlers(allHome.ground, allHome.game, 0)).toBe(allHome.game)
  })
})
