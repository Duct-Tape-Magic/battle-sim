import { describe, expect, it } from 'vitest'
import { Soldier } from '../src/data/soldiers.ts'
import { refuelOf, weaponByKey } from '../src/data/weapons.ts'
import type { TurnStep } from '../src/engine/ai/skirmishAi.ts'
import { carrierWanted, craftOf, craftOrder, invasionWing } from '../src/engine/bots/fleet.ts'
import { airChest, airStaged, fuelDue, runInvasion, withInvasion } from '../src/engine/bots/invasion.ts'
import type { Invasion } from '../src/engine/bots/invasion.ts'
import { moveArmy } from '../src/engine/bots/military.ts'
import { FIRST_BOTS, wholeTable } from '../src/engine/bots/table.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { holderOf, Relation, townAt } from '../src/engine/game/game.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { gridDistance } from '../src/engine/hex/grid.ts'
import { isAloft, unitWeapon } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { at, field, game, KNOWN, settle, town, unit } from './field.ts'

/**
 * The air plan of a rival that invades (13 December 2026): its bombers
 * attack what holds every city they reach, every turn, with no unit of the
 * force needed near; its support planes show them the cities and carry
 * units of the force; and the strike waits for its bombers to be based in
 * reach.
 */
const table = (military: Partial<BotTable['military']>): BotTable => wholeTable({ ...FIRST_BOTS, military: { ...FIRST_BOTS.military, invade: 1, invadeUnits: 5, guards: 0, guardsNear: 0, homeGuards: 0, ...military } })
const HOME = at(1, 4)
const bomber = (id: number, hex = HOME): Unit => unit(id, 0, hex, Soldier.Operator, 'bomber')
const plane = (id: number, hex = HOME): Unit => unit(id, 0, hex, Soldier.Operator, 'support-plane')
const tank = (id: number, hex: number): Unit => unit(id, 0, hex, Soldier.Operator, 'tank')
const holder = (id: number, hex: number, weapon = 'rifle'): Unit => ({ ...unit(id, 1, hex, Soldier.Defender, weapon), fortified: true, dugIn: true })
const strike: Invasion = { target: 1, phase: 'strike', muster: HOME, bySea: false, need: 1, since: 5, gainAt: 5, cities: 1 }
const deploy: Invasion = { ...strike, phase: 'deploy' }
const PEACE = [
  [Relation.Peace, Relation.Peace],
  [Relation.Peace, Relation.Peace],
]
/** A nation that knows the aircraft. */
const AIR = { ...KNOWN, known: [...KNOWN.known, 'engine', 'flight', 'radio', 'electricity', 'helicopter', 'heavy-aircraft'] }
const fights = (steps: readonly TurnStep[], ids: readonly number[]): number => steps.filter((step) => step.kind === 'fight' && ids.includes(step.report.attacker.id)).length

describe('the bombers of the air plan', () => {
  // Its city in the west with two bombers, and five hexes east a city of the other nation that two rifles hold. No unit of its
  // force is anywhere near.
  const THEIRS = at(6, 4)
  const ground = settle(field(), HOME, THEIRS)
  const state = (): GameState =>
    withInvasion({ ...game(bomber(1), bomber(2), holder(10, THEIRS), holder(11, THEIRS)), turn: 5, cities: [[HOME], [THEIRS]], towns: [town(HOME), town(THEIRS)] }, 0, strike)
  const attacks = (with_: BotTable): number => {
    const steps: TurnStep[] = []
    moveArmy(ground, state(), 0, with_, steps)
    return fights(steps, [1, 2])
  }

  it('leave a city alone that no unit of the force walks into, without the plan', () => {
    expect(attacks(table({}))).toBe(0)
  })

  it('attack what holds a city they reach with no unit of the force near, with the plan', () => {
    expect(attacks(table({ airPlan: 1 }))).toBeGreaterThanOrEqual(2)
  })

  it('leave a gun made for aircraft alone at a chance under the one the table asks of any attack', () => {
    const gunned = withInvasion({ ...game(bomber(1), bomber(2), holder(10, THEIRS, 'anti-aircraft-gun')), turn: 5, cities: [[HOME], [THEIRS]], towns: [town(HOME), town(THEIRS)] }, 0, strike)
    const steps: TurnStep[] = []
    moveArmy(ground, gunned, 0, table({ airPlan: 1, attackAt: 60 }), steps)
    expect(fights(steps, [1, 2])).toBe(0)
  })
})

describe('the whole strike from the air', () => {
  // Three cities of the other nation, a rifle in each, a tank of its force beside each; five bombers in its own city in reach
  // of all three. The bombers go first and the tanks walk in: all three are taken in the turn.
  const A = at(5, 2)
  const B = at(5, 6)
  const C = at(6, 4)
  const ground = settle(field(), HOME, A, B, C)
  const state = (): GameState =>
    withInvasion(
      {
        ...game(bomber(1), bomber(2), bomber(3), bomber(4), bomber(5), tank(6, at(4, 2)), tank(7, at(4, 6)), tank(8, at(5, 4)), holder(10, A), holder(11, B), holder(12, C)),
        turn: 5,
        cities: [[HOME], [A, B, C]],
        towns: [town(HOME), town(A), town(B), town(C)],
      },
      0,
      { ...strike, cities: 3 },
    )

  it('takes every city in the one turn: the bombers beat what holds them, and the tanks walk in', () => {
    const steps: TurnStep[] = []
    const after = moveArmy(ground, state(), 0, table({ airPlan: 1 }), steps).game
    expect([A, B, C].map((hex) => holderOf(after, hex))).toEqual([0, 0, 0])
    // The bombers fought before any tank moved.
    const firstMove = steps.findIndex((step) => step.kind === 'move' && [6, 7, 8].includes(step.unit.id))
    const lastAir = steps.map((step) => step.kind === 'fight' && step.report.attacker.id <= 5).lastIndexOf(true)
    expect(lastAir).toBeGreaterThanOrEqual(0)
    expect(lastAir).toBeLessThan(firstMove)
  })
})

describe('the support plane of the air plan', () => {
  // The other nation's city seven hexes east, further than a bomber sees or anything of its own stands.
  const THEIRS = at(8, 4)
  const ground = settle(field(), HOME, THEIRS)
  const state = (...more: Unit[]): GameState =>
    withInvasion({ ...game(plane(1), ...more, holder(10, THEIRS)), turn: 5, cities: [[HOME], [THEIRS]], towns: [town(HOME), town(THEIRS)] }, 0, strike)

  it('flies before the bombers to where it sees the city, and stays in the air there', () => {
    const steps: TurnStep[] = []
    const after = moveArmy(ground, state(bomber(2)), 0, table({ airPlan: 1 }), steps).game
    const watcher = after.units.find((one) => one.id === 1)!
    expect(gridDistance(ground.map, watcher.hex, THEIRS)).toBeLessThanOrEqual(6)
    expect(isAloft(watcher)).toBe(true)
    expect(steps[0].kind === 'move' && steps[0].unit.id === 1).toBe(true)
  })

  it('stays at its base with no plan on', () => {
    const idle = { ...game(plane(1), holder(10, THEIRS)), turn: 5, cities: [[HOME], [THEIRS]], towns: [town(HOME), town(THEIRS)] }
    const after = moveArmy(ground, idle, 0, table({ airPlan: 1 }), []).game
    expect(after.units.find((one) => one.id === 1)!.hex).toBe(HOME)
  })

  it('comes home on its last turn in the air', () => {
    const out: Unit = { ...plane(1, at(5, 4)), aloft: 3 }
    const late = withInvasion({ ...game(out, holder(10, THEIRS)), turn: 5, cities: [[HOME], [THEIRS]], towns: [town(HOME), town(THEIRS)] }, 0, strike)
    const after = moveArmy(ground, late, 0, table({ airPlan: 1 }), []).game
    expect(after.units.find((one) => one.id === 1)!.hex).toBe(HOME)
  })
})

describe('the airlift', () => {
  // A peace, the plan deploying: a city of the other nation seven hexes east that nobody holds, every city of it known, and a
  // tank of the force in its own city with a support plane.
  const THEIRS = at(8, 4)
  const ground = settle(field(), HOME, THEIRS)
  const state = (): GameState =>
    withInvasion({ ...game(plane(1), tank(2, HOME)), turn: 5, relations: PEACE, cities: [[HOME], [THEIRS]], towns: [town(HOME), town(THEIRS)] }, 0, { ...deploy, memo: { [THEIRS]: [1, 5, 0] } })

  it('sets a unit of the force down beside a city nobody holds, for a table that lifts', () => {
    const after = moveArmy(ground, state(), 0, table({ airPlan: 1, airlift: 1 }), []).game
    const carried = after.units.find((one) => one.id === 2)
    expect(carried).toBeDefined()
    expect(gridDistance(ground.map, carried!.hex, THEIRS)).toBe(1)
    // The plane is in the air or back, with nobody aboard.
    expect(after.units.find((one) => one.id === 1)!.cargo ?? []).toEqual([])
  })

  it('leaves the unit to walk, for a table that does not', () => {
    const after = moveArmy(ground, state(), 0, table({ airPlan: 1 }), []).game
    expect(gridDistance(ground.map, after.units.find((one) => one.id === 2)!.hex, THEIRS)).toBeGreaterThan(1)
  })
})

describe('what a table with the air plan builds, and when it strikes', () => {
  const THEIRS = at(7, 4)
  const ground = settle(field(), HOME, THEIRS)
  const state = (plan: Invasion, ...units: Unit[]): GameState => withInvasion({ ...game(...units), turn: 5, cities: [[HOME], [THEIRS]], towns: [town(HOME), town(THEIRS)] }, 0, plan)

  it('orders a support plane once it has two bombers, up to the number its table keeps', () => {
    const two = { ...state(strike, bomber(1), bomber(2)), science: [AIR, KNOWN] }
    const order = craftOrder(ground, two, 0, townAt(two, HOME)!, table({ planes: 1, wing: 2 }), craftOf(ground, two, 0), 5)
    expect(order?.kind === 'unit' && order.weapon !== null && unitWeapon({ ...plane(9), weapon: order.weapon })?.key).toBe('support-plane')
    const has = { ...state(strike, bomber(1), bomber(2), plane(3)), science: [AIR, KNOWN] }
    const next = craftOrder(ground, has, 0, townAt(has, HOME)!, table({ planes: 1, wing: 2 }), craftOf(ground, has, 0), 5)
    expect(next === null || next.kind !== 'unit' || next.weapon === null || unitWeapon({ ...plane(9), weapon: next.weapon })?.key !== 'support-plane').toBe(true)
  })

  it('wants a carrier only while most of the nation’s cities are out of reach of its own', () => {
    // The city is six hexes from its own: in reach.
    expect(carrierWanted(ground, state(strike, bomber(1)), 0, table({ airPlan: 1 }))).toBe(false)
    expect(carrierWanted(ground, state(strike, bomber(1)), 0, table({}))).toBe(true)
    const far = settle(field(), HOME, at(8, 8))
    const off = withInvasion({ ...game(bomber(1)), turn: 5, cities: [[HOME], [at(8, 8)]], towns: [town(HOME), town(at(8, 8))] }, 0, strike)
    expect(carrierWanted(far, off, 0, table({ airPlan: 1 }))).toBe(true)
  })

  it('counts its bombers as ready when half of them are based within a flight of a city of the nation', () => {
    expect(airStaged(ground, state(deploy, bomber(1)), 0, table({ airPlan: 1 }), [THEIRS])).toBe('ready')
    expect(airStaged(ground, state(deploy, bomber(1)), 0, table({}), [THEIRS])).toBe('none')
    expect(airStaged(ground, state(deploy, tank(1, HOME)), 0, table({ airPlan: 1 }), [THEIRS])).toBe('none')
    expect(airStaged(ground, state(deploy, bomber(1)), 0, table({ airPlan: 1 }), [at(8, 8)])).toBe('coming')
  })

  it('at war, strikes at once with its bombers in reach, for a table that asks for no peace first', () => {
    const waiting = state({ ...deploy, since: 5 }, bomber(1), tank(2, HOME), tank(3, HOME), tank(4, HOME), tank(5, HOME), holder(10, THEIRS))
    expect(runInvasion(ground, waiting, 0, table({ airPlan: 1, airNow: 1 })).invasions?.[0]?.phase).toBe('strike')
    expect(runInvasion(ground, waiting, 0, table({ airPlan: 1 })).invasions?.[0]?.phase).toBe('deploy')
  })
})

describe('the first rewrite of the air plan: cheaper bombers, fuel money, and moving up', () => {
  const THEIRS = at(7, 4)
  const ground = settle(field(), HOME, THEIRS)
  const state = (plan: Invasion | null, ...units: Unit[]): GameState => withInvasion({ ...game(...units), turn: 5, cities: [[HOME], [THEIRS]], towns: [town(HOME), town(THEIRS)] }, 0, plan)
  const JETS = { ...KNOWN, known: [...KNOWN.known, 'engine', 'flight', 'radio', 'electricity', 'helicopter', 'heavy-aircraft', 'jet-engine'] }

  it('builds the plain bomber where it could build the modern one, for a table that keeps to it', () => {
    const none = { ...state(strike), science: [JETS, KNOWN] }
    const built = (with_: BotTable): string | undefined => {
      const order = craftOrder(ground, none, 0, townAt(none, HOME)!, with_, craftOf(ground, none, 0), 5)
      return order?.kind === 'unit' && order.weapon !== null ? unitWeapon({ ...plane(9), weapon: order.weapon })?.key : undefined
    }
    expect(built(table({ wing: 2 }))).toBe('jet-bomber')
    expect(built(table({ wing: 2, plainBombers: 1 }))).toBe('bomber')
  })

  it('puts by the fuel of all its bombers so many times while a plan is on, and its cities leave that money alone', () => {
    const once = 2 * refuelOf(weaponByKey('bomber'))
    const on = state(strike, bomber(1), bomber(2))
    expect(airChest(on, 0, table({ airPlan: 1, airChest: 2 }))).toBe(2 * once)
    expect(fuelDue(on, 0, table({ airPlan: 1, airChest: 2 }))).toBe(2 * once)
    expect(airChest(on, 0, table({ airPlan: 1 }))).toBe(0)
    expect(airChest(on, 0, table({ airChest: 2 }))).toBe(0)
    expect(airChest(state(null, bomber(1), bomber(2)), 0, table({ airPlan: 1, airChest: 2 }))).toBe(0)
  })

  it('moves a bomber up to a city of its own that is two turns off and nearer the nation, in the peace before the strike', () => {
    // Its first city in one corner, a second city of its own in the far corner beside the other nation's.
    const FIRST = at(0, 0)
    const FRONT = at(8, 6)
    const FOE = at(8, 8)
    const wide = settle(field(), FIRST, FRONT, FOE)
    expect(gridDistance(wide.map, FIRST, FRONT)).toBeGreaterThan(8)
    const peace = withInvasion({ ...game(bomber(1, FIRST)), turn: 5, relations: PEACE, cities: [[FIRST, FRONT], [FOE]], towns: [town(FIRST), town(FRONT), town(FOE)] }, 0, { ...deploy, muster: FRONT })
    const one = moveArmy(wide, peace, 0, table({ airPlan: 1 }), []).game
    const flown = one.units.find((unit) => unit.id === 1)!
    expect(gridDistance(wide.map, flown.hex, FRONT)).toBeLessThan(gridDistance(wide.map, FIRST, FRONT))
    expect(isAloft(flown)).toBe(true)
    // The next turn it lands there.
    const rested = { ...one, units: one.units.map((unit) => (unit.id === 1 ? { ...unit, movesLeft: 8, aloft: 1 } : unit)) }
    const two = moveArmy(wide, rested, 0, table({ airPlan: 1 }), []).game
    expect(two.units.find((unit) => unit.id === 1)!.hex).toBe(FRONT)
    // Without the plan it stays where it is.
    expect(moveArmy(wide, peace, 0, table({}), []).game.units.find((unit) => unit.id === 1)!.hex).toBe(FIRST)
  })
})

describe('the second rewrite: bombers with nothing in reach on the turn of the strike', () => {
  // Its city in one corner and the other nation's, which a rifle holds, in the far corner: further than a bomber flies and attacks.
  const FIRST = at(0, 0)
  const FOE = at(8, 8)
  const ground = settle(field(), FIRST, FOE)
  const state = (): GameState =>
    withInvasion({ ...game(bomber(1, FIRST), holder(10, FOE)), turn: 5, cities: [[FIRST], [FOE]], towns: [town(FIRST), town(FOE)] }, 0, { ...strike, muster: FIRST, memo: { [FOE]: [3, 5, 1] } })

  it('stay at their base, without the number', () => {
    expect(moveArmy(ground, state(), 0, table({ airPlan: 1 }), []).game.units.find((unit) => unit.id === 1)!.hex).toBe(FIRST)
  })

  it('fly out toward the nearest held city and stay in the air, as far as they still get home from', () => {
    const flown = moveArmy(ground, state(), 0, table({ airPlan: 1, airForward: 1 }), []).game.units.find((unit) => unit.id === 1)!
    expect(isAloft(flown)).toBe(true)
    expect(gridDistance(ground.map, flown.hex, FOE)).toBeLessThan(gridDistance(ground.map, FIRST, FOE))
    expect(gridDistance(ground.map, flown.hex, FIRST)).toBeLessThanOrEqual(8)
  })

  it('keep a strike going four turns without a city taken, where a table with no bomber makes peace after the turns it names', () => {
    const stalled = (...units: Unit[]): GameState =>
      withInvasion({ ...game(...units, holder(10, FOE)), turn: 8, cities: [[FIRST], [FOE]], towns: [town(FIRST), town(FOE)] }, 0, { ...strike, muster: FIRST, since: 6, gainAt: 6 })
    const quick = table({ airPlan: 1, invadeStall: 1 })
    expect(runInvasion(ground, stalled(tank(2, FIRST)), 0, quick).invasions?.[0]?.phase).toBe('deploy')
    expect(runInvasion(ground, stalled(tank(2, FIRST), bomber(1, FIRST)), 0, quick).invasions?.[0]?.phase).toBe('strike')
  })
})

describe('the final rewrite: bombers only where there is something for them to do', () => {
  const THEIRS = at(7, 4)
  const state = (memo: Invasion['memo']): GameState => withInvasion({ ...game(), turn: 5, cities: [[HOME], [THEIRS]], towns: [town(HOME), town(THEIRS)] }, 0, { ...deploy, memo })

  it('keeps the wing its table names, without the number', () => {
    expect(invasionWing(state({}), 0, table({ wing: 5 }))).toBe(5)
  })

  it('builds none until its plan has seen the units its table names holding the cities of the nation', () => {
    expect(invasionWing(state({ [THEIRS]: [3, 5, 2] }), 0, table({ wing: 5, airFrom: 3 }))).toBe(0)
    expect(invasionWing(state({ [THEIRS]: [3, 5, 2], [at(8, 8)]: [2, 5, 1] }), 0, table({ wing: 5, airFrom: 3 }))).toBe(5)
    expect(invasionWing({ ...game(), turn: 5 }, 0, table({ wing: 5, airFrom: 3 }))).toBe(0)
  })
})
