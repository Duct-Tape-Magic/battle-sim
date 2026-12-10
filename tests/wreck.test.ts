import { describe, expect, it } from 'vitest'
import { Improvement } from '../src/data/improvements.ts'
import { Soldier } from '../src/data/soldiers.ts'
import { endTurn, restSide, runsOut, strandedOf, turnsFromLoss, unitById } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { joinRoutes, landAfter, wreckableAt, wreckAt } from '../src/engine/map/development.ts'
import { oddsBetween } from '../src/engine/units/battle.ts'
import { moveUnit, stepCost } from '../src/engine/units/movement.ts'
import { homeLimit } from '../src/engine/units/unit.ts'
import { wreck, wreckTarget } from '../src/engine/units/wreck.ts'
import { at, field, game, MIDDLE, toward, unit } from './field.ts'

const EAST = at(5, 4)
const WEST = at(3, 4)

/** A road along the middle row from the west hex to the east hex. */
function withRoad(ground: Ground, ...hexes: number[]): void {
  const { roads, rails, cityAt } = ground.development
  // A road hex is one with a link, so start each with a link to the next and let them join up.
  for (let k = 0; k < hexes.length - 1; k++) {
    roads[hexes[k]] |= 1 << 0
    roads[hexes[k + 1]] |= 1 << 3
  }
  joinRoutes(ground.neighbors, cityAt, roads, rails)
}

/** The ground of a game after its Wreck orders. */
function after(ground: Ground, state: GameState): Ground {
  return { ...ground, development: landAfter(ground.map, ground.development, ground.neighbors, state.changes) }
}

describe('what can be wrecked', () => {
  it('is nothing on bare land', () => {
    const ground = field()
    expect(wreckableAt(ground.development, MIDDLE)).toBeNull()
    expect(wreckAt(ground.development, ground.neighbors, MIDDLE)).toBe(ground.development)
  })

  it('goes one thing at a time: the improvement, then the railroad, then the road', () => {
    const ground = field()
    withRoad(ground, WEST, MIDDLE, EAST)
    const { development, neighbors } = ground
    development.rails[MIDDLE] |= 1 << 0
    development.rails[EAST] |= 1 << 3
    development.improvements[MIDDLE] = Improvement.Farmland

    expect(wreckableAt(development, MIDDLE)).toBe('improvement')
    const first = wreckAt(development, neighbors, MIDDLE)
    expect(first.improvements[MIDDLE]).toBe(Improvement.None)
    expect(first.roads[MIDDLE]).toBe(development.roads[MIDDLE])
    expect(first.rails[MIDDLE]).toBe(development.rails[MIDDLE])

    expect(wreckableAt(first, MIDDLE)).toBe('railroad')
    const second = wreckAt(first, neighbors, MIDDLE)
    expect(second.rails[MIDDLE]).toBe(0)
    expect(second.rails[EAST]).toBe(0)
    // The railroad leaves its road.
    expect(second.roads[MIDDLE]).toBe(development.roads[MIDDLE])

    expect(wreckableAt(second, MIDDLE)).toBe('road')
    const third = wreckAt(second, neighbors, MIDDLE)
    expect(third.roads[MIDDLE]).toBe(0)
    expect(wreckableAt(third, MIDDLE)).toBeNull()
    // The snapshot it started from is untouched.
    expect(development.improvements[MIDDLE]).toBe(Improvement.Farmland)
    expect(development.roads[MIDDLE]).not.toBe(0)
  })

  it('wrecks a fort like any improvement', () => {
    const ground = field()
    ground.development.improvements[MIDDLE] = Improvement.Fort
    expect(wreckAt(ground.development, ground.neighbors, MIDDLE).improvements[MIDDLE]).toBe(Improvement.None)
  })

  it('leaves a city alone', () => {
    const ground = field()
    ground.development.cityAt[MIDDLE] = 0
    withRoad(ground, WEST, MIDDLE, EAST)
    expect(wreckableAt(ground.development, MIDDLE)).toBeNull()
  })

  it('cuts every link of the wrecked road, on both sides', () => {
    const ground = field()
    const farWest = at(2, 4)
    const farEast = at(6, 4)
    withRoad(ground, farWest, WEST, MIDDLE, EAST, farEast)
    const wrecked = wreckAt(ground.development, ground.neighbors, MIDDLE)
    expect(wrecked.roads[MIDDLE]).toBe(0)
    // The neighbors keep their other links and lose the one to the wrecked hex.
    expect(wrecked.roads[WEST]).toBe(1 << 3)
    expect(wrecked.roads[EAST]).toBe(1 << 0)
    expect(wrecked.roads[farWest]).toBe(1 << 0)
    // Every link still has its other end.
    for (let hex = 0; hex < wrecked.roads.length; hex++) {
      for (let d = 0; d < 6; d++) {
        if ((wrecked.roads[hex] & (1 << d)) === 0) continue
        expect(wrecked.roads[toward(ground, hex, d)] & (1 << ((d + 3) % 6))).not.toBe(0)
      }
    }
  })

  it('takes the road from a stretch cut off on every side', () => {
    const ground = field()
    withRoad(ground, WEST, MIDDLE, EAST)
    const wrecked = wreckAt(ground.development, ground.neighbors, MIDDLE)
    expect(wrecked.roads[WEST]).toBe(0)
    expect(wrecked.roads[EAST]).toBe(0)
  })
})

describe('a Wreck order', () => {
  it('wrecks one thing and uses up the Movement of the unit', () => {
    const ground = field()
    withRoad(ground, WEST, MIDDLE, EAST)
    ground.development.improvements[MIDDLE] = Improvement.Farmland
    const cavalry = unit(0, 0, MIDDLE, Soldier.Attacker, 'sabre-and-pistol')
    const start = game(cavalry)
    expect(wreckTarget(ground, cavalry)).toBe('improvement')

    const next = wreck(ground, start, 0)
    expect(next).not.toBeNull()
    expect(next!.changes).toEqual([{ kind: 'wreck', hex: MIDDLE }])
    expect(unitById(next!, 0)!.movesLeft).toBe(0)
    expect(after(ground, next!).development.improvements[MIDDLE]).toBe(Improvement.None)
    // Nothing more this turn.
    expect(wreck(after(ground, next!), next!, 0)).toBeNull()
    // Next turn, the road.
    const rested = endTurn(next!)
    const again = wreck(after(ground, rested), rested, 0)
    expect(again!.changes).toEqual([
      { kind: 'wreck', hex: MIDDLE },
      { kind: 'wreck', hex: MIDDLE },
    ])
    expect(after(ground, again!).development.roads[MIDDLE]).toBe(0)
    expect(start.changes).toEqual([])
  })

  it('cannot be given on bare land or with no Movement left', () => {
    const ground = field()
    expect(wreck(ground, game(unit(0, 0, MIDDLE)), 0)).toBeNull()
    withRoad(ground, MIDDLE, EAST)
    expect(wreck(ground, game({ ...unit(0, 0, MIDDLE), movesLeft: 0 }), 0)).toBeNull()
    expect(wreck(ground, game(unit(0, 0, MIDDLE)), 7)).toBeNull()
  })

  it('ends digging in', () => {
    const ground = field()
    withRoad(ground, MIDDLE, EAST)
    const next = wreck(ground, game({ ...unit(0, 0, MIDDLE), dugIn: true }), 0)
    expect(unitById(next!, 0)!.dugIn).toBe(false)
    // It spent its Movement, so it is not dug in after the turn either.
    expect(unitById(endTurn(next!), 0)!.dugIn).toBe(false)
  })

  it('takes a road on a river like any other road: the river counts for nothing in marching or in defense', () => {
    const attacker = unit(0, 0, MIDDLE)
    const defender = unit(1, 1, EAST)
    // The same road twice: once along a river that runs through both hexes, once on dry land.
    const river = field((map) => {
      map.rivers[MIDDLE] |= 1 << 0
      map.rivers[EAST] |= 1 << 3
    })
    const dry = field()
    for (const ground of [river, dry]) {
      withRoad(ground, MIDDLE, EAST)
      // Along the road a step costs a third of a point. The defender has the musket's own Defense of 13, and nothing more.
      expect(stepCost(ground, 'foot', MIDDLE, EAST, 0)).toBeCloseTo(1 / 3)
      expect(oddsBetween(ground, attacker, defender)).toMatchObject({ defense: 13, bonuses: [] })

      const next = wreck(ground, game(attacker, defender), 0)!
      expect(next.changes).toEqual([{ kind: 'wreck', hex: MIDDLE }])
      const wrecked = after(ground, next)
      // The road is gone, and the stretch beyond with it: it led nowhere else.
      expect(wrecked.development.roads[MIDDLE]).toBe(0)
      expect(wrecked.development.roads[EAST]).toBe(0)
      // With no road the step costs what grassland costs, 1, river or no river.
      expect(stepCost(wrecked, 'foot', MIDDLE, EAST, 0)).toBe(1)
      expect(stepCost(wrecked, 'foot', EAST, MIDDLE, 3)).toBe(1)
      // And the defender is no better off: there is no bridge to lose.
      const odds = oddsBetween(wrecked, attacker, defender)
      expect(odds).toMatchObject({ defense: 13, bonuses: [] })
      // An Attacker's musket, 5 + 50%, against 13.
      expect(odds.chance).toBeCloseTo(7.5 / 20.5)
    }
  })
})

describe('a vehicle away from home', () => {
  const HOME = at(1, 4)
  const car = (hex: number, away = 0) => ({ ...unit(0, 0, hex, Soldier.Operator, 'armored-car'), away })
  const from = (...units: ReturnType<typeof car>[]): GameState => ({ ...game(...units), home: [HOME, -1], cities: [[HOME], []] })

  it('is the only kind of unit with a limit', () => {
    expect(homeLimit(unit(0, 0, MIDDLE))).toBeNull()
    expect(homeLimit(unit(0, 0, MIDDLE, Soldier.Attacker, 'cannon'))).toBeNull()
    expect(homeLimit(car(MIDDLE))).toBe(12)
    expect(homeLimit(unit(0, 0, MIDDLE, Soldier.Operator, 'tank'))).toBe(10)
    expect(turnsFromLoss(unit(0, 0, MIDDLE))).toBeNull()
  })

  it('counts a turn for every turn it ends away, and none in its own city', () => {
    let state = from(car(MIDDLE))
    state = restSide(state, 0)
    expect(unitById(state, 0)!.away).toBe(1)
    state = restSide(state, 0)
    expect(unitById(state, 0)!.away).toBe(2)
    expect(turnsFromLoss(unitById(state, 0)!)).toBe(10)
    // The other side's turn ending does not count against it.
    expect(unitById(restSide(state, 1), 0)!.away).toBe(2)

    const home = restSide(from(car(HOME, 5)), 0)
    expect(unitById(home, 0)!.away).toBe(0)
  })

  it('is destroyed at the end of the turn its limit runs out', () => {
    let state = from(car(MIDDLE))
    for (let turn = 1; turn < 12; turn++) {
      expect(runsOut(state, unitById(state, 0)!)).toBe(false)
      state = restSide(state, 0)
      expect(unitById(state, 0)!.away).toBe(turn)
    }
    expect(turnsFromLoss(unitById(state, 0)!)).toBe(1)
    expect(runsOut(state, unitById(state, 0)!)).toBe(true)
    expect(strandedOf(state, 0).map((one) => one.id)).toEqual([0])
    expect(strandedOf(state, 1)).toEqual([])
    state = restSide(state, 0)
    expect(state.units).toHaveLength(0)
  })

  it('is saved by standing in its own city on the last turn', () => {
    const state = from(car(HOME, 11))
    expect(runsOut(state, unitById(state, 0)!)).toBe(false)
    expect(unitById(restSide(state, 0), 0)!.away).toBe(0)
  })

  it('starts its count again on entering its own city, even on the way through', () => {
    const ground = field()
    // From one side of the city to the other: the straight way runs through it.
    const start = from(car(at(0, 4), 9))
    const move = moveUnit(ground, start, 0, at(2, 4))
    expect(move!.path).toContain(HOME)
    expect(unitById(move!.game, 0)!.away).toBe(0)

    const elsewhere = moveUnit(ground, from(car(MIDDLE, 9)), 0, EAST)
    expect(unitById(elsewhere!.game, 0)!.away).toBe(9)
  })

  it('is not held to another nation’s city', () => {
    const state: GameState = { ...game(car(HOME, 11)), home: [-1, HOME], cities: [[], [HOME]] }
    expect(runsOut(state, unitById(state, 0)!)).toBe(true)
  })

  it('never counts for a unit that needs no supply', () => {
    let state = from()
    state = { ...state, units: [unit(3, 0, MIDDLE)] }
    for (let turn = 0; turn < 30; turn++) state = restSide(state, 0)
    expect(unitById(state, 3)!.away).toBe(0)
  })
})
