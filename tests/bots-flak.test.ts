import { describe, expect, it } from 'vitest'
import { moveArmy } from '../src/engine/bots/military.ts'
import { FIRST_BOTS, wholeTable } from '../src/engine/bots/table.ts'
import { Soldier } from '../src/data/soldiers.ts'
import type { GameState } from '../src/engine/game/game.ts'
import type { TurnStep } from '../src/engine/ai/skirmishAi.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { at, field, game, settle, town, unit } from './field.ts'

/**
 * A rival's anti-aircraft guns fire (the user, 14 December 2026: "As far as
 * I can tell, the enemies have no counter to the attack helicopter. Helis
 * just go and dominate the field right now."). The rules have always let a
 * gun attack an aircraft in the air beside it; a rival's guns never did.
 */
const HOME = at(1, 4)
const THEIRS = at(7, 4)
const ground = settle(field(), HOME, THEIRS)
const table = wholeTable(FIRST_BOTS)

const gun = (id: number, hex: number, weapon = 'anti-aircraft-gun'): Unit => unit(id, 0, hex, Soldier.Defender, weapon)
const heli = (id: number, hex: number): Unit => ({ ...unit(id, 1, hex, Soldier.Operator, 'attack-helicopter'), aloft: 0 })

function turn(...units: Unit[]): { steps: TurnStep[]; after: GameState } {
  const state: GameState = { ...game(...units), player: -1, home: [HOME, THEIRS], cities: [[HOME], [THEIRS]], towns: [town(HOME), town(THEIRS)] }
  const steps: TurnStep[] = []
  const after = moveArmy(ground, state, 0, table, steps).game
  return { steps, after }
}

/** The fights of a turn: who attacked what. */
const fights = (steps: TurnStep[]): [number, number][] =>
  steps.flatMap((step) => (step.kind === 'fight' ? [[step.report.attacker.id, step.report.defender.id] as [number, number]] : []))

describe("a rival's anti-aircraft gun", () => {
  it('fires on an enemy helicopter in the air beside its city', () => {
    const { steps } = turn(gun(0, HOME), unit(1, 0, HOME, Soldier.Defender), heli(10, at(2, 4)))
    expect(fights(steps)).toEqual([[0, 10]])
  })

  it('drives up beside one it sees two hexes off, and fires', () => {
    const { steps } = turn(gun(0, HOME), unit(1, 0, HOME, Soldier.Defender), heli(10, at(3, 4)))
    expect(steps.some((step) => step.kind === 'move' && step.unit.id === 0)).toBe(true)
    expect(fights(steps)).toEqual([[0, 10]])
  })

  it('an Air defense does the same', () => {
    const { steps } = turn(gun(0, HOME, 'air-defense'), unit(1, 0, HOME, Soldier.Defender), heli(10, at(3, 4)))
    expect(fights(steps)).toEqual([[0, 10]])
  })

  it('stays in its city when it would have to stand beside an enemy land unit to fire', () => {
    // The helicopter is over a unit of its own nation: every hex beside it is beside that unit.
    const { steps, after } = turn(gun(0, HOME), unit(1, 0, HOME, Soldier.Defender), heli(10, at(3, 4)), unit(11, 1, at(3, 4), Soldier.Defender))
    expect(fights(steps).filter(([attacker]) => attacker === 0)).toEqual([])
    expect(after.units.find((one) => one.id === 0)?.hex).toBe(HOME)
  })

  it('leaves alone an aircraft too far off to reach this turn, and one that is not in the air', () => {
    expect(fights(turn(gun(0, HOME), unit(1, 0, HOME, Soldier.Defender), heli(10, at(6, 4))).steps)).toEqual([])
    const landed = unit(10, 1, THEIRS, Soldier.Operator, 'attack-helicopter')
    expect(fights(turn(gun(0, HOME), unit(1, 0, HOME, Soldier.Defender), landed).steps)).toEqual([])
  })
})
