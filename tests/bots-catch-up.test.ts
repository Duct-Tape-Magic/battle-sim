import { describe, expect, it } from 'vitest'
import { priceOfDiscovery } from '../src/data/discoveries.ts'
import { behindShare, tableNow } from '../src/engine/bots/share.ts'
import { FIRST_BOTS, wholeTable } from '../src/engine/bots/table.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { Relation } from '../src/engine/game/game.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { discoveryCost, learn, openDiscoveries } from '../src/engine/science/science.ts'
import { game } from './field.ts'

/**
 * A rival that catches up (14 December 2026; the user: "The enemies are going
 * to need to be able to progress faster in the tech tree to be competitive
 * with human players"). It reads how far behind it is from the prices in its
 * Science window, as a player does: from 15 December 2026 a discovery that
 * two other nations know costs a third.
 */
/** Three nations: the first has met the second and never the third. */
const met = (state: GameState): GameState => ({
  ...state,
  nations: [...state.nations, state.nations[1]],
  science: [...state.science, state.science[1]],
  relations: [[Relation.Unmet, Relation.Peace, Relation.Unmet], [Relation.Peace, Relation.Unmet, Relation.Unmet], [Relation.Unmet, Relation.Unmet, Relation.Unmet]],
})
/** The nations named (the second and the third, without names) know everything that is open to nation 0, or only the first `count` of them. */
function ahead(state: GameState, count = Infinity, who: readonly number[] = [1, 2]): GameState {
  let now = state
  openDiscoveries(state, 0).slice(0, count).forEach((one) => {
    for (const nation of who) {
      for (const need of one.needs) now = learn(now, nation, need)
      now = learn(now, nation, one.key)
    }
  })
  return now
}
const table = (catchUp: number): BotTable => wholeTable({ ...FIRST_BOTS, government: { ...FIRST_BOTS.government, tax: 30, catchUp, catchUpTax: 0, catchUpScience: 1.5 } })

describe('a rival that catches up', () => {
  it('is not behind one nation alone, whatever that nation knows: the price is the full one', () => {
    expect(behindShare(ahead(met(game()), Infinity, [1]), 0)).toBe(0)
    expect(behindShare(ahead(met(game()), Infinity, [2]), 0)).toBe(0)
  })

  it('is behind by the share of its open discoveries that two other nations know: they cost it less', () => {
    const state = ahead(met(game()))
    const open = openDiscoveries(state, 0)
    expect(open.length).toBeGreaterThan(1)
    expect(open.every((one) => discoveryCost(state, 0, one.key) < priceOfDiscovery(one.key))).toBe(true)
    expect(behindShare(state, 0)).toBe(100)
    expect(behindShare(ahead(met(game()), 1), 0)).toBeCloseTo(100 / open.length)
  })

  it('plays by its own table until it is that far behind, and then with no tax and science worth more', () => {
    const own = table(100)
    expect(tableNow(met(game()), 0, own)).toBe(own)
    expect(tableNow(ahead(met(game()), 1), 0, own)).toBe(own)
    const now = tableNow(ahead(met(game())), 0, own)
    expect([now.government.tax, now.government.tax6, now.cities.science]).toEqual([0, 0, 1.5])
    expect(now.military).toBe(own.military)
    // The same table every turn it is behind.
    expect(tableNow(ahead(met(game())), 0, own)).toBe(now)
  })

  it('never does with the number at 0, as in every table before it', () => {
    const own = table(0)
    expect(tableNow(ahead(met(game())), 0, own)).toBe(own)
  })
})
