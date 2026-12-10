import { describe, expect, it } from 'vitest'
import { POWER_PER_CITIZEN } from '../src/data/economy.ts'
import { Soldier } from '../src/data/soldiers.ts'
import { endPlayerTurn } from '../src/engine/ai/skirmishAi.ts'
import { unitCost } from '../src/engine/city/build.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { powerHeld, powerLines, recordPower } from '../src/engine/game/power.ts'
import { at, field, game, MIDDLE, town, unit } from './field.ts'

/** A nation with a city of one, a city of two and Rangers with clubs; the other nation has one unit and no city. */
function two(): GameState {
  return {
    ...game(unit(0, 0, MIDDLE, Soldier.Ranger, 'club'), unit(1, 1, at(0, 0))),
    home: [MIDDLE, -1],
    cities: [[MIDDLE, at(8, 8)], []],
    towns: [town(MIDDLE, 1), town(at(8, 8), 2)],
  }
}

describe('the power a nation holds', () => {
  it('is 60 for each citizen and the cost of each unit', () => {
    const state = two()
    expect(POWER_PER_CITIZEN).toBe(60)
    expect(unitCost(Soldier.Ranger, state.units[0]!.weapon)).toBe(65)
    // A city of one, a city of two and Rangers with clubs: 180 and 65.
    expect(powerHeld(state, 0)).toBe(245)
    // No city: only what its unit cost.
    expect(powerHeld(state, 1)).toBe(unitCost(Soldier.Attacker, state.units[1]!.weapon))
  })

  it('does not count a city nobody holds', () => {
    const state = { ...two(), cities: [[MIDDLE], []] }
    expect(powerHeld(state, 0)).toBe(60 + 65)
  })
})

describe('the record of power', () => {
  it('begins with the first turn written down and grows by one figure a turn', () => {
    const first = recordPower(two(), 7)
    expect(first.powerFrom).toBe(7)
    expect(first.power).toEqual([[245], [powerHeld(first, 1)]])
    const second = recordPower({ ...first, units: first.units.filter((one) => one.owner !== 0) }, 8)
    expect(second.powerFrom).toBe(7)
    expect(second.power?.[0]).toEqual([245, 180])
    expect(powerLines(second)).toEqual({
      from: 7,
      lines: [
        { nation: 0, values: [245, 180] },
        { nation: 1, values: [powerHeld(first, 1), powerHeld(first, 1)] },
      ],
    })
  })

  it('is empty before a turn has ended', () => {
    expect(powerLines(two())).toEqual({ from: 0, lines: [] })
  })

  it('is written once each time the player ends the turn', () => {
    const ground = field()
    const one = endPlayerTurn(ground, { ...two(), towns: [town(MIDDLE, 1), town(at(8, 8), 2), town(at(1, 8))] }).game
    expect(one.powerFrom).toBe(0)
    expect(one.power?.map((line) => line.length)).toEqual([1, 1])
    const next = endPlayerTurn(ground, one).game
    expect(next.powerFrom).toBe(0)
    expect(next.power?.map((line) => line.length)).toEqual([2, 2])
    expect(next.power?.[0]?.[1]).toBe(powerHeld(next, 0))
  })
})
