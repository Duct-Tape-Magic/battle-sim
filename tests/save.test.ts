import { describe, expect, it } from 'vitest'
import { BUILDINGS } from '../src/data/buildings.ts'
import { Government } from '../src/data/governments.ts'
import { Soldier } from '../src/data/soldiers.ts'
import { weaponByKey } from '../src/data/weapons.ts'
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
    towns: [{ ...town(MIDDLE, 4), food: 7, auto: false, worked: [at(4, 3)], shields: 9, build: { kind: 'unit', soldier: Soldier.Settlers, weapon: null } }, town(at(7, 7))],
    treasury: [123, 45],
    rates: [{ tax: 40, science: 40, luxury: 20 }, { tax: 50, science: 50, luxury: 0 }],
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

  it('brings a save from when there was a party state up to date', () => {
    const state = played()
    const old = {
      ...state,
      government: [4, 2],
      revolution: [null, { to: 4, left: 1 }],
      science: [
        { ...state.science[0], known: [...state.science[0].known, 'party-state'] },
        { ...state.science[1], researching: 'party-state' },
      ],
    }
    const loaded = loadGame(JSON.parse(JSON.stringify(saveGame(old, 'free-4', 'small'))))
    // The nation it ruled is a kingdom, a revolution toward it is called off, and nobody knows or works on it.
    expect(loaded?.government).toEqual([Government.Kingdom, Government.Republic])
    expect(loaded?.revolution).toEqual([null, null])
    expect(loaded?.science[0].known).toEqual(state.science[0].known)
    expect(loaded?.science[1].researching).toBeNull()
  })

  it('brings a save from when there were submarines up to date', () => {
    const state = played()
    const old = {
      ...state,
      units: [...state.units, unit(9, 0, at(2, 2), Soldier.Operator, 'submarine')],
      science: [
        { ...state.science[0], known: [...state.science[0].known, 'submarines'] },
        // (With what the discovery needs known: a nation is never left working toward one it cannot reach.)
        { ...state.science[1], known: [...state.science[1].known, 'engine', 'steel-hulls'], researching: 'submarines' },
      ],
    }
    const loaded = loadGame(JSON.parse(JSON.stringify(saveGame(old, 'free-4', 'small'))))
    // The submarine is a destroyer, and the discovery is known and worked on by its new name.
    expect(loaded?.units.find((one) => one.id === 9)?.weapon).toBe(weaponByKey('destroyer').id)
    expect(loaded?.science[0].known).toEqual([...state.science[0].known, 'bombardment'])
    expect(loaded?.science[1].researching).toBe('bombardment')
  })

  it('brings a save from when there were ironclads and transports up to date', () => {
    const state = played()
    const crew = [1, 2, 3, 4, 5, 6].map((k) => unit(20 + k, 0, at(2, 2)))
    const old = {
      ...state,
      nextId: 40,
      units: [...state.units, unit(9, 0, at(2, 2), Soldier.Operator, 'transport'), ...crew, unit(10, 1, at(6, 6), Soldier.Operator, 'ironclad'), unit(11, 1, at(5, 5), Soldier.Operator, 'transport')],
      science: [{ ...state.science[0], known: [...state.science[0].known, 'ironclads'] }, state.science[1]],
    }
    const loaded = loadGame(JSON.parse(JSON.stringify(saveGame(old, 'free-4', 'small'))))
    const frigate = weaponByKey('frigate').id
    // Each is a frigate. The transport with six aboard has a second frigate beside it, for a frigate carries 4; the empty one has none.
    expect([9, 10, 11].map((id) => loaded?.units.find((one) => one.id === id)?.weapon)).toEqual([frigate, frigate, frigate])
    expect(loaded?.units.filter((one) => one.weapon === frigate).map((one) => [one.id, one.hex])).toEqual([[9, at(2, 2)], [10, at(6, 6)], [11, at(5, 5)], [40, at(2, 2)]])
    expect(loaded?.nextId).toBe(41)
    // Nobody knows Ironclads any more.
    expect(loaded?.science[0].known).toEqual(state.science[0].known)
  })

  it('drops the four discoveries that are gone from a save that knows them or works toward one', () => {
    const state = played()
    const gone = ['herding', 'navigation', 'physics', 'computers']
    const old = {
      ...state,
      science: [
        { ...state.science[0], known: [...state.science[0].known, ...gone] },
        { ...state.science[1], researching: 'herding', beakers: 5 },
      ],
    }
    const loaded = loadGame(JSON.parse(JSON.stringify(saveGame(old, 'free-4', 'small'))))
    // Nobody knows them or works on them; what was stored stays stored, and the rest of the science is as it was.
    expect(loaded?.science[0]).toEqual(state.science[0])
    expect(loaded?.science[1]).toEqual({ ...state.science[1], researching: null, beakers: 5 })
    // A save without them comes back as it went.
    expect(loadGame(JSON.parse(JSON.stringify(saveGame(state, 'free-4', 'small'))))?.science).toEqual(state.science)
  })

  it('turns the biplanes of an old save into attack helicopters, and a city that was building one builds one', () => {
    const state = played()
    expect(state.towns.length).toBeGreaterThan(0)
    const biplane = weaponByKey('biplane').id
    const fighter = weaponByKey('attack-helicopter').id
    const old = {
      ...state,
      units: state.units.map((unit, at) => (at === 0 ? { ...unit, soldier: Soldier.Operator, weapon: biplane } : unit)),
      towns: state.towns.map((town, at) => (at === 0 ? { ...town, build: { kind: 'unit' as const, soldier: Soldier.Operator, weapon: biplane } } : town)),
    }
    const loaded = loadGame(JSON.parse(JSON.stringify(saveGame(old, 'free-4', 'small'))))
    expect(loaded?.units[0]).toMatchObject({ soldier: Soldier.Operator, weapon: fighter })
    expect(loaded?.units.slice(1)).toEqual(state.units.slice(1))
    expect(loaded?.towns[0].build).toEqual({ kind: 'unit', soldier: Soldier.Operator, weapon: fighter })
  })

  it('gives the cities of a save from before the Courthouse a place for one', () => {
    const state = played()
    expect(state.towns.length).toBeGreaterThan(0)
    const old = { ...state, towns: state.towns.map((town) => ({ ...town, buildings: town.buildings.slice(0, 15) })) }
    const loaded = loadGame(JSON.parse(JSON.stringify(saveGame(old, 'free-4', 'small'))))
    expect(loaded?.towns.map((town) => town.buildings.length)).toEqual(state.towns.map(() => BUILDINGS.length))
    expect(loaded?.towns).toEqual(state.towns)
  })

  it('drops the envoys and caravans of a save from when there were some, and the orders for them', () => {
    const state = played()
    expect(state.units.length).toBeGreaterThan(0)
    expect(state.towns.length).toBeGreaterThan(0)
    const first = state.units[0]
    const old = {
      ...state,
      units: [...state.units, { ...first, id: 9001, soldier: 5, weapon: null }, { ...first, id: 9002, soldier: 6, weapon: null }],
      towns: state.towns.map((town, place) => ({ ...town, stirred: 0, build: { kind: 'unit', soldier: place === 0 ? 6 : 5, weapon: null } })),
      embassies: state.nations.map(() => state.nations.map(() => 1)),
    }
    const loaded = loadGame(JSON.parse(JSON.stringify(saveGame(old as unknown as typeof state, 'free-4', 'small'))))
    expect(loaded?.units).toEqual(state.units)
    expect(loaded?.towns.map((town) => town.build)).toEqual(state.towns.map(() => null))
    // The peace it holds was made before the rule: nobody is held to it.
    expect(loaded?.peaceFrom).toBeUndefined()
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
