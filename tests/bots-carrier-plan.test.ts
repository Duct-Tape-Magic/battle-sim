import { describe, expect, it } from 'vitest'
import { Soldier } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { weaponByKey } from '../src/data/weapons.ts'
import type { TurnStep } from '../src/engine/ai/skirmishAi.ts'
import { buyPrice } from '../src/engine/city/build.ts'
import { carrierFirst, isCarrierOrder } from '../src/engine/bots/fleet.ts'
import { airChest, invasionOf, openCities, runInvasion, withInvasion } from '../src/engine/bots/invasion.ts'
import type { Invasion } from '../src/engine/bots/invasion.ts'
import { moveArmy } from '../src/engine/bots/military.ts'
import { FIRST_BOTS, wholeTable } from '../src/engine/bots/table.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { Relation, relationOf, townAt } from '../src/engine/game/game.ts'
import type { BuildOrder, GameState, Ground, Town } from '../src/engine/game/game.ts'
import { gridDistance } from '../src/engine/hex/grid.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { colonySite } from '../src/engine/bots/colonies.ts'
import { at, field, game, KNOWN, settle, settlers, SIZE, town, unit } from './field.ts'

/**
 * The carriers, the bombing and the support planes of a rival that invades, as the user set them out on 13 December 2026: a
 * carrier started at once where it is built quickest and bought when there is an attack to make; the ground waiting, aboard its
 * ships or in its own cities, until most of the nation's cities stand open; units set down from a plane each on a hex of its
 * own, off the railroads, and only by a nation with no riflemen.
 */
const table = (military: Partial<BotTable['military']>): BotTable => wholeTable({ ...FIRST_BOTS, military: { ...FIRST_BOTS.military, invade: 1, invadeUnits: 5, guards: 0, guardsNear: 0, homeGuards: 0, ...military } })
const HOME = at(1, 4)
const bomber = (id: number, hex = HOME): Unit => unit(id, 0, hex, Soldier.Operator, 'bomber')
const plane = (id: number, hex = HOME): Unit => unit(id, 0, hex, Soldier.Operator, 'support-plane')
const tank = (id: number, hex: number): Unit => unit(id, 0, hex, Soldier.Operator, 'tank')
const holder = (id: number, hex: number, weapon = 'spear'): Unit => ({ ...unit(id, 1, hex, Soldier.Defender, weapon), fortified: true, dugIn: true })
const strike: Invasion = { target: 1, phase: 'strike', muster: HOME, bySea: false, need: 1, since: 5, gainAt: 5, cities: 1 }
const deploy: Invasion = { ...strike, phase: 'deploy' }
const PEACE = [
  [Relation.Peace, Relation.Peace],
  [Relation.Peace, Relation.Peace],
]
const fights = (steps: readonly TurnStep[], ids: readonly number[]): number => steps.filter((step) => step.kind === 'fight' && ids.includes(step.report.attacker.id)).length

describe('the first carrier', () => {
  // Two ports on the west shore of a strait and a city inland; the nation knows how to make a carrier.
  const strait = (): Ground =>
    field((map) => {
      for (let row = 0; row < 9; row++) for (let col = 3; col < 7; col++) map.terrain[at(col, row)] = Terrain.Coast
    })
  const NORTH = at(2, 1)
  const SOUTH = at(2, 7)
  const INLAND = at(0, 4)
  const THEIRS = at(7, 4)
  const ground = settle(strait(), NORTH, SOUTH, INLAND, THEIRS)
  const NAVAL = { ...KNOWN, known: [...KNOWN.known, 'naval-aviation'] }
  const towns = (build: BuildOrder | null = null): Town[] => [{ ...town(NORTH), port: true }, { ...town(SOUTH), port: true, build }, town(INLAND), { ...town(THEIRS), port: true }]
  const state = (science: typeof KNOWN = NAVAL, build: BuildOrder | null = null, ...units: Unit[]): GameState => ({
    ...game(...units),
    turn: 5,
    science: [science, KNOWN],
    cities: [[NORTH, SOUTH, INLAND], [THEIRS]],
    towns: towns(build),
    treasury: [0, 0],
  })
  const made = (one: Town): number => (one.hex === SOUTH ? 30 : one.hex === INLAND ? 50 : 10)
  const mine = (now: GameState): Town[] => now.towns.filter((one) => one.hex !== THEIRS)
  const carrier: BuildOrder = { kind: 'unit', soldier: Soldier.Operator, weapon: weaponByKey('aircraft-carrier').id }

  it('is started in the port that makes most, not in a city inland that makes more', () => {
    const now = state()
    const first = carrierFirst(ground, now, 0, table({ carrierFirst: 1 }), mine(now), made)
    expect(first?.hex).toBe(SOUTH)
    expect(isCarrierOrder(first?.order)).toBe(true)
  })

  it('is not started without the number, before the nation can make one, with one afloat, or with one in work', () => {
    const now = state()
    expect(carrierFirst(ground, now, 0, table({}), mine(now), made)).toBeNull()
    const early = state(KNOWN)
    expect(carrierFirst(ground, early, 0, table({ carrierFirst: 1 }), mine(early), made)).toBeNull()
    const afloat = state(NAVAL, null, unit(9, 0, at(3, 7), Soldier.Operator, 'aircraft-carrier'))
    expect(carrierFirst(ground, afloat, 0, table({ carrierFirst: 1 }), mine(afloat), made)).toBeNull()
    const inWork = state(NAVAL, carrier)
    expect(carrierFirst(ground, inWork, 0, table({ carrierFirst: 1 }), mine(inWork), made)).toBeNull()
  })

  it('has its price put by while a plan is on, so that it is bought', () => {
    const inWork = withInvasion(state(NAVAL, carrier), 0, { ...deploy, muster: SOUTH, bySea: true })
    const price = buyPrice(inWork, 0, townAt(inWork, SOUTH)!)
    expect(price).toBeGreaterThan(0)
    expect(airChest(inWork, 0, table({ airPlan: 1, carrierFirst: 1 }))).toBe(price)
    expect(airChest(inWork, 0, table({ airPlan: 1 }))).toBe(0)
    // With no plan on there is no attack to make: nothing is put by.
    expect(airChest(state(NAVAL, carrier), 0, table({ airPlan: 1, carrierFirst: 1 }))).toBe(0)
  })
})

describe('the ground waits until most of the cities stand open', () => {
  // Its city in the west with a bomber, and six hexes east the one city of the other nation, which it last saw a spear hold.
  const THEIRS = at(7, 4)
  const ground = settle(field(), HOME, THEIRS)
  const state = (plan: Invasion, relations: typeof PEACE | null, ...units: Unit[]): GameState => {
    const base = { ...game(...units), turn: 6, cities: [[HOME], [THEIRS]], towns: [town(HOME), town(THEIRS)] }
    return withInvasion(relations ? { ...base, relations } : base, 0, plan)
  }
  const held: Invasion = { ...deploy, memo: { [THEIRS]: [2, 5, 1] } }
  const open: Invasion = { ...deploy, memo: { [THEIRS]: [1, 5, 0] } }
  const waits = table({ airPlan: 1, invadeOpen: 70 })

  it('counts the cities it has seen nobody in, of all the nation has', () => {
    expect(openCities(ground, state(held, PEACE), 0)).toEqual({ open: 0, seen: 1, all: 1 })
    expect(openCities(ground, state(open, PEACE), 0)).toEqual({ open: 1, seen: 1, all: 1 })
    expect(openCities(ground, state(deploy, PEACE), 0)).toEqual({ open: 0, seen: 0, all: 1 })
  })

  it('decides on the bombing when its force stands by the city ready to strike and sees it held', () => {
    const after = runInvasion(ground, state(held, PEACE, bomber(1), tank(2, at(6, 4)), holder(10, THEIRS)), 0, waits)
    expect(invasionOf(after, 0)?.phase).toBe('deploy')
    expect(invasionOf(after, 0)?.siege).toBe(true)
    expect(invasionOf(after, 0)?.hold).toBe(true)
    expect(relationOf(after, 0, 1)).toBe(Relation.Peace)
    // Without the number it strikes, as it always did.
    expect(invasionOf(runInvasion(ground, state(held, PEACE, bomber(1), tank(2, at(6, 4)), holder(10, THEIRS)), 0, table({ airPlan: 1 })), 0)?.phase).toBe('strike')
  })

  it('begins the bombing out of the peace once its bombers are based in reach and no unit of the force is in the open', () => {
    const after = runInvasion(ground, state({ ...held, siege: true, hold: true }, PEACE, bomber(1), tank(2, HOME)), 0, waits)
    expect(invasionOf(after, 0)?.phase).toBe('bomb')
    expect(relationOf(after, 0, 1)).toBe(Relation.War)
  })

  it('keeps the peace while a unit of the force still stands in the open near the city, and holds the force back', () => {
    const after = runInvasion(ground, state({ ...held, siege: true, hold: true }, PEACE, bomber(1), tank(2, at(5, 4))), 0, waits)
    expect(invasionOf(after, 0)?.phase).toBe('deploy')
    expect(invasionOf(after, 0)?.hold).toBe(true)
    expect(relationOf(after, 0, 1)).toBe(Relation.Peace)
  })

  it('at war with the nation and the city held, bombs at once', () => {
    expect(invasionOf(runInvasion(ground, state(held, null, bomber(1), tank(2, HOME)), 0, waits), 0)?.phase).toBe('bomb')
  })

  it('does not know before it has seen into the cities: by land the force walks up in the peace, as it always did', () => {
    const after = runInvasion(ground, state(deploy, PEACE, bomber(1), tank(2, HOME)), 0, waits)
    expect(invasionOf(after, 0)?.phase).toBe('deploy')
    expect(invasionOf(after, 0)?.hold ?? false).toBe(false)
    expect(relationOf(after, 0, 1)).toBe(Relation.Peace)
  })

  it('holds nothing back with no bomber, or with the cities open, or without the number', () => {
    expect(invasionOf(runInvasion(ground, state(held, PEACE, tank(2, HOME)), 0, waits), 0)?.hold ?? false).toBe(false)
    expect(invasionOf(runInvasion(ground, state(open, PEACE, bomber(1), tank(2, HOME)), 0, waits), 0)?.hold ?? false).toBe(false)
    expect(invasionOf(runInvasion(ground, state(held, PEACE, bomber(1), tank(2, HOME)), 0, table({ airPlan: 1 })), 0)?.hold ?? false).toBe(false)
  })

  it('goes on bombing while the city is held, and sends the ground in when it stands open', () => {
    const bombingOn: Invasion = { ...held, phase: 'bomb' }
    expect(invasionOf(runInvasion(ground, state(bombingOn, null, bomber(1), tank(2, HOME)), 0, waits), 0)?.phase).toBe('bomb')
    const cleared: Invasion = { ...open, phase: 'bomb' }
    expect(invasionOf(runInvasion(ground, state(cleared, null, bomber(1), tank(2, HOME)), 0, waits), 0)?.phase).toBe('strike')
  })

  it('in the bombing its bombers attack and its tank keeps to its own city', () => {
    const now = state({ ...held, phase: 'bomb' }, null, bomber(1), tank(2, HOME), holder(10, THEIRS))
    const steps: TurnStep[] = []
    const after = moveArmy(ground, now, 0, waits, steps).game
    expect(fights(steps, [1])).toBeGreaterThanOrEqual(1)
    expect(after.units.find((one) => one.id === 2)!.hex).toBe(HOME)
  })

  it('in a deployment that holds, a tank that had walked up goes back to the city it set out from', () => {
    const now = state({ ...held, hold: true }, PEACE, bomber(1), tank(2, at(5, 4)), holder(10, THEIRS))
    const after = moveArmy(ground, now, 0, waits, []).game
    const back = after.units.find((one) => one.id === 2)!
    expect(gridDistance(ground.map, back.hex, HOME)).toBeLessThan(gridDistance(ground.map, at(5, 4), HOME))
    // Without the hold it stands beside the city.
    const walks = moveArmy(ground, state(held, PEACE, bomber(1), tank(2, at(5, 4)), holder(10, THEIRS)), 0, table({ airPlan: 1 }), []).game
    expect(gridDistance(ground.map, walks.units.find((one) => one.id === 2)!.hex, THEIRS)).toBe(1)
  })
})

describe('units set down from a support plane', () => {
  // A peace, the plan deploying: three cities of the other nation in the east that nobody holds, all known, and three tanks of
  // the force in its own city with two support planes (the first watches, the second carries).
  const A = at(7, 1)
  const B = at(7, 4)
  const C = at(7, 7)
  const ground = settle(field(), HOME, A, B, C)
  const memo = { [A]: [1, 5, 0], [B]: [1, 5, 0], [C]: [1, 5, 0] } as const
  const state = (plan: Invasion, ...more: Unit[]): GameState =>
    withInvasion({ ...game(plane(1), plane(2), ...more), turn: 5, relations: PEACE, cities: [[HOME], [A, B, C]], towns: [town(HOME), town(A), town(B), town(C)] }, 0, plan)
  const lifts = table({ airPlan: 1, airlift: 1 })
  /** Play turns until nobody is aboard a plane, three at most. */
  const flown = (on: Ground, start: GameState): GameState => {
    let now = start
    for (let turn = 0; turn < 3; turn++) {
      now = moveArmy(on, now, 0, lifts, []).game
      now = { ...now, turn: now.turn + 1, units: now.units.map((one) => (one.owner === 0 ? { ...one, movesLeft: one.id <= 2 ? 8 : 4 } : one)) }
    }
    return now
  }

  it('stand each on a hex of its own, each beside another city', () => {
    const after = flown(ground, state({ ...deploy, cities: 3, memo }, tank(3, HOME), tank(4, HOME), tank(5, HOME)))
    const down = after.units.filter((one) => one.id >= 3 && one.id <= 5 && one.hex !== HOME)
    expect(down.length).toBeGreaterThanOrEqual(2)
    expect(new Set(down.map((one) => one.hex)).size).toBe(down.length)
    const by = down.map((one) => [A, B, C].find((city) => gridDistance(ground.map, one.hex, city) === 1))
    expect(by.every((city) => city !== undefined)).toBe(true)
    expect(new Set(by).size).toBe(down.length)
  })

  it('are never set down on a railroad', () => {
    const rails = Uint8Array.from(ground.development.rails)
    // Every hex beside the middle city has a railroad but one.
    const beside = [0, 1, 2, 3, 4, 5].map((d) => ground.neighbors[B * 6 + d]).filter((hex) => hex >= 0)
    const free = beside[0]
    for (const hex of beside.slice(1)) rails[hex] = 1
    const railed: Ground = { ...ground, development: { ...ground.development, rails } }
    const after = moveArmy(railed, state({ ...deploy, cities: 3, memo: { [B]: [1, 5, 0], [A]: [2, 5, 1], [C]: [2, 5, 1] } }, tank(3, HOME)), 0, lifts, []).game
    const down = after.units.find((one) => one.id === 3)
    expect(down === undefined || down.hex === HOME || down.hex === free).toBe(true)
  })

  it('are not set down by a nation it has seen riflemen or armored cars of', () => {
    const after = flown(ground, state({ ...deploy, cities: 3, memo, armed: true }, tank(3, HOME)))
    expect(after.units.find((one) => one.id === 2)!.cargo ?? []).toEqual([])
    const walked = after.units.find((one) => one.id === 3)!
    expect([A, B, C].every((city) => gridDistance(ground.map, walked.hex, city) >= 1)).toBe(true)
    // It was never aboard: it walked from its city.
    expect(moveArmy(ground, state({ ...deploy, cities: 3, memo, armed: true }, tank(3, HOME)), 0, lifts, []).game.units.find((one) => one.id === 3)).toBeDefined()
  })
})

describe('Settlers by support plane', () => {
  // A small island in the west, the city and three hexes of mountain, and a shore in the east with water between: Settlers with
  // no place at home, a place over the sea, and a support plane in the city.
  const islands = (): Ground => {
    const plain = field()
    const ring = new Set<number>([HOME])
    for (let d = 0; d < 3; d++) ring.add(plain.neighbors[HOME * 6 + d])
    return field((map) => {
      for (const hex of ring) if (hex !== HOME) map.terrain[hex] = Terrain.Mountain
      for (let hex = 0; hex < SIZE * SIZE; hex++) if (!ring.has(hex) && hex % SIZE < 6) map.terrain[hex] = Terrain.Coast
    })
  }
  const colonizes = (military: Partial<BotTable['military']>): BotTable => {
    const whole = table(military)
    return { ...whole, cities: { ...whole.cities, siteWorth: 0, colonies: 1, colonyReach: 20 } }
  }
  const ground = settle(islands(), HOME)
  const state = (): GameState => ({
    ...game(plane(1), settlers(2, 0, HOME)),
    player: -1,
    home: [HOME, -1],
    cities: [[HOME], []],
    towns: [{ ...town(HOME, 2), port: true }],
    treasury: [0, 0],
  })

  it('are flown to the place over the sea and set down on it', () => {
    const flies = colonizes({ airColony: 1 })
    const site = colonySite(ground, state(), 0, flies)
    expect(site).toBeGreaterThanOrEqual(0)
    const after = moveArmy(ground, state(), 0, flies, []).game
    expect(after.units.find((one) => one.id === 2)?.hex).toBe(site)
    expect(after.units.find((one) => one.id === 1)!.cargo ?? []).toEqual([])
  })

  it('stay at the port for a ship, for a table that does not fly them', () => {
    const after = moveArmy(ground, state(), 0, colonizes({}), []).game
    expect(after.units.find((one) => one.id === 2)?.hex).toBe(HOME)
  })
})

describe('where a carrier lies', () => {
  // A strait: its port in the west, and on the east shore two cities of the other nation, the southern one a stronghold of six
  // units as it last saw it, the northern held by one. A carrier with a bomber aboard off its port.
  const strait = (): Ground =>
    field((map) => {
      for (let row = 0; row < 9; row++) for (let col = 3; col < 7; col++) map.terrain[at(col, row)] = Terrain.Coast
    })
  const PORT = at(2, 4)
  const NORTH = at(7, 1)
  const SOUTH = at(7, 7)
  const DECK = at(3, 4)
  const ground = settle(strait(), PORT, NORTH, SOUTH)
  const state = (): GameState =>
    withInvasion(
      {
        ...game(unit(1, 0, DECK, Soldier.Operator, 'aircraft-carrier'), bomber(2, DECK)),
        turn: 6,
        relations: PEACE,
        cities: [[PORT], [NORTH, SOUTH]],
        towns: [{ ...town(PORT), port: true }, { ...town(NORTH), port: true }, { ...town(SOUTH), port: true }],
        treasury: [0, 0],
      },
      0,
      { ...deploy, muster: PORT, bySea: true, cities: 2, memo: { [NORTH]: [2, 5, 1], [SOUTH]: [-1, 5, 6] } },
    )

  it('is by the city it remembers most units in, for a table with the carrier plan', () => {
    let now = state()
    for (let turn = 0; turn < 2; turn++) {
      now = moveArmy(ground, now, 0, table({ airPlan: 1, carrierPlan: 1 }), []).game
      now = { ...now, units: now.units.map((one) => (one.id === 1 ? { ...one, movesLeft: 7 } : one)) }
    }
    const carrier = now.units.find((one) => one.id === 1)!
    expect(gridDistance(ground.map, carrier.hex, SOUTH)).toBeLessThanOrEqual(1)
    // Its bomber went with it.
    expect(now.units.find((one) => one.id === 2)!.hex).toBe(carrier.hex)
  })
})
