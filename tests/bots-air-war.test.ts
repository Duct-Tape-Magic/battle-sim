import { describe, expect, it } from 'vitest'
import { Soldier } from '../src/data/soldiers.ts'
import { bombersOf, warAtNow } from '../src/engine/bots/government.ts'
import { FIRST_BOTS, wholeTable } from '../src/engine/bots/table.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { game, MIDDLE, unit } from './field.ts'

/**
 * A rival with bombers (11 December 2026): how strong beside another it
 * must be to make war on it.
 */
const table = (warAir: number, airWing: number): BotTable =>
  wholeTable({ ...FIRST_BOTS, government: { ...FIRST_BOTS.government, warAt: 170, warAt2: 170, warAt3: 170, warAt4: 170, warAt5: 170, warAt6: 170, warAir, airWing } })
const bomber = (id: number) => unit(id, 0, MIDDLE, Soldier.Operator, 'bomber')
const none = game(unit(1, 0, MIDDLE), unit(2, 0, MIDDLE, Soldier.Operator, 'fighter'), unit(3, 0, MIDDLE, Soldier.Operator, 'support-plane'), unit(4, 1, MIDDLE + 1, Soldier.Operator, 'bomber'))
const two = game(bomber(1), bomber(2), unit(3, 0, MIDDLE))

describe('the strength a rival asks before it makes war', () => {
  it('counts as bombers its own aircraft that attack and are no fighters', () => {
    expect(bombersOf(none, 0)).toBe(0)
    expect(bombersOf(none, 1)).toBe(1)
    expect(bombersOf(two, 0)).toBe(2)
  })

  it('is what its age asks with no bombers, and at 100 whatever it has', () => {
    expect(warAtNow(none, 0, table(50, 1))).toBe(170)
    expect(warAtNow(two, 0, table(100, 1))).toBe(170)
  })

  it('is the share its table sets once it has the wing of bombers its table waits for', () => {
    expect(warAtNow(two, 0, table(50, 1))).toBe(85)
    expect(warAtNow(two, 0, table(50, 2))).toBe(85)
    expect(warAtNow(two, 0, table(50, 3))).toBe(170)
  })
})
