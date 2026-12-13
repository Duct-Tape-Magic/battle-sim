import { describe, expect, it } from 'vitest'
import { Soldier } from '../src/data/soldiers.ts'
import { attacksOf, refuelOf, weaponByKey } from '../src/data/weapons.ts'
import { Terrain } from '../src/data/terrain.ts'
import { cityNeed, forceFor, fuelDue, holdersAt, invades, invasionOf, isBomber, killsAt, runInvasion, withInvasion } from '../src/engine/bots/invasion.ts'
import type { Invasion } from '../src/engine/bots/invasion.ts'
import { borderOf, moveArmy, staffOf } from '../src/engine/bots/military.ts'
import { FIRST_BOTS, wholeTable } from '../src/engine/bots/table.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { holderOf, Relation } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import type { TurnStep } from '../src/engine/ai/skirmishAi.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { at, field, game, settle, SIZE, town, unit } from './field.ts'

/**
 * The invasion of a rival (13 December 2026): the parts of it that are
 * plain sums. A table that makes war by invasion keeps the money for its
 * bombers' fuel, and reckons what a city takes by what holds it.
 */
const table = (military: Partial<BotTable['military']>): BotTable => wholeTable({ ...FIRST_BOTS, military: { ...FIRST_BOTS.military, ...military } })
const invader = (more: Partial<BotTable['military']> = {}): BotTable => table({ invade: 1, ...more })

/** A unit that has made every attack its weapon carries: it waits for fuel. */
const dry = (one: Unit, weapon: string): Unit => ({ ...one, fired: attacksOf(weaponByKey(weapon)) })

const HOME = at(2, 4)
const THEIRS = at(6, 4)
const bomber = (id: number): Unit => unit(id, 0, HOME, Soldier.Operator, 'bomber')
const fighter = (id: number): Unit => unit(id, 0, HOME, Soldier.Operator, 'fighter')
const tank = (id: number, owner = 0, hex = HOME): Unit => unit(id, owner, hex, Soldier.Operator, 'tank')

describe('a table that makes war by invasion', () => {
  it('is one whose table says so', () => {
    expect(invades(table({}))).toBe(false)
    expect(invades(invader())).toBe(true)
  })

  it('counts as bombers its aircraft that attack and are no fighters', () => {
    expect(isBomber(bomber(1))).toBe(true)
    expect(isBomber(fighter(2))).toBe(false)
    expect(isBomber(tank(3))).toBe(false)
  })
})

describe('the money kept for fuel', () => {
  const price = (key: string): number => refuelOf(weaponByKey(key))
  const waiting = game(dry(bomber(1), 'bomber'), bomber(2), dry(fighter(3), 'fighter'), dry(tank(4), 'tank'))

  it('is nothing for a table that does not invade, and nothing with every unit ready', () => {
    expect(fuelDue(waiting, 0, table({}))).toBe(0)
    expect(fuelDue(game(bomber(1), fighter(2), tank(3)), 0, invader())).toBe(0)
  })

  it('is the fuel of its bombers that wait, by the number its table has for it', () => {
    expect(fuelDue(waiting, 0, invader({ fuelFirst: 0 }))).toBe(0)
    expect(fuelDue(waiting, 0, invader({ fuelFirst: 1 }))).toBe(price('bomber'))
    expect(fuelDue(waiting, 0, invader({ fuelFirst: 2 }))).toBe(price('bomber') + price('fighter'))
    expect(fuelDue(waiting, 0, invader({ fuelFirst: 3 }))).toBe(price('bomber') + price('fighter') + price('tank'))
  })

  it("counts only the nation's own units", () => {
    expect(fuelDue(waiting, 1, invader())).toBe(0)
  })
})

describe('what a city takes in the turn it is struck', () => {
  const ground: Ground = settle(field(), HOME, THEIRS)
  const held = (...holders: Unit[]): GameState => ({ ...game(tank(1), tank(2), ...holders), cities: [[HOME], [THEIRS]], towns: [town(HOME), town(THEIRS)] })
  const force = [tank(1), tank(2)]

  it('is one unit, to walk in, when nobody holds it', () => {
    const empty = held()
    expect(holdersAt(ground, empty, 0, THEIRS)).toBe(0)
    expect(cityNeed(ground, empty, 0, invader(), THEIRS, force)).toBe(1)
  })

  it('grows with what holds it', () => {
    const one = held(unit(10, 1, THEIRS, Soldier.Defender, 'musket'))
    const three = held(unit(10, 1, THEIRS, Soldier.Defender, 'musket'), unit(11, 1, THEIRS, Soldier.Defender, 'musket'), unit(12, 1, THEIRS, Soldier.Defender, 'musket'))
    expect(holdersAt(ground, three, 0, THEIRS)).toBe(3)
    const few = cityNeed(ground, one, 0, invader(), THEIRS, force)
    const many = cityNeed(ground, three, 0, invader(), THEIRS, force)
    expect(few).toBeGreaterThan(1)
    expect(many).toBeGreaterThan(few)
  })

  it('counts a unit for nothing when its chance is under the one asked', () => {
    const one = held(unit(10, 1, THEIRS, Soldier.Defender, 'musket'))
    expect(killsAt(ground, one, invader(), tank(1), THEIRS, 0)).toBeGreaterThan(0)
    expect(killsAt(ground, one, invader(), tank(1), THEIRS, 101)).toBe(0)
  })
})

describe('the force of a plan that goes by land', () => {
  // Two lands with water between them down the middle column: its own city on the western one, the other nation's on the eastern.
  const split = settle(
    field((map) => {
      for (let row = 0; row < SIZE; row++) map.terrain[at(4, row)] = Terrain.Ocean
    }),
    HOME,
    THEIRS,
  )
  const OVER = at(7, 4)
  const plan: Invasion = { target: 1, phase: 'deploy', muster: HOME, bySea: false, need: 0, since: 1, gainAt: 1, cities: 1 }
  const state = (change: Partial<Invasion> = {}): GameState =>
    withInvasion({ ...game(tank(1), tank(2), unit(3, 0, OVER, Soldier.Attacker, 'club'), unit(10, 1, THEIRS, Soldier.Defender, 'club')), cities: [[HOME], [THEIRS]], towns: [town(HOME), town(THEIRS)] }, 0, { ...plan, ...change })
  const ids = (units: readonly Unit[]): number[] => units.map((one) => one.id)

  it('is its strongest units wherever they stand, for a table without the number', () => {
    expect(ids(forceFor(split, state(), 0, invader({ invadeUnits: 2 })))).toEqual([1, 2])
  })

  it('is picked from the units on a land where it knows a city of the nation, for a table with it', () => {
    expect(ids(forceFor(split, state(), 0, invader({ invadeUnits: 2, invadeLand: 1 })))).toEqual([3])
  })

  it('is its strongest units again when the plan goes by ship, and while it rests', () => {
    expect(ids(forceFor(split, state({ bySea: true }), 0, invader({ invadeUnits: 2, invadeLand: 1 })))).toEqual([1, 2])
    expect(ids(forceFor(split, state({ phase: 'rest', target: -1 }), 0, invader({ invadeUnits: 2, invadeLand: 1 })))).toEqual([1, 2])
  })
})

describe('when a plan strikes and when it stops', () => {
  // Its own city in the west and four cities of the other nation with nobody in them; one of its tanks stands beside the nearest.
  const CITIES = [at(6, 1), at(6, 3), at(6, 5), at(6, 7)]
  const ground = settle(field(), HOME, ...CITIES)
  const world = (relation: number, turn: number, plan: Invasion): GameState =>
    withInvasion(
      {
        ...game(tank(1, 0, at(5, 3)), tank(2), unit(10, 1, at(8, 8), Soldier.Defender, 'club')),
        turn,
        cities: [[HOME], CITIES],
        towns: [town(HOME), ...CITIES.map((hex) => town(hex))],
        relations: [
          [relation, relation],
          [relation, relation],
        ],
      },
      0,
      plan,
    )
  const deploy: Invasion = { target: 1, phase: 'deploy', muster: HOME, bySea: false, need: 2, since: 10, gainAt: 10, cities: 4 }
  const strike: Invasion = { ...deploy, phase: 'strike', since: 50, gainAt: 50 }
  const phase = (state: GameState, table: BotTable): string | undefined => invasionOf(runInvasion(ground, state, 0, table), 0)?.phase

  it('strikes when the time is up with one city covered, for a table without the number', () => {
    expect(phase(world(Relation.Peace, 60, deploy), invader())).toBe('strike')
  })

  it('gives the plan up when the time is up with under the share of the cities its table asks covered', () => {
    // One city of four covered: a quarter.
    expect(phase(world(Relation.Peace, 60, deploy), invader({ invadeLeast: 50 }))).toBe('rest')
    expect(phase(world(Relation.Peace, 60, deploy), invader({ invadeLeast: 25 }))).toBe('strike')
  })

  it('goes on waiting while the time is not up', () => {
    expect(phase(world(Relation.Peace, 12, deploy), invader({ invadeLeast: 50 }))).toBe('deploy')
  })

  it('makes for peace again after the turns without a gain its table names: four without the number', () => {
    expect(phase(world(Relation.War, 52, strike), invader())).toBe('strike')
    expect(phase(world(Relation.War, 54, strike), invader())).toBe('deploy')
    expect(phase(world(Relation.War, 52, strike), invader({ invadeStall: 2 }))).toBe('deploy')
    expect(phase(world(Relation.War, 51, strike), invader({ invadeStall: 2 }))).toBe('strike')
  })
})

describe('the bombers of a strike and the force they clear the way for', () => {
  // Its own city in the west with a bomber in it, a city of the other nation in the east that one club holds, and a tank of its force
  // four hexes from that city: too far to walk in this turn, near enough to be beside it the next.
  const FAR = at(7, 4)
  const ground = settle(field(), HOME, FAR)
  const strike: Invasion = { target: 1, phase: 'strike', muster: HOME, bySea: false, need: 1, since: 5, gainAt: 5, cities: 1 }
  const state = (): GameState =>
    withInvasion({ ...game(bomber(1), tank(2, 0, at(3, 4)), unit(10, 1, FAR, Soldier.Defender, 'club')), turn: 5, cities: [[HOME], [FAR]], towns: [town(HOME), town(FAR)] }, 0, strike)
  const airAttacks = (table: BotTable): number => {
    const steps: TurnStep[] = []
    moveArmy(ground, state(), 0, table, steps)
    return steps.filter((step) => step.kind === 'fight' && step.report.attacker.id === 1).length
  }

  it('leave a city alone that no unit of the force walks into this turn', () => {
    expect(airAttacks(invader({ invadeUnits: 5 }))).toBe(0)
  })

  it('clear a city the force comes to next turn, for a table whose bombers work a turn ahead', () => {
    expect(airAttacks(invader({ invadeUnits: 5, airAhead: 1 }))).toBeGreaterThan(0)
  })
})

describe('the border guard of a table that invades', () => {
  // Its first city in the west, a second city of its own three hexes from a city of the nation it has a plan against.
  const NEAR = at(4, 4)
  const FAR = at(7, 4)
  const ground = settle(field(), HOME, NEAR, FAR)
  const plan: Invasion = { target: 1, phase: 'deploy', muster: HOME, bySea: false, need: 1, since: 5, gainAt: 5, cities: 1 }
  const state = (with_: Invasion | null): GameState =>
    withInvasion({ ...game(tank(1), unit(10, 1, FAR, Soldier.Defender, 'club')), turn: 6, home: [HOME, FAR], cities: [[HOME, NEAR], [FAR]], towns: [town(HOME), town(NEAR), town(FAR)], relations: [[Relation.Peace, Relation.Peace], [Relation.Peace, Relation.Peace]] }, 0, with_)
  const quiet = (more: Partial<BotTable['military']>): BotTable => invader({ guards: 0, guardsNear: 0, homeGuards: 0, ...more })

  it('is nothing for a table without the number, and nothing with no plan on', () => {
    expect(borderOf(ground, state(plan), 0, quiet({}))).toEqual([])
    expect(borderOf(ground, state(null), 0, quiet({ invadeGuard: 3 }))).toEqual([])
    expect(staffOf(ground, state(plan), 0, quiet({})).wanted.get(NEAR)).toBe(0)
  })

  it('has a city of its own that near a city of the nation keep one unit, and no other', () => {
    expect(borderOf(ground, state(plan), 0, quiet({ invadeGuard: 3 }))).toEqual([FAR])
    const staff = staffOf(ground, state(plan), 0, quiet({ invadeGuard: 3 }))
    expect(staff.wanted.get(NEAR)).toBe(1)
    expect(staff.wanted.get(HOME)).toBe(0)
    expect(staffOf(ground, state(plan), 0, quiet({ invadeGuard: 2 })).wanted.get(NEAR)).toBe(0)
  })
})

describe('a scout of the force on the turn of the strike', () => {
  // A city of the other nation with nobody in it, one unit of the force beside it, and a second city of that nation in the east
  // that it has not found: so the unit is a scout of the deployment too, with land still to look at.
  const OPEN = at(5, 4)
  const HIDDEN = at(8, 8)
  const ground = settle(field(), HOME, OPEN, HIDDEN)
  const strike: Invasion = { target: 1, phase: 'strike', muster: HOME, bySea: false, need: 1, since: 5, gainAt: 5, cities: 2 }
  const state = (): GameState => {
    const seen = new Uint8Array(SIZE * SIZE).fill(1)
    for (let row = 0; row < SIZE; row++) for (let col = 7; col < SIZE; col++) seen[at(col, row)] = 0
    const base = game(unit(1, 0, at(4, 4), Soldier.Attacker, 'club'), unit(10, 1, HIDDEN, Soldier.Defender, 'club'))
    return withInvasion({ ...base, turn: 5, explored: [seen, base.explored[1]], cities: [[HOME], [OPEN, HIDDEN]], towns: [town(HOME), town(OPEN), town(HIDDEN)] }, 0, strike)
  }
  const after = (table: BotTable): GameState => moveArmy(ground, state(), 0, table, []).game

  // (That a scout walked off instead is from a recorded game, 27 of the 96, turn 56: this small field has no edge for it to walk to.)
  it('walks into the city of its share and stays there, for a table whose scouts go in', () => {
    const moved = after(invader({ invadeUnits: 5, scoutsGoIn: 1 }))
    expect(holderOf(moved, OPEN)).toBe(0)
    expect(moved.units.find((one) => one.id === 1)?.hex).toBe(OPEN)
  })
})
