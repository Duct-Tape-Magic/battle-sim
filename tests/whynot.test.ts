import { describe, expect, it } from 'vitest'
import { Relation } from '../src/engine/game/game.ts'
import { attackHex } from '../src/engine/units/battle.ts'
import { moveUnit } from '../src/engine/units/movement.ts'
import { whyNot } from '../src/ui/whyNot.ts'
import { at, field, game, MIDDLE, toward, unit } from './field.ts'

const EAST = at(5, 4)
const PEACE = [
  [Relation.Peace, Relation.Peace],
  [Relation.Peace, Relation.Peace],
]

describe('an order the rules refuse', () => {
  const ground = field()

  it('says nothing about an attack or a move that is allowed', () => {
    const state = game(unit(0, 0, MIDDLE), unit(1, 1, EAST))
    expect(attackHex(ground, state, 0, EAST)).not.toBeNull()
    expect(whyNot(ground, state, state.units[0], EAST)).toBeNull()
    const free = toward(ground, MIDDLE, 3)
    expect(moveUnit(ground, state, 0, free)).not.toBeNull()
    expect(whyNot(ground, state, state.units[0], free)).toBeNull()
  })

  it('says a nation at peace cannot be attacked, and where to declare war', () => {
    const state = { ...game(unit(0, 0, MIDDLE), unit(1, 1, EAST)), relations: PEACE }
    expect(attackHex(ground, state, 0, EAST)).toBeNull()
    const why = whyNot(ground, state, state.units[0], EAST)
    expect(why).toContain('at peace with')
    expect(why).toContain('Nations window')
  })

  it('says an enemy two hexes off must be come up to first', () => {
    const far = at(6, 4)
    const state = game(unit(0, 0, MIDDLE), unit(1, 1, far))
    expect(attackHex(ground, state, 0, far)).toBeNull()
    expect(whyNot(ground, state, state.units[0], far)).toContain('only the hex beside it')
  })

  it('says a unit with no Movement left must wait a turn', () => {
    const spent = { ...unit(0, 0, MIDDLE), movesLeft: 0 }
    const state = game(spent, unit(1, 1, EAST))
    expect(attackHex(ground, state, 0, EAST)).toBeNull()
    expect(whyNot(ground, state, spent, EAST)).toContain('no Movement left')
    expect(whyNot(ground, state, spent, toward(ground, MIDDLE, 3))).toContain('no Movement left')
  })

  it('says the enemy holds the ground between two hexes beside it, unless your own units are there', () => {
    // With one step to make, the hex beside both the unit and the enemy is shut to it.
    const tired = { ...unit(0, 0, MIDDLE), movesLeft: 1 }
    const round = toward(ground, MIDDLE, 1)
    const state = game(tired, unit(1, 1, EAST))
    expect(moveUnit(ground, state, 0, round)).toBeNull()
    expect(whyNot(ground, state, tired, round)).toContain('Enemy units stand beside')
    // With a unit of its own already there it may join it, and nothing is said.
    const joined = game(tired, unit(1, 1, EAST), unit(2, 0, round))
    expect(moveUnit(ground, joined, 0, round)).not.toBeNull()
    expect(whyNot(ground, joined, tired, round)).toBeNull()
    // Away from the enemy there is nothing to say either.
    expect(whyNot(ground, state, tired, toward(ground, MIDDLE, 3))).toBeNull()
  })
})
