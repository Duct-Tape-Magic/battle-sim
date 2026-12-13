import { describe, expect, it } from 'vitest'
import { moveArmy } from '../src/engine/bots/military.ts'
import { FIRST_BOTS, wholeTable } from '../src/engine/bots/table.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { at, field, game, settle, town, unit } from './field.ts'

/**
 * An army that sets out together (11 December 2026): how many of a rival's
 * units stop on one hex in the open, where a stack falls together.
 */
const HOME = at(1, 4)
const THEIRS = at(7, 4)
const ground = settle(field(), HOME, THEIRS)
const army = [0, 1, 2, 3, 4, 5, 6, 7].map((id) => unit(id, 0, HOME))
const state: GameState = {
  ...game(...army, unit(20, 1, THEIRS)),
  player: -1,
  home: [HOME, THEIRS],
  cities: [[HOME], [THEIRS]],
  towns: [town(HOME), town(THEIRS)],
}
const table = (stackMost: number): BotTable => wholeTable({ ...FIRST_BOTS, military: { ...FIRST_BOTS.military, guards: 0, homeGuards: 0, spread: 0, stackMost } })

/** The most of the nation's units on one hex that is no city, after its army has moved. */
function biggest(stackMost: number): { most: number; out: number } {
  const moved = moveArmy(ground, state, 0, table(stackMost), []).game
  const stacks = new Map<number, number>()
  for (const one of moved.units) if (one.owner === 0 && one.hex !== HOME) stacks.set(one.hex, (stacks.get(one.hex) ?? 0) + 1)
  return { most: Math.max(0, ...stacks.values()), out: [...stacks.values()].reduce((sum, count) => sum + count, 0) }
}

describe('a rival army setting out from one city', () => {
  it('with no limit goes all together, onto the few hexes nearer the enemy', () => {
    const { most, out } = biggest(0)
    expect(out).toBe(8)
    expect(most).toBeGreaterThan(2)
  })

  it('with a limit of 2 leaves no more than 2 on a hex, and still sets out', () => {
    const { most, out } = biggest(2)
    expect(most).toBeLessThanOrEqual(2)
    expect(out).toBeGreaterThan(0)
  })

  it('with a limit of 1 leaves each unit a hex of its own', () => {
    expect(biggest(1).most).toBe(1)
  })
})
