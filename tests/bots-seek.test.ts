import { describe, expect, it } from 'vitest'
import { Soldier } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { playSide } from '../src/engine/ai/skirmishAi.ts'
import { wayTo } from '../src/engine/bots/invasion.ts'
import { isSeeking, seaScoutsOf } from '../src/engine/bots/share.ts'
import { FIRST_BOTS } from '../src/engine/bots/table.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { TRAINED_BOTS } from '../src/engine/bots/trained.ts'
import { Relation, unitById } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { loadGame, saveGame } from '../src/engine/game/save.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { at, field, game, settle, town, unit } from './field.ts'

/**
 * A nation that has met another and knows no city of it (23 December 2026):
 * a rival with 128 cities was at war with a player it had never found, its
 * one exploring ship lying beside a carrier it could not beat. With
 * `seekScouts` it sends more ships to look, and one that explores looks on.
 */
const HOME = at(2, 4)
const THEIRS = at(7, 0)
const OFF_HOME = at(3, 4)
const BESIDE = at(4, 4)
const seeks: BotTable = { ...FIRST_BOTS, military: { ...FIRST_BOTS.military, seaScouts: 1, seekScouts: 3 } }
const ship = (id: number, owner: number, hex: number, weapon: string): Unit => unit(id, owner, hex, Soldier.Operator, weapon)

/** Two shores with a strait between. Nation 0, in the west, has seen the columns up to the middle of the strait, and none of the east. */
function world(relation: number, table: BotTable, ...units: Unit[]): { ground: Ground; state: GameState } {
  const ground = settle(
    field((map) => {
      for (let row = 0; row < 9; row++) for (let col = 3; col < 7; col++) map.terrain[at(col, row)] = Terrain.Coast
    }),
    HOME,
    THEIRS,
  )
  const seen = new Uint8Array(81)
  for (let row = 2; row < 9; row++) for (let col = 0; col < 6; col++) seen[at(col, row)] = 1
  const start = game(...units)
  const state: GameState = {
    ...start,
    player: -1,
    turn: 100,
    home: [HOME, THEIRS],
    cities: [[HOME], [THEIRS]],
    towns: [{ ...town(HOME, 4), port: true }, { ...town(THEIRS, 2), port: true }],
    treasury: [500, 0],
    explored: [seen, new Uint8Array(81).fill(1)],
    relations: [
      [relation, relation],
      [relation, relation],
    ],
    bots: [table, null],
  }
  return { ground, state }
}

describe('a nation that has met another and not found it', () => {
  it('is seeking while it knows no city of it, and not when it has met nobody or knows one', () => {
    const { ground, state } = world(Relation.War, seeks)
    expect(isSeeking(ground, state, 0, seeks)).toBe(true)
    expect(isSeeking(ground, world(Relation.Peace, seeks).state, 0, seeks)).toBe(true)
    expect(isSeeking(ground, world(Relation.Unmet, seeks).state, 0, seeks)).toBe(false)
    const seen = state.explored[0].slice()
    seen[THEIRS] = 1
    expect(isSeeking(ground, { ...state, explored: [seen, state.explored[1]] }, 0, seeks)).toBe(false)
    // A nation with no city left has none to find, and a table without the number never seeks.
    expect(isSeeking(ground, { ...state, cities: [[HOME], []] }, 0, seeks)).toBe(false)
    expect(isSeeking(ground, state, 0, FIRST_BOTS)).toBe(false)
    // With one of its three cities known: enough for a table that asks one, too few for a table that asks half.
    const third: GameState = { ...state, explored: [seen, state.explored[1]], cities: [[HOME], [THEIRS, at(8, 3), at(8, 6)]] }
    expect(isSeeking(ground, third, 0, seeks)).toBe(false)
    expect(isSeeking(ground, third, 0, { ...seeks, military: { ...seeks.military, seekKnow: 50 } })).toBe(true)
  })

  it('has more of its ships explore', () => {
    const { state } = world(Relation.War, seeks)
    expect(seaScoutsOf(state, 0, seeks, true)).toBe(3)
    expect(seaScoutsOf(state, 0, seeks, false)).toBe(1)
    expect(seaScoutsOf(state, 0, FIRST_BOTS, true)).toBe(1)
  })

  it('sends its warship on past an enemy it cannot beat, where it used to lie beside it', () => {
    const units = [ship(1, 0, OFF_HOME, 'destroyer'), ship(2, 1, BESIDE, 'aircraft-carrier'), unit(3, 0, HOME, Soldier.Defender, 'pike')]
    const timid = { ...seeks, military: { ...seeks.military, attackAt: 99 } }
    const old = world(Relation.War, { ...timid, military: { ...timid.military, seekScouts: 0 } }, ...units)
    const stays = playSide(old.ground, old.state, 0).game
    expect(unitById(stays, 1)?.hex).toBe(OFF_HOME)
    const now = world(Relation.War, timid, ...units)
    const goes = playSide(now.ground, now.state, 0).game
    expect(unitById(goes, 1)?.hex).not.toBe(OFF_HOME)
    const known = (state: GameState): number => state.explored[0].reduce((sum, one) => sum + one, 0)
    expect(known(goes)).toBeGreaterThan(known(stays))
  })
})

describe('the level 5 rival', () => {
  it('seeks with three ships, in a game saved before it did too', () => {
    const table = TRAINED_BOTS[TRAINED_BOTS.length - 1]
    expect(table.military.seekScouts).toBe(3)
    const { seekScouts: _scouts, seekKnow: _know, invadeAshore: _ashore, shipAt: _ship, ...before } = table.military
    const { state } = world(Relation.War, { ...table, military: before })
    const saved = JSON.parse(JSON.stringify(saveGame({ ...state, player: 0 }, 'test', 'small')))
    expect(loadGame(saved)?.bots?.[0]?.military).toEqual(table.military)
    // A table that never sent more ships while alone is left as it was.
    const plain = world(Relation.War, { ...FIRST_BOTS, military: { ...FIRST_BOTS.military, seekScouts: undefined } })
    const kept = JSON.parse(JSON.stringify(saveGame({ ...plain.state, player: 0 }, 'test', 'small')))
    expect(loadGame(kept)?.bots?.[0]?.military.seekScouts).toBeUndefined()
  })
})

describe('an invasion with a foothold over the sea', () => {
  it('goes on by ship until the share of its force its table asks is ashore', () => {
    // It holds a second city on the far shore, and its army stands at home.
    const FOOTHOLD = at(7, 7)
    const army = [0, 1, 2, 3].map((id) => unit(10 + id, 0, HOME))
    const { ground: bare, state: start } = world(Relation.War, seeks, ...army)
    const ground = settle(bare, FOOTHOLD)
    const all = new Uint8Array(81).fill(1)
    const state: GameState = { ...start, explored: [all, all], cities: [[HOME, FOOTHOLD], [THEIRS]], towns: [...start.towns, town(FOOTHOLD)] }
    expect(wayTo(ground, state, 0, 1, army)?.bySea).toBe(false)
    expect(wayTo(ground, state, 0, 1, army, 50)).toMatchObject({ bySea: true, muster: HOME })
    const ashore = army.map((one, order) => (order < 2 ? { ...one, hex: FOOTHOLD } : one))
    expect(wayTo(ground, state, 0, 1, ashore, 50)).toMatchObject({ bySea: false, muster: FOOTHOLD })
  })
})
