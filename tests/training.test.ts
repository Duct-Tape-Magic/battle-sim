import { describe, expect, it } from 'vitest'
import { FIGHTERS_FOUR, Soldier, SPECIAL_OPS_TURNS, SPECIAL_OPS_WINS, TRAIN_TURNS, Training, TRAININGS } from '../src/data/soldiers.ts'
import { startSide } from '../src/engine/city/turn.ts'
import { seedFromString } from '../src/engine/core/rng.ts'
import { unitById } from '../src/engine/game/game.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { afterWin, attackHex } from '../src/engine/units/battle.ts'
import { drillLeft, drillOf, runDrill, setDrill } from '../src/engine/units/training.ts'
import { numbersOf, unitName } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { battleText } from '../src/ui/battleText.ts'
import { levelsText, nextRise } from '../src/ui/TrainingDialog.tsx'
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
    // Militia cannot be trained: the switch does not turn to them, and no turns of training raise them.
    expect(setDrill(state, 0, Soldier.Militia)).toBe(state)
    const raw = game({ ...unit(0, 0, MIDDLE, Soldier.Militia, 'spear'), training: Training.Conscript })
    expect(train(raw, 0, TRAIN_TURNS * 3).units[0].training).toBe(Training.Conscript)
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

describe('Special Ops', () => {
  const tank = (id: number): Unit => ({ ...unit(id, 0, at(id, 0), Soldier.Operator, 'tank'), training: Training.Conscript })
  const operators = (...units: Unit[]): GameState => setDrill(game(...units), 0, Soldier.Operator)

  it('are Operators with 100 turns of training and 10 units beaten: twice an Elite, and 2 more Movement', () => {
    expect(SPECIAL_OPS_TURNS).toBe(100)
    expect(SPECIAL_OPS_WINS).toBe(10)
    expect(TRAININGS[Training.SpecialOps]).toMatchObject({ name: 'Special Ops', percent: 2 * TRAININGS[Training.Elite].percent, movement: 2 })
    const elite = { ...tank(0), training: Training.Elite }
    const ops = { ...tank(0), training: Training.SpecialOps }
    expect(numbersOf(ops).attack).toBeCloseTo(2 * numbersOf(elite).attack)
    expect(numbersOf(ops).defense).toBeCloseTo(2 * numbersOf(elite).defense)
    expect(numbersOf(ops).movement).toBe(numbersOf(elite).movement + 2)
    expect(unitName(ops)).toBe('Special Ops with tank')
  })

  it('come of the hundredth turn of training once the ten are beaten, and of nothing less', () => {
    // Ten units beaten already: Elite at once by its wins, and the hundredth turn of training makes it Special Ops.
    const won = afterWin(tank(0), SPECIAL_OPS_WINS)
    expect(won).toMatchObject({ training: Training.Elite, beaten: 10 })
    const state = operators(won, tank(1))
    const before = train(state, 0, SPECIAL_OPS_TURNS - 1)
    expect(unitById(before, 0)).toMatchObject({ training: Training.Elite, served: 99 })
    const last = runDrill(before, 0)
    expect(unitById(last.game, 0)?.training).toBe(Training.SpecialOps)
    // Nothing is reported: not that turn, and not by the turn's news.
    expect(last.promoted).toEqual([])
    // A unit with the turns and no wins stays Elite, however long it trains.
    expect(unitById(train(state, 0, 3 * SPECIAL_OPS_TURNS), 1)).toMatchObject({ training: Training.Elite, served: 300 })
    // Turns its nation trains another type do not count.
    const elsewhere = train(setDrill(before, 0, Soldier.Defender), 0, 50)
    expect(unitById(elsewhere, 0)).toMatchObject({ training: Training.Elite, served: 99 })
  })

  it('come of the tenth unit beaten once the hundred turns are trained, a stack counted unit by unit', () => {
    const trained = unitById(train(operators(tank(0)), 0, SPECIAL_OPS_TURNS), 0)!
    expect(trained).toMatchObject({ training: Training.Elite, served: 100 })
    expect(afterWin(trained, 9).training).toBe(Training.Elite)
    expect(afterWin(afterWin(trained, 9), 1).training).toBe(Training.SpecialOps)
    // Three wins over stacks of three, and one more unit.
    let now = trained
    for (let fight = 0; fight < 3; fight++) now = afterWin(now, 3)
    expect(now).toMatchObject({ training: Training.Elite, beaten: 9 })
    expect(afterWin(now).training).toBe(Training.SpecialOps)
    // A defender that holds counts one.
    expect(afterWin({ ...trained, beaten: 9 }, 1).training).toBe(Training.SpecialOps)
  })

  it('are for Operators only', () => {
    const rifles = { ...unit(0, 0, at(0, 0), Soldier.Attacker), training: Training.Elite }
    const long = train(setDrill(game(rifles), 0, Soldier.Attacker), 0, 3 * SPECIAL_OPS_TURNS)
    expect(afterWin(unitById(long, 0)!, 20)).toMatchObject({ training: Training.Elite })
    expect(unitById(long, 0)?.served).toBeUndefined()
  })

  it('are told of nowhere before they happen, and a fight that makes them says nothing of it', () => {
    const elite = { ...tank(0), training: Training.Elite, served: 99, beaten: 9 }
    const state = operators(elite)
    // No countdown: the unit has nothing left to rise to, as far as the game says.
    expect(drillLeft(elite)).toBe(0)
    expect(nextRise(state, 0, Soldier.Operator)).toBe(0)
    expect(levelsText(state, 0, Soldier.Operator)).toBe('1 Elite')
    // The winning fight: its report names no promotion.
    const ground = field()
    const ready = { ...elite, served: 100, hex: MIDDLE }
    const foe = unit(1, 1, at(5, 4))
    for (let k = 0; k < 200; k++) {
      const battle = attackHex(ground, { ...game(ready, foe), rng: seedFromString(`luck ${k}`) }, 0, at(5, 4))
      if (!battle || !battle.report.won) continue
      expect(unitById(battle.game, 0)?.training).toBe(Training.SpecialOps)
      expect(battle.report.promoted).toBeNull()
      const text = battleText(battle.report, 0, 'the open')
      expect(JSON.stringify(text)).not.toMatch(/promoted|Special/)
      return
    }
    throw new Error('the fight was never won')
  })
})
