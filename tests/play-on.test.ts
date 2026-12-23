import { describe, expect, it } from 'vitest'
import { END_TURN } from '../src/data/economy.ts'
import { Soldier } from '../src/data/soldiers.ts'
import { endPlayerTurn, playOn } from '../src/engine/ai/skirmishAi.ts'
import { inPlay, timeUp, winnerOf } from '../src/engine/game/game.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { lastPower, powerLines, turnWritten, withFinalPower } from '../src/engine/game/power.ts'
import { loadGame, saveGame } from '../src/engine/game/save.ts'
import { at, field, game, MIDDLE, settle, town, unit } from './field.ts'

const FAR = at(8, 8)
const ground = settle(field(), MIDDLE, FAR)

/** Two nations with a city and a guard each. */
function two(): GameState {
  return {
    ...game(unit(0, 0, MIDDLE, Soldier.Defender, 'club'), unit(1, 1, FAR, Soldier.Defender, 'club')),
    home: [MIDDLE, FAR],
    cities: [[MIDDLE], [FAR]],
    towns: [town(MIDDLE, 2), town(FAR, 2)],
  }
}

/** The rival's last unit and city are gone. */
const wonNow = (state: GameState): GameState => ({ ...state, units: state.units.filter((one) => one.owner === 0), cities: [[MIDDLE, FAR], []] })

const lengths = (state: GameState): number[] => powerLines(state, 'military').lines.map((line) => line.values.length)

describe('the graphs of a game that has ended', () => {
  it('end on the world as it was won, in the middle of a turn', () => {
    const after = endPlayerTurn(ground, two()).game
    expect(winnerOf(after)).toBeNull()
    const won = wonNow(after)
    expect(winnerOf(won)).toBe(0)
    expect(lastPower(won, 'military', 1)).toBeGreaterThan(0)
    const final = withFinalPower(ground, won)
    expect(lengths(final)).toEqual([2, 2])
    expect(lastPower(final, 'military', 1)).toBe(0)
    expect(lastPower(final, 'civil', 1)).toBe(0)
    expect(lastPower(final, 'civil', 0)).toBeGreaterThan(lastPower(won, 'civil', 0))
  })

  it('are left alone when the last turn is written down already', () => {
    const ended = endPlayerTurn(ground, wonNow(two())).game
    expect(turnWritten(ended)).toBe(true)
    expect(withFinalPower(ground, ended)).toBe(ended)
    const last = endPlayerTurn(ground, { ...two(), turn: END_TURN - 1 }).game
    expect(timeUp(last)).toBe(true)
    expect(withFinalPower(ground, last)).toBe(last)
  })
})

describe('playing on after a win', () => {
  it('goes on with the turn it was won in, and nobody wins again', () => {
    const won = wonNow(endPlayerTurn(ground, two()).game)
    const on = playOn(ground, won)
    expect(on.events).toBeNull()
    expect(on.game.turn).toBe(won.turn)
    expect(winnerOf(on.game)).toBeNull()
    expect(inPlay(on.game, 0)).toBe(true)
    const next = endPlayerTurn(on.ground, on.game).game
    expect(next.turn).toBe(won.turn + 1)
    expect(lengths(next)).toEqual([2, 2])
    expect(winnerOf(next)).toBeNull()
  })

  it('begins the next turn when the game was won as a turn ended', () => {
    const ended = endPlayerTurn(ground, wonNow(two())).game
    expect(ended.turn).toBe(0)
    const on = playOn(ground, ended)
    expect(on.events).not.toBeNull()
    expect(on.game.turn).toBe(1)
    // Each turn is written down once.
    expect(lengths(endPlayerTurn(on.ground, on.game).game)).toEqual([2, 2])
  })

  it('goes past turn 600', () => {
    const last = endPlayerTurn(ground, { ...two(), turn: END_TURN - 1 }).game
    expect(winnerOf(last)).toBe(0)
    const on = playOn(ground, last)
    expect(on.game.turn).toBe(END_TURN)
    expect(winnerOf(on.game)).toBeNull()
    const next = endPlayerTurn(on.ground, on.game).game
    expect(next.turn).toBe(END_TURN + 1)
    expect(winnerOf(next)).toBeNull()
    expect(lengths(next)).toEqual([2, 2])
    // And through turn 600 when it was won before.
    const early = playOn(ground, { ...wonNow(two()), turn: END_TURN - 1 })
    expect(endPlayerTurn(early.ground, early.game).game.turn).toBe(END_TURN)
  })

  it('is kept in a saved game', () => {
    const on = playOn(ground, wonNow(two())).game
    const loaded = loadGame(JSON.parse(JSON.stringify(saveGame(on, 'x', 'small'))))!
    expect(loaded.playOn).toBe(true)
    expect(winnerOf(loaded)).toBeNull()
  })
})
