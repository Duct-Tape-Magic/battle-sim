import { describe, expect, it } from 'vitest'
import { Improvement } from '../src/data/improvements.ts'
import { Soldier } from '../src/data/soldiers.ts'
import { VEHICLE_ATTACKS, VEHICLE_REFILL } from '../src/data/weapons.ts'
import { startSide } from '../src/engine/city/turn.ts'
import { seedFromString } from '../src/engine/core/rng.ts'
import { endTurn, refillPrice, refuelPrice, refuelSide, restSide, runsOut, strandedOf, turnsFromLoss, unitById } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { joinRoutes, landAfter, wreckableAt, wreckAt } from '../src/engine/map/development.ts'
import { attackHex, canAttack, oddsAgainst, oddsBetween } from '../src/engine/units/battle.ts'
import type { Battle } from '../src/engine/units/battle.ts'
import { moveUnit, stepCost } from '../src/engine/units/movement.ts'
import { attacksLeft, countsAttacks } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { battleText } from '../src/ui/battleText.ts'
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

describe('a vehicle’s attacks', () => {
  const HOME = at(1, 4)
  const tank = (hex: number, fired = 0, weapon = 'tank'): Unit => ({ ...unit(0, 0, hex, Soldier.Operator, weapon), fired })
  const from = (...units: Unit[]): GameState => ({ ...game(...units), home: [HOME, -1], cities: [[HOME], []], treasury: [1000, 0] })
  /** The tank attacks a fresh enemy on the east hex with all its Movement, with luck until it wins. */
  function attack(ground: Ground, state: GameState): Battle {
    const fresh = { ...state, units: [...state.units.filter((one) => one.owner === 0).map((one) => ({ ...one, movesLeft: 4 })), unit(9, 1, EAST)] }
    for (let k = 0; k < 500; k++) {
      const battle = attackHex(ground, { ...fresh, rng: seedFromString(`luck ${k}`) }, 0, EAST)
      if (!battle) throw new Error('the attack was refused')
      if (battle.report.won) return battle
    }
    throw new Error('the tank never won')
  }

  it('are counted for the engine-driven vehicles alone: 3, 4 and 5, refilled for 90, 60 and 250 money', () => {
    expect(VEHICLE_ATTACKS).toEqual({ 'armored-car': 3, tank: 4, 'modern-tank': 5 })
    // By the attack: 30, 15 and 50 (the user, 14 December 2026).
    expect(VEHICLE_REFILL).toEqual({ 'armored-car': 90, tank: 60, 'modern-tank': 250 })
    expect(['armored-car', 'tank', 'modern-tank'].map((key) => attacksLeft(tank(MIDDLE, 0, key)))).toEqual([3, 4, 5])
    expect(['armored-car', 'tank', 'modern-tank'].map((key) => refuelPrice(tank(MIDDLE, 0, key)))).toEqual([90, 60, 250])
    expect(countsAttacks(tank(MIDDLE))).toBe(true)
    // Nothing else on land counts them: soldiers, guns and the chariot attack as often as they like.
    expect(countsAttacks(unit(0, 0, MIDDLE))).toBe(false)
    expect(countsAttacks(unit(0, 0, MIDDLE, Soldier.Attacker, 'cannon'))).toBe(false)
    expect(countsAttacks(unit(0, 0, MIDDLE, Soldier.Operator, 'chariot'))).toBe(false)
    expect(refuelPrice(unit(0, 0, MIDDLE))).toBe(0)
  })

  it('run out in the field, where it still moves and defends and is never lost; home, it is refilled for money', () => {
    const ground = field()
    let state = from(tank(MIDDLE))
    for (let made = 1; made <= 4; made++) {
      const battle = attack(ground, state)
      // In the field nothing is paid.
      expect(battle.report.refuel).toBe(0)
      expect(attacksLeft(unitById(battle.game, 0)!)).toBe(4 - made)
      state = battle.game
    }
    expect(state.treasury).toEqual([1000, 0])
    expect(battleText(attack(ground, from(tank(MIDDLE, 3))).report, 0, 'field').outcome).toContain(
      'It has no attacks left: it is refilled in a city or at a watchtower of yours, or aboard an aircraft carrier, for 60 money.',
    )
    // With none left it attacks nothing, whatever stands beside it.
    const beside = { ...state, units: [...state.units.map((one) => ({ ...one, movesLeft: 4 })), unit(9, 1, EAST)] }
    expect(canAttack(ground, beside, unitById(beside, 0)!, EAST)).toBe(false)
    expect(attackHex(ground, beside, 0, EAST)).toBeNull()
    // It is attacked like any unit, and defends.
    expect(oddsAgainst(ground, beside, unitById(beside, 9)!, MIDDLE)?.defender.id).toBe(0)
    // No count of turns runs against it: thirty turns in the field and it is still there, and still empty.
    let waiting = state
    for (let turn = 0; turn < 30; turn++) {
      expect(runsOut(waiting, unitById(waiting, 0)!)).toBe(false)
      waiting = restSide(waiting, 0)
    }
    expect(strandedOf(waiting, 0)).toEqual([])
    expect(attacksLeft(unitById(waiting, 0)!)).toBe(0)
    expect(turnsFromLoss(unitById(waiting, 0)!)).toBeNull()
    // The start of a turn refills nothing in the field.
    expect(refuelSide(waiting, 0)).toMatchObject({ paid: 0, units: 0 })
    // It moves as ever, and coming into a city of its nation it is refilled, and its nation pays.
    const near = { ...waiting, units: waiting.units.map((one) => ({ ...one, hex: at(2, 4) })) }
    const home = moveUnit(ground, near, 0, HOME)!
    expect(home.refuel).toBe(60)
    expect(home.game.treasury).toEqual([940, 0])
    expect(attacksLeft(unitById(home.game, 0)!)).toBe(4)
  })

  it('are given back in a city of its own nation, each for its share of the price, when the money is there', () => {
    const ground = field()
    // All of them together cost the whole price: 15 an attack for a tank, 30 for an armored car, 50 for a modern tank.
    expect([1, 2, 3, 4].map((attacks) => refillPrice(tank(HOME), attacks))).toEqual([15, 30, 45, 60])
    expect([1, 2, 3].map((attacks) => refillPrice(tank(HOME, 0, 'armored-car'), attacks))).toEqual([30, 60, 90])
    expect([1, 5].map((attacks) => refillPrice(tank(HOME, 0, 'modern-tank'), attacks))).toEqual([50, 250])
    // One attack left: the three it has made are given back on the way in, for three quarters of the price.
    const some = moveUnit(ground, from(tank(at(2, 4), 3)), 0, HOME)!
    expect(some.refuel).toBe(45)
    expect(attacksLeft(unitById(some.game, 0)!)).toBe(4)
    expect(refuelSide(some.game, 0)).toMatchObject({ paid: 0, units: 0 })
    // Too little money for one attack: it waits in the city until the start of the first turn there is enough.
    const poor = { ...from(tank(at(2, 4), 4)), treasury: [14, 0] }
    const waits = moveUnit(ground, poor, 0, HOME)!
    expect(waits.refuel).toBe(0)
    expect(refuelSide(waits.game, 0)).toMatchObject({ paid: 0, units: 0 })
    // Money for two of the four: it gets the two.
    const half = refuelSide({ ...waits.game, treasury: [35, 0] }, 0)
    expect(half).toMatchObject({ paid: 30, units: 1, vehicles: 1 })
    expect(attacksLeft(unitById(half.game, 0)!)).toBe(2)
    const paid = refuelSide({ ...waits.game, treasury: [60, 0] }, 0)
    expect(paid).toMatchObject({ paid: 60, units: 1, vehicles: 1 })
    expect(paid.game.treasury).toEqual([0, 0])
    expect(attacksLeft(unitById(paid.game, 0)!)).toBe(4)
    // The turn itself does it, and says so.
    const turn = startSide(ground, { ...waits.game, treasury: [5000, 0] }, 0)
    expect(turn.events).toContainEqual({ kind: 'refuelled', units: 1, vehicles: 1, paid: 60 })
    // Another nation's city is no base.
    const theirs: GameState = { ...game(tank(HOME, 4)), home: [-1, HOME], cities: [[], [HOME]], treasury: [1000, 0] }
    expect(refuelSide(theirs, 0)).toMatchObject({ paid: 0, units: 0 })
    // One that makes its last attack from its own city is refilled there and then.
    const based = attack(ground, from(tank(MIDDLE, 3)))
    expect(based.report.refuel).toBe(0)
    const inCity: GameState = { ...from(tank(MIDDLE, 3)), home: [MIDDLE, -1], cities: [[MIDDLE], []] }
    const fromCity = attack(ground, inCity)
    expect(fromCity.report.refuel).toBe(60)
    expect(attacksLeft(unitById(fromCity.game, 0)!)).toBe(4)
    expect(battleText(fromCity.report, 0, 'field').outcome).toContain('It was refilled for 60 money.')
  })
})
