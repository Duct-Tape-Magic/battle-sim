import { describe, expect, it } from 'vitest'
import { Improvement } from '../src/data/improvements.ts'
import { FOREST_SHARE_START } from '../src/data/land.ts'
import { NATIONS } from '../src/data/nations.ts'
import { Terrain } from '../src/data/terrain.ts'
import { landOf } from '../src/engine/city/city.ts'
import { groundAfter, groundOf, takeCity, townAt } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { startGame } from '../src/engine/game/start.ts'
import { emptyDevelopment, hasWaterNextDoor } from '../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../src/engine/map/generator.ts'
import { SPECIAL_RESOURCE } from '../src/engine/map/types.ts'
import { cityForest, forestFor, forestPlan, forestWork, nationForest, setCityForest, setNationForest } from '../src/engine/units/forest.ts'
import { autoBuild, autoSettle, workOn } from '../src/engine/units/settlers.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { field, game, MIDDLE, settlers, town } from './field.ts'

const HOME = MIDDLE

/** A city in the middle of a field of one kind of land, reshaped by `change`. Nothing on it is a special resource. */
function country(terrain: number, change?: Parameters<typeof field>[0]): Ground {
  return groundAfter(
    field((map) => {
      map.terrain.fill(terrain)
      map.specials.fill(0)
      change?.(map)
    }),
    { kind: 'city', hex: HOME, name: 'Home' },
  )
}

/** A game in which the player holds the city in the middle, with this share for the nation. */
function realm(share: number | null, ...units: Unit[]): GameState {
  const held: GameState = { ...game(...units), home: [HOME, -1], cities: [[HOME], []], towns: [town(HOME)] }
  return share === null ? held : { ...held, forestShare: share }
}

const PLAINS = country(Terrain.Plains)
const WOODS = country(Terrain.Forest)
const LAND = landOf(PLAINS, HOME)
/** The six hexes beside the city: its land is listed nearest first. */
const BESIDE = LAND.slice(0, 6)

describe('the share of forest Settlers on auto keep', () => {
  it('is nothing until it is set: forest is left alone, as it always was', () => {
    const none = realm(null)
    expect(nationForest(none)).toBeNull()
    expect(forestPlan(WOODS, none, 0, HOME)).toBeNull()
    for (const hex of LAND) expect(autoBuild(WOODS, none, 0, hex)).toBeNull()
  })

  it('starts at 30% in a game a person plays, and at nothing when the computer plays every nation', () => {
    const map = generateMap(mapSettings('forest-share', 'small'))
    const ground = groundOf(map, emptyDevelopment(map))
    const roster = NATIONS.slice(0, 2).map((n) => ({ name: n.name, color: n.color, leader: n.leader, personality: n.personality }))
    expect(startGame(ground, { nations: roster, player: 0, difficulty: 0 }).forestShare).toBe(FOREST_SHARE_START)
    expect(startGame(ground, { nations: roster, player: -1, difficulty: 0 }).forestShare).toBeUndefined()
  })

  it('plants forest on open land up to the share, and no further', () => {
    const state = realm(30)
    const plan = forestPlan(PLAINS, state, 0, HOME)!
    expect(plan).toMatchObject({ open: LAND.length, forest: 0, aim: Math.round(0.3 * LAND.length), clear: [] })
    expect(plan.plant).toHaveLength(plan.aim)
    // The six hexes beside the city have its water and can be farmed: the forest goes further out.
    for (const hex of plan.plant) expect(BESIDE).not.toContain(hex)
    for (const hex of LAND) {
      const build = autoBuild(PLAINS, state, 0, hex)
      if (plan.plant.includes(hex)) expect(build).toBe('plant')
      else if (BESIDE.includes(hex)) expect(build).toBe(Improvement.Farmland)
      else expect(build).not.toBe('plant')
    }
  })

  it('clears forest down to the share, and no further', () => {
    const state = realm(30)
    const plan = forestPlan(WOODS, state, 0, HOME)!
    expect(plan).toMatchObject({ open: LAND.length, forest: LAND.length, plant: [] })
    expect(plan.clear).toHaveLength(LAND.length - plan.aim)
    for (const hex of LAND) expect(autoBuild(WOODS, state, 0, hex)).toBe(plan.clear.includes(hex) ? 'clear' : null)
  })

  it('does nothing where the land is at the share already', () => {
    const mixed = country(Terrain.Plains, (map) => {
      for (const hex of LAND.slice(0, 5)) map.terrain[hex] = Terrain.Forest
    })
    expect(forestPlan(mixed, realm(30), 0, HOME)).toMatchObject({ forest: 5, aim: 5, clear: [], plant: [] })
  })

  it('clears first the forest that could be farmed, and plants first the land that could not', () => {
    const wet = LAND[LAND.length - 1]
    const watered = (terrain: number) =>
      country(terrain, (map) => {
        map.rivers[wet] = 1
      })
    // Two to clear: both beside the city, which has water for farmland.
    const two = forestPlan(WOODS, realm(90), 0, HOME)!.clear
    expect(two).toHaveLength(2)
    for (const hex of two) expect(BESIDE).toContain(hex)
    // Seven to clear: the six beside the city and one by the river, far as it is.
    const rivered = watered(Terrain.Forest)
    const seven = forestPlan(rivered, realm(60), 0, HOME)!.clear
    expect(seven).toHaveLength(7)
    for (const hex of BESIDE) expect(seven).toContain(hex)
    const seventh = seven.find((hex) => !BESIDE.includes(hex))!
    expect(hasWaterNextDoor(rivered.map, rivered.development, rivered.neighbors, seventh)).toBe(true)
    // A few to plant: none beside the city and not the one by the river, which is farmed.
    const plan = forestPlan(watered(Terrain.Plains), realm(30), 0, HOME)!
    expect(plan.plant).toHaveLength(plan.aim)
    const plains = watered(Terrain.Plains)
    for (const hex of plan.plant) expect(hasWaterNextDoor(plains.map, plains.development, plains.neighbors, hex)).toBe(false)
    expect(autoBuild(watered(Terrain.Plains), realm(30), 0, wet)).toBe(Improvement.Farmland)
  })

  it('plants jungle and wetland before any open land', () => {
    const jungle = LAND[LAND.length - 1]
    const ground = country(Terrain.Plains, (map) => {
      map.terrain[jungle] = Terrain.Jungle
    })
    expect(forestPlan(ground, realm(10), 0, HOME)!.plant[0]).toBe(jungle)
  })

  it('never changes a hex with a special resource, and does not count it', () => {
    const game = LAND[0]
    const ground = country(Terrain.Forest, (map) => {
      map.specials[game] = SPECIAL_RESOURCE
    })
    const plan = forestPlan(ground, realm(0), 0, HOME)!
    expect(plan.open).toBe(LAND.length - 1)
    expect(plan.clear).toHaveLength(LAND.length - 1)
    expect(plan.clear).not.toContain(game)
    expect(forestWork(ground, realm(0), 0, game)).toBeNull()
    const horses = country(Terrain.Plains, (map) => {
      map.specials[game] = SPECIAL_RESOURCE
    })
    expect(forestPlan(horses, realm(100), 0, HOME)!.plant).not.toContain(game)
  })

  it('needs Farming to clear and Bronze working to plant', () => {
    const knowing = (...known: string[]): GameState => ({ ...realm(30), science: [{ known, researching: null, beakers: 0 }, realm(30).science[1]] })
    expect(forestPlan(WOODS, knowing('bronze-working'), 0, HOME)!.clear).toEqual([])
    expect(forestPlan(WOODS, knowing('farming'), 0, HOME)!.clear.length).toBeGreaterThan(0)
    expect(forestPlan(PLAINS, knowing('farming'), 0, HOME)!.plant).toEqual([])
    expect(forestPlan(PLAINS, knowing('bronze-working'), 0, HOME)!.plant.length).toBeGreaterThan(0)
  })

  it('counts the work Settlers have in hand as done', () => {
    const before = forestPlan(PLAINS, realm(30), 0, HOME)!
    const first = before.plant[0]
    const planting: Unit = { ...settlers(0, 0, first), job: { build: 'plant', left: 4 } }
    const after = forestPlan(PLAINS, realm(30, planting), 0, HOME)!
    expect(after.plant).toHaveLength(before.plant.length - 1)
    expect(after.plant).not.toContain(first)
    const felling: Unit = { ...settlers(0, 0, LAND[0]), job: { build: 'clear', left: 2 } }
    const cleared = forestPlan(WOODS, realm(30, felling), 0, HOME)!
    expect(cleared.clear).toHaveLength(forestPlan(WOODS, realm(30), 0, HOME)!.clear.length - 1)
    expect(cleared.clear).not.toContain(LAND[0])
  })

  it('is the player\'s alone: a rival\'s Settlers leave forest alone', () => {
    const theirs: GameState = { ...realm(30), home: [-1, HOME], cities: [[], [HOME]] }
    expect(forestFor(theirs, 1, HOME)).toBeNull()
    expect(forestPlan(WOODS, theirs, 1, HOME)).toBeNull()
    for (const hex of LAND) expect(autoBuild(WOODS, theirs, 1, hex)).toBeNull()
  })
})

describe('a city\'s own share of forest', () => {
  it('follows the nation until it is set, then goes its own way, and can follow the nation again', () => {
    const state = realm(30)
    expect(cityForest(townAt(state, HOME)!)).toBe('nation')
    expect(forestFor(state, 0, HOME)).toBe(30)
    const own = setCityForest(state, 0, HOME, 80)
    expect(forestFor(own, 0, HOME)).toBe(80)
    expect(forestFor(setNationForest(own, 10), 0, HOME)).toBe(80)
    const alone = setCityForest(own, 0, HOME, null)
    expect(cityForest(townAt(alone, HOME)!)).toBeNull()
    expect(forestPlan(WOODS, alone, 0, HOME)).toBeNull()
    const back = setCityForest(alone, 0, HOME, 'nation')
    expect(townAt(back, HOME)).toEqual(townAt(state, HOME))
    expect(forestFor(setNationForest(back, 10), 0, HOME)).toBe(10)
  })

  it('can keep a share where the nation leaves forest alone', () => {
    const state = setCityForest(realm(null), 0, HOME, 50)
    expect(nationForest(state)).toBeNull()
    expect(forestPlan(WOODS, state, 0, HOME)!.aim).toBe(Math.round(0.5 * LAND.length))
    expect(setNationForest(realm(30), null).forestShare).toBeUndefined()
  })

  it('is not another nation\'s to set, and is gone when the city changes hands', () => {
    const state = realm(30)
    expect(setCityForest(state, 1, HOME, 80)).toBe(state)
    const taken = takeCity(setCityForest(state, 0, HOME, 80), 1, HOME)
    expect(townAt(taken, HOME)!.forestShare).toBeUndefined()
  })
})

describe('Settlers on auto with a share of forest', () => {
  /** Turns of two Settlers on auto for the city in the middle. Returns how the land ended and how often its kind was changed. */
  function tend(start: Ground, share: number, turns: number): { ground: Ground; game: GameState; changed: number } {
    const tending = (id: number): Unit => ({ ...settlers(id, 0, LAND[id]), tends: HOME })
    let now = { ground: start, game: realm(share, tending(0), tending(1)) }
    for (let turn = 0; turn < turns; turn++) {
      let state: GameState = { ...now.game, units: now.game.units.map((one) => ({ ...one, movesLeft: 2 })) }
      for (const one of state.units) state = autoSettle(now.ground, state, one.id)
      now = workOn(now.ground, state, 0)
    }
    return { ...now, changed: now.game.changes.filter((change) => change.kind === 'terrain').length }
  }

  it('plant a city of plains up to its share and then stop', () => {
    const end = tend(PLAINS, 30, 80)
    const plan = forestPlan(end.ground, end.game, 0, HOME)!
    expect(plan).toMatchObject({ forest: plan.aim, clear: [], plant: [] })
    expect(end.changed).toBe(plan.aim)
  })

  it('clear a city of forest down to its share and then stop', () => {
    const end = tend(WOODS, 70, 80)
    const plan = forestPlan(end.ground, end.game, 0, HOME)!
    expect(plan).toMatchObject({ forest: plan.aim, clear: [], plant: [] })
    expect(end.changed).toBe(LAND.length - plan.aim)
  })
})
