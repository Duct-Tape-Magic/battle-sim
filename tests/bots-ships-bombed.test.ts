import { describe, expect, it } from 'vitest'
import { Soldier } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { playSide } from '../src/engine/ai/skirmishAi.ts'
import { FIRST_BOTS } from '../src/engine/bots/table.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { TRAINED_BOTS } from '../src/engine/bots/trained.ts'
import { Relation } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { loadGame, saveGame } from '../src/engine/game/save.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { at, field, game, settle, town, unit } from './field.ts'

/**
 * A rival's aircraft and an enemy ship that cannot shoot them down (23
 * December 2026): the user's carriers lay off a rival with 128 jet bombers
 * for 15 turns and none took off, for it asked of a carrier the chance it
 * asks of any attack. With `shipAt` it asks less: a failed attack costs fuel alone.
 */
const HOME = at(1, 4)
const THEIRS = at(8, 0)
const OFF = at(4, 4)
const asks = (more: Partial<BotTable['military']>): BotTable => ({ ...FIRST_BOTS, military: { ...FIRST_BOTS.military, attackAt: 46, ...more } })
const craft = (id: number, owner: number, hex: number, weapon: string): Unit => unit(id, owner, hex, Soldier.Operator, weapon)

function world(table: BotTable, relation: number, ...theirs: Unit[]): { ground: Ground; state: GameState } {
  const ground = settle(
    field((map) => {
      for (let row = 0; row < 9; row++) for (let col = 3; col < 8; col++) map.terrain[at(col, row)] = Terrain.Coast
    }),
    HOME,
    THEIRS,
  )
  const start = game(craft(1, 0, HOME, 'jet-bomber'), unit(2, 0, HOME, Soldier.Defender, 'pike'), ...theirs)
  const relations = [
    [relation, relation],
    [relation, relation],
  ]
  const state: GameState = { ...start, player: -1, home: [HOME, THEIRS], cities: [[HOME], [THEIRS]], towns: [{ ...town(HOME, 4), port: true }, town(THEIRS, 2)], treasury: [5000, 0], relations, bots: [table, null] }
  return { ground, state }
}
const attacks = ({ ground, state }: { ground: Ground; state: GameState }): number[] =>
  playSide(ground, state, 0).steps.flatMap((step) => (step.kind === 'fight' && step.report.attacker.id === 1 ? [step.report.hex] : []))

describe('a rival with bombers and an enemy ship off its coast', () => {
  const carrier = craft(3, 1, OFF, 'aircraft-carrier')

  it('attacks a carrier at the low chance it has, and never did without the number', () => {
    expect(attacks(world(asks({ shipAt: undefined }), Relation.War, carrier))).toEqual([])
    const struck = attacks(world(asks({ shipAt: 10 }), Relation.War, carrier))
    expect(struck.length).toBeGreaterThan(0)
    expect(new Set(struck)).toEqual(new Set([OFF]))
  })

  it('loses no aircraft by it', () => {
    const { ground, state } = world(asks({ shipAt: 10 }), Relation.War, carrier)
    expect(playSide(ground, state, 0).game.units.some((one) => one.id === 1)).toBe(true)
  })

  it('leaves it alone at peace, and at a chance under the one it asks', () => {
    expect(attacks(world(asks({ shipAt: 10 }), Relation.Peace, carrier))).toEqual([])
    expect(attacks(world(asks({ shipAt: 40 }), Relation.War, carrier))).toEqual([])
  })

  it('asks as much as ever of what is no ship', () => {
    // A gun made for aircraft on the shore: it would shoot the bomber down.
    const gun = unit(4, 1, at(2, 4), Soldier.Defender, 'air-defense')
    expect(attacks(world(asks({ shipAt: 10, attackAt: 99 }), Relation.War, gun))).toEqual([])
  })
})

describe('the level 5 rival', () => {
  it('does so, in a game saved before it did too', () => {
    const table = TRAINED_BOTS[TRAINED_BOTS.length - 1]
    expect(table.military.shipAt).toBe(10)
    const { shipAt: _, ...before } = table.military
    const { state } = world({ ...table, military: before }, Relation.War)
    expect(loadGame(JSON.parse(JSON.stringify(saveGame({ ...state, player: 0 }, 'test', 'small'))))?.bots?.[0]?.military).toEqual(table.military)
  })
})
