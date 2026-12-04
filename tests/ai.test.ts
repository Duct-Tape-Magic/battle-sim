import { describe, expect, it } from 'vitest'
import { FIRST_YEAR } from '../src/data/cities.ts'
import { Soldier } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { attackWill, endPlayerTurn, FAIR_CHANCE, guardsOf, HOME_GUARDS, playSide } from '../src/engine/ai/skirmishAi.ts'
import { seedFromString } from '../src/engine/core/rng.ts'
import { Building } from '../src/data/buildings.ts'
import { Improvement } from '../src/data/improvements.ts'
import { runEconomy, runSettlers, siteNear } from '../src/engine/ai/economy.ts'
import { groundAfter, groundOf, restSide, townAt, unitById, winnerOf } from '../src/engine/game/game.ts'
import type { GameState, Ground, Town } from '../src/engine/game/game.ts'
import { cityBar } from '../src/engine/map/development.ts'
import { startSkirmish } from '../src/engine/game/skirmish.ts'
import { developmentAt, planDevelopment } from '../src/engine/map/developmentPlan.ts'
import { generateMap, mapSettings } from '../src/engine/map/generator.ts'
import { numbersOf } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { at, field, game, MIDDLE, settle, settlers, SIZE, toward, town, unit } from './field.ts'

/** The same game with the two sides' home cities set, each holding its own. */
const homes = (state: GameState, mine: number, theirs: number): GameState => ({
  ...state,
  home: [mine, theirs],
  cities: [mine >= 0 ? [mine] : [], theirs >= 0 ? [theirs] : []],
})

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

  it('march on the nearest city that is not their own when they see nobody', () => {
    const ground = settle(field(), at(7, 4))
    const infantry = unit(0, 1, at(1, 4))
    const state = homes(game(infantry, unit(1, 0, at(8, 0))), at(7, 4), -1)
    const turn = playSide(ground, state, 1)
    expect(turn.steps).toHaveLength(1)
    expect(unitById(turn.game, 0)).toMatchObject({ hex: at(3, 4), movesLeft: 0 })
    // With no city to make for and nobody in sight, they stay.
    expect(playSide(field(), game(infantry, unit(1, 0, at(8, 0))), 1).steps).toEqual([])
  })

  it('take a free city by walking in, and go on to the next', () => {
    const free = at(3, 4)
    const ground = settle(field(), free, at(8, 4))
    const cavalry = unit(0, 1, at(1, 4), Soldier.Cavalry, 'sabre-and-lance')
    const state = homes(game(cavalry, unit(1, 0, at(8, 0))), at(8, 4), -1)
    const turn = playSide(ground, state, 1)
    expect(turn.game.cities[1]).toEqual([free])
    const [first] = turn.steps
    expect(first.kind === 'move' && first.captured).toEqual([free])
    // With Movement left it has set off for the next one, the player's.
    expect(turn.steps.length).toBeGreaterThan(1)
    expect(unitById(turn.game, 0)!.hex).not.toBe(free)
  })

  it('halt on the way when a unit comes into sight, and attack it in the same turn if they can', () => {
    const ground = settle(field(), at(8, 4))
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

describe("the computer's money", () => {
  const ground = groundAfter(field(), { kind: 'city', hex: MIDDLE, name: 'Home' })
  /** A game in which the computer holds the city in the middle, as its capital, with this much money. */
  const realm = (home: Town, money: number, ...units: Unit[]): GameState => ({
    ...game(...units),
    home: [-1, MIDDLE],
    cities: [[], [MIDDLE]],
    towns: [home],
    treasury: [0, money],
  })

  it('buys nothing it could not keep', () => {
    // Three citizens pay 18, and its three units already cost 18.
    const state = realm(town(MIDDLE, 3), 1000, unit(0, 1, at(0, 0)), unit(1, 1, at(0, 1)), unit(2, 1, at(0, 2)))
    expect(runEconomy(ground, state, 1)).toBe(state)
  })

  it('buys a Barracks for its capital, one unit of Settlers, and units in turn while its tax covers them', () => {
    const state = realm(town(MIDDLE, 7), 1000, unit(0, 1, at(0, 0)))
    const next = runEconomy(ground, state, 1)
    expect(townAt(next, MIDDLE)!.buildings[Building.Barracks]).toBe(1)
    // The city holds three: the Settlers, then the next two of Infantry, Cavalry, Infantry, Gunners.
    expect(next.orders.map((order) => order.soldier)).toEqual([Soldier.Settlers, Soldier.Cavalry, Soldier.Infantry])
    expect(next.orders.slice(1).every((order) => order.training === 1)).toBe(true)
    expect(townAt(next, MIDDLE)!.citizens).toBe(6)
    expect(next.treasury[1]).toBeLessThan(1000)
    // With Settlers already on order or at work it buys no more.
    const again = runEconomy(ground, { ...next, orders: next.orders.slice(0, 1) }, 1)
    expect(again.orders.filter((order) => order.weapon === null)).toHaveLength(1)
  })

  it('calms a city that is not calm, with the cheapest building that would', () => {
    const state = realm(town(MIDDLE, 8), 150, unit(0, 1, at(0, 0)))
    const next = runEconomy(ground, state, 1)
    expect(townAt(next, MIDDLE)!.buildings[Building.Courthouse]).toBe(1)
    expect(next.treasury[1]).toBe(10)
  })
})

describe("the computer's Settlers", () => {
  const open = groundAfter(field(), { kind: 'city', hex: MIDDLE, name: 'Home' })
  /** The same country with mountains wherever a second city could have stood. */
  const sites = [...Array(SIZE * SIZE).keys()].filter((hex) => cityBar(open.map, open.development, hex) === '')
  const shut: Ground = groundAfter(
    field((map) => {
      for (const hex of sites) map.terrain[hex] = Terrain.Mountain
    }),
    { kind: 'city', hex: MIDDLE, name: 'Home' },
  )
  const realm = (...units: Unit[]): GameState => ({
    ...game(...units),
    home: [-1, MIDDLE],
    cities: [[], [MIDDLE]],
    towns: [town(MIDDLE)],
  })

  it('found a city on a good site within reach', () => {
    const from = toward(open, MIDDLE, 3)
    expect(siteNear(open, realm(), 1, from)).toBeGreaterThanOrEqual(0)
    expect(siteNear(shut, realm(), 1, from)).toBe(-1)
    let state = realm(settlers(0, 1, from))
    let land = open
    for (let turn = 0; turn < 6 && state.cities[1].length < 2; turn++) {
      const went = runSettlers(land, state, 1)
      land = went.ground
      state = restSide(went.game, 1)
    }
    expect(state.cities[1]).toHaveLength(2)
    expect(state.units).toEqual([])
    expect(land.development.cities).toHaveLength(2)
    expect(state.towns[1]).toMatchObject({ hex: state.cities[1][1], citizens: 1 })
  })

  it('improve the land of their cities when there is nowhere to found one', () => {
    const beside = toward(shut, MIDDLE, 3)
    const went = runSettlers(shut, realm(settlers(0, 1, beside)), 1)
    expect(went.ground).toBe(shut)
    expect(unitById(went.game, 0)).toMatchObject({ hex: beside, job: { build: Improvement.Farmland, left: 4 } })
    // At work already, they are left to it.
    expect(runSettlers(shut, went.game, 1).game).toBe(went.game)
  })
})

describe('a city the computer has just taken', () => {
  it('keeps the hunter that took it until it has settled', () => {
    const free = at(3, 4)
    const ground = settle(field(), free, at(8, 4))
    const cavalry = unit(0, 1, at(1, 4), Soldier.Cavalry, 'sabre-and-lance')
    const state: GameState = {
      ...homes(game(cavalry, unit(1, 0, at(8, 0))), at(8, 4), -1),
      towns: [town(free), town(at(8, 4))],
    }
    const turn = playSide(ground, state, 1)
    expect(turn.game.cities[1]).toEqual([free])
    expect(unitById(turn.game, 0)!.hex).toBe(free)
    // Twenty turns on the city is calm without it, and it marches on.
    const later = playSide(ground, { ...restSide(turn.game, 1), turn: 20 }, 1)
    expect(unitById(later.game, 0)!.hex).not.toBe(free)
  })
})

describe('ending the turn', () => {
  it('starts each nation\'s turn with its tax and upkeep, and counts the turn', () => {
    const ground = groundAfter(field(), { kind: 'city', hex: MIDDLE, name: 'Home' })
    const state: GameState = {
      ...game(unit(0, 0, MIDDLE), unit(1, 1, at(0, 0))),
      home: [MIDDLE, -1],
      cities: [[MIDDLE], []],
      // A second city, free, so that holding one is not holding four in five.
      towns: [town(MIDDLE, 3), town(at(8, 8))],
      treasury: [100, 100],
    }
    const end = endPlayerTurn(ground, state)
    expect(end.game.turn).toBe(1)
    expect(end).toMatchObject({ income: 18, upkeep: 6 })
    // The computer has no city: it only pays for its unit.
    expect(end.game.treasury).toEqual([112, 94])
    expect(townAt(end.game, MIDDLE)!.food).toBe(2)
  })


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

  it('takes cities from a player who never moves, and keeps its guard at home', () => {
    let state = startSkirmish(ground)
    expect(state.cities).toEqual([[state.home[0]], [state.home[1]]])
    const guards = guardsOf(state, 1)
    for (let turn = 0; turn < 30 && winnerOf(state) === null; turn++) state = endPlayerTurn(ground, state).game
    // Free cities at first, and in the end the player's own: the game is over.
    expect(state.cities[1].length).toBeGreaterThan(2)
    if (winnerOf(state) === null) {
      for (const id of guards) expect(unitById(state, id)?.hex).toBe(state.home[1])
    } else {
      expect(winnerOf(state)).toBe(1)
      expect(state.cities[0]).toEqual([])
      expect(state.units.every((one) => one.owner === 1)).toBe(true)
    }
    // Every city is held by one side at most.
    const held = [...state.cities[0], ...state.cities[1]]
    expect(new Set(held).size).toBe(held.length)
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
