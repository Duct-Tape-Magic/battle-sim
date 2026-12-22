import { describe, expect, it } from 'vitest'
import { Soldier } from '../src/data/soldiers.ts'
import { AIRCRAFT_TURNS, attacksOf, refuelOf, weaponByKey } from '../src/data/weapons.ts'
import { seedFromString } from '../src/engine/core/rng.ts'
import { refillPrice, restSide, runsOut, turnsFromLoss, unitById } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { sightOf } from '../src/engine/game/sight.ts'
import { board, boardBar } from '../src/engine/units/airlift.ts'
import { getsHome } from '../src/engine/units/air.ts'
import { attackHex, canAttack, oddsAgainst } from '../src/engine/units/battle.ts'
import type { Battle } from '../src/engine/units/battle.ts'
import { moveUnit, reachOf } from '../src/engine/units/movement.ts'
import { fliesAway, hovers, isAircraft, isFighter, seatsOf, strikesAir } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { at, field, game, settle, town, unit } from './field.ts'

/**
 * The attack helicopter (the user, 14 December 2026): "Let's replace fighter
 * and modern fighter. With one vehicle called attack helicopter. Attack
 * helicopter gets four moves per turn. Attacks with a damage of 30. Can pick
 * up one other unit. Has a sight of 3. And never has to land. It costs 400.
 * As with the other aircraft, it does not die if it loses an attack. It only
 * has to return to cities to refill its weapons. It carries 7 shots. Each
 * attack costs 60." And of aircraft: "it attacks aircraft for 30, and does
 * not die if it looses. attacking aircraft works like attacking ground for it".
 * And of its cost, later that day: "up the cost of the attack helicopter to 600 production."
 */

const WEST = at(0, 4)
const EAST = at(8, 4)
const OUT = at(4, 4)
const NEXT = at(5, 4)

const heli = (id: number, owner: number, hex: number): Unit => ({ ...unit(id, owner, hex, Soldier.Operator, 'attack-helicopter'), aloft: 0 })

function world(...units: Unit[]): { ground: Ground; state: GameState } {
  return {
    ground: settle(field(), WEST, EAST),
    state: { ...game(...units), home: [WEST, EAST], cities: [[WEST], [EAST]], towns: [town(WEST), town(EAST)] },
  }
}

/** The same fight with other luck, until it goes the way the test needs. */
function fight(ground: Ground, state: GameState, unitId: number, hex: number, won: boolean): Battle {
  for (let k = 0; k < 500; k++) {
    const battle = attackHex(ground, { ...state, rng: seedFromString(`luck ${k}`) }, unitId, hex)
    if (!battle) throw new Error('the attack was refused')
    if (battle.report.won === won) return battle
  }
  throw new Error('the fight never went that way')
}

describe('the attack helicopter', () => {
  it('has the numbers the user gave it, pulled down with the late weapons, and comes with The helicopter', () => {
    const weapon = weaponByKey('attack-helicopter')
    // (Attack 30 and Defense 30 until 21 December 2026.)
    expect(weapon).toMatchObject({ name: 'Attack helicopter', attack: 24, defense: 24, movement: 4, cost: 600, sight: 3, seats: 1, discovery: 'helicopter' })
    expect(attacksOf(weapon)).toBe(7)
    // 60 an attack: 420 for all seven, and a share of that for fewer.
    expect(refuelOf(weapon)).toBe(420)
    expect(refillPrice({ ...heli(0, 0, WEST), fired: 1 }, 1)).toBe(60)
    expect(refillPrice({ ...heli(0, 0, WEST), fired: 7 }, 7)).toBe(420)
    const one = heli(0, 0, OUT)
    expect(isAircraft(one)).toBe(true)
    expect(hovers(one)).toBe(true)
    expect(isFighter(one)).toBe(false)
    expect(seatsOf(one)).toBe(1)
  })

  it('never has to land: no count of turns runs against it in the air', () => {
    expect(AIRCRAFT_TURNS['attack-helicopter']).toBe(Infinity)
    const { ground, state } = world(heli(0, 0, OUT))
    let now = state
    for (let turn = 0; turn < 40; turn++) {
      expect(runsOut(now, unitById(now, 0)!)).toBe(false)
      now = restSide(now, 0)
    }
    expect(unitById(now, 0)).toMatchObject({ hex: OUT, movesLeft: 4 })
    expect(turnsFromLoss(unitById(now, 0)!)).toBeNull()
    // It may fly anywhere, however far from a base, and four hexes a turn.
    expect(getsHome(ground, now, unitById(now, 0)!, at(8, 0), 0)).toBe(true)
    expect(moveUnit(ground, now, 0, at(4, 0))?.game.units[0]).toMatchObject({ hex: at(4, 0), movesLeft: 0 })
    expect(reachOf(ground, now, unitById(now, 0)!).left[at(4, 8)]).toBe(0)
    expect(reachOf(ground, now, unitById(now, 0)!).left[at(0, 0)]).toBe(-1)
  })

  it('sees three hexes every way', () => {
    const sight = sightOf(field(), game(heli(0, 0, at(0, 0))), 0)
    expect(sight.visible[at(3, 0)]).toBe(1)
    expect(sight.visible[at(4, 0)]).toBe(0)
  })

  it('carries one land unit', () => {
    const { state } = world({ ...heli(0, 0, OUT) }, unit(1, 0, OUT), unit(2, 0, OUT))
    expect(boardBar(state, 1, 0)).toBe('')
    const one = board(state, 1, 0)!
    expect(unitById(one, 0)!.cargo?.map((aboard) => aboard.id)).toEqual([1])
    expect(boardBar(one, 2, 0)).toBe('the plane is full')
  })

  it('is unharmed when it loses to a ground unit, and destroys what it beats', () => {
    const { ground, state } = world(heli(0, 0, OUT), unit(1, 1, NEXT, Soldier.Defender, 'rifle'))
    expect(oddsAgainst(ground, state, state.units[0], NEXT)?.attack).toBe(24)
    const lost = fight(ground, state, 0, NEXT, false)
    expect(lost.report.destroyed).toEqual([])
    expect(lost.game.units.map((one) => one.id)).toEqual([0, 1])
    expect(unitById(lost.game, 0)).toMatchObject({ hex: OUT, movesLeft: 3, fired: 1 })
    const won = fight(ground, state, 0, NEXT, true)
    expect(won.report.destroyed.map((one) => one.id)).toEqual([1])
  })

  it('attacks an aircraft in the air as it attacks anything else: at 24, and unharmed if it loses', () => {
    const bomber = { ...unit(1, 1, NEXT, Soldier.Operator, 'bomber'), aloft: 0 }
    const { ground, state } = world(heli(0, 0, OUT), bomber)
    expect(strikesAir(state.units[0])).toBe(true)
    expect(canAttack(ground, state, state.units[0], NEXT)).toBe(true)
    // No doubling against aircraft, as a fighter had.
    const odds = oddsAgainst(ground, state, state.units[0], NEXT)
    expect(odds?.attack).toBe(24)
    expect(odds?.attackBonuses).toEqual([])
    expect(fliesAway(state.units[0], bomber)).toBe(true)
    const lost = fight(ground, state, 0, NEXT, false)
    expect(lost.report.destroyed).toEqual([])
    expect(lost.game.units.map((one) => one.id)).toEqual([0, 1])
    const won = fight(ground, state, 0, NEXT, true)
    expect(won.report.destroyed.map((one) => one.id)).toEqual([1])
    // A bomber cannot attack it in the air: only an anti-aircraft gun, an Air defense or another attack helicopter can.
    expect(canAttack(ground, state, bomber, OUT)).toBe(false)
    const two = world(heli(0, 0, OUT), heli(1, 1, NEXT))
    expect(canAttack(two.ground, two.state, two.state.units[1], OUT)).toBe(true)
    expect(fight(two.ground, two.state, 1, OUT, true).report.destroyed.map((one) => one.id)).toEqual([0])
  })

  it('is shot down by an anti-aircraft gun: one it attacks and loses to, or one that attacks it in the air and wins', () => {
    const gun = unit(1, 1, NEXT, Soldier.Defender, 'anti-aircraft-gun')
    const { ground, state } = world(heli(0, 0, OUT), gun)
    expect(fliesAway(state.units[0], gun)).toBe(false)
    expect(fight(ground, state, 0, NEXT, false).report.destroyed.map((one) => one.id)).toEqual([0])
    expect(canAttack(ground, state, gun, OUT)).toBe(true)
    expect(fight(ground, state, 1, OUT, true).report.destroyed.map((one) => one.id)).toEqual([0])
  })
})
