import { describe, expect, it } from 'vitest'
import { Improvement, improvementDef } from '../src/data/improvements.ts'
import { Terrain } from '../src/data/terrain.ts'
import { landOf } from '../src/engine/city/city.ts'
import { startSide } from '../src/engine/city/turn.ts'
import { groundAfter, groundOf, townAt, unitById } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { canTakeRoad, cityBar, emptyDevelopment, landAfter } from '../src/engine/map/development.ts'
import { moveUnit } from '../src/engine/units/movement.ts'
import {
  autoBuild,
  autoCityFor,
  autoSettle,
  landLeft,
  foundBar,
  foundCity,
  nameFor,
  orderWork,
  setAutoSettlers,
  worksFor,
} from '../src/engine/units/settlers.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { at, field, game, KNOWN, MIDDLE, settlers, toward, town, unit } from './field.ts'

const HOME = MIDDLE

/** The field with a city in the middle that works the land around it. */
function country(change?: Parameters<typeof field>[0]): Ground {
  return groundAfter(field(change), { kind: 'city', hex: HOME, name: 'Home' })
}

/** A game in which the first nation holds the city in the middle. */
function realm(...units: Unit[]): GameState {
  return { ...game(...units), home: [HOME, -1], cities: [[HOME], []], towns: [town(HOME)] }
}

const builds = (ground: Ground, one: Unit, state: GameState = game(one)) => worksFor(ground, state, one).map((work) => work.build)
/** A game to ask what a nation of the tests has discovered. */
const KNOWING = game()

describe('what Settlers can build', () => {
  const ground = country()
  const beside = toward(ground, HOME, 0)
  const far = at(0, 4)

  it('is a road where one can start, and the improvements the land takes', () => {
    // Beside the city: a road can start, and the city is water enough for farmland.
    expect(builds(ground, settlers(0, 0, beside))).toEqual(['road', Improvement.Farmland, Improvement.Fort])
    // Out in the open there is no road to join and no water.
    expect(builds(ground, settlers(0, 0, far))).toEqual([Improvement.Fort])
    expect(canTakeRoad(ground.map, ground.development, ground.neighbors, far)).toBe(false)
    const woods = country((map) => {
      map.terrain[far] = Terrain.Forest
    })
    expect(builds(woods, settlers(0, 0, far))).toContain(Improvement.LumberCamp)
  })

  it('waits on discoveries: farmland on farming, a mine on mining, a lumber camp on bronze working, a fort on masonry', () => {
    const one = settlers(0, 0, beside)
    const knowing = (...known: string[]): GameState => ({ ...game(one), science: [{ known, researching: null, beakers: 0 }, KNOWN] })
    // A nation that has discovered nothing can only lay roads.
    expect(builds(ground, one, knowing())).toEqual(['road'])
    expect(builds(ground, one, knowing('farming'))).toEqual(['road', Improvement.Farmland])
    expect(builds(ground, one, knowing('masonry'))).toEqual(['road', Improvement.Fort])
    expect(orderWork(ground, knowing(), 0, Improvement.Farmland)).toBeNull()
    expect(orderWork(ground, knowing('farming'), 0, Improvement.Farmland)).not.toBeNull()
    // Auto Settlers do the same.
    expect(autoBuild(ground, knowing(), 0, beside)).toBe('road')
    expect(autoBuild(ground, knowing('farming'), 0, beside)).toBe(Improvement.Farmland)
    for (const [improvement, key] of [
      [Improvement.Farmland, 'farming'],
      [Improvement.Mine, 'mining'],
      [Improvement.LumberCamp, 'bronze-working'],
      [Improvement.Fort, 'masonry'],
    ] as const) {
      expect(improvementDef(improvement).discovery).toBe(key)
    }
  })

  it('is nothing in a city, nothing on improved land but a road, and nothing for other units', () => {
    expect(builds(ground, settlers(0, 0, HOME))).toEqual([])
    expect(builds(ground, unit(0, 0, beside))).toEqual([])
    const farmed = groundAfter(ground, { kind: 'improve', hex: beside, improvement: Improvement.Farmland })
    expect(builds(farmed, settlers(0, 0, beside))).toEqual(['road'])
  })
})

describe('an order to build', () => {
  const ground = country()
  const beside = toward(ground, HOME, 0)

  it('uses up the Movement of the turn and takes a fixed number of turns', () => {
    const state = realm(settlers(0, 0, beside))
    const next = orderWork(ground, state, 0, Improvement.Farmland) as GameState
    expect(unitById(next, 0)).toMatchObject({ movesLeft: 0, job: { build: Improvement.Farmland, left: 4 } })
    expect((orderWork(ground, state, 0, 'road') as GameState).units[0].job).toEqual({ build: 'road', left: 2 })
    // Not what the land takes, and not without Movement.
    expect(orderWork(ground, state, 0, Improvement.Mine)).toBeNull()
    expect(orderWork(ground, next, 0, 'road')).toBeNull()
  })

  it('is carried out over the turns that follow, and then the land changes', () => {
    let state = orderWork(ground, realm(settlers(0, 0, beside)), 0, 'road') as GameState
    let land = ground
    const first = startSide(land, state, 0)
    expect(unitById(first.game, 0)!.job).toEqual({ build: 'road', left: 1 })
    expect(first.ground).toBe(land)
    state = first.game
    const second = startSide(land, state, 0)
    land = second.ground
    expect(unitById(second.game, 0)!.job).toBeNull()
    expect(land.development.roads[beside]).not.toBe(0)
    expect(land.development.roads[HOME]).not.toBe(0)
    expect(second.game.changes).toEqual([{ kind: 'road', hex: beside }])
    expect(second.events).toContainEqual({ kind: 'built', unit: unitById(state, 0), build: 'road' })
    // The other nation's turn does not move the work on.
    expect(startSide(ground, state, 1).game.units[0].job).toEqual({ build: 'road', left: 1 })
  })

  it('builds an improvement the city can then work for 3', () => {
    let state = orderWork(ground, realm(settlers(0, 0, beside)), 0, Improvement.Farmland) as GameState
    let land = ground
    for (let turn = 0; turn < 4; turn++) {
      const next = startSide(land, state, 0)
      state = next.game
      land = next.ground
    }
    expect(land.development.improvements[beside]).toBe(Improvement.Farmland)
    expect(state.changes).toEqual([{ kind: 'improve', hex: beside, improvement: Improvement.Farmland }])
  })

  it('is abandoned when the Settlers march off', () => {
    const working = orderWork(ground, realm(settlers(0, 0, beside)), 0, 'road') as GameState
    const rested = { ...working, units: working.units.map((one) => ({ ...one, movesLeft: 2 })) }
    const moved = moveUnit(ground, rested, 0, toward(ground, beside, 0))!
    expect(unitById(moved.game, 0)!.job).toBeNull()
  })
})

describe('founding a city', () => {
  const ground = country()
  const site = at(0, 4)

  it('needs land a city can stand on, four hexes from every other city, and Movement left', () => {
    expect(foundBar(ground, settlers(0, 0, site))).toBe('')
    expect(foundBar(ground, settlers(0, 0, at(1, 4)))).toBe('too close to Home')
    expect(foundBar(ground, settlers(0, 0, HOME))).toBe('a city stands here')
    expect(foundBar(ground, { ...settlers(0, 0, site), movesLeft: 0 })).toBe('no Movement left')
    expect(foundBar(ground, unit(0, 0, site))).toBe('only Settlers found cities')
    const peak = country((map) => {
      map.terrain[site] = Terrain.Mountain
    })
    expect(cityBar(peak.map, peak.development, site)).toBe('no city can stand on this land')
  })

  it('makes the first city a nation founds its capital and its home, named in the nation\'s own style', () => {
    const empty = field()
    const state = game(settlers(0, 0, site), settlers(1, 1, at(7, 7)))
    expect(state.home).toEqual([-1, -1])
    const first = foundCity(empty, state, 0)!
    const capital = first.ground.development.cities[0]
    expect(capital).toMatchObject({ hex: site, capital: true, region: 0, name: nameFor(empty, site, 0) })
    expect(first.game.home).toEqual([site, -1])
    expect(first.game.changes).toEqual([{ kind: 'city', hex: site, name: capital.name, capital: true, region: 0 }])
    // The other nation's first city is its own capital, in its own region.
    const second = foundCity(first.ground, first.game, 1)!
    expect(second.ground.development.cities[1]).toMatchObject({ hex: at(7, 7), capital: true, region: 1 })
    expect(second.game.home).toEqual([site, at(7, 7)])
    // The land as a saved game rebuilds it is the same.
    expect(landAfter(empty.map, empty.development, empty.neighbors, second.game.changes)).toEqual(second.ground.development)
  })

  it('uses up the Settlers and leaves a town of one citizen that their nation holds', () => {
    const state = realm(settlers(0, 0, site), unit(1, 0, HOME))
    const founded = foundCity(ground, state, 0)!
    expect(founded.game.units.map((one) => one.id)).toEqual([1])
    expect(founded.game.cities).toEqual([[HOME, site], []])
    expect(townAt(founded.game, site)).toMatchObject({ citizens: 1, food: 0, auto: true })
    const city = founded.ground.development.cities[founded.ground.development.cityAt[site]]
    expect(city).toMatchObject({ hex: site, capital: false, name: nameFor(ground, site) })
    expect(city.name).not.toBe('Home')
    expect(landOf(founded.ground, site).length).toBeGreaterThan(0)
    expect(founded.game.changes).toEqual([{ kind: 'city', hex: site, name: city.name, region: 0 }])
    // It is not the capital: the nation has a home already.
    expect(founded.game.home).toEqual([HOME, -1])
    // Nothing changed in the game it came from, and Settlers that cannot found a city do nothing.
    expect(state.towns).toHaveLength(1)
    expect(foundCity(ground, realm(settlers(0, 0, at(1, 4))), 0)).toBeNull()
  })

  it('takes the land that lies nearer to the new city than to the old', () => {
    const near = at(2, 4)
    expect(ground.development.workedBy[near]).toBe(0)
    const founded = foundCity(ground, realm(settlers(0, 0, site)), 0)!
    expect(founded.ground.development.workedBy[near]).toBe(0)
    expect(founded.ground.development.workedBy[at(1, 4)]).toBe(1)
    expect(landOf(founded.ground, HOME)).not.toContain(at(1, 4))
  })
})

describe('the land of a game', () => {
  it('is the land it began on with every change carried out again in order', () => {
    const start = field()
    let ground = start
    const changes = [
      { kind: 'city', hex: HOME, name: 'Home' },
      { kind: 'road', hex: toward(start, HOME, 0) },
      { kind: 'improve', hex: toward(start, HOME, 1), improvement: Improvement.Farmland },
      { kind: 'wreck', hex: toward(start, HOME, 1) },
      { kind: 'city', hex: at(0, 4), name: 'Far' },
    ] as const
    for (const change of changes) ground = groundAfter(ground, change)
    const again = landAfter(start.map, emptyDevelopment(start.map), start.neighbors, changes)
    expect(again).toEqual(ground.development)
    expect(again.cities.map((city) => city.name)).toEqual(['Home', 'Far'])
    expect(again.improvements[toward(start, HOME, 1)]).toBe(Improvement.None)
    // A change that no longer fits leaves the land as it was.
    expect(groundAfter(ground, { kind: 'city', hex: HOME, name: 'Twice' })).toBe(ground)
    expect(groundAfter(ground, { kind: 'road', hex: at(8, 8) })).toBe(ground)
    expect(groundOf(start.map, again).neighbors).toEqual(start.neighbors)
  })
})

describe('Settlers on auto', () => {
  const ground = country()
  const beside = toward(ground, HOME, 0)
  /** Settlers on auto for the city in the middle. */
  const tending = (id: number, hex: number): Unit => ({ ...settlers(id, 0, hex), tends: HOME })

  it('build farmland before a mine before a lumber camp, and then a road where a road brings Trade', () => {
    expect(autoBuild(ground, KNOWING, 0, beside)).toBe(Improvement.Farmland)
    expect(autoBuild(ground, KNOWING, 0, at(0, 0))).toBeNull()
    const farmed = groundAfter(ground, { kind: 'improve', hex: beside, improvement: Improvement.Farmland })
    expect(autoBuild(farmed, KNOWING, 0, beside)).toBe('road')
    expect(autoBuild(groundAfter(farmed, { kind: 'road', hex: beside }), KNOWING, 0, beside)).toBeNull()
    expect(landLeft(ground, KNOWING, 0, HOME)).toBe(true)
  })

  it('work for one city: the nearest their nation holds when they are put on auto', () => {
    const far = at(0, 4)
    const two = foundCity(ground, realm(settlers(0, 0, far), settlers(1, 0, at(1, 4)), settlers(2, 0, beside)), 0)!
    expect(autoCityFor(two.ground, two.game, unitById(two.game, 1)!)).toBe(far)
    expect(autoCityFor(two.ground, two.game, unitById(two.game, 2)!)).toBe(HOME)
    const state = setAutoSettlers(two.ground, two.game, 1, true)
    expect(unitById(state, 1)!.tends).toBe(far)
    // Taken off auto they drop the work auto gave them.
    const working = autoSettle(two.ground, state, 1)
    expect(unitById(setAutoSettlers(two.ground, working, 1, false), 1)).toMatchObject({ tends: -1, job: null })
    // Only Settlers go on auto, and only for a nation with a city.
    const soldiers = realm(unit(0, 0, beside))
    expect(setAutoSettlers(ground, soldiers, 0, true)).toBe(soldiers)
    const homeless = game(settlers(0, 0, beside))
    expect(setAutoSettlers(ground, homeless, 0, true)).toBe(homeless)
  })

  it('start at once on land of their city that could give more', () => {
    const next = autoSettle(ground, realm(tending(0, beside)), 0)
    expect(unitById(next, 0)).toMatchObject({ hex: beside, job: { build: Improvement.Farmland, left: 4 } })
  })

  it('walk to the nearest such land, and leave the land of other cities alone', () => {
    const from = at(0, 4)
    const next = autoSettle(ground, realm(tending(0, from)), 0)
    const walked = unitById(next, 0)!
    expect(walked.hex).not.toBe(from)
    expect(walked.job).toBeNull()
    // Settlers under orders do nothing by themselves.
    const ordered = realm(settlers(0, 0, beside))
    expect(autoSettle(ground, ordered, 0)).toBe(ordered)
    // Told which cities to look after, as the computer's are, they go to work there.
    expect(unitById(autoSettle(ground, ordered, 0, [HOME]), 0)!.job).toEqual({ build: Improvement.Farmland, left: 4 })
  })

  it('go about it by themselves at the start of each turn', () => {
    const turn = startSide(ground, realm(tending(0, beside)), 0)
    expect(unitById(turn.game, 0)).toMatchObject({ tends: HOME, job: { build: Improvement.Farmland, left: 4 } })
  })

  it('come off auto, and say so, when their city has nothing left to improve', () => {
    let land = ground
    while (landLeft(land, KNOWING, 0, HOME)) {
      const hex = landOf(land, HOME).find((one) => autoBuild(land, KNOWING, 0, one) !== null) as number
      const build = autoBuild(land, KNOWING, 0, hex)
      land = groundAfter(land, build === 'road' ? { kind: 'road', hex } : { kind: 'improve', hex, improvement: build as number })
    }
    const state = realm(tending(0, beside))
    const turn = startSide(land, state, 0)
    expect(unitById(turn.game, 0)).toMatchObject({ tends: -1, job: null, hex: beside })
    expect(turn.events).toContainEqual({ kind: 'idle', unit: unitById(state, 0), hex: HOME })
  })

  it('come off auto without a word when their city is lost', () => {
    const lost = { ...realm(tending(0, beside)), cities: [[], [HOME]] }
    const turn = startSide(ground, lost, 0)
    expect(unitById(turn.game, 0)!.tends).toBe(-1)
    expect(turn.events).toEqual([])
  })
})
