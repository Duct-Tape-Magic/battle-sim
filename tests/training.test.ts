import { describe, expect, it } from 'vitest'
import { FIGHTERS_FOUR, Soldier, TRAIN_TURNS, Training } from '../src/data/soldiers.ts'
import { startSide } from '../src/engine/city/turn.ts'
import { unitById } from '../src/engine/game/game.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { drillLeft, drillOf, runDrill, setDrill } from '../src/engine/units/training.ts'
import { numbersOf } from '../src/engine/units/unit.ts'
import { at, field, game, MIDDLE, settlers, unit } from './field.ts'

/** A nation's turns of training, one after another. */
function train(state: GameState, nation: number, turns: number): GameState {
  let now = state
  for (let turn = 0; turn < turns; turn++) now = runDrill(now, nation).game
  return now
}

describe('the training switch', () => {
  const conscript = (id: number, soldier: (typeof FIGHTERS_FOUR)[number], weapon = 'musket') => ({
    ...unit(id, 0, at(id, 0), soldier, weapon),
    training: Training.Conscript,
  })

  it('starts on Defenders, and turns to any of the four types and to nothing else', () => {
    const state = game(unit(0, 0, MIDDLE))
    expect(TRAIN_TURNS).toBe(10)
    expect(drillOf(state, 0)).toBe(Soldier.Defender)
    for (const type of FIGHTERS_FOUR) expect(drillOf(setDrill(state, 0, type), 0)).toBe(type)
    expect(setDrill(state, 0, Soldier.Settlers)).toBe(state)
    expect(setDrill(state, 0, Soldier.Defender)).toBe(state)
    // One nation's switch leaves the other's alone.
    expect(drillOf(setDrill(state, 0, Soldier.Ranger), 1)).toBe(Soldier.Defender)
  })

  it('raises every unit of the type a level after ten turns, and no unit of another type', () => {
    const state = setDrill(game(conscript(0, Soldier.Attacker), conscript(1, Soldier.Attacker, 'cannon'), conscript(2, Soldier.Defender)), 0, Soldier.Attacker)
    const nine = train(state, 0, TRAIN_TURNS - 1)
    expect(nine.units.map((one) => one.training)).toEqual([Training.Conscript, Training.Conscript, Training.Conscript])
    expect(drillLeft(unitById(nine, 0)!)).toBe(1)
    const tenth = runDrill(nine, 0)
    expect(tenth.promoted.map((one) => one.id)).toEqual([0, 1])
    expect(tenth.game.units.map((one) => one.training)).toEqual([Training.Regular, Training.Regular, Training.Conscript])
    // A level is worth what it is always worth: a Regular's numbers are a Conscript's and a quarter again.
    expect(numbersOf(unitById(tenth.game, 0)!).attack).toBeCloseTo(numbersOf(unitById(state, 0)!).attack * 1.25)
    // And on: Veterans after twenty turns, Elite after thirty, and no further.
    expect(unitById(train(state, 0, 2 * TRAIN_TURNS), 0)?.training).toBe(Training.Veteran)
    const elite = train(state, 0, 3 * TRAIN_TURNS)
    expect(unitById(elite, 0)?.training).toBe(Training.Elite)
    expect(drillLeft(unitById(elite, 0)!)).toBe(0)
    expect(runDrill(elite, 0)).toEqual({ game: elite, promoted: [] })
  })

  it('trains every one of the four types, whatever they carry, and nobody without a weapon', () => {
    const tank = { ...conscript(0, Soldier.Operator, 'tank') }
    const ranger = conscript(1, Soldier.Ranger, 'lance')
    const state = game(tank, ranger, settlers(2, 0, MIDDLE))
    expect(unitById(train(setDrill(state, 0, Soldier.Operator), 0, TRAIN_TURNS), 0)?.training).toBe(Training.Regular)
    expect(unitById(train(setDrill(state, 0, Soldier.Ranger), 0, TRAIN_TURNS), 1)?.training).toBe(Training.Regular)
    expect(unitById(train(setDrill(state, 0, Soldier.Ranger), 0, TRAIN_TURNS), 2)).toEqual(settlers(2, 0, MIDDLE))
  })

  it('lets a unit keep the turns it has trained while the nation trains another type', () => {
    const state = setDrill(game(conscript(0, Soldier.Attacker), conscript(1, Soldier.Ranger)), 0, Soldier.Attacker)
    const six = train(state, 0, 6)
    const away = train(setDrill(six, 0, Soldier.Ranger), 0, 3)
    expect(unitById(away, 0)).toMatchObject({ training: Training.Conscript, drilled: 6 })
    expect(unitById(away, 1)).toMatchObject({ training: Training.Conscript, drilled: 3 })
    const back = train(setDrill(away, 0, Soldier.Attacker), 0, 4)
    expect(unitById(back, 0)).toMatchObject({ training: Training.Regular, drilled: 0 })
  })

  it('counts apart from fights won, and a unit raised mid-way starts its own count', () => {
    const veteran = { ...unit(0, 0, MIDDLE), wins: 1, drilled: 9 }
    const state = setDrill(game(veteran, conscript(1, Soldier.Attacker)), 0, Soldier.Attacker)
    const next = runDrill(state, 0)
    expect(unitById(next.game, 0)).toMatchObject({ training: Training.Veteran, wins: 1, drilled: 0 })
    expect(unitById(next.game, 1)).toMatchObject({ training: Training.Conscript, drilled: 1 })
  })

  it('happens as a nation starts its turn, and tells of the units that rose', () => {
    const ground = field()
    const ready = { ...unit(0, 0, MIDDLE, Soldier.Defender), drilled: TRAIN_TURNS - 1 }
    const state = game(ready, unit(1, 0, at(0, 0), Soldier.Defender), unit(2, 1, at(8, 8), Soldier.Defender))
    const side = startSide(ground, state, 0)
    expect(side.events).toContainEqual({ kind: 'trained', soldier: Soldier.Defender, units: 1 })
    expect(unitById(side.game, 0)?.training).toBe(Training.Veteran)
    expect(unitById(side.game, 1)).toMatchObject({ training: Training.Regular, drilled: 1 })
    // The other nation's units train on its own turn.
    expect(unitById(side.game, 2)?.drilled).toBe(0)
    expect(startSide(ground, state, 1).events).not.toContainEqual(expect.objectContaining({ kind: 'trained' }))
  })
})
