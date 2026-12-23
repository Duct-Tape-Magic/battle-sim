import { describe, expect, it } from 'vitest'
import { Soldier } from '../src/data/soldiers.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { loadGame, saveGame } from '../src/engine/game/save.ts'
import { bombCity } from '../src/engine/units/air.ts'
import { attackHex } from '../src/engine/units/battle.ts'
import { luckOf, withFight } from '../src/engine/units/luck.ts'
import type { Fights } from '../src/engine/units/luck.ts'
import { chanceText, luckWord } from '../src/ui/BattleResults.tsx'
import { at, field, game, MIDDLE, settle, town, unit } from './field.ts'

const EAST = at(5, 4)
const luck = (won: number, ...odds: [number, number][]) => {
  const found = luckOf({ won, odds })
  if (!found) throw new Error('no fights')
  return found
}

describe('luck', () => {
  it('is the chance of winning at least as many of the same fights', () => {
    expect(luckOf(undefined)).toBeNull()
    // Two even fights: both won 1 in 4, at least one 3 in 4, none or more always.
    expect(luck(2, [500, 2]).atLeast).toBeCloseTo(0.25, 12)
    expect(luck(1, [500, 2])).toMatchObject({ fought: 2, won: 1, expected: 1, atLeast: 0.75, atMost: 0.75 })
    expect(luck(0, [500, 2]).atLeast).toBeCloseTo(1, 12)
    // Fights at different odds: 9 in 10 and 2 in 10. One or more: 1 − 0.1 × 0.8.
    expect(luck(1, [900, 1], [200, 1]).atLeast).toBeCloseTo(0.92, 12)
    expect(luck(2, [900, 1], [200, 1]).atLeast).toBeCloseTo(0.18, 12)
  })

  it('agrees with fighting them all again many times', () => {
    const fights: Fights = { won: 21, odds: [[750, 14], [333, 12], [91, 9]] }
    let seed = 12345
    const roll = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647
    let asGood = 0
    const times = 40_000
    for (let k = 0; k < times; k++) {
      let won = 0
      for (const [chance, count] of fights.odds) for (let n = 0; n < count; n++) if (roll() * 1000 < chance) won++
      if (won >= fights.won) asGood++
    }
    expect(Math.abs(asGood / times - (luckOf(fights)?.atLeast ?? 0))).toBeLessThan(0.005)
  })

  it('stays exact over thousands of fights', () => {
    const { atLeast, atMost } = luck(1500, [500, 3000])
    expect(atLeast).toBeCloseTo(atMost, 9)
    expect(atLeast).toBeGreaterThan(0.5)
    expect(atLeast).toBeLessThan(0.51)
  })

  it('takes the odds of the fight as the player had them, attacking and defending', () => {
    const start = game(unit(0, 0, MIDDLE), unit(1, 1, EAST))
    const attack = attackHex(field(), start, 0, EAST)
    if (!attack) throw new Error('no fight')
    expect(attack.game.fights).toEqual({ won: attack.report.won ? 1 : 0, odds: [[Math.round(attack.report.chance * 1000), 1]] })
    const defense = attackHex(field(), start, 1, MIDDLE)
    if (!defense) throw new Error('no fight')
    expect(defense.game.fights).toEqual({ won: defense.report.won ? 0 : 1, odds: [[Math.round((1 - defense.report.chance) * 1000), 1]] })
  })

  it('leaves out the fights of two rivals, and adds fights at the same odds together', () => {
    const start = { ...game(unit(0, 0, MIDDLE), unit(1, 1, EAST)), player: 2 }
    expect(attackHex(field(), start, 0, EAST)?.game.fights).toBeUndefined()
    let state = withFight(game(), 0, 1, 0.75, true)
    state = withFight(state, 1, 0, 0.25, true)
    state = withFight(state, 0, 1, 0.0001, false)
    expect(state.fights).toEqual({ won: 1, odds: [[750, 2], [1, 1]] })
  })

  it('counts a bombing only where something defends the city', () => {
    const ground = settle(field(), EAST)
    const run = (...defenders: GameState['units']): GameState | undefined => {
      const state = { ...game(unit(0, 0, MIDDLE, Soldier.Operator, 'bomber'), ...defenders), cities: [[], [EAST]], towns: [{ ...town(EAST), citizens: 4 }] }
      return bombCity(ground, state, 0, EAST)?.game
    }
    expect(run()?.towns[0].citizens).toBe(3)
    expect(run()?.fights).toBeUndefined()
    expect(run(unit(1, 1, EAST, Soldier.Defender, 'spear'))?.fights?.odds).toHaveLength(1)
  })

  it('is kept in a saved game, and dropped if it makes no sense', () => {
    const load = (fights: unknown): unknown =>
      loadGame(JSON.parse(JSON.stringify(saveGame({ ...game(unit(0, 0, MIDDLE)), fights } as GameState, 'test', 'small'))))?.fights
    const good = { won: 2, odds: [[750, 2], [91, 1]] }
    expect(load(good)).toEqual(good)
    expect(load(undefined)).toBeUndefined()
    for (const bad of [null, 'x', { won: 4, odds: [[750, 3]] }, { won: 1, odds: [[2000, 3]] }, { won: 1, odds: [null] }, { won: -1, odds: [] }]) expect(load(bad)).toBeUndefined()
  })

  it('is called lucky or unlucky only when it was unlikely', () => {
    expect(luckWord(luck(1, [500, 1]))).toBe('Average')
    expect(luckWord(luck(0, [500, 1]))).toBe('Average')
    expect(luckWord(luck(2, [500, 2]))).toBe('Lucky')
    expect(luckWord(luck(0, [500, 2]))).toBe('Unlucky')
    expect(luckWord(luck(5, [500, 5]))).toBe('Very lucky')
    expect(luckWord(luck(0, [900, 4]))).toBe('Extremely unlucky')
    expect([1, 0.9995, 0.995, 0.42, 0.034, 0.0005, 0.00001].map(chanceText)).toEqual(['100%', 'more than 99.9%', '99.5%', '42%', '3.4%', '0.05%', 'less than 0.01%'])
  })
})
