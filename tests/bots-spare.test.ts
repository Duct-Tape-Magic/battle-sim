import { describe, expect, it } from 'vitest'
import { Building, BUILDINGS, partsOf } from '../src/data/buildings.ts'
import { WONDERS } from '../src/data/wonders.ts'
import { civicOrder, spareBuilding } from '../src/engine/bots/cities.ts'
import { FIRST_BOTS, wholeTable } from '../src/engine/bots/table.ts'
import { outputOf } from '../src/engine/city/city.ts'
import { groundAfter } from '../src/engine/game/game.ts'
import type { GameState, Town } from '../src/engine/game/game.ts'
import { field, game, MIDDLE, town } from './field.ts'

/**
 * Two rules of 14 December 2026 for a rival's cities: no Granary under a wonder that does a Granary's work, and the
 * building a table that always builds (`alwaysBuild`) has a city make when nothing is wanted in it.
 */
const HOME = MIDDLE
const ground = groundAfter(field(), { kind: 'city', hex: HOME, name: 'Home' })
const storehouse = WONDERS.find((wonder) => wonder.effect === 'granary')?.id ?? -1
const held = (state: GameState): GameState => ({ ...state, wonders: state.wonders.map((at, id) => (id === storehouse ? HOME : at)) })
const state = (buildings: readonly number[], citizens = 6): GameState => ({ ...game(), home: [HOME, -1], cities: [[HOME], []], towns: [{ ...town(HOME, citizens), buildings: [...buildings] }], treasury: [500, 150] })
const needs = (now: GameState, home: Town) => ({ output: outputOf(ground, now, home), spare: 10, settlers: false, improve: false, wonders: false, cities: 1, share: 0 })
const granary = { kind: 'building', building: Building.Granary }

describe('a rival city under the Great Storehouse', () => {
  // A table that thinks the world of Food, in a city that lacks only its Granary: a Granary is what it orders.
  const table = wholeTable({ ...FIRST_BOTS, cities: { ...FIRST_BOTS.cities, food: 50 } })
  const lacking = BUILDINGS.map((one) => (one.id === Building.Granary ? 0 : partsOf(one.id)))

  it('orders a Granary without the wonder, and none with it', () => {
    const now = state(lacking)
    expect(civicOrder(ground, now, 0, now.towns[0], table, needs(now, now.towns[0]))).toEqual(granary)
    const under = held(now)
    expect(civicOrder(ground, under, 0, under.towns[0], table, needs(under, under.towns[0]))).toBeNull()
  })

  it('has no Granary for its spare building either', () => {
    const now = state(lacking)
    expect(spareBuilding(ground, now, 0, now.towns[0], table, 10)).toEqual(granary)
    expect(spareBuilding(ground, held(now), 0, now.towns[0], table, 10)).toBeNull()
  })
})

describe('the spare building of a table that always builds', () => {
  const table = wholeTable(FIRST_BOTS)
  const none = BUILDINGS.map(() => 0)

  it('is an improvement that is not for war, and one whose keep can be paid', () => {
    const now = state(none, 1)
    const order = spareBuilding(ground, now, 0, now.towns[0], table, 1)
    if (order?.kind !== 'building') throw new Error('no building')
    expect([Building.Barracks, Building.Academy, Building.Fortress]).not.toContain(order.building)
    expect(BUILDINGS[order.building].upkeep).toBeLessThanOrEqual(1)
    // With nothing to pay a keep from there is none.
    expect(spareBuilding(ground, now, 0, now.towns[0], table, 0)).toBeNull()
  })

  it('is nothing in a city that has them all', () => {
    const now = state(BUILDINGS.map((one) => partsOf(one.id)))
    expect(spareBuilding(ground, now, 0, now.towns[0], table, Infinity)).toBeNull()
  })
})
