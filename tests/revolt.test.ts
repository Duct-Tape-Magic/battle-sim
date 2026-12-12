import { describe, expect, it } from 'vitest'
import { REVOLT_TURNS } from '../src/data/economy.ts'
import { playSide } from '../src/engine/ai/skirmishAi.ts'
import { allOnAuto, setAuto } from '../src/engine/city/build.ts'
import { inDisorder, landOf } from '../src/engine/city/city.ts'
import { goOver, revoltsTo, riotsOf } from '../src/engine/city/revolt.ts'
import { startSide } from '../src/engine/city/turn.ts'
import { groundAfter, holderOf, Relation, townAt } from '../src/engine/game/game.ts'
import type { GameState, Ground, Town } from '../src/engine/game/game.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { at, field, game, town, unit } from './field.ts'

const HOME = at(0, 4)
const FAR = at(8, 4)
const THEIRS = at(4, 0)

function land(): Ground {
  let ground = field()
  for (const [hex, name] of [[HOME, 'Home'], [FAR, 'Far'], [THEIRS, 'Theirs']] as const) ground = groundAfter(ground, { kind: 'city', hex, name })
  return ground
}

const PEACE = [
  [Relation.Peace, Relation.Peace],
  [Relation.Peace, Relation.Peace],
]

const ground = land()

/** A city whose citizens were all put on the land by hand: with more than three of them it is in disorder. */
const byHand = (hex: number, citizens: number): Town => ({ ...town(hex, citizens), auto: false, worked: landOf(ground, hex).slice(0, citizens) })

/** The first nation holds Home and Far, the second Theirs; they are at war. Far is in disorder. */
function world(...units: Unit[]): GameState {
  return {
    ...game(...units),
    home: [HOME, THEIRS],
    cities: [[HOME, FAR], [THEIRS]],
    towns: [town(HOME), byHand(FAR, 5), town(THEIRS)],
    treasury: [200, 200],
  }
}

/** The start of the first nation's turn, so many times over. */
function turns(start: GameState, count: number): { game: GameState; ground: Ground; events: ReturnType<typeof startSide>['events'] } {
  let now = { game: start, ground, events: [] as ReturnType<typeof startSide>['events'] }
  for (let k = 0; k < count; k++) now = startSide(now.ground, now.game, 0)
  return now
}

describe('a city in disorder', () => {
  it('counts the turns it is found so, and on the third goes over to the nation its own is at war with', () => {
    const state = world()
    expect(inDisorder(ground, state, townAt(state, FAR)!)).toBe(true)
    expect(REVOLT_TURNS).toBe(3)
    const one = turns(state, 1)
    expect(riotsOf(one.game, FAR)).toBe(1)
    expect(one.events).toContainEqual({ kind: 'riots', hex: FAR, turns: 1 })
    const two = turns(state, 2)
    expect(riotsOf(two.game, FAR)).toBe(2)
    expect(holderOf(two.game, FAR)).toBe(0)
    const three = turns(state, 3)
    expect(holderOf(three.game, FAR)).toBe(1)
    expect(three.events).toContainEqual({ kind: 'revolt', hex: FAR, to: 1, units: 0 })
    // Its new holder places its citizens: it is in order, and counts from nothing.
    const gone = townAt(three.game, FAR)!
    expect(gone).toMatchObject({ auto: true, worked: [], build: null })
    expect(gone.riots).toBeUndefined()
    expect(inDisorder(three.ground, three.game, gone)).toBe(false)
    expect(three.game.cities).toEqual([[HOME], [THEIRS, FAR]])
  })

  it('stays with a nation at war with nobody, and goes over once it is at war', () => {
    const quiet = { ...world(), relations: PEACE }
    expect(revoltsTo(quiet, 0)).toEqual([])
    expect(revoltsTo(world(), 0)).toEqual([1])
    const four = turns(quiet, 4)
    expect(holderOf(four.game, FAR)).toBe(0)
    expect(riotsOf(four.game, FAR)).toBe(4)
    expect(four.events).toContainEqual({ kind: 'riots', hex: FAR, turns: 4 })
    const war = startSide(four.ground, { ...four.game, relations: world().relations }, 0)
    expect(holderOf(war.game, FAR)).toBe(1)
  })

  it('counts from nothing again once it is back in order', () => {
    const two = turns(world(), 2)
    const calm = setAuto(two.ground, two.game, 0, FAR, true)
    const next = startSide(two.ground, calm, 0)
    expect(townAt(next.game, FAR)!.riots).toBeUndefined()
    expect(holderOf(next.game, FAR)).toBe(0)
    // A city on auto is never in disorder, however big.
    const big = { ...world(), towns: [town(HOME), { ...town(FAR, 12), auto: true }, town(THEIRS)] }
    expect(inDisorder(ground, big, townAt(big, FAR)!)).toBe(false)
  })

  it('takes with it the units in it and the units it built, wherever they are', () => {
    const open = at(6, 4)
    const shared = at(2, 4)
    const homed = (one: Unit, home: number): Unit => ({ ...one, home })
    const state = world(
      // In the city, built by Home.
      homed(unit(0, 0, FAR), HOME),
      // Built by the city: alone in the open, in Home, and in the open beside a unit that stays.
      homed(unit(1, 0, open), FAR),
      homed(unit(2, 0, HOME), FAR),
      homed(unit(3, 0, shared), FAR),
      homed(unit(4, 0, shared), HOME),
      // The other nation's own.
      homed(unit(5, 1, THEIRS), THEIRS),
    )
    const gone = goOver(ground, state, FAR, 1)
    expect(gone.units).toBe(4)
    const now = (id: number) => gone.game.units.find((one) => one.id === id)!
    expect(now(0)).toMatchObject({ owner: 1, hex: FAR, home: FAR })
    expect(now(1)).toMatchObject({ owner: 1, hex: open, home: FAR })
    // One that stood in another city, or with a unit that stays, comes to the city.
    expect(now(2)).toMatchObject({ owner: 1, hex: FAR, home: FAR })
    expect(now(3)).toMatchObject({ owner: 1, hex: FAR, home: FAR })
    expect(now(4)).toMatchObject({ owner: 0, hex: shared, home: HOME })
    expect(now(5)).toMatchObject({ owner: 1, hex: THEIRS })
    expect(holderOf(gone.game, FAR)).toBe(1)
  })
})

describe('a rival', () => {
  it('leaves the placing of citizens to every city of its own, so none is in disorder and none revolts', () => {
    const theirs = { ...world(), towns: [town(HOME), town(FAR), byHand(THEIRS, 6)] }
    expect(inDisorder(ground, theirs, townAt(theirs, THEIRS)!)).toBe(true)
    const set = allOnAuto(ground, theirs, 1)
    expect(townAt(set.game, THEIRS)!.auto).toBe(true)
    expect(inDisorder(set.ground, set.game, townAt(set.game, THEIRS)!)).toBe(false)
    // Its whole turn does the same.
    const played = playSide(ground, theirs, 1)
    expect(townAt(played.game, THEIRS)!.auto).toBe(true)
    expect(inDisorder(played.ground, played.game, townAt(played.game, THEIRS)!)).toBe(false)
  })
})
