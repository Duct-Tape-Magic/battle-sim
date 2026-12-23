import { describe, expect, it } from 'vitest'
import { Relation } from '../src/engine/game/game.ts'
import { attackHex, targetsOf } from '../src/engine/units/battle.ts'
import { shellCity, shellTargets } from '../src/engine/units/shelling.ts'
import { moveUnit } from '../src/engine/units/movement.ts'
import { shownDefender } from '../src/ui/stacks.ts'
import { whyNot } from '../src/ui/whyNot.ts'
import { at, field, game, MIDDLE, settle, toward, town, unit } from './field.ts'
import { Soldier } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'

const EAST = at(5, 4)
const PEACE = [
  [Relation.Peace, Relation.Peace],
  [Relation.Peace, Relation.Peace],
]

describe('a ship at an enemy city', () => {
  // Ocean to the west, and the city of nation 1 on the shore.
  const shore = (under: number) =>
    settle(
      field((map) => {
        for (let row = 0; row < 9; row++) for (let col = 0; col < 4; col++) map.terrain[at(col, row)] = Terrain.Ocean
        map.terrain[MIDDLE] = under
      }),
      MIDDLE,
    )
  const held = (...units: Parameters<typeof game>) => ({ ...game(...units), cities: [[], [MIDDLE]], towns: [town(MIDDLE, 19)] })
  const tank = unit(1, 1, MIDDLE, Soldier.Operator, 'tank')

  it('kills a citizen with each shot while nobody is in the city, beside it and as far as a destroyer fires', () => {
    const ground = shore(Terrain.Grassland)
    for (const [key, col] of [['destroyer', 3], ['destroyer', 1], ['battleship', 3], ['frigate', 3]] as const) {
      const ship = unit(0, 0, at(col, 4), Soldier.Operator, key)
      const state = held(ship)
      expect(attackHex(ground, state, 0, MIDDLE)).toBeNull()
      expect(shellTargets(ground, state, ship)).toEqual([MIDDLE])
      const after = shellCity(ground, state, 0, MIDDLE)!
      expect(after.report.won).toBe(true)
      expect(after.game.towns[0].citizens).toBe(18)
      expect(after.game.units[0]).toMatchObject({ movesLeft: ship.movesLeft - 1, wins: 0 })
      // No dice, and no fight in the record.
      expect(after.game.rng).toEqual(state.rng)
      expect(after.game.fights).toBeUndefined()
      expect(whyNot(ground, state, ship, MIDDLE)).toBeNull()
      // With a garrison it is a fight instead.
      expect(shellTargets(ground, held(ship, tank), ship)).toEqual([])
      expect(attackHex(ground, held(ship, tank), 0, MIDDLE)).not.toBeNull()
    }
  })

  it('does not fire out of range, with no Movement, at peace, on its own cities, or from anything but a ship', () => {
    const ground = shore(Terrain.Grassland)
    const none = (one: ReturnType<typeof unit>, change = {}) => expect(shellCity(ground, { ...held(one), ...change }, 0, MIDDLE)).toBeNull()
    none(unit(0, 0, at(0, 4), Soldier.Operator, 'destroyer'))
    none(unit(0, 0, at(2, 4), Soldier.Operator, 'battleship'))
    none({ ...unit(0, 0, at(3, 4), Soldier.Operator, 'destroyer'), movesLeft: 0 })
    none(unit(0, 0, at(3, 4), Soldier.Operator, 'destroyer'), { relations: PEACE })
    none(unit(0, 0, at(3, 4), Soldier.Operator, 'destroyer'), { cities: [[MIDDLE], []] })
    none(unit(0, 0, at(5, 4), Soldier.Operator, 'howitzer'))
  })

  it('leaves the last citizen, and says so', () => {
    const ground = shore(Terrain.Grassland)
    const ship = unit(0, 0, at(3, 4), Soldier.Operator, 'destroyer')
    const last = { ...held(ship), towns: [town(MIDDLE, 1)] }
    expect(shellCity(ground, last, 0, MIDDLE)).toBeNull()
    expect(whyNot(ground, last, ship, MIDDLE)).toContain('last citizen')
  })

  it('fires on a city hidden by trees, and looks the same before it whether anybody is in it or not', () => {
    const ship = unit(0, 0, at(2, 4), Soldier.Operator, 'destroyer')
    const ground = shore(Terrain.Jungle)
    for (const citizens of [19, 1]) {
      const towns = [town(MIDDLE, citizens)]
      for (const state of [{ ...held(ship), towns }, { ...held(ship, tank), towns }]) {
        expect([...targetsOf(ground, state, ship), ...shellTargets(ground, state, ship)]).toEqual([MIDDLE])
        expect(whyNot(ground, state, ship, MIDDLE)).toBeNull()
      }
      expect(attackHex(ground, { ...held(ship, tank), towns }, 0, MIDDLE)?.report.defender.id).toBe(1)
      const shot = shellCity(ground, { ...held(ship), towns }, 0, MIDDLE)
      expect(shot?.report.won).toBe(citizens > 1)
      expect(shot?.game.towns[0].citizens).toBe(Math.max(1, citizens - 1))
    }
  })

  it('is told of a unit hidden by trees only if the player knows of it', () => {
    const ship = unit(0, 0, at(2, 4), Soldier.Operator, 'destroyer')
    const ground = field((map) => {
      map.terrain[ship.hex] = Terrain.Ocean
      map.terrain[MIDDLE] = Terrain.Forest
    })
    const state = game(ship, tank)
    expect(whyNot(ground, state, ship, MIDDLE)).toBeNull()
    expect(whyNot(ground, state, ship, MIDDLE, () => true)).toContain('forest hides the enemy')
  })
})

describe('who is shown in a fight', () => {
  const ground = settle(field(), MIDDLE)
  const plane = { ...unit(0, 0, at(3, 4), Soldier.Operator, 'jet-bomber'), aloft: 0 }
  const tank = unit(1, 1, MIDDLE, Soldier.Operator, 'tank')
  const city = (...units: Parameters<typeof game>) => ({ ...game(...units), cities: [[], [MIDDLE]], towns: [town(MIDDLE)] })

  it('is the gun or the aircraft that is fought, not the tank that came first', () => {
    for (const key of ['air-defense', 'jet-bomber']) {
      const other = unit(2, 1, MIDDLE, Soldier.Operator, key)
      const fight = attackHex(ground, city(plane, tank, other), 0, MIDDLE)
      expect(fight?.report.stack[0].id).toBe(1)
      expect(shownDefender(fight!.report)).toEqual({ unit: other, count: 2 })
    }
  })

  it('is alone if it came up from another base', () => {
    expect(shownDefender({ defender: tank, stack: [plane, plane], intercepted: true }).count).toBe(1)
  })
})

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
