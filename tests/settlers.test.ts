import { SPECIAL_RESOURCE } from '../src/engine/map/types.ts'
import { describe, expect, it } from 'vitest'
import { Improvement, improvementDef } from '../src/data/improvements.ts'
import { CLEAR_DISCOVERY, PLANT_DISCOVERY } from '../src/data/land.ts'
import { Terrain } from '../src/data/terrain.ts'
import { landOf, outputOf, yieldOf } from '../src/engine/city/city.ts'
import { startSide } from '../src/engine/city/turn.ts'
import { groundAfter, groundOf, townAt, unitById } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { canTakeRoad, cityBar, emptyDevelopment, landAfter, worldAfter } from '../src/engine/map/development.ts'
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
  workOn,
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
/** The hex east of the city. */
const BESIDE = toward(field(), HOME, 0)

/** The country with other land on the hex east of the city. Its soil is plain there: grassland made of it gives no Production. */
function countryWith(terrain: number): Ground {
  return country((map) => {
    map.terrain[BESIDE] = terrain
    map.specials[BESIDE] = 0
  })
}

/** A game in which the first nation has made only these discoveries. */
function knowingOnly(one: Unit, ...known: string[]): GameState {
  return { ...game(one), science: [{ known, researching: null, beakers: 0 }, KNOWN] }
}

/** So many turns of work for the first nation's Settlers. */
function work(ground: Ground, state: GameState, turns: number): { game: GameState; ground: Ground } {
  let now = { game: state, ground }
  for (let turn = 0; turn < turns; turn++) now = workOn(now.ground, now.game, 0)
  return now
}

/** The same game with every unit rested. */
const rested = (state: GameState): GameState => ({ ...state, units: state.units.map((one) => ({ ...one, movesLeft: 2 })) })

describe('what Settlers can build', () => {
  const ground = country()
  const beside = toward(ground, HOME, 0)
  const far = at(0, 4)

  it('is a road where one can start, the improvements the land takes, and a change to the land itself', () => {
    // Beside the city: a road can start, and the city is water enough for farmland. Grassland takes a fort
    // but no mine, and a forest can be planted on it.
    expect(builds(ground, settlers(0, 0, beside))).toEqual(['road', Improvement.Farmland, Improvement.Fort, 'plant'])
    // Out in the open there is no road to join and no water.
    expect(builds(ground, settlers(0, 0, far))).toEqual([Improvement.Fort, 'plant'])
    expect(canTakeRoad(ground.map, ground.development, ground.neighbors, far)).toBe(false)
    // A forest takes a fort and can be cleared. Nobody builds a lumber camp any more.
    const woods = country((map) => {
      map.terrain[far] = Terrain.Forest
    })
    expect(builds(woods, settlers(0, 0, far))).toEqual([Improvement.Fort, 'clear'])
    // A mine goes in hills, mountains and desert; farmland in hills too, where there is water.
    const as = (terrain: number, hex: number) =>
      builds(
        country((map) => {
          map.terrain[hex] = terrain
        }),
        settlers(0, 0, hex),
      )
    expect(as(Terrain.Hills, beside)).toEqual(['road', Improvement.Farmland, Improvement.Mine, Improvement.Fort])
    expect(as(Terrain.Hills, far)).toEqual([Improvement.Mine, Improvement.Fort])
    expect(as(Terrain.Mountain, far)).toEqual([Improvement.Mine, Improvement.Fort])
    expect(as(Terrain.Desert, far)).toEqual([Improvement.Mine, Improvement.Fort])
  })

  it('is farmland on a hex with a river through it or through a hex beside it', () => {
    const river = at(1, 1)
    const wet = country((map) => {
      map.rivers[river] = 1
    })
    const next = toward(wet, river, 0)
    const beyond = toward(wet, next, 0)
    // No road to join out here: farmland, a fort and a forest.
    expect(builds(wet, settlers(0, 0, river))).toEqual([Improvement.Farmland, Improvement.Fort, 'plant'])
    expect(builds(wet, settlers(0, 0, next))).toEqual([Improvement.Farmland, Improvement.Fort, 'plant'])
    // Two hexes from the river there is no water,
    expect(builds(wet, settlers(0, 0, beyond))).toEqual([Improvement.Fort, 'plant'])
    // until the farmland between brings it.
    const farmed = groundAfter(wet, { kind: 'improve', hex: next, improvement: Improvement.Farmland })
    expect(builds(farmed, settlers(0, 0, beyond))).toEqual([Improvement.Farmland, Improvement.Fort, 'plant'])
    // With no river the same hexes are dry.
    expect(builds(ground, settlers(0, 0, river))).toEqual([Improvement.Fort, 'plant'])
    expect(builds(ground, settlers(0, 0, next))).toEqual([Improvement.Fort, 'plant'])
  })

  it('lay a railroad on auto wherever it brings more of something: on farmland for its Food', () => {
    // Plain grassland beside the city, farmed and with a road: 3 Food, no Production, 1 Trade. Half again of the Food is 1
    // more (1.5 rounded down), so the railroad is worth laying, though it brings no Production.
    const farmed = groundAfter(
      groundAfter(
        country((map) => {
          map.terrain[BESIDE] = Terrain.Grassland
          map.specials[BESIDE] = 0
        }),
        { kind: 'improve', hex: BESIDE, improvement: Improvement.Farmland },
      ),
      { kind: 'road', hex: BESIDE },
    )
    expect(yieldOf(farmed, BESIDE)).toMatchObject({ food: 3, trade: 1 })
    expect(yieldOf(farmed, BESIDE).production).toBeLessThan(2)
    expect(autoBuild(farmed, knowingOnly(settlers(0, 0, BESIDE), 'farming', 'railroad'), 0, BESIDE)).toBe('rail')
    // Plain grassland gives 2 Food even without it: 3 with a railroad. Hills with no mine give 1 Food and nothing else, and
    // half again of 1 rounds down to nothing: no railroad there.
    const grass = groundAfter(
      country((map) => {
        map.terrain[BESIDE] = Terrain.Grassland
        map.specials[BESIDE] = 0
      }),
      { kind: 'road', hex: BESIDE },
    )
    expect(autoBuild(grass, knowingOnly(settlers(0, 0, BESIDE), 'railroad'), 0, BESIDE)).toBe('rail')
    const hills = groundAfter(
      country((map) => {
        map.terrain[BESIDE] = Terrain.Hills
        map.specials[BESIDE] = 0
      }),
      { kind: 'road', hex: BESIDE },
    )
    expect(yieldOf(hills, BESIDE)).toEqual({ food: 1, production: 0, trade: 0 })
    expect(autoBuild(hills, knowingOnly(settlers(0, 0, BESIDE), 'railroad'), 0, BESIDE)).toBeNull()
  })

  it('waits on discoveries: farmland on farming, a mine on mining, a fort on masonry', () => {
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
      [Improvement.Fort, 'masonry'],
    ] as const) {
      expect(improvementDef(improvement).discovery).toBe(key)
    }
    // A mine waits on mining where the land takes one: in hills.
    const hills = country((map) => {
      map.terrain[beside] = Terrain.Hills
    })
    expect(builds(hills, one, knowing('farming'))).toEqual(['road', Improvement.Farmland])
    expect(builds(hills, one, knowing('mining'))).toEqual(['road', Improvement.Mine])
    // A lumber camp waits on nothing, and goes on no land: no discovery brings it.
    expect(improvementDef(Improvement.LumberCamp)).toMatchObject({ discovery: null, terrains: [] })
    const woods = country((map) => {
      map.terrain[beside] = Terrain.Forest
    })
    expect(builds(woods, one, game(one))).not.toContain(Improvement.LumberCamp)
  })

  it('is nothing in a city, no second improvement on improved land, and nothing for other units', () => {
    expect(builds(ground, settlers(0, 0, HOME))).toEqual([])
    expect(builds(ground, unit(0, 0, beside))).toEqual([])
    // Improved land takes a road still, and the land itself can still be changed: a forest planted over the farmland.
    const farmed = groundAfter(ground, { kind: 'improve', hex: beside, improvement: Improvement.Farmland })
    expect(builds(farmed, settlers(0, 0, beside))).toEqual(['road', 'plant'])
  })
})

describe('an order to build', () => {
  const ground = country()
  const beside = toward(ground, HOME, 0)

  it('uses up the Movement of the turn and takes a number of turns fixed by the work and the land', () => {
    const state = realm(settlers(0, 0, beside))
    // Farmland takes 5 turns on grassland.
    const next = orderWork(ground, state, 0, Improvement.Farmland) as GameState
    expect(unitById(next, 0)).toMatchObject({ movesLeft: 0, job: { build: Improvement.Farmland, left: 5 } })
    expect((orderWork(ground, state, 0, 'road') as GameState).units[0].job).toEqual({ build: 'road', left: 2 })
    // Not what the land takes (grassland takes no mine), and not without Movement.
    expect(orderWork(ground, state, 0, Improvement.Mine)).toBeNull()
    expect(orderWork(ground, next, 0, 'road')).toBeNull()
    // In hills farmland and a mine both take 10 turns, and a road the same 2.
    const hills = country((map) => {
      map.terrain[beside] = Terrain.Hills
    })
    expect((orderWork(hills, state, 0, Improvement.Farmland) as GameState).units[0].job).toEqual({ build: Improvement.Farmland, left: 10 })
    expect((orderWork(hills, state, 0, Improvement.Mine) as GameState).units[0].job).toEqual({ build: Improvement.Mine, left: 10 })
    expect((orderWork(hills, state, 0, 'road') as GameState).units[0].job).toEqual({ build: 'road', left: 2 })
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
    // Farmland on grassland takes 5 turns: after 4 it is not there yet.
    for (let turn = 0; turn < 4; turn++) {
      const next = startSide(land, state, 0)
      state = next.game
      land = next.ground
    }
    expect(land.development.improvements[beside]).toBe(Improvement.None)
    expect(unitById(state, 0)!.job).toEqual({ build: Improvement.Farmland, left: 1 })
    const last = startSide(land, state, 0)
    state = last.game
    land = last.ground
    expect(land.development.improvements[beside]).toBe(Improvement.Farmland)
    expect(state.changes).toEqual([{ kind: 'improve', hex: beside, improvement: Improvement.Farmland }])
    // Rich grassland gives 2 Food and 1 Production, and farmland 1 Food more: 3 Food.
    expect(yieldOf(ground, beside)).toEqual({ food: 2, production: 1, trade: 0 })
    expect(yieldOf(land, beside)).toEqual({ food: 3, production: 1, trade: 0 })
  })

  it('is abandoned when the Settlers march off', () => {
    const working = orderWork(ground, realm(settlers(0, 0, beside)), 0, 'road') as GameState
    const rested = { ...working, units: working.units.map((one) => ({ ...one, movesLeft: 2 })) }
    const moved = moveUnit(ground, rested, 0, toward(ground, beside, 0))!
    expect(unitById(moved.game, 0)!.job).toBeNull()
  })
})

describe('clearing and planting', () => {
  const one = settlers(0, 0, BESIDE)

  it('clears a forest to plains in 5 turns, and the city then gets what plains give', () => {
    const woods = countryWith(Terrain.Forest)
    expect(builds(woods, one)).toEqual(['road', Improvement.Fort, 'clear'])
    expect(worksFor(woods, KNOWING, one)).toContainEqual({ build: 'clear', name: 'Clear the forest', turns: 5 })
    let state = orderWork(woods, realm(one), 0, 'clear') as GameState
    expect(unitById(state, 0)).toMatchObject({ movesLeft: 0, job: { build: 'clear', left: 5 } })
    let land = woods
    for (let turn = 0; turn < 4; turn++) {
      const next = startSide(land, state, 0)
      state = next.game
      land = next.ground
    }
    // Four turns in, it is forest still.
    expect(land.map.terrain[BESIDE]).toBe(Terrain.Forest)
    expect(state.changes).toEqual([])
    const before = unitById(state, 0)
    const last = startSide(land, state, 0)
    expect(last.ground.map.terrain[BESIDE]).toBe(Terrain.Plains)
    expect(unitById(last.game, 0)!.job).toBeNull()
    expect(last.game.changes).toEqual([{ kind: 'terrain', hex: BESIDE, terrain: Terrain.Plains }])
    expect(last.events).toContainEqual({ kind: 'built', unit: before, build: 'clear' })
    // The map they started on is as it was.
    expect(woods.map.terrain[BESIDE]).toBe(Terrain.Forest)
    // Forest gives 1 Food and 2 Production, plains 1 and 1.
    expect(yieldOf(woods, BESIDE)).toEqual({ food: 1, production: 2, trade: 0 })
    expect(yieldOf(last.ground, BESIDE)).toEqual({ food: 1, production: 1, trade: 0 })
    // A city of one citizen who works the hex, under a chiefdom: its own hex of rich grassland gives 3 Food,
    // 1 Production and 1 Trade. With the forest that made 4 Food and 3 Production; with the plains, 4 and 2.
    const worked = { ...town(HOME, 1), auto: false, worked: [BESIDE] }
    const held = { ...realm(), towns: [worked] }
    expect(outputOf(woods, held, worked)).toMatchObject({ worked: [BESIDE], food: 4, production: 3, trade: 1 })
    expect(outputOf(last.ground, held, worked)).toMatchObject({ worked: [BESIDE], food: 4, production: 2, trade: 1 })
    // Plains take the plough: farmland can be laid now, with the city for water.
    expect(builds(last.ground, one)).toEqual(['road', Improvement.Farmland, Improvement.Fort, 'plant'])
  })

  it('clears a jungle and drains a wetland to grassland in 15 turns', () => {
    for (const [terrain, name] of [
      [Terrain.Jungle, 'Clear the jungle'],
      [Terrain.Wetland, 'Drain the wetland'],
    ] as const) {
      const wild = countryWith(terrain)
      expect(worksFor(wild, KNOWING, one)).toContainEqual({ build: 'clear', name, turns: 15 })
      const ordered = orderWork(wild, realm(one), 0, 'clear') as GameState
      expect(unitById(ordered, 0)!.job).toEqual({ build: 'clear', left: 15 })
      const almost = work(wild, ordered, 14)
      expect(almost.ground.map.terrain[BESIDE]).toBe(terrain)
      expect(unitById(almost.game, 0)!.job).toEqual({ build: 'clear', left: 1 })
      const done = workOn(almost.ground, almost.game, 0)
      expect(done.ground.map.terrain[BESIDE]).toBe(Terrain.Grassland)
      expect(done.finished).toEqual([{ unit: unitById(almost.game, 0), build: 'clear' }])
      expect(done.game.changes).toEqual([{ kind: 'terrain', hex: BESIDE, terrain: Terrain.Grassland }])
      // Jungle and wetland give 1 Food; grassland 2 (the soil of this hex is not rich).
      expect(yieldOf(wild, BESIDE)).toEqual({ food: 1, production: 0, trade: 0 })
      expect(yieldOf(done.ground, BESIDE)).toEqual({ food: 2, production: 0, trade: 0 })
    }
  })

  it('plants a forest on grassland in 10 turns, and the farmland that stood there is lost', () => {
    const grass = country()
    const farmed = groundAfter(grass, { kind: 'improve', hex: BESIDE, improvement: Improvement.Farmland })
    expect(worksFor(farmed, KNOWING, one)).toContainEqual({ build: 'plant', name: 'Plant a forest', turns: 10 })
    const ordered = orderWork(farmed, realm(one), 0, 'plant') as GameState
    expect(unitById(ordered, 0)!.job).toEqual({ build: 'plant', left: 10 })
    const almost = work(farmed, ordered, 9)
    expect(almost.ground.map.terrain[BESIDE]).toBe(Terrain.Grassland)
    expect(almost.ground.development.improvements[BESIDE]).toBe(Improvement.Farmland)
    const done = workOn(almost.ground, almost.game, 0)
    expect(done.ground.map.terrain[BESIDE]).toBe(Terrain.Forest)
    // A forest cannot hold farmland.
    expect(done.ground.development.improvements[BESIDE]).toBe(Improvement.None)
    expect(done.game.changes).toEqual([{ kind: 'terrain', hex: BESIDE, terrain: Terrain.Forest }])
    // Farmed rich grassland gave 3 Food and 1 Production; the forest gives 1 and 2.
    expect(yieldOf(farmed, BESIDE)).toEqual({ food: 3, production: 1, trade: 0 })
    expect(yieldOf(done.ground, BESIDE)).toEqual({ food: 1, production: 2, trade: 0 })
    // A fort can stand in a forest, so a fort stays.
    const forted = groundAfter(grass, { kind: 'improve', hex: BESIDE, improvement: Improvement.Fort })
    const kept = work(forted, orderWork(forted, realm(one), 0, 'plant') as GameState, 10)
    expect(kept.ground.map.terrain[BESIDE]).toBe(Terrain.Forest)
    expect(kept.ground.development.improvements[BESIDE]).toBe(Improvement.Fort)
    // Plains take 10 turns as well; jungle and wetland 15.
    const turns = (terrain: number) => worksFor(countryWith(terrain), KNOWING, one).find((offer) => offer.build === 'plant')?.turns
    expect([Terrain.Plains, Terrain.Jungle, Terrain.Wetland].map(turns)).toEqual([10, 15, 15])
    // No forest is planted where one stands, nor in hills.
    expect(turns(Terrain.Forest)).toBeUndefined()
    expect(turns(Terrain.Hills)).toBeUndefined()
  })

  it('wait on discoveries: clearing on farming, planting on bronze working', () => {
    expect(CLEAR_DISCOVERY).toBe('farming')
    expect(PLANT_DISCOVERY).toBe('bronze-working')
    const woods = countryWith(Terrain.Forest)
    expect(builds(woods, one, knowingOnly(one))).toEqual(['road'])
    expect(builds(woods, one, knowingOnly(one, 'bronze-working'))).toEqual(['road'])
    expect(builds(woods, one, knowingOnly(one, 'farming'))).toEqual(['road', 'clear'])
    expect(orderWork(woods, knowingOnly(one, 'bronze-working'), 0, 'clear')).toBeNull()
    expect(orderWork(woods, knowingOnly(one, 'farming'), 0, 'clear')).not.toBeNull()
    const grass = country()
    expect(builds(grass, one, knowingOnly(one, 'farming'))).toEqual(['road', Improvement.Farmland])
    expect(builds(grass, one, knowingOnly(one, 'bronze-working'))).toEqual(['road', 'plant'])
    expect(orderWork(grass, knowingOnly(one, 'farming'), 0, 'plant')).toBeNull()
    expect(orderWork(grass, knowingOnly(one, 'bronze-working'), 0, 'plant')).not.toBeNull()
    // Jungle can be cleared or planted: each waits on its own discovery.
    const jungle = countryWith(Terrain.Jungle)
    expect(builds(jungle, one, knowingOnly(one, 'farming'))).toEqual(['road', 'clear'])
    expect(builds(jungle, one, knowingOnly(one, 'bronze-working'))).toEqual(['road', 'plant'])
    expect(builds(jungle, one, knowingOnly(one, 'farming', 'bronze-working'))).toEqual(['road', 'clear', 'plant'])
    // Auto Settlers do the same.
    expect(autoBuild(jungle, knowingOnly(one), 0, BESIDE)).toBeNull()
    expect(autoBuild(jungle, knowingOnly(one, 'farming'), 0, BESIDE)).toBe('clear')
  })
})

describe('founding a city', () => {
  const ground = country()
  const site = at(0, 4)

  it('needs land a city can stand on, with no city on it, and Movement left: the hex beside another city will do', () => {
    expect(foundBar(ground, settlers(0, 0, site))).toBe('')
    expect(foundBar(ground, settlers(0, 0, at(1, 4)))).toBe('')
    for (let d = 0; d < 6; d++) expect(foundBar(ground, settlers(0, 0, ground.neighbors[HOME * 6 + d]))).toBe('')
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
    expect(foundCity(ground, realm(settlers(0, 0, HOME)), 0)).toBeNull()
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

  it('is the land itself too: what Settlers cleared and planted is in the changes, and the map is rebuilt from them', () => {
    const start = countryWith(Terrain.Forest)
    const north = toward(start, HOME, 1)
    // One clears the forest (5 turns) while the other lays farmland on the grassland north of the city (5 turns).
    let state = orderWork(start, realm(settlers(0, 0, BESIDE), settlers(1, 0, north)), 0, 'clear') as GameState
    state = orderWork(start, state, 1, Improvement.Farmland) as GameState
    let now = work(start, state, 5)
    // Then the other plants a forest over its farmland (10 turns).
    now = work(now.ground, orderWork(now.ground, rested(now.game), 1, 'plant') as GameState, 10)
    expect(now.game.changes).toEqual([
      { kind: 'terrain', hex: BESIDE, terrain: Terrain.Plains },
      { kind: 'improve', hex: north, improvement: Improvement.Farmland },
      { kind: 'terrain', hex: north, terrain: Terrain.Forest },
    ])
    expect(now.ground.map.terrain[BESIDE]).toBe(Terrain.Plains)
    expect(now.ground.map.terrain[north]).toBe(Terrain.Forest)
    expect(now.ground.development.improvements[north]).toBe(Improvement.None)
    // The map the game began on is untouched,
    expect(start.map.terrain[BESIDE]).toBe(Terrain.Forest)
    expect(start.map.terrain[north]).toBe(Terrain.Grassland)
    // and the changes carried out on it again give the same world, all at once or one by one.
    const again = worldAfter(start.map, start.development, start.neighbors, now.game.changes)
    expect(again.map).toEqual(now.ground.map)
    expect(again.development).toEqual(now.ground.development)
    expect(landAfter(start.map, start.development, start.neighbors, now.game.changes)).toEqual(now.ground.development)
    let ground = start
    for (const change of now.game.changes) ground = groundAfter(ground, change)
    expect(ground.map).toEqual(now.ground.map)
    expect(ground.development).toEqual(now.ground.development)
    // Land that is already what a change makes it stays as it is.
    expect(groundAfter(ground, { kind: 'terrain', hex: BESIDE, terrain: Terrain.Plains })).toBe(ground)
  })
})

describe('Settlers on auto', () => {
  const ground = country()
  const beside = toward(ground, HOME, 0)
  /** Settlers on auto for the city in the middle. */
  const tending = (id: number, hex: number): Unit => ({ ...settlers(id, 0, hex), tends: HOME })

  it('lay farmland on open land first, and then a road where a road brings Trade', () => {
    expect(autoBuild(ground, KNOWING, 0, beside)).toBe(Improvement.Farmland)
    expect(autoBuild(ground, KNOWING, 0, at(0, 0))).toBeNull()
    const farmed = groundAfter(ground, { kind: 'improve', hex: beside, improvement: Improvement.Farmland })
    expect(autoBuild(farmed, KNOWING, 0, beside)).toBe('road')
    expect(autoBuild(groundAfter(farmed, { kind: 'road', hex: beside }), KNOWING, 0, beside)).toBeNull()
    expect(landLeft(ground, KNOWING, 0, HOME)).toBe(true)
  })

  it('dig a mine in hills and mountains, lay farmland on grassland, clear jungle and wetland, and leave forest alone', () => {
    const [hills, jungle, forest, wetland, mountain, grass] = [0, 1, 2, 3, 4, 5].map((d) => toward(ground, HOME, d))
    const mixed = country((map) => {
      map.terrain[hills] = Terrain.Hills
      map.terrain[jungle] = Terrain.Jungle
      map.terrain[forest] = Terrain.Forest
      map.terrain[wetland] = Terrain.Wetland
      map.terrain[mountain] = Terrain.Mountain
    })
    // Hills beside a city would take farmland too: they get the mine.
    expect(autoBuild(mixed, KNOWING, 0, hills)).toBe(Improvement.Mine)
    expect(autoBuild(mixed, KNOWING, 0, mountain)).toBe(Improvement.Mine)
    expect(autoBuild(mixed, KNOWING, 0, grass)).toBe(Improvement.Farmland)
    expect(autoBuild(mixed, KNOWING, 0, jungle)).toBe('clear')
    expect(autoBuild(mixed, KNOWING, 0, wetland)).toBe('clear')
    expect(autoBuild(mixed, KNOWING, 0, forest)).toBeNull()
    // Gems in a jungle and oil in a wetland are worth more than the grassland clearing would leave: those they keep.
    const prized = country((map) => {
      map.terrain[jungle] = Terrain.Jungle
      map.terrain[wetland] = Terrain.Wetland
      map.specials[jungle] |= SPECIAL_RESOURCE
      map.specials[wetland] |= SPECIAL_RESOURCE
    })
    expect(autoBuild(prized, KNOWING, 0, jungle)).toBeNull()
    expect(autoBuild(prized, KNOWING, 0, wetland)).toBeNull()
    // Nothing on the city's own hex.
    expect(autoBuild(mixed, KNOWING, 0, HOME)).toBeNull()
    // On auto they set about it: a mine in hills takes 10 turns, clearing jungle 15. (With nothing counted for who works the hex.)
    expect(unitById(autoSettle(mixed, realm(tending(0, hills)), 0, undefined, 0), 0)).toMatchObject({ hex: hills, job: { build: Improvement.Mine, left: 10 } })
    expect(unitById(autoSettle(mixed, realm(tending(0, jungle)), 0, undefined, 0), 0)).toMatchObject({ hex: jungle, job: { build: 'clear', left: 15 } })
    // The land a citizen works comes first: from hills nobody works they go to the hex the city's one citizen works, beside them.
    const first = unitById(autoSettle(mixed, realm(tending(0, hills)), 0), 0)!
    const town = townAt(realm(tending(0, hills)), HOME)!
    expect(outputOf(mixed, realm(tending(0, hills)), town).worked).toContain(first.hex)
    expect(first.hex).not.toBe(hills)
    expect(first.job).toMatchObject({ build: Improvement.Farmland, left: 5 })
    // In the forest they start nothing, and walk off to land that could give more.
    const walked = unitById(autoSettle(mixed, realm(tending(0, forest)), 0), 0)!
    expect(walked.hex).not.toBe(forest)
    expect(walked.job?.build).not.toBe('clear')
    // A mine dug, the hills are done: a road brings no Trade there. The jungle cleared, the grassland takes farmland.
    expect(autoBuild(groundAfter(mixed, { kind: 'improve', hex: hills, improvement: Improvement.Mine }), KNOWING, 0, hills)).toBeNull()
    expect(autoBuild(groundAfter(mixed, { kind: 'terrain', hex: jungle, terrain: Terrain.Grassland }), KNOWING, 0, jungle)).toBe(Improvement.Farmland)
    // In a desert, farmland where there is water (here the city), or else a mine.
    const dry = at(0, 0)
    const sands = country((map) => {
      map.terrain[hills] = Terrain.Desert
      map.terrain[dry] = Terrain.Desert
    })
    expect(autoBuild(sands, KNOWING, 0, hills)).toBe(Improvement.Farmland)
    expect(autoBuild(sands, KNOWING, 0, dry)).toBe(Improvement.Mine)
    // A city with nothing but forest round it has no land left for them, and they stay where they are.
    const woods = country((map) => {
      map.terrain.fill(Terrain.Forest)
      map.terrain[HOME] = Terrain.Grassland
    })
    expect(landLeft(woods, KNOWING, 0, HOME)).toBe(false)
    const idle = realm(tending(0, hills))
    expect(autoSettle(woods, idle, 0)).toBe(idle)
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
    // Farmland on grassland: 5 turns.
    expect(unitById(next, 0)).toMatchObject({ hex: beside, job: { build: Improvement.Farmland, left: 5 } })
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
    expect(unitById(autoSettle(ground, ordered, 0, [HOME]), 0)!.job).toEqual({ build: Improvement.Farmland, left: 5 })
  })

  it('go about it by themselves at the start of each turn', () => {
    const turn = startSide(ground, realm(tending(0, beside)), 0)
    expect(unitById(turn.game, 0)).toMatchObject({ tends: HOME, job: { build: Improvement.Farmland, left: 5 } })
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

  it('move on to the nearest other city with land left when theirs is done', () => {
    // A second city, far off, with all its land still to improve.
    const far = at(0, 4)
    const two = foundCity(ground, realm(settlers(1, 0, far), tending(0, beside)), 1)!
    let land = two.ground
    while (landLeft(land, two.game, 0, HOME)) {
      const hex = landOf(land, HOME).find((one) => autoBuild(land, two.game, 0, one) !== null) as number
      const build = autoBuild(land, two.game, 0, hex)
      land = groundAfter(land, build === 'road' ? { kind: 'road', hex } : { kind: 'improve', hex, improvement: build as number })
    }
    expect(landLeft(land, two.game, 0, far)).toBe(true)
    const turn = startSide(land, two.game, 0)
    // They tend the far city now, have set off for it, and nobody is told they are idle.
    const moved = unitById(turn.game, 0)!
    expect(moved.tends).toBe(far)
    expect(moved.hex).not.toBe(beside)
    expect(turn.events.some((event) => event.kind === 'idle')).toBe(false)
  })

  it('come off auto without a word when their city is lost', () => {
    const lost = { ...realm(tending(0, beside)), cities: [[], [HOME]] }
    const turn = startSide(ground, lost, 0)
    expect(unitById(turn.game, 0)!.tends).toBe(-1)
    expect(turn.events).toEqual([])
  })
})
