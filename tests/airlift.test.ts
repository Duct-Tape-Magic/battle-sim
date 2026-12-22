import { describe, expect, it } from 'vitest'
import { Soldier } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { AIRCRAFT_REFUEL, AIRCRAFT_TURNS, attacksOf, weaponByKey } from '../src/data/weapons.ts'
import { aircraftFor } from '../src/engine/ai/air.ts'
import { supportedBy } from '../src/engine/city/city.ts'
import { refuelPrice, refuelSide, restSide, unitById, unitsAt } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { loadGame, saveGame } from '../src/engine/game/save.ts'
import { sightOf } from '../src/engine/game/sight.ts'
import { board, boardBar, getOff, getOffBar, planesToBoard, unitsToPickUp } from '../src/engine/units/airlift.ts'
import { canAttack } from '../src/engine/units/battle.ts'
import { moveUnit } from '../src/engine/units/movement.ts'
import { cargoOf, isAloft, isFighter, seatsOf, withCargo } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { flightNews } from '../src/ui/battleText.ts'
import { at, field, game, KNOWN, settle, town, unit } from './field.ts'

const WEST = at(0, 4)
const NEAR = at(3, 4)
const EAST = at(8, 4)
const OUT = at(5, 4)
const support = (id: number, hex: number): Unit => unit(id, 0, hex, Soldier.Operator, 'support-plane')
const tank = (id: number, hex: number): Unit => ({ ...unit(id, 0, hex, Soldier.Operator, 'tank'), home: WEST })

/** Nation 0 holds WEST and NEAR, nation 1 EAST, and the two are at war. */
function realm(ground: Ground, ...units: Unit[]): { ground: Ground; state: GameState } {
  return {
    ground: settle(ground, WEST, EAST, NEAR),
    state: { ...game(...units), home: [WEST, EAST], cities: [[WEST, NEAR], [EAST]], towns: [town(WEST), town(EAST), town(NEAR)] },
  }
}

/** The plane with three units aboard, standing in WEST. */
function loaded(ground = field()): { ground: Ground; state: GameState } {
  const start = realm(ground, support(0, WEST), unit(1, 0, WEST), tank(2, WEST), unit(3, 0, WEST, Soldier.Defender, 'rifle'), unit(4, 0, WEST))
  let state = start.state
  for (const id of [1, 2, 3]) state = board(state, id, 0)!
  return { ground: start.ground, state }
}

describe('a support plane', () => {
  it('has no attack, sees six hexes, flies four turns, and is never refuelled', () => {
    const weapon = weaponByKey('support-plane')
    expect(weapon).toMatchObject({ attack: 0, defense: 30, movement: 8, cost: 300, sight: 6, seats: 3, discovery: 'heavy-aircraft' })
    expect(AIRCRAFT_TURNS['support-plane']).toBe(4)
    expect(attacksOf(weapon)).toBe(0)
    expect(AIRCRAFT_REFUEL['support-plane']).toBe(0)
    const plane = support(0, at(0, 0))
    expect(isFighter(plane)).toBe(false)
    expect(seatsOf(plane)).toBe(3)
    expect(refuelPrice(plane)).toBe(0)
    // At its base or in the air nothing is ever paid for it, and no turn says it was refuelled.
    const { ground, state } = realm(field(), support(0, WEST), unit(1, 1, at(1, 4)))
    expect(refuelSide(state, 0)).toMatchObject({ paid: 0, units: 0 })
    expect(moveUnit(ground, state, 0, NEAR)!.refuel).toBe(0)
    // Landing at its base, there is nothing to tell of fuel: it once said it waited for 0 money.
    const out = moveUnit(ground, state, 0, NEAR)!
    const back = moveUnit(ground, out.game, 0, WEST)!
    expect(isAloft(unitById(back.game, 0)!)).toBe(false)
    expect(flightNews(ground, back.game, unitById(out.game, 0)!, back.refuel)).toEqual([])
    expect(canAttack(ground, state, state.units[0], at(1, 4))).toBe(false)
    // Six hexes every way, where any other unit sees one.
    const alone = { ...game(plane), explored: [new Uint8Array(81), new Uint8Array(81)] }
    const sight = sightOf(field(), alone, 0)
    expect(sight.visible[at(6, 0)]).toBe(1)
    expect(sight.visible[at(7, 0)]).toBe(0)
    expect(sightOf(field(), game(unit(0, 0, at(0, 0))), 0).visible[at(2, 0)]).toBe(0)
    // The computer builds it neither as a fighter nor as a bomber.
    const knowing = { ...state, science: [{ ...KNOWN, known: [...KNOWN.known, 'flight', 'helicopter', 'heavy-aircraft'] }, KNOWN] }
    expect(aircraftFor(knowing, 0, false)!.key).toBe('bomber')
    expect(aircraftFor(knowing, 0, true)).toBeNull()
  })

  it('takes three land units aboard in a city of its nation, of any kind, and no ship or aircraft', () => {
    const start = realm(field(), support(0, WEST), unit(1, 0, WEST), tank(2, WEST), unit(3, 0, at(1, 4)), unit(4, 0, WEST, Soldier.Operator, 'bomber'), support(5, OUT))
    const { state } = start
    expect(planesToBoard(state, state.units[1]).map((one) => one.id)).toEqual([0])
    expect(boardBar(state, 1, 0)).toBe('')
    expect(boardBar(state, 2, 0)).toBe('')
    expect(boardBar(state, 3, 0)).toBe('the plane must be where the unit is')
    expect(boardBar(state, 4, 0)).toBe('a support plane carries land units only')
    expect(boardBar(state, 1, 4)).toBe('only a support plane carries units')
    expect(planesToBoard(state, state.units[3])).toEqual([])
    const one = board(state, 1, 0)!
    // Aboard, it is in the plane's list and in no other: it stands on no hex.
    expect(unitById(one, 1)).toBeNull()
    expect(cargoOf(unitById(one, 0)!).map((carried) => carried.id)).toEqual([1])
    expect(unitsAt(one, WEST).map((here) => here.id)).toEqual([0, 2, 4])
    expect(withCargo(one.units).map((each) => each.id)).toEqual([0, 1, 2, 3, 4, 5])
    // Three and no more.
    const full = loaded().state
    expect(cargoOf(unitById(full, 0)!).map((carried) => carried.id)).toEqual([1, 2, 3])
    expect(boardBar(full, 4, 0)).toBe('the plane is full')
    expect(board(full, 4, 0)).toBeNull()
    expect(planesToBoard(full, unitById(full, 4)!)).toEqual([])
    // The city that built a unit pays for it aboard as on the ground.
    expect(supportedBy(full, WEST, 0).map((each) => each.id)).toEqual([2])
    // A saved game keeps them.
    expect(cargoOf(loadGame(JSON.parse(JSON.stringify(saveGame(full, 'free-4', 'small'))))!.units[0]).map((carried) => carried.id)).toEqual([1, 2, 3])
  })

  it('carries them where it flies and sets them down on open land under it, to move no more that turn', () => {
    const { ground, state } = loaded()
    const flown = moveUnit(ground, state, 0, OUT)!.game
    const plane = unitById(flown, 0)!
    expect(isAloft(plane)).toBe(true)
    expect(cargoOf(plane)).toHaveLength(3)
    expect(unitsAt(flown, OUT)).toEqual([])
    expect(getOffBar(ground, flown, 0, 2)).toBe('')
    const down = getOff(ground, flown, 0, 2)!
    expect(unitById(down, 2)).toMatchObject({ hex: OUT, movesLeft: 0, fortified: false })
    expect(cargoOf(unitById(down, 0)!).map((carried) => carried.id)).toEqual([1, 3])
    expect(getOff(ground, down, 0, 2)).toBeNull()
    // Its Movement comes back with the next turn, like any unit's.
    expect(unitById(restSide(down, 0), 2)!.movesLeft).toBeGreaterThan(0)
    // Not where a unit of another nation stands, which may walk under a plane in the air.
    const under = { ...flown, units: [...flown.units, unit(9, 1, OUT)] }
    expect(getOffBar(ground, under, 0, 1)).toBe('units of another nation stand there')
    // Not over water, and not onto land it cannot cross: a tank on a mountain.
    const sea = loaded(field((map) => { map.terrain[OUT] = Terrain.Ocean }))
    expect(getOffBar(sea.ground, moveUnit(sea.ground, sea.state, 0, OUT)!.game, 0, 1)).toBe('not over water')
    const peak = loaded(field((map) => { map.terrain[OUT] = Terrain.Mountain }))
    const over = moveUnit(peak.ground, peak.state, 0, OUT)!.game
    expect(getOffBar(peak.ground, over, 0, 2)).toBe('it cannot stand on this land')
    expect(getOffBar(peak.ground, over, 0, 1)).toBe('')
  })

  it('picks a unit up out of the field, from the air over it, and carries it on (decision 204)', () => {
    // A tank and a rifle unit stand in the open; the plane flies out from its city and stops over them.
    const { ground, state } = realm(field(), support(0, WEST), tank(1, OUT), unit(2, 0, OUT), unit(3, 1, at(7, 4)), unit(4, 0, OUT, Soldier.Operator, 'bomber'))
    // While the plane is in its city it is not where they are.
    expect(planesToBoard(state, unitById(state, 1)!)).toEqual([])
    expect(unitsToPickUp(state, unitById(state, 0)!)).toEqual([])
    const over = moveUnit(ground, state, 0, OUT)!.game
    expect(isAloft(unitById(over, 0)!)).toBe(true)
    expect(planesToBoard(over, unitById(over, 1)!).map((one) => one.id)).toEqual([0])
    // The land units under it, and nothing else: not an aircraft, and not a unit of another nation.
    expect(unitsToPickUp(over, unitById(over, 0)!).map((one) => one.id)).toEqual([1, 2])
    expect(boardBar(over, 1, 0)).toBe('')
    expect(boardBar(over, 4, 0)).toBe('a support plane carries land units only')
    const up = board(over, 1, 0)!
    expect(unitById(up, 1)).toBeNull()
    expect(cargoOf(unitById(up, 0)!).map((carried) => carried.id)).toEqual([1])
    expect(unitsAt(up, OUT).map((here) => here.id)).toEqual([2, 4])
    // It flies on with the Movement it has left, and the tank lands with it in a city of its nation.
    const home = moveUnit(ground, up, 0, NEAR)!.game
    expect(unitById(home, 1)).toMatchObject({ hex: NEAR, movesLeft: 0 })
    // A unit just set down can be taken up again; a full plane picks up nothing.
    expect(unitsToPickUp(loaded().state, unitById(loaded().state, 0)!)).toEqual([])
  })

  it('sets all of them down when it lands in a city of its nation, and loses them when it is lost', () => {
    const { ground, state } = loaded()
    const landed = moveUnit(ground, state, 0, NEAR)!.game
    expect(cargoOf(unitById(landed, 0)!)).toEqual([])
    expect(unitsAt(landed, NEAR).map((here) => here.id).sort()).toEqual([0, 1, 2, 3])
    expect(unitById(landed, 1)).toMatchObject({ hex: NEAR, movesLeft: 0 })
    // Four turns in the air: at the end of the fourth it is lost, and all aboard with it.
    let out = moveUnit(ground, state, 0, OUT)!.game
    for (let turn = 0; turn < 3; turn++) out = restSide(out, 0)
    expect(unitById(out, 0)).toMatchObject({ aloft: 3 })
    const lost = restSide(out, 0)
    expect(unitById(lost, 0)).toBeNull()
    expect(withCargo(lost.units).map((each) => each.id)).toEqual([4])
  })
})
