import { describe, expect, it } from 'vitest'
import { cutOffBySea, runScience } from '../src/engine/bots/government.ts'
import { isAlone, seaScoutsOf, shareNow } from '../src/engine/bots/share.ts'
import { FIRST_BOTS } from '../src/engine/bots/table.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { Relation } from '../src/engine/game/game.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { scienceOf } from '../src/engine/science/science.ts'
import { at, field, game, settle, town, unit } from './field.ts'

/**
 * A nation alone (13 December 2026): one that has met none of the nations
 * still in play keeps no field army, sends more ships to look for the
 * others, and makes for a ship that can carry an invasion over the sea.
 * Each part is a number of its table; a table without them plays as before.
 */
const HOME = at(2, 4)
const THEIRS = at(6, 4)
const asks: BotTable = {
  ...FIRST_BOTS,
  government: { ...FIRST_BOTS.government, share: 30, share2: 30, share3: 30, share4: 30, share5: 30, share6: 30, aloneFrom: 60, shareAlone: 0, aloneSea: 25, seaFrom: 150 },
  military: { ...FIRST_BOTS.military, seaScouts: 1, aloneScouts: 3 },
}
const world = (relation: number, turn: number): GameState => ({
  ...game(unit(1, 0, HOME), unit(2, 1, THEIRS)),
  turn,
  cities: [[HOME], [THEIRS]],
  towns: [town(HOME), town(THEIRS)],
  relations: [
    [relation, relation],
    [relation, relation],
  ],
})

describe('a nation alone', () => {
  it('is one that has met nobody still in play, from the turn its table names', () => {
    expect(isAlone(world(Relation.Unmet, 60), 0, asks)).toBe(true)
    expect(isAlone(world(Relation.Unmet, 59), 0, asks)).toBe(false)
    expect(isAlone(world(Relation.Peace, 200), 0, asks)).toBe(false)
    expect(isAlone(world(Relation.War, 200), 0, asks)).toBe(false)
  })

  it('is never asked of a table without the number', () => {
    expect(isAlone(world(Relation.Unmet, 300), 0, FIRST_BOTS)).toBe(false)
  })

  it('does not count a nation that is gone', () => {
    const met = world(Relation.War, 200)
    const gone: GameState = { ...met, units: met.units.filter((one) => one.owner === 0), cities: [[HOME], []], towns: [town(HOME)] }
    expect(isAlone(gone, 0, asks)).toBe(true)
  })

  it('gives its military the share its table has for that, and its usual share once it has met someone', () => {
    expect(shareNow(world(Relation.Unmet, 100), 0, asks)).toBe(0)
    expect(shareNow(world(Relation.Unmet, 30), 0, asks)).toBe(30)
    expect(shareNow(world(Relation.Peace, 100), 0, asks)).toBe(30)
    expect(shareNow(world(Relation.Unmet, 100), 0, FIRST_BOTS)).toBe(shareNow(world(Relation.Peace, 100), 0, FIRST_BOTS))
  })

  it('has more of its ships explore', () => {
    expect(seaScoutsOf(world(Relation.Unmet, 100), 0, asks)).toBe(3)
    expect(seaScoutsOf(world(Relation.Peace, 100), 0, asks)).toBe(1)
    expect(seaScoutsOf(world(Relation.Unmet, 100), 0, FIRST_BOTS)).toBe(Math.round(FIRST_BOTS.military.seaScouts ?? 1))
  })
})

describe('a nation cut off by the sea', () => {
  const ground = settle(field(), HOME, THEIRS)

  it('is one that knows of no city of another it can march to, from the turn its table names', () => {
    // Both cities stand on the one land, and both nations know all of it.
    expect(cutOffBySea(ground, world(Relation.Peace, 200), 0, asks)).toBe(false)
    // With the other nation gone there is nobody to march to.
    const met = world(Relation.Peace, 200)
    const gone: GameState = { ...met, units: met.units.filter((one) => one.owner === 0), cities: [[HOME], []], towns: [town(HOME)] }
    expect(cutOffBySea(ground, gone, 0, asks)).toBe(true)
    expect(cutOffBySea(ground, { ...gone, turn: 149 }, 0, asks)).toBe(false)
    expect(cutOffBySea(ground, gone, 0, FIRST_BOTS)).toBe(false)
  })

  it('makes for a ship that carries, which a nation with somebody to march to does not', () => {
    // A table that otherwise learns only for the land: the first thing it makes for is farming.
    const farmer: BotTable = { ...asks, government: { ...asks.government, learnAttack: 0, learnDefense: 0, learnRule: 0, learnLand: 1, learnWorks: 0, learnSea: 0 } }
    const knowing = (...known: string[]): GameState => ({ ...world(Relation.Unmet, 200), science: [{ known, researching: null, beakers: 0 }, { known, researching: null, beakers: 0 }] })
    const next = (state: GameState, nation: number, cutOff: boolean): string | null => scienceOf(runScience(state, nation, farmer, true, cutOff), nation).researching
    expect(next(knowing(), 0, false)).toBe('farming')
    // Cut off: oars first, where the galley is.
    expect(next(knowing(), 1, true)).toBe('oars')
    // A galley keeps to the coast and carries 2: with oars it goes on to the sail, by mathematics or what that rests on.
    const onward = next(knowing('oars'), 0, true)
    expect(onward).not.toBeNull()
    expect(onward).not.toBe('farming')
    // With a ship that crosses deep water and carries 3 the sea is worth nothing more to it.
    expect(next(knowing('oars', 'mathematics', 'sails'), 1, true)).toBe(next(knowing('oars', 'mathematics', 'sails'), 0, false))
  })
})
