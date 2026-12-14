import { describe, expect, it } from 'vitest'
import { Soldier } from '../src/data/soldiers.ts'
import { militarySpends, staffOf } from '../src/engine/bots/military.ts'
import { FIRST_BOTS, wholeTable } from '../src/engine/bots/table.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { groundAfter } from '../src/engine/game/game.ts'
import type { GameState } from '../src/engine/game/game.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { field, game, MIDDLE, town, unit } from './field.ts'

/**
 * Outdated units let go (the user, 14 December 2026: "A club is cannon fodder, and it takes 1 production per turn. Holding
 * a club for 100 turns is essentially the same as blowing up a building"): a table with `retire` disbands the field units in
 * its cities that carry a weapon far behind what it could make, when it has not the money to re-arm them.
 */
const HOME = MIDDLE
const ground = groundAfter(field(), { kind: 'city', hex: HOME, name: 'Home' })
const table = (military: Partial<BotTable['military']>): BotTable => wholeTable({ ...FIRST_BOTS, military: { ...FIRST_BOTS.military, ...military } })
/** A nation at peace with one city and no money (it knows the sword, the pike and the musket: see `KNOWN` in field.ts). */
const state = (...units: Unit[]): GameState => ({
  ...game(...units.map((one) => ({ ...one, home: HOME }))),
  home: [HOME, -1],
  cities: [[HOME], []],
  towns: [town(HOME, 5)],
  treasury: [0, 0],
})
const spends = (now: GameState, numbers: BotTable): GameState => militarySpends(now, 0, numbers, staffOf(ground, now, 0, numbers))
const weapons = (now: GameState): (number | null)[] => now.units.map((one) => one.weapon)

describe('a rival with outdated units in its cities and no money', () => {
  const club = unit(1, 0, HOME, Soldier.Attacker, 'club')
  // (In the field a unit is worth its Attack: of the weapons on foot this nation knows, the crossbow has the most.)
  const crossbow = unit(2, 0, HOME, Soldier.Attacker, 'crossbow')
  const guard = unit(3, 0, HOME, Soldier.Defender, 'club')

  it('keeps them all without the number', () => {
    const now = state(club, crossbow, guard)
    expect(spends(now, table({})).units).toHaveLength(3)
  })

  it('lets the field unit with the club go, and keeps the one with the crossbow and the unit that holds the city', () => {
    const now = state(club, crossbow, guard)
    expect(spends(now, table({ retire: 2 })).units.map((one) => one.id)).toEqual([2, 3])
  })

  it('keeps a unit whose weapon is not far enough behind', () => {
    // Nothing on foot is worth a hundred times a club.
    const now = state(club, crossbow, guard)
    expect(spends(now, table({ retire: 100 })).units).toHaveLength(3)
  })

  it('re-arms it, and lets nothing go, with the money for a new weapon', () => {
    const rich: GameState = { ...state(club, crossbow, guard), treasury: [10000, 0] }
    const after = spends(rich, table({ retire: 2 }))
    expect(after.units).toHaveLength(3)
    expect(weapons(after)[0]).not.toBe(club.weapon)
  })

  it('lets a unit that holds the city go only if its table says so, and never the last one there', () => {
    const second = unit(4, 0, HOME, Soldier.Defender, 'club')
    const now = state(guard, second)
    expect(spends(now, table({ retire: 2 })).units).toHaveLength(2)
    expect(spends(now, table({ retire: 2, retireAll: 1 })).units).toHaveLength(1)
  })
})
