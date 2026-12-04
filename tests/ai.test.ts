import { describe, expect, it } from 'vitest'
import { FIRST_YEAR } from '../src/data/cities.ts'
import { Soldier } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { attackWill, endPlayerTurn, FAIR_CHANCE, guardsOf, HOME_GUARDS, playSide } from '../src/engine/ai/skirmishAi.ts'
import { seedFromString } from '../src/engine/core/rng.ts'
import { groundOf, restSide, unitById, winnerOf } from '../src/engine/game/game.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { startSkirmish } from '../src/engine/game/skirmish.ts'
import { gridDistance } from '../src/engine/hex/grid.ts'
import { developmentAt, planDevelopment } from '../src/engine/map/developmentPlan.ts'
import { generateMap, mapSettings } from '../src/engine/map/generator.ts'
import { numbersOf } from '../src/engine/units/unit.ts'
import { at, field, game, MIDDLE, toward, unit } from './field.ts'

/** The same game with the two sides' home cities set. */
const homes = (state: GameState, mine: number, theirs: number): GameState => ({ ...state, home: [mine, theirs] })

describe('who wins', () => {
  it('is the last side with any units', () => {
    expect(winnerOf(game(unit(0, 0, MIDDLE), unit(1, 1, at(0, 0))))).toBeNull()
    expect(winnerOf(game(unit(0, 0, MIDDLE), unit(1, 0, at(0, 0))))).toBe(0)
    expect(winnerOf(game(unit(3, 1, MIDDLE)))).toBe(1)
    expect(winnerOf(game())).toBeNull()
  })
})

describe("the computer's guard", () => {
  it('is the two units with the best Defense', () => {
    expect(HOME_GUARDS).toBe(2)
    const state = homes(
      game(
        unit(0, 1, MIDDLE, Soldier.Cavalry, 'sabre-and-lance'),
        unit(1, 1, MIDDLE),
        unit(2, 1, MIDDLE, Soldier.Gunners, 'field-gun'),
        unit(3, 1, at(5, 4), Soldier.Guards),
        unit(4, 1, at(5, 5)),
        unit(5, 0, at(0, 0), Soldier.Guards),
      ),
      at(0, 0),
      MIDDLE,
    )
    expect(guardsOf(state, 1)).toEqual([3, 1])
    // A side with no city to go home to keeps no guard.
    expect(guardsOf(game(unit(0, 1, MIDDLE)), 1)).toEqual([])
  })

  it('goes home, stays there and attacks nobody', () => {
    const ground = field()
    const home = at(6, 4)
    const state = homes(
      game(unit(0, 1, MIDDLE, Soldier.Guards), unit(1, 1, at(7, 4)), unit(2, 0, toward(ground, MIDDLE, 4))),
      at(0, 0),
      home,
    )
    // A unit of the player stands beside the guard, which leaves it alone and goes in.
    const turn = playSide(ground, state, 1)
    expect(turn.steps.every((step) => step.kind === 'move')).toBe(true)
    expect(unitById(turn.game, 0)?.hex).toBe(home)
    expect(unitById(turn.game, 1)?.hex).toBe(home)
    expect(turn.game.units).toHaveLength(3)
    // Once home, nothing more to do.
    expect(playSide(ground, restSide(turn.game, 1), 1).steps).toEqual([])
  })
})

describe("the computer's hunters", () => {
  it('attack a unit beside them when the chance is fair', () => {
    const ground = field()
    expect(FAIR_CHANCE).toBe(0.5)
    const gun = unit(0, 1, MIDDLE, Soldier.Gunners, 'field-gun')
    const state = game(gun, unit(1, 0, toward(ground, MIDDLE, 0)))
    const turn = playSide(ground, state, 1)
    expect(turn.steps[0].kind).toBe('fight')
    if (turn.steps[0].kind !== 'fight') return
    expect(turn.steps[0].report.attacker.id).toBe(0)
    expect(turn.steps[0].report.chance).toBeCloseTo(3 / 4)
    expect(turn.game.units).toHaveLength(1)
  })

  it('pick the unit they are likeliest to beat', () => {
    const ground = field()
    const cavalry = unit(0, 1, MIDDLE, Soldier.Cavalry, 'sabre-and-lance')
    const weak = unit(2, 0, toward(ground, MIDDLE, 3), Soldier.Gunners, 'field-gun')
    const state = game(cavalry, unit(1, 0, toward(ground, MIDDLE, 0), Soldier.Guards), weak)
    const first = playSide(ground, state, 1).steps[0]
    expect(first.kind === 'fight' && first.report.defender.id).toBe(2)
  })

  it('always have the will to attack at an even chance or better, and less and less below it', () => {
    expect(attackWill(1)).toBe(1)
    expect(attackWill(0.5)).toBe(1)
    expect(attackWill(0.4)).toBeCloseTo(0.64)
    expect(attackWill(0.3)).toBeCloseTo(0.36)
    expect(attackWill(0.1)).toBeCloseTo(0.04)
    expect(attackWill(0)).toBe(0)
    for (let chance = 0.02; chance <= 1; chance += 0.02) {
      expect(attackWill(chance)).toBeGreaterThanOrEqual(attackWill(chance - 0.02))
    }
  })

  it('attack at a poor chance only some of the time: about as often as their will says', () => {
    const ground = field((map) => {
      map.terrain[at(5, 4)] = Terrain.Hills
    })
    // Attack 6 against Guards dug in on hills (12): one chance in three, and a will of four in nine.
    const state = game(unit(0, 1, MIDDLE), { ...unit(1, 0, at(5, 4), Soldier.Guards), dugIn: true })
    let attacks = 0
    const games = 2000
    for (let k = 0; k < games; k++) {
      const turn = playSide(ground, { ...state, rng: seedFromString(`nerve ${k}`) }, 1)
      if (turn.steps.length > 0) {
        expect(turn.steps[0].kind).toBe('fight')
        attacks++
      }
    }
    expect(attacks / games).toBeGreaterThan(4 / 9 - 0.04)
    expect(attacks / games).toBeLessThan(4 / 9 + 0.04)
    // The same game always decides the same way.
    expect(playSide(ground, state, 1)).toEqual(playSide(ground, state, 1))
  })

  it('hold where they stand when they will not attack, and attack whatever the chance when told to', () => {
    const ground = field((map) => {
      map.terrain[at(5, 4)] = Terrain.Hills
    })
    const state = game(unit(0, 1, MIDDLE), { ...unit(1, 0, at(5, 4), Soldier.Guards), dugIn: true })
    const held = playSide(ground, state, 1, () => 0)
    expect(held.steps).toEqual([])
    expect(held.game).toBe(state)
    expect(playSide(ground, state, 1, () => 1).steps[0].kind).toBe('fight')
  })

  it('march on the city the player started from when they see nobody', () => {
    const ground = field()
    const infantry = unit(0, 1, at(1, 4))
    const state = homes(game(infantry, unit(1, 0, at(8, 0))), at(7, 4), -1)
    const turn = playSide(ground, state, 1)
    expect(turn.steps).toHaveLength(1)
    expect(unitById(turn.game, 0)).toMatchObject({ hex: at(3, 4), movesLeft: 0 })
    // With no city to make for and nobody in sight, they stay.
    expect(playSide(ground, game(infantry, unit(1, 0, at(8, 0))), 1).steps).toEqual([])
  })

  it('halt on the way when a unit comes into sight, and attack it in the same turn if they can', () => {
    const ground = field()
    const cavalry = unit(0, 1, at(2, 4), Soldier.Cavalry, 'sabre-and-lance')
    // The player's gun stands beside the way to the city, out of sight at first.
    const gun = unit(1, 0, toward(ground, at(5, 4), 1), Soldier.Gunners, 'field-gun')
    const state = homes(game(cavalry, gun), at(8, 4), -1)
    const turn = playSide(ground, state, 1)
    expect(turn.steps.map((step) => step.kind)).toEqual(['move', 'fight'])
    const [march, fight] = turn.steps
    expect(march.kind === 'move' && march.path).toEqual([at(2, 4), at(3, 4), at(4, 4), at(5, 4)])
    expect(fight.kind === 'fight' && fight.report.defender.id).toBe(1)
  })

  it('send the hardest hitters in first', () => {
    const ground = field()
    const target = unit(9, 0, MIDDLE, Soldier.Guards)
    const infantry = unit(0, 1, toward(ground, MIDDLE, 0))
    const gun = unit(1, 1, toward(ground, MIDDLE, 3), Soldier.Gunners, 'field-gun')
    const first = playSide(ground, game(infantry, gun, target), 1).steps[0]
    expect(first.kind === 'fight' && first.report.attacker.id).toBe(1)
  })
})

describe('ending the turn', () => {
  it('digs in the units of the player that stayed put before the computer attacks them', () => {
    const ground = field()
    const mine = unit(0, 0, MIDDLE, Soldier.Guards)
    const gun = unit(1, 1, toward(ground, MIDDLE, 0), Soldier.Gunners, 'field-gun')
    const end = endPlayerTurn(ground, game(mine, gun))
    expect(end.rested.units[0].dugIn).toBe(true)
    // Attack 12 against Guards dug in (9, not 6): the gun attacks, and meets them dug in.
    expect(end.steps).toHaveLength(1)
    const hard = end.steps[0]
    expect(hard.kind === 'fight' && hard.report.defense).toBe(9)
    expect(end.game.units.every((one) => one.movesLeft === numbersOf(one).movement)).toBe(true)
    // Against plain infantry, dug in (6), it is fair, and the report shows the digging in.
    const soft = endPlayerTurn(ground, game(unit(0, 0, MIDDLE), gun))
    expect(soft.steps).toHaveLength(1)
    const step = soft.steps[0]
    expect(step.kind === 'fight' && step.report.bonuses).toEqual([{ label: 'Dug in', percent: 50 }])
  })

  it('moves nobody once the game is won', () => {
    const ground = field()
    const alone = game(unit(0, 0, MIDDLE))
    const end = endPlayerTurn(ground, alone)
    expect(end.steps).toEqual([])
    expect(winnerOf(end.game)).toBe(0)
    expect(end.game.turn).toBe(0)
  })
})

describe('a skirmish against the computer', () => {
  const map = generateMap(mapSettings('lost-garrison-63', 'small'))
  const ground = groundOf(map, developmentAt(planDevelopment(map), FIRST_YEAR))

  it('brings its hunters to a player who never moves, and keeps its guard at home', () => {
    let state = startSkirmish(ground)
    const guards = guardsOf(state, 1)
    let fights = 0
    for (let turn = 0; turn < 30 && winnerOf(state) === null; turn++) {
      const end = endPlayerTurn(ground, state)
      fights += end.steps.filter((step) => step.kind === 'fight').length
      state = end.game
    }
    expect(fights).toBeGreaterThan(0)
    for (const id of guards) expect(unitById(state, id)?.hex).toBe(state.home[1])
    // What is left of the hunters has come most of the way.
    const apart = gridDistance(map, state.home[0], state.home[1])
    const hunters = state.units.filter((one) => one.owner === 1 && !guards.includes(one.id))
    for (const one of hunters) expect(gridDistance(map, one.hex, state.home[0])).toBeLessThan(apart / 2)
  })

  it('plays the same way every time', () => {
    const play = (): GameState => {
      let state = startSkirmish(ground)
      for (let turn = 0; turn < 10; turn++) state = endPlayerTurn(ground, state).game
      return state
    }
    expect(play()).toEqual(play())
  })
})
