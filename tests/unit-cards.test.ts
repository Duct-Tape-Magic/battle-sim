import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Soldier } from '../src/data/soldiers.ts'
import { allAt } from '../src/engine/game/game.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { isAloft } from '../src/engine/units/unit.ts'
import { UnitCards } from '../src/ui/UnitCards.tsx'
import { game, MIDDLE, unit } from './field.ts'

/**
 * The list of the units on a hex (11 December 2026): an aircraft in the air
 * is over the hex whoever stands on it, so the player's bomber and a
 * rival's tanks can be on one hex, and each is listed under its own nation.
 */
const nothing = (): void => {}
const cards = (state: GameState, selectedId: number): string =>
  renderToStaticMarkup(
    createElement(UnitCards, {
      game: state,
      units: allAt(state, MIDDLE),
      selectedId: selectedId,
      onSelect: nothing,
      wreckLabel: '',
      onWreck: nothing,
      works: [],
      onWork: nothing,
      foundBar: null,
      onFound: nothing,
      towerBar: null,
      onTower: nothing,
      autoCity: '',
      onAuto: nothing,
      onDisband: nothing,
      homeName: '',
      onRehome: nothing,
      onRearm: nothing,
      errands: [],
      onErrand: nothing,
      bombs: [],
      onBomb: nothing,
      planes: [],
      onBoard: nothing,
      under: [],
      onPickUp: nothing,
      cargo: [],
      onGetOff: nothing,
      onFortify: nothing,
      onSkip: nothing,
      onWait: nothing,
      waits: false,
      keyOf: () => '',
      locked: false,
    }),
  )

describe('the units on a hex where two nations are', () => {
  const bomber = { ...unit(1, 0, MIDDLE, Soldier.Operator, 'bomber'), aloft: 1 }
  const state = game(unit(2, 1, MIDDLE, Soldier.Operator, 'tank'), unit(3, 1, MIDDLE, Soldier.Operator, 'tank'), bomber)

  it('has the bomber in the air over the tanks', () => {
    expect(isAloft(bomber)).toBe(true)
    expect(allAt(state, MIDDLE).map((one) => one.owner)).toEqual([1, 1, 0])
  })

  it('lists the player\'s bomber under the player\'s nation, first, and the tanks under theirs', () => {
    const html = cards(state, 1)
    expect(html).toContain('A · 1 unit')
    expect(html).toContain('B · 2 units')
    expect(html.indexOf('A · 1 unit')).toBeLessThan(html.indexOf('B · 2 units'))
    // The bomber is the player's to order: its orders are shown.
    expect(html).toContain('unit-order')
  })
})
