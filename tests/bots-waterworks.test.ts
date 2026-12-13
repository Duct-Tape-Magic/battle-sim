import { describe, expect, it } from 'vitest'
import { Building, BUILDINGS, partsOf } from '../src/data/buildings.ts'
import { WATERWORKS_LIMIT } from '../src/data/economy.ts'
import { civicOrder } from '../src/engine/bots/cities.ts'
import { FIRST_BOTS, wholeTable } from '../src/engine/bots/table.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { canGrow, outputOf } from '../src/engine/city/city.ts'
import { groundAfter } from '../src/engine/game/game.ts'
import type { GameState, Town } from '../src/engine/game/game.ts'
import { field, game, MIDDLE, town } from './field.ts'

/**
 * A rival city at the size it cannot grow past (11 December 2026): what it
 * thinks a Waterworks is worth.
 */
const HOME = MIDDLE
const ground = groundAfter(field(), { kind: 'city', hex: HOME, name: 'Home' })
// The city has every building but a Waterworks, so that is the one thing it could still order.
const built = BUILDINGS.map((one) => (one.id === Building.Waterworks ? 0 : partsOf(one.id)))
const home: Town = { ...town(HOME, WATERWORKS_LIMIT), buildings: built }
const state: GameState = { ...game(), home: [HOME, -1], cities: [[HOME], []], towns: [home], treasury: [500, 150] }

/** A table that thinks little of Food and much of money, as the level 5 rival's does, with the numbers to try. */
const table = (waterworks: number): BotTable =>
  wholeTable({ ...FIRST_BOTS, cities: { ...FIRST_BOTS.cities, food: 0.4, money: 2, waterworks } })
const needs = (state: GameState, town: Town) => ({ output: outputOf(ground, state, town), spare: 10, settlers: false, improve: false, wonders: false, cities: 1, share: 0 })
const waterworks = { kind: 'building', building: Building.Waterworks }

describe('a rival city of ten citizens', () => {
  it('cannot grow, and with its number for a Waterworks at 0 goes by the Food it has left over', () => {
    expect(canGrow(home)).toBe(false)
    // The upkeep of 2 at 2 a coin is 4: Food at 0.4 a point pays for it only from more than 10 left over.
    const surplus = outputOf(ground, state, home).surplus
    expect(surplus).toBeLessThanOrEqual(10)
    expect(civicOrder(ground, state, 0, home, table(0), needs(state, home))).toBeNull()
  })

  it('orders a Waterworks when the number says the room to grow is worth its upkeep', () => {
    expect(civicOrder(ground, state, 0, home, table(20), needs(state, home))).toEqual(waterworks)
    // A number too small to pay the upkeep changes nothing.
    expect(civicOrder(ground, state, 0, home, table(1), needs(state, home))).toBeNull()
  })

  it('counts the number for nothing under the limit', () => {
    const small: Town = { ...town(HOME, WATERWORKS_LIMIT - 1), buildings: built }
    const young: GameState = { ...state, towns: [small] }
    expect(civicOrder(ground, young, 0, small, table(20), needs(young, small))).toBeNull()
  })
})
