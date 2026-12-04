import { describe, expect, it } from 'vitest'
import { Soldier } from '../src/data/soldiers.ts'
import { loadGame, pack, SAVE_VERSION, saveGame, unpack } from '../src/engine/game/save.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { at, game, MIDDLE, settlers, SIZE, town, unit } from './field.ts'

/** A game with a bit of everything in it. */
function played(): GameState {
  const seen = new Uint8Array(SIZE * SIZE)
  seen.fill(1, 10, 30)
  seen[80] = 1
  return {
    ...game(unit(0, 0, MIDDLE), { ...settlers(1, 0, at(1, 1)), job: { build: 'road', left: 2 }, tends: MIDDLE }, unit(2, 1, at(7, 7))),
    turn: 12,
    explored: [seen, new Uint8Array(SIZE * SIZE).fill(1)],
    home: [MIDDLE, at(7, 7)],
    cities: [[MIDDLE], [at(7, 7)]],
    towns: [{ ...town(MIDDLE, 4), food: 7, auto: false, worked: [at(4, 3)], taken: 3 }, town(at(7, 7))],
    treasury: [123, 45],
    tax: [40, 30],
    orders: [{ nation: 0, hex: MIDDLE, soldier: Soldier.Settlers, weapon: null, training: 1, quirk: 0, commander: -1, inPerson: false }],
    changes: [
      { kind: 'road', hex: at(4, 3) },
      { kind: 'city', hex: at(0, 4), name: 'Far' },
    ],
  }
}

describe('packing the seen land', () => {
  it('writes a list of 0s and 1s as the lengths of its runs, starting with the 0s', () => {
    expect(pack(Uint8Array.from([0, 0, 0, 1, 1, 0]))).toEqual([3, 2, 1])
    expect(pack(Uint8Array.from([1, 1, 0]))).toEqual([0, 2, 1])
    expect(pack(new Uint8Array(0))).toEqual([0])
    expect(pack(new Uint8Array(500).fill(1))).toEqual([0, 500])
  })

  it('unpacks to the list it came from', () => {
    for (const bits of [[0, 0, 0, 1, 1, 0], [1, 1, 0], [], [1], [0], [0, 1, 0, 1, 1, 1, 0, 0]]) {
      expect(unpack(pack(Uint8Array.from(bits)))).toEqual(Uint8Array.from(bits))
    }
  })
})

describe('a saved game', () => {
  it('comes back the same after a trip through plain text', () => {
    const state = played()
    const text = JSON.stringify(saveGame(state, 'free-4', 'small'))
    const saved: unknown = JSON.parse(text)
    expect(saved).toMatchObject({ app: 'battle-sim', version: SAVE_VERSION, seed: 'free-4', size: 'small' })
    expect(loadGame(saved, SIZE * SIZE)).toEqual(state)
    expect(loadGame(saved)).toEqual(state)
  })

  it('is turned away when it is not a save this version can read', () => {
    const saved = saveGame(played(), 'free-4', 'small')
    expect(loadGame(null)).toBeNull()
    expect(loadGame('a save')).toBeNull()
    expect(loadGame({})).toBeNull()
    expect(loadGame({ ...saved, app: 'another-game' })).toBeNull()
    expect(loadGame({ ...saved, version: SAVE_VERSION + 1 })).toBeNull()
    expect(loadGame({ ...saved, game: { ...saved.game, towns: undefined } })).toBeNull()
    expect(loadGame({ ...saved, game: { ...saved.game, turn: 'late' } })).toBeNull()
    // A save of a world of another size does not fit this one.
    expect(loadGame(saved, SIZE * SIZE + 1)).toBeNull()
  })
})
