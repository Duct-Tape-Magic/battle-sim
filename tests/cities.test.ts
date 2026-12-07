import { describe, expect, it } from 'vitest'
import { Soldier } from '../src/data/soldiers.ts'
import { holderOf, ownsCity, takeCity, unitById, winnerOf } from '../src/engine/game/game.ts'
import type { GameState } from '../src/engine/game/game.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { canCapture, destinations, moveUnit, reachOf } from '../src/engine/units/movement.ts'
import { at, field, game, MIDDLE, settle, toward, unit } from './field.ts'

const MINE = at(1, 4)
const THEIRS = at(7, 4)
const FREE = at(4, 2)

/** A game in which each side holds one city and a third is free. */
function war(...units: Unit[]): GameState {
  return { ...game(...units), home: [MINE, THEIRS], cities: [[MINE], [THEIRS]] }
}

describe('who holds a city', () => {
  it('is the nation with it in its list, or nobody', () => {
    const state = war()
    expect(holderOf(state, MINE)).toBe(0)
    expect(holderOf(state, THEIRS)).toBe(1)
    expect(holderOf(state, FREE)).toBe(-1)
    expect(ownsCity(state, 0, MINE)).toBe(true)
    expect(ownsCity(state, 1, MINE)).toBe(false)
    expect(ownsCity(state, 0, FREE)).toBe(false)
    expect(ownsCity(state, 0, -1)).toBe(false)
  })

  it('changes when a city is taken, and the state it came from does not', () => {
    const state = war(unit(0, 0, MIDDLE), unit(1, 1, at(8, 8)))
    const next = takeCity(state, 0, FREE)
    expect(next.cities).toEqual([[MINE, FREE], [THEIRS]])
    expect(state.cities).toEqual([[MINE], [THEIRS]])
    // Taking what it already holds changes nothing.
    expect(takeCity(next, 0, FREE)).toBe(next)
    // From one nation to the other.
    const lost = takeCity(next, 1, FREE)
    expect(lost.cities).toEqual([[MINE], [THEIRS, FREE]])
    expect(lost.units).toHaveLength(2)
  })

  it('finishes a nation that loses its last city: its units disband', () => {
    const state = war(unit(0, 0, MIDDLE), unit(1, 1, at(8, 8)), unit(2, 1, at(8, 7)))
    expect(winnerOf(state)).toBeNull()
    const next = takeCity(state, 0, THEIRS)
    expect(next.cities).toEqual([[MINE, THEIRS], []])
    expect(next.units.map((one) => one.id)).toEqual([0])
    expect(winnerOf(next)).toBe(0)
    // With another city left, it fights on.
    const two = takeCity(takeCity(state, 1, FREE), 0, THEIRS)
    expect(two.units).toHaveLength(3)
    expect(winnerOf(two)).toBeNull()
  })
})

describe('walking into a city', () => {
  const ground = settle(field(), MINE, THEIRS, FREE)

  it('takes a free city', () => {
    const state = war(unit(0, 0, toward(ground, FREE, 3)), unit(1, 1, at(8, 8)))
    const move = moveUnit(ground, state, 0, FREE)!
    expect(move.captured).toEqual([FREE])
    expect(move.game.cities[0]).toEqual([MINE, FREE])
    expect(unitById(move.game, 0)!.hex).toBe(FREE)
  })

  it('takes an empty city of the other side, and wins the game if it was the last', () => {
    const state = war(unit(0, 0, toward(ground, THEIRS, 3)), unit(1, 1, at(8, 8)))
    const move = moveUnit(ground, state, 0, THEIRS)!
    expect(move.captured).toEqual([THEIRS])
    expect(move.game.cities).toEqual([[MINE, THEIRS], []])
    expect(winnerOf(move.game)).toBe(0)
  })

  it('is barred while a unit of the other side stands in it', () => {
    const state = war(unit(0, 0, toward(ground, THEIRS, 3)), unit(1, 1, THEIRS))
    expect(moveUnit(ground, state, 0, THEIRS)).toBeNull()
    expect(state.cities[1]).toEqual([THEIRS])
  })

  it('takes a city passed through on the way', () => {
    const cavalry = unit(0, 0, toward(ground, FREE, 3), Soldier.Attacker, 'sabre-and-pistol')
    const state = war(cavalry, unit(1, 1, at(8, 8)))
    const beyond = toward(ground, FREE, 0)
    const move = moveUnit(ground, state, 0, beyond)!
    expect(move.path).toEqual([cavalry.hex, FREE, beyond])
    expect(move.captured).toEqual([FREE])
    expect(move.game.cities[0]).toEqual([MINE, FREE])
  })

  it('takes nothing when the city is its own, and takes an empty city even with Settlers', () => {
    const state = war(unit(0, 0, toward(ground, MINE, 0)), unit(1, 1, at(8, 8)))
    const home = moveUnit(ground, state, 0, MINE)!
    expect(home.captured).toEqual([])
    expect(home.game.cities).toEqual(state.cities)

    const settlers: Unit = { ...unit(0, 0, toward(ground, FREE, 3)), soldier: Soldier.Settlers, weapon: null }
    // Any land unit takes a city nobody is in: Settlers, Caravans and Envoys have no Attack, and take it all the same.
    expect(canCapture(settlers)).toBe(true)
    expect(canCapture({ ...settlers, soldier: Soldier.Caravan })).toBe(true)
    expect(canCapture({ ...settlers, soldier: Soldier.Envoy })).toBe(true)
    expect(canCapture(unit(0, 0, MIDDLE))).toBe(true)
    const walk = moveUnit(ground, war(settlers, unit(1, 1, at(8, 8))), 0, FREE)!
    expect(walk.captured).toEqual([FREE])
    expect(walk.game.cities[0]).toEqual([MINE, FREE])
    expect(walk.game.cities[1]).not.toContain(FREE)
  })

  it('starts a vehicle’s count again in a city it has just taken', () => {
    const car = { ...unit(0, 0, toward(ground, FREE, 3), Soldier.Operator, 'armored-car'), away: 7 }
    const move = moveUnit(ground, war(car, unit(1, 1, at(8, 8))), 0, FREE)!
    expect(unitById(move.game, 0)!.away).toBe(0)
  })
})

describe('zones of control and a city of your own', () => {
  it('do not keep a unit out of its own city', () => {
    const ground = settle(field(), MIDDLE)
    const west = toward(ground, MIDDLE, 3)
    // An enemy stands where both the unit's hex and the city are beside it.
    const enemy = unit(1, 1, toward(ground, MIDDLE, 2))
    // With one point of Movement left, the straight step is the only way in.
    const mine = { ...unit(0, 0, west), movesLeft: 1 }
    expect(ground.neighbors.slice(west * 6, west * 6 + 6)).toContain(enemy.hex)
    const open = { ...game(mine, enemy), cities: [[], []] }
    expect(destinations(reachOf(ground, open, mine))).not.toContain(MIDDLE)
    const held = { ...game(mine, enemy), cities: [[MIDDLE], []] }
    expect(destinations(reachOf(ground, held, mine))).toContain(MIDDLE)
    expect(moveUnit(ground, held, 0, MIDDLE)!.path).toEqual([west, MIDDLE])
  })
})
