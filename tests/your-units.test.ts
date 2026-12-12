import { describe, expect, it } from 'vitest'
import { Soldier, Training } from '../src/data/soldiers.ts'
import { NATIONS } from '../src/data/nations.ts'
import { startGame } from '../src/engine/game/start.ts'
import { afterWin } from '../src/engine/units/battle.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { levelsText } from '../src/ui/TrainingDialog.tsx'
import { recordLine } from '../src/ui/UnitCards.tsx'
import { rosterOf } from '../src/ui/YourUnits.tsx'
import { at, field, game, settlers, unit } from './field.ts'

const level = (one: Unit, training: number): Unit => ({ ...one, training })

describe('the count of a nation\'s units', () => {
  const state = game(
    level(unit(0, 0, at(0, 0), Soldier.Operator, 'tank'), Training.SpecialOps),
    level(unit(1, 0, at(1, 0), Soldier.Operator, 'tank'), Training.Elite),
    unit(2, 0, at(2, 0), Soldier.Operator, 'tank'),
    level(unit(3, 0, at(3, 0), Soldier.Defender, 'musket'), Training.Conscript),
    unit(4, 0, at(4, 0), Soldier.Defender, 'musket'),
    unit(5, 0, at(5, 0), Soldier.Defender, 'spear'),
    settlers(6, 0, at(6, 0)),
    settlers(7, 0, at(7, 0)),
    unit(8, 1, at(8, 0), Soldier.Defender, 'musket'),
  )

  it('has a row for each kind of soldier with each weapon, with how many stand at each training level', () => {
    const rows = rosterOf(state, 0)
    expect(rows.map((row) => [row.name, row.total])).toEqual([
      ['Defenders with spear', 1],
      ['Defenders with musket', 2],
      ['Operators with tank', 3],
      ['Settlers', 2],
    ])
    const musket = rows[1]
    expect(musket.levels[Training.Conscript]).toBe(1)
    expect(musket.levels[Training.Regular]).toBe(1)
    // Soldiers who carry no weapon have no training to count.
    expect(rows[3].levels.every((count) => count === 0)).toBe(true)
    // Another nation's units are not in it.
    expect(rosterOf(state, 1).map((row) => row.total)).toEqual([1])
    expect(rosterOf(game(), 0)).toEqual([])
  })

  it('counts Special Ops as Special Ops, apart from the Elite, and so does the Training window', () => {
    const tanks = rosterOf(state, 0)[2]
    expect(tanks.levels[Training.SpecialOps]).toBe(1)
    expect(tanks.levels[Training.Elite]).toBe(1)
    expect(tanks.levels[Training.Regular]).toBe(1)
    expect(levelsText(state, 0, Soldier.Operator)).toBe('1 Regular, 1 Elite, 1 Special Ops')
  })
})

describe('a unit\'s record', () => {
  it('is the turn it was made, as the top bar counts turns, and the units it has destroyed', () => {
    const made = { ...unit(0, 0, at(0, 0)), made: 41 }
    expect(recordLine(made)).toBe('Made on turn 42 · 0 kills')
    expect(recordLine(afterWin(made))).toBe('Made on turn 42 · 1 kill')
    // A stack that falls counts unit by unit.
    expect(recordLine(afterWin(afterWin(made), 3))).toBe('Made on turn 42 · 4 kills')
    // Settlers fight nothing; a unit of an older saved game has no turn kept.
    expect(recordLine({ ...settlers(1, 0, at(1, 0)), made: 0 })).toBe('Made on turn 1')
    expect(recordLine(unit(2, 0, at(2, 0)))).toBe('0 kills')
  })

  it('starts, for Operators of a game saved before kills were kept, from the units they have beaten', () => {
    const old = { ...unit(0, 0, at(0, 0), Soldier.Operator, 'tank'), beaten: 7 }
    expect(recordLine(old)).toBe('7 kills')
    // The next kill adds to them; bombs on a city add nothing, then or later.
    expect(recordLine(afterWin(old))).toBe('8 kills')
    expect(recordLine(afterWin(old, 1, 0))).toBe('7 kills')
    expect(recordLine(afterWin(afterWin(old, 1, 0), 1, 0))).toBe('7 kills')
    // A unit made since counts its own kills: bombs that fell are no kill of its.
    const fresh = { ...unit(1, 0, at(1, 0), Soldier.Operator, 'tank'), made: 5 }
    expect(recordLine(afterWin(fresh, 1, 0))).toBe('Made on turn 6 · 0 kills')
    expect(recordLine(afterWin(afterWin(fresh, 1, 0)))).toBe('Made on turn 6 · 1 kill')
  })

  it('counts no kill for a win that destroyed no unit, and the units a nation starts with are made on the first turn', () => {
    const won = afterWin(unit(0, 0, at(0, 0)), 1, 0)
    expect(won.wins).toBe(1)
    expect(won.kills).toBeUndefined()
    const start = startGame(field(), { nations: NATIONS.slice(0, 2).map((one) => ({ name: one.name, color: one.color, leader: one.leader, personality: one.personality })), player: 0, difficulty: 2 })
    expect(start.units.length).toBeGreaterThan(0)
    expect(start.units.every((one) => one.made === 0)).toBe(true)
  })
})
