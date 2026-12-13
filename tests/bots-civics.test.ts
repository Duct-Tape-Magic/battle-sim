import { describe, expect, it } from 'vitest'
import { Building, BUILDINGS } from '../src/data/buildings.ts'
import { Government } from '../src/data/governments.ts'
import { landPlan, landWaiting, runSettlers } from '../src/engine/bots/cities.ts'
import { aheadOf, bestLuxury, flowOf, newCity, play } from '../src/engine/bots/civics.ts'
import { runRates } from '../src/engine/bots/government.ts'
import { FIRST_BOTS, wholeTable } from '../src/engine/bots/table.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { landOf, outputOf, ratesOf } from '../src/engine/city/city.ts'
import { groundAfter } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { at, field, game, settlers, town } from './field.ts'

/**
 * The rivals' civil development of 13 December 2026: a city played forward under each thing it could build
 * (src/engine/bots/civics.ts), the Luxury worked out every turn, and Settlers kept on the land its citizens work.
 */
const HOME = at(4, 4)
const plain: Ground = groundAfter(field(), { kind: 'city', hex: HOME, name: 'Home' })
/** The same city with a road on every hex of its land: its citizens bring Trade. */
const roads: Ground = landOf(plain, HOME).reduce((ground, hex) => (hex === HOME ? ground : groundAfter(ground, { kind: 'road', hex })), plain)
const state = (size: number, rule: number = Government.Republic): GameState => ({ ...game(), cities: [[HOME], []], towns: [town(HOME, size)], government: [rule, rule] })
const table = (government: Partial<BotTable['government']> = {}, cities: Partial<BotTable['cities']> = {}): BotTable =>
  wholeTable({ ...FIRST_BOTS, government: { ...FIRST_BOTS.government, tax: 30, luxury: 0, celebrate: 20, ...government }, cities: { ...FIRST_BOTS.cities, ...cities } })
const TEMPLE = { kind: 'building', building: Building.Temple, cost: BUILDINGS[Building.Temple].cost } as const

describe('a city played forward', () => {
  const numbers = table().cities

  it('is worth its Food left over, its Production, its tax less the keep of its buildings and its science, by its table', () => {
    const output = outputOf(plain, state(3), state(3).towns[0])
    expect(flowOf(output, { ...numbers, food: 1, production: 10, money: 100, science: 1000 })).toBe(output.surplus + 10 * output.production + 100 * (output.tax - output.upkeep) + 1000 * output.science)
  })

  it('grows as it stores Food, left alone', () => {
    const now = state(2)
    const alone = play(aheadOf(plain, now, now.towns[0], numbers, 30), { kind: 'none' })
    expect(alone.done).toBe(0)
    expect(alone.citizens).toBeGreaterThan(2)
  })

  it('has a building the turn its Production has paid for it, and not at all if that is past the turns looked at', () => {
    const now = state(3)
    const made = outputOf(plain, now, now.towns[0]).production
    const ahead = aheadOf(plain, now, now.towns[0], numbers, 30)
    expect(play(ahead, TEMPLE).done).toBe(Math.ceil(TEMPLE.cost / made))
    expect(play(ahead, { ...TEMPLE, cost: 10000 }).done).toBe(-1)
    // The nation's money counts as Production in the city: the building stands sooner.
    expect(play(aheadOf(plain, now, now.towns[0], numbers, 30, false, made), TEMPLE).done).toBe(Math.ceil(TEMPLE.cost / (2 * made)))
  })

  it('counts a Temple for the citizen it keeps at work once the city has grown', () => {
    // Three citizens are content with no Temple; the fourth is not.
    const now = state(3)
    const ahead = aheadOf(plain, now, now.towns[0], { ...numbers, money: 0 }, 30)
    expect(play(ahead, TEMPLE).total).toBeGreaterThan(play(ahead, { kind: 'none' }).total)
    // And a thing that only takes the Production brings nothing.
    expect(play(ahead, { kind: 'other', cost: TEMPLE.cost }).total).toBe(play(ahead, { kind: 'none' }).total)
  })

  it('gives a citizen for Settlers, and feeds them while they are away', () => {
    const now = state(3)
    const ahead = aheadOf(plain, now, now.towns[0], numbers, 6)
    const alone = play(ahead, { kind: 'none' })
    const short = play(ahead, { kind: 'settlers', cost: 1, away: 2 })
    const long = play(ahead, { kind: 'settlers', cost: 1, away: Infinity })
    expect(short.done).toBe(1)
    expect(short.total).toBeLessThan(alone.total)
    expect(long.total).toBeLessThan(short.total)
  })

  it('reckons a new city as this one would be with one citizen and nothing built', () => {
    const now = state(5)
    const ahead = aheadOf(plain, now, now.towns[0], numbers, 20)
    const young = { ...now.towns[0], citizens: 1 }
    expect(newCity(ahead)).toBe(play(aheadOf(plain, { ...now, towns: [young] }, young, numbers, 20, true), { kind: 'none' }).total)
  })
})

describe('the Luxury a rival sets', () => {
  // With a Temple a fourth and a fifth citizen are content: without one a citizen more would work no land, and is worth nothing.
  const temple = (size: number, rule: number = Government.Republic): GameState => {
    const now = state(size, rule)
    return { ...now, towns: [{ ...now.towns[0], buildings: now.towns[0].buildings.map((count, id) => (id === Building.Temple ? 1 : count)) }] }
  }
  const at = (now: GameState, luxury: number): GameState => ({ ...now, rates: [{ tax: 30, luxury, science: 70 - luxury }, { tax: 50, luxury: 0, science: 50 }] })

  it('is high while its cities would celebrate and grow, and nothing when they cannot', () => {
    // On roads a city of three makes the Trade to celebrate: at the least Luxury that does it, no higher.
    const high = bestLuxury(roads, temple(3), 0, table({ lovePlan: 30 }), 30, 30)
    expect(high).toBeGreaterThanOrEqual(30)
    expect(outputOf(roads, at(temple(3), high), temple(3).towns[0]).mood.celebrating).toBe(true)
    expect(outputOf(roads, at(temple(3), high - 10), temple(3).towns[0]).mood.celebrating).toBe(false)
    // A city of two cannot celebrate; nor can one without the Trade; nor one under a government whose cities do not.
    expect(bestLuxury(roads, temple(2), 0, table({ lovePlan: 30 }), 30, 30)).toBe(0)
    expect(bestLuxury(plain, temple(3), 0, table({ lovePlan: 30 }), 30, 30)).toBe(0)
    expect(bestLuxury(roads, temple(3, Government.Kingdom), 0, table({ lovePlan: 30 }), 30, 30)).toBe(0)
    // And a city where one citizen more would work no land (no Temple: the fourth is unhappy) is not worth the Luxury.
    expect(bestLuxury(roads, state(3), 0, table({ lovePlan: 30 }), 30, 30)).toBe(0)
  })

  it('stays low when the citizen gained is counted for too few turns to be worth the science', () => {
    expect(bestLuxury(roads, temple(3), 0, table({ lovePlan: 30, loveScience: 5 }), 30, 0.1)).toBe(0)
  })

  it('is set by a table with the number, and is the Luxury its table names without it', () => {
    const high = bestLuxury(roads, temple(3), 0, table({ lovePlan: 30 }), 30, 30)
    expect(ratesOf(runRates(roads, temple(3), 0, table({ lovePlan: 30 })), 0)).toEqual({ tax: 30, luxury: high, science: 70 - high })
    expect(ratesOf(runRates(roads, temple(3), 0, table()), 0)).toEqual({ tax: 30, luxury: 20, science: 50 })
    // Under a government whose cities do not celebrate, the table's Luxury for the age, number or no number.
    expect(ratesOf(runRates(roads, temple(3, Government.Kingdom), 0, table({ lovePlan: 30 })), 0)).toEqual({ tax: 30, luxury: 0, science: 70 })
  })

  it('takes the tax too only for a table that says so', () => {
    const rates = ratesOf(runRates(roads, temple(3), 0, table({ lovePlan: 30, loveAll: 1 })), 0)
    expect(rates.tax + rates.luxury + rates.science).toBe(100)
    expect(rates.tax).toBeLessThanOrEqual(30)
    expect(ratesOf(runRates(roads, temple(3), 0, table({ lovePlan: 30 })), 0).tax).toBe(30)
  })
})

describe('Settlers kept on the land', () => {
  const now = state(3)
  const waiting = landWaiting(plain, now, 0)

  it('are asked for by the hexes its citizens work that can still be improved, one for every so many', () => {
    expect(waiting.hexes.length).toBe(3)
    for (const hex of waiting.hexes) expect(outputOf(plain, now, now.towns[0]).worked).toContain(hex)
    expect(landPlan(plain, now, 0, table({}, { landPer: 2 })).more).toBe(2)
    expect(landPlan(plain, now, 0, table({}, { landPer: 3 })).more).toBe(1)
    // Not without the number, and not before the nation has the cities its table asks for first.
    expect(landPlan(plain, now, 0, table()).more).toBe(0)
    expect(landPlan(plain, now, 0, table({}, { landPer: 2, landFrom: 2 })).more).toBe(0)
  })

  it('leave out a hex Settlers are at work on', () => {
    const busy: GameState = { ...now, units: [{ ...settlers(1, 0, waiting.hexes[0]), job: { build: 'road', turnsLeft: 2 } as never }] }
    const left = landWaiting(plain, busy, 0)
    expect(left.atWork).toBe(1)
    expect(left.hexes).not.toContain(waiting.hexes[0])
    expect(left.hexes.length).toBe(2)
  })

  it('go to that land though there is a place for a city, for a table with the number; without it they make for the place', () => {
    const idle: GameState = { ...now, units: [settlers(1, 0, waiting.hexes[0])], nextId: 2 }
    const kept = runSettlers(plain, idle, 0, table({}, { landPer: 1 }), []).game
    expect(kept.units[0].job).toBeTruthy()
    const free = runSettlers(plain, idle, 0, table(), []).game
    expect(free.units[0]?.job ?? null).toBeNull()
  })
})
