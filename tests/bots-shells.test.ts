import { describe, expect, it } from 'vitest'
import { Soldier } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { playSide } from '../src/engine/ai/skirmishAi.ts'
import { FIRST_BOTS } from '../src/engine/bots/table.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { Relation } from '../src/engine/game/game.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { at, field, game, settle, town, unit } from './field.ts'

/** A rival's battleship and an enemy city on the shore (decision 213). */
const HOME = at(0, 4)
const THEIRS = at(6, 4)
const ground = settle(
  field((map) => {
    for (let row = 0; row < 9; row++) for (let col = 2; col < 6; col++) map.terrain[at(col, row)] = Terrain.Ocean
  }),
  HOME,
  THEIRS,
)

function turn(citizens: number, relation: number, more: Partial<BotTable['military']> = {}, guarded = false) {
  const start = game(
    unit(1, 0, at(5, 4), Soldier.Operator, 'battleship'),
    unit(2, 0, HOME, Soldier.Defender, 'pike'),
    ...(guarded ? [{ ...unit(3, 1, THEIRS, Soldier.Defender, 'assault-rifle'), fortified: true, dugIn: true }] : []),
  )
  const table: BotTable = { ...FIRST_BOTS, military: { ...FIRST_BOTS.military, attackAt: 99, stormAt: 99, ...more } }
  const relations = [
    [relation, relation],
    [relation, relation],
  ]
  const state: GameState = { ...start, player: -1, home: [HOME, THEIRS], cities: [[HOME], [THEIRS]], towns: [town(HOME, 4), town(THEIRS, citizens)], relations, bots: [table, null] }
  const end = playSide(ground, state, 0)
  return { shots: end.steps.filter((step) => step.kind === 'bomb').length, left: end.game.towns.find((one) => one.hex === THEIRS)?.citizens }
}

describe('a rival with a battleship beside a city with nobody in it', () => {
  it('fires for all its Movement, and spares the last citizen', () => {
    expect(turn(19, Relation.War)).toEqual({ shots: 6, left: 13 })
    expect(turn(3, Relation.War)).toEqual({ shots: 2, left: 1 })
  })

  it('does not at peace, with the number at 0, or on a city with a unit in it', () => {
    expect(turn(19, Relation.Peace)).toEqual({ shots: 0, left: 19 })
    expect(turn(19, Relation.War, { shells: 0 })).toEqual({ shots: 0, left: 19 })
    expect(turn(19, Relation.War, {}, true)).toEqual({ shots: 0, left: 19 })
  })
})
