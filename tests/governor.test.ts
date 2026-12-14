import { describe, expect, it } from 'vitest'
import { Building, BUILDINGS } from '../src/data/buildings.ts'
import { Soldier } from '../src/data/soldiers.ts'
import { weaponByKey } from '../src/data/weapons.ts'
import { orderBar, orderCost } from '../src/engine/city/build.ts'
import { landOf } from '../src/engine/city/city.ts'
import { allAutoBuilds, autoBuilds, improvementFor, setAutoBuilds } from '../src/engine/city/governor.ts'
import { budgetOf } from '../src/engine/city/city.ts'
import { WONDERS } from '../src/data/wonders.ts'
import { startSide } from '../src/engine/city/turn.ts'
import { groundAfter, takeCity } from '../src/engine/game/game.ts'
import type { BuildOrder, GameState, Ground, Town } from '../src/engine/game/game.ts'
import { at, field, game, town } from './field.ts'

/**
 * A city on auto for what it builds (src/engine/city/governor.ts; the user's rule of 13 December 2026): it chooses its
 * own city improvements, never asks, builds what is ordered by hand once and then chooses again.
 */
const HOME = at(4, 4)
const FAR = at(1, 1)
const one: Ground = groundAfter(field(), { kind: 'city', hex: HOME, name: 'Home' })
/** A road on every hex of the city's land: its citizens bring Trade, so the nation has an income. */
const ground: Ground = landOf(one, HOME).reduce((land, hex) => (hex === HOME ? land : groundAfter(land, { kind: 'road', hex })), one)
const two: Ground = groundAfter(ground, { kind: 'city', hex: FAR, name: 'Far' })
const state = (home: Partial<Town> = {}): GameState => ({ ...game(), cities: [[HOME], []], towns: [{ ...town(HOME, 5), ...home }] })
const MUSKETS: BuildOrder = { kind: 'unit', soldier: Soldier.Defender, weapon: weaponByKey('musket').id }
const FOR_WAR: readonly number[] = [Building.Barracks, Building.Academy, Building.Fortress]
const building = (order: BuildOrder | null): number => (order?.kind === 'building' ? order.building : -1)

describe('what a city on auto chooses', () => {
  it('is a city improvement that is not for war and that the city lacks', () => {
    const now = state()
    const choice = improvementFor(ground, now, 0, now.towns[0])
    expect(choice?.kind).toBe('building')
    expect(FOR_WAR).not.toContain(building(choice))
    // With that one built it chooses another.
    const built = state({ buildings: BUILDINGS.map((def) => (def.id === building(choice) ? 1 : 0)) })
    expect(building(improvementFor(ground, built, 0, built.towns[0]))).not.toBe(building(choice))
  })

  it('always builds while an improvement is left, one after another, down to the last', () => {
    // (The user's rule of 14 December 2026: cities grow, so a city on auto never waits for an improvement to pay.)
    let have = BUILDINGS.map(() => 0)
    const built: number[] = []
    for (;;) {
      const now = state({ citizens: 1, buildings: have })
      const next = building(improvementFor(ground, now, 0, now.towns[0]))
      if (next < 0) break
      expect(built).not.toContain(next)
      built.push(next)
      have = have.map((count, id) => (id === next ? 1 : count))
    }
    const left = BUILDINGS.filter((def) => !built.includes(def.id)).map((def) => def.id)
    // What is left is for war, or cannot stand here at all (a Harbor away from the coast).
    const last = state({ citizens: 1, buildings: have })
    for (const id of left) expect(FOR_WAR.includes(id) || orderBar(last, 0, HOME, { kind: 'building', building: id }) !== '').toBe(true)
    expect(built.length).toBeGreaterThan(3)
  })

  it('builds the most useful where none pays for itself yet: the cheaper of two that bring the same', () => {
    // No roads and one citizen: nothing pays. A Temple and a Courthouse cost least; a Stadium, which costs most to keep, comes late.
    const order: number[] = []
    let have = BUILDINGS.map(() => 0)
    for (let step = 0; step < 4; step++) {
      const now: GameState = { ...game(), cities: [[HOME], []], towns: [{ ...town(HOME, 1), buildings: have }] }
      const next = building(improvementFor(one, now, 0, now.towns[0]))
      order.push(next)
      have = have.map((count, id) => (id === next ? 1 : count))
    }
    expect(order).not.toContain(Building.Stadium)
    expect(order).not.toContain(Building.Factory)
    expect(BUILDINGS[order[0]].cost).toBeLessThanOrEqual(BUILDINGS[order[3]].cost)
  })

  it('builds whatever the income of the nation', () => {
    // No roads: the city pays one money in tax, and a Courthouse that stands takes it.
    const poor: GameState = { ...game(), cities: [[HOME], []], towns: [{ ...town(HOME, 5), buildings: BUILDINGS.map((def) => (def.id === Building.Courthouse ? 1 : 0)) }] }
    expect(budgetOf(one, poor, 0).net).toBeLessThanOrEqual(0)
    expect(improvementFor(one, poor, 0, poor.towns[0])?.kind).toBe('building')
  })

  it('never builds a Granary under a wonder that does a Granary\'s work', () => {
    const storehouse = WONDERS.find((wonder) => wonder.effect === 'granary')
    if (!storehouse) throw new Error('no such wonder')
    const all = (wonders: readonly number[]): number[] => {
      const built: number[] = []
      let have = BUILDINGS.map(() => 0)
      for (;;) {
        const now: GameState = { ...state({ buildings: have }), wonders }
        const next = building(improvementFor(ground, now, 0, now.towns[0]))
        if (next < 0) return built
        built.push(next)
        have = have.map((count, id) => (id === next ? 1 : count))
      }
    }
    expect(all(game().wonders)).toContain(Building.Granary)
    expect(all(game().wonders.map((at, id) => (id === storehouse.id ? HOME : at)))).not.toContain(Building.Granary)
  })

  it('is nothing in a city with no improvement left to build', () => {
    const all = state({ buildings: BUILDINGS.map(() => 1) })
    expect(improvementFor(ground, all, 0, all.towns[0])).toBeNull()
  })
})

describe('the switch', () => {
  it('has a city with no order choose at once, and leaves an order that is there', () => {
    const on = setAutoBuilds(ground, state(), 0, HOME, true)
    expect(autoBuilds(on.towns[0])).toBe(true)
    expect(on.towns[0].build?.kind).toBe('building')
    const busy = setAutoBuilds(ground, state({ build: MUSKETS }), 0, HOME, true)
    expect(busy.towns[0].build).toEqual(MUSKETS)
    // Off again: the city is as it was, with the order it has.
    const off = setAutoBuilds(ground, on, 0, HOME, false)
    expect(autoBuilds(off.towns[0])).toBe(false)
    expect(off.towns[0]).toEqual({ ...state().towns[0], build: on.towns[0].build })
    // Not a city of another nation.
    expect(setAutoBuilds(ground, state(), 1, HOME, true)).toEqual(state())
  })

  it('is off in a city that changes hands', () => {
    const on = setAutoBuilds(ground, state(), 0, HOME, true)
    const taken = takeCity(on, 1, HOME)
    expect(autoBuilds(taken.towns[0])).toBe(false)
    expect(taken.towns[0].build).toBeNull()
  })

  it('sets every city of the nation at once', () => {
    const both: GameState = { ...game(), cities: [[HOME, FAR], []], towns: [town(HOME, 5), town(FAR, 5)] }
    const on = allAutoBuilds(two, both, 0, true)
    expect(on.towns.map(autoBuilds)).toEqual([true, true])
    expect(allAutoBuilds(two, on, 0, false).towns.map(autoBuilds)).toEqual([false, false])
  })
})

describe('a turn of a city on auto', () => {
  const kinds = (events: readonly { kind: string }[]): string[] => events.map((event) => event.kind)

  it('never asks what to build, where a city off auto does', () => {
    const asked = startSide(ground, state(), 0)
    expect(kinds(asked.events)).toContain('waiting')
    expect(asked.game.towns[0].build).toBeNull()
    const auto = startSide(ground, state({ autoBuilds: true }), 0)
    expect(kinds(auto.events)).not.toContain('waiting')
    expect(auto.game.towns[0].build?.kind).toBe('building')
  })

  it('builds the improvement it chose and then chooses another', () => {
    const on = setAutoBuilds(ground, state({ shields: 1000 }), 0, HOME, true)
    const first = building(on.towns[0].build)
    const turned = startSide(ground, on, 0).game
    expect(turned.towns[0].buildings[first]).toBe(1)
    // (The keep of the new one is counted before what it brings: the next is chosen that turn or the one after.)
    const after = (turned.towns[0].build ? turned : startSide(ground, turned, 0).game).towns[0]
    expect(after.build?.kind).toBe('building')
    expect(building(after.build)).not.toBe(first)
  })

  it('makes a unit ordered by hand once, and then chooses an improvement', () => {
    const cost = orderCost(game(), 0, MUSKETS)
    const auto = startSide(ground, state({ autoBuilds: true, build: MUSKETS, shields: cost }), 0)
    expect(auto.game.units).toHaveLength(1)
    expect(auto.game.towns[0].build?.kind).toBe('building')
    // Off auto the city goes on making the unit, as it always did.
    const hand = startSide(ground, state({ build: MUSKETS, shields: cost }), 0)
    expect(hand.game.units).toHaveLength(1)
    expect(hand.game.towns[0].build).toEqual(MUSKETS)
  })

  it('builds, and does not ask, with no income for the keep', () => {
    // No roads: the city pays one money in tax, and a Courthouse that stands takes it.
    const poor: GameState = { ...game(), cities: [[HOME], []], towns: [{ ...town(HOME, 5), autoBuilds: true, buildings: BUILDINGS.map((def) => (def.id === Building.Courthouse ? 1 : 0)) }] }
    const after = startSide(one, poor, 0)
    expect(after.game.towns[0].build?.kind).toBe('building')
    expect(kinds(after.events)).not.toContain('waiting')
  })
})
