import { describe, expect, it } from 'vitest'
import { Soldier } from '../src/data/soldiers.ts'
import { weaponByKey } from '../src/data/weapons.ts'
import { allRelations, Relation } from '../src/engine/game/game.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { loadGame, saveGame } from '../src/engine/game/save.ts'
import { bombCity } from '../src/engine/units/air.ts'
import { attackHex } from '../src/engine/units/battle.ts'
import { withResults } from '../src/engine/units/results.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { resultsOf } from '../src/ui/BattleResults.tsx'
import { at, field, game, MIDDLE, settle, settlers, town, unit } from './field.ts'

const EAST = at(5, 4)

/** Fight the same fight from many dice until it goes the way asked for. */
function fight(state: GameState, id: number, hex: number, won: boolean): GameState {
  let now = state
  for (let k = 0; k < 200; k++) {
    const battle = attackHex(field(), now, id, hex)
    if (!battle) throw new Error('no fight')
    if (battle.report.won === won) return battle.game
    now = { ...now, rng: battle.game.rng }
  }
  throw new Error('it never went that way')
}

const lines = (state: GameState): unknown[] => resultsOf(state).rows.map((row) => [row.name, row.lost, ...row.destroyed])

describe('the battle results', () => {
  it('count each unit of a stack the player destroys, by kind and nation', () => {
    const start = game(unit(0, 0, MIDDLE), unit(1, 1, EAST, Soldier.Defender, 'spear'), unit(2, 1, EAST, Soldier.Defender, 'spear'), settlers(3, 1, EAST))
    expect(resultsOf(start).rows).toEqual([])
    const after = fight(start, 0, EAST, true)
    expect(lines(after)).toEqual([
      ['Defenders with spear', 0, 2],
      ['Settlers', 0, 1],
    ])
    expect(resultsOf(after).rivals).toEqual([1])
  })

  it('count what the player loses, attacking and defending', () => {
    const start = game(unit(0, 0, MIDDLE), unit(1, 1, EAST))
    const attacked = fight(start, 0, EAST, false)
    expect(resultsOf(attacked).rows.map((row) => [row.lost, row.destroyed])).toEqual([[1, [0]]])
    expect(attacked.battles?.[0]).toMatchObject({ owner: 0, by: 1, count: 1 })
    const defended = fight(start, 1, MIDDLE, true)
    expect(defended.battles?.[0]).toMatchObject({ owner: 0, by: 1, count: 1 })
    // And a rival that attacks and loses is one destroyed.
    expect(fight(start, 1, MIDDLE, false).battles?.[0]).toMatchObject({ owner: 1, by: 0, count: 1 })
  })

  it('leave out the fights of two rivals with each other', () => {
    const start = { ...game(unit(0, 0, MIDDLE), unit(1, 1, EAST)), player: 2 }
    expect(fight(start, 0, EAST, true).battles).toBeUndefined()
  })

  it('add up fight by fight, with what was aboard a plane, a column to a nation', () => {
    const plane: Unit = { ...unit(5, 1, EAST, Soldier.Operator, 'support-plane'), cargo: [unit(6, 1, EAST, Soldier.Defender, 'spear')] }
    const two = game()
    const three: GameState = { ...two, nations: [...two.nations, { ...two.nations[1], name: 'Third' }], relations: allRelations(3, Relation.War) }
    let state = withResults(three, 0, 1, [plane])
    state = withResults(state, 2, 0, [unit(7, 2, EAST, Soldier.Defender, 'spear'), unit(8, 2, EAST, Soldier.Defender, 'spear')])
    state = withResults(state, 0, 2, [unit(9, 0, EAST, Soldier.Defender, 'spear')])
    expect(lines(state)).toEqual([
      ['Defenders with spear', 1, 1, 2],
      ['Operators with support plane', 0, 1, 0],
    ])
  })

  it('count what a bombed city takes with it, and not the bombs that only kill citizens', () => {
    const ground = settle(field(), EAST)
    const bomber = unit(0, 0, MIDDLE, Soldier.Operator, 'bomber')
    const parked = unit(1, 1, EAST, Soldier.Operator, 'fighter')
    const base = { ...game(bomber, parked), cities: [[], [EAST]] }
    const run = (citizens: number): GameState => {
      let now: GameState = { ...base, towns: [{ ...town(EAST), citizens }] }
      for (let k = 0; k < 200; k++) {
        const done = bombCity(ground, now, 0, EAST)
        if (!done) throw new Error('no bombing')
        if (done.report.won) return done.game
        now = { ...now, rng: done.game.rng }
      }
      throw new Error('never won')
    }
    expect(lines(run(1))).toEqual([['Operators with fighter', 0, 1]])
    expect(run(4).battles).toBeUndefined()
  })

  it('are kept in a saved game, and a line that makes no sense is dropped', () => {
    const line = { owner: 1, by: 0, soldier: Soldier.Defender, weapon: weaponByKey('spear').id, count: 3 }
    const state = { ...game(unit(0, 0, MIDDLE)), battles: [line] }
    const saved = JSON.parse(JSON.stringify(saveGame(state, 'test', 'small')))
    expect(loadGame(saved)?.battles).toEqual([line])
    const odd = { ...state, battles: [line, { ...line, soldier: 999 }, { ...line, weapon: 9999 }, { ...line, owner: 9 }, null] } as unknown as GameState
    expect(loadGame(JSON.parse(JSON.stringify(saveGame(odd, 'test', 'small'))))?.battles).toEqual([line])
    expect(loadGame(JSON.parse(JSON.stringify(saveGame(game(unit(0, 0, MIDDLE)), 'test', 'small'))))?.battles).toBeUndefined()
  })
})
