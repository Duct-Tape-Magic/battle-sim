import { describe, expect, it } from 'vitest'
import { Soldier } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { weaponByKey } from '../src/data/weapons.ts'
import { navyPlan, shipOrder } from '../src/engine/ai/economy.ts'
import { coloniesFor, colonistOf } from '../src/engine/ai/colonies.ts'
import { stanceOf } from '../src/engine/ai/diplomacyAi.ts'
import { betterShip, canLandNear, ferryFor, onOpenSea, seaReach, warshipFor } from '../src/engine/ai/navy.ts'
import { guardsOf, playSide } from '../src/engine/ai/skirmishAi.ts'
import { ownsCity, Relation, restSide } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { isWater } from '../src/engine/units/movement.ts'
import { isShip } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { at, field, game, KNOWN, settle, settlers, SIZE, town, unit } from './field.ts'

/** Two shores with a strait between: land in columns 0 to 2 and 7 to 8, coastal water in columns 3 to 6. */
const strait = (): Ground =>
  field((map) => {
    for (let row = 0; row < 9; row++) for (let col = 3; col < 7; col++) map.terrain[at(col, row)] = Terrain.Coast
  })

const HOME = at(2, 4)
const SECOND = at(0, 1)
const THEIRS = at(7, 4)
const OFF_HOME = at(3, 4)

const ship = (id: number, owner: number, hex: number, weapon = 'galley'): Unit => unit(id, owner, hex, Soldier.Operator, weapon)

/** Nation 0 holds two cities on the west shore, one of them a port; nation 1 holds one on the east shore. */
function world(...units: Unit[]): { ground: Ground; state: GameState } {
  const ground = settle(strait(), HOME, SECOND, THEIRS)
  const state: GameState = {
    ...game(...units),
    home: [HOME, THEIRS],
    cities: [[HOME, SECOND], [THEIRS]],
    // Two citizens each: small enough to be content with nothing built.
    towns: [{ ...town(HOME, 2), port: true }, town(SECOND, 2), { ...town(THEIRS, 2), port: true }],
    treasury: [0, 0],
  }
  return { ground, state }
}

const knowing = (state: GameState, ...more: string[]): GameState => ({
  ...state,
  science: state.science.map((one) => ({ ...one, known: [...KNOWN.known, ...more] })),
})

describe('the ships the computer builds', () => {
  it('are a ferry that carries most, and for a warship the best that carries nobody: never the destroyer, which fights no ship', () => {
    const early = game()
    expect(ferryFor(early, 0)?.key).toBe('sailing-ship')
    expect(warshipFor(early, 0)).toBeNull()
    // With frigates, which carry 4, it has its ferry and still no warship: a frigate carries.
    const gunnery = knowing(early, 'naval-gunnery')
    expect(ferryFor(gunnery, 0)?.key).toBe('frigate')
    expect(warshipFor(gunnery, 0)).toBeNull()
    const late = knowing(early, 'naval-gunnery', 'steam-engine', 'steel', 'steel-hulls', 'engine', 'bombardment')
    expect(ferryFor(late, 0)?.key).toBe('frigate')
    expect(warshipFor(late, 0, 0)?.key).toBe('battleship')
    expect(warshipFor(late, 0, 1)?.key).toBe('battleship')
    expect(betterShip(late, 0, ship(0, 0, OFF_HOME))?.key).toBe('frigate')
    expect(betterShip(late, 0, ship(0, 0, OFF_HOME, 'frigate'))).toBeNull()
    expect(betterShip(late, 0, ship(0, 0, OFF_HOME, 'destroyer'))).toBeNull()
    expect(betterShip(late, 0, ship(0, 0, OFF_HOME, 'battleship'))).toBeNull()
  })

  it('are built only by a city on open sea', () => {
    const { ground } = world()
    expect(onOpenSea(ground, HOME)).toBe(true)
    expect(onOpenSea(ground, SECOND)).toBe(false)
    // A pond is no sea.
    const pond = field((map) => {
      map.terrain[at(5, 4)] = Terrain.Coast
    })
    expect(onOpenSea(pond, at(4, 4))).toBe(false)
  })

  it('are a ferry for a nation it has not met or cannot march to, and warships once it can build one', () => {
    const { ground, state } = world()
    // At war for cities that all lie over the strait: three ferries.
    expect(navyPlan(ground, state, 0)).toEqual({ warships: 2, ferries: 3, carriers: 0 })
    const peace: GameState = { ...state, relations: [[Relation.Peace, Relation.Peace], [Relation.Peace, Relation.Peace]] }
    // At peace, one ferry: there is room for a city on the far shore.
    expect(navyPlan(ground, peace, 0)).toEqual({ warships: 1, ferries: 1, carriers: 0 })
    const unmet: GameState = { ...state, relations: [[Relation.Unmet, Relation.Unmet], [Relation.Unmet, Relation.Unmet]] }
    expect(navyPlan(ground, unmet, 0)).toEqual({ warships: 1, ferries: 1, carriers: 0 })
    // A nation of one city builds no ships.
    expect(navyPlan(ground, { ...state, cities: [[HOME], [THEIRS]] }, 0)).toEqual({ warships: 0, ferries: 0, carriers: 0 })

    // Its port is set to build the ferry; the inland city can build no ship.
    const plan = { ...navyPlan(ground, state, 0), ferries: 1 }
    const [port, inland] = state.towns
    expect(shipOrder(state, 0, port, plan)).toEqual({ kind: 'unit', soldier: Soldier.Operator, weapon: weaponByKey('sailing-ship').id })
    expect(shipOrder(state, 0, inland, plan)).toBeNull()
    // A ferry another city is building counts as built.
    const building: GameState = { ...state, towns: [port, { ...inland, build: { kind: 'unit', soldier: Soldier.Operator, weapon: weaponByKey('galley').id } }] }
    expect(shipOrder(building, 0, port, plan)).toBeNull()
    // With battleships it wants warships too, once the ferry is there.
    const armed = knowing({ ...state, units: [ship(2, 0, OFF_HOME, 'sailing-ship')] }, 'steel-hulls')
    expect(shipOrder(armed, 0, port, plan)).toEqual({ kind: 'unit', soldier: Soldier.Operator, weapon: weaponByKey('battleship').id })
    expect(shipOrder(knowing({ ...armed, units: [...armed.units, ship(3, 0, OFF_HOME, 'battleship'), ship(4, 0, OFF_HOME, 'battleship')] }, 'steel-hulls'), 0, port, plan)).toBeNull()
  })
})

describe('the computer\'s ships', () => {
  it('are never the guards of its first city', () => {
    const { state } = world(ship(0, 0, HOME, 'battleship'), unit(1, 0, HOME), unit(2, 0, HOME))
    expect(guardsOf(state, 0)).toEqual([1, 2])
  })

  it('attack an enemy ship beside them at good odds', () => {
    const { ground, state } = world(ship(0, 0, OFF_HOME, 'battleship'), ship(1, 1, at(4, 4)), unit(2, 0, HOME), unit(3, 0, SECOND))
    const turn = playSide(ground, state, 0)
    const fights = turn.steps.filter((step) => step.kind === 'fight')
    expect(fights.length).toBeGreaterThan(0)
    expect(fights[0].kind === 'fight' && fights[0].report.attacker.id).toBe(0)
  })

  it('make for an enemy ship they see, and for the enemy coast when they see none', () => {
    const { ground, state } = world(ship(0, 0, OFF_HOME, 'battleship'), unit(2, 0, HOME), unit(3, 0, SECOND))
    const turn = playSide(ground, state, 0)
    const frigate = turn.game.units.find((one) => one.id === 0)
    // Off their city by the end of the turn: beside it, on the water.
    expect(frigate && isWater(ground, frigate.hex)).toBe(true)
    expect(frigate && ground.neighbors.slice(frigate.hex * 6, frigate.hex * 6 + 6).includes(THEIRS)).toBe(true)
  })

  it('stay in port at peace', () => {
    const { ground, state } = world(ship(0, 0, HOME, 'battleship'), unit(2, 0, HOME), unit(3, 0, SECOND))
    const peace: GameState = { ...state, relations: [[Relation.Peace, Relation.Peace], [Relation.Peace, Relation.Peace]] }
    expect(playSide(ground, peace, 0).game.units.find((one) => one.id === 0)?.hex).toBe(HOME)
  })

  it('carry its hunters over the sea to a city they can take, and land them', () => {
    // Two guards at home, one unit in the second city, two hunters beside the ferry.
    const beside = [0, 1, 2, 3, 4, 5]
      .map((d) => strait().neighbors[OFF_HOME * 6 + d])
      .filter((hex) => hex >= 0 && hex !== HOME && strait().map.terrain[hex] !== Terrain.Coast)
    expect(beside.length).toBeGreaterThanOrEqual(2)
    const { ground, state } = world(
      ship(0, 0, OFF_HOME, 'sailing-ship'),
      unit(1, 0, HOME, Soldier.Defender, 'pike'),
      unit(2, 0, HOME, Soldier.Defender, 'pike'),
      unit(3, 0, SECOND),
      unit(4, 0, beside[0]),
      unit(5, 0, beside[1]),
    )
    // Six units and two cities: none is kept for nothing. The three outside its cities cost 2 money a turn each, and it
    // has money put by to pay for them while it arms its guards.
    let now: GameState = { ...state, treasury: [200, 0] }
    let boarded = false
    for (let turn = 0; turn < 12 && !ownsCity(now, 0, THEIRS); turn++) {
      now = restSide(playSide(ground, { ...now, turn: now.turn + 1 }, 0).game, 0)
      const aboard = now.units.filter((one) => one.owner === 0 && !isShip(one) && isWater(ground, one.hex))
      if (aboard.length > 0) boarded = true
    }
    expect(boarded).toBe(true)
    expect(ownsCity(now, 0, THEIRS)).toBe(true)
  })

  it('go to meet a nation over the sea', () => {
    const { ground, state } = world(ship(0, 0, OFF_HOME), unit(2, 0, HOME), unit(3, 0, SECOND), unit(4, 1, THEIRS))
    let now: GameState = { ...state, relations: [[Relation.Unmet, Relation.Unmet], [Relation.Unmet, Relation.Unmet]] }
    for (let turn = 0; turn < 4 && now.relations[0][1] === Relation.Unmet; turn++) {
      now = restSide(playSide(ground, { ...now, turn: now.turn + 1 }, 0).game, 0)
    }
    expect(now.relations[0][1]).not.toBe(Relation.Unmet)
  })
})

describe('the computer over the sea', () => {
  it('can get at a nation its ferries can land beside, and has a quarrel with it then', () => {
    const { ground, state } = world(...[0, 1, 2, 3, 4, 5, 6, 7].map((id) => unit(id, 0, HOME)))
    const reach = seaReach(ground, state, 0)
    expect(reach && canLandNear(ground, reach, THEIRS)).toBe(true)
    expect(stanceOf(ground, state, 0, 1).kind).toBe('war')
    // With no port, or no ship that carries soldiers, it has no quarrel across the water.
    const noPort: GameState = { ...state, towns: state.towns.map((one) => ({ ...one, port: false })) }
    expect(seaReach(ground, noPort, 0)).toBeNull()
    expect(stanceOf(ground, noPort, 0, 1).kind).toBe('peace')
    const noShip: GameState = { ...state, science: state.science.map((one) => ({ ...one, known: [] })) }
    expect(seaReach(ground, noShip, 0)).toBeNull()
    expect(stanceOf(ground, noShip, 0, 1).kind).toBe('peace')
  })

  /**
   * Nation 0 with its two cities on the west shore, where no more will fit: mountains. Nation 1, at peace with it,
   * has one city in the middle of the east shore, which leaves room for a city at either end.
   */
  function empire(...units: Unit[]): { ground: Ground; state: GameState } {
    const land = field((map) => {
      for (let row = 0; row < SIZE; row++) {
        for (let col = 3; col < 7; col++) map.terrain[at(col, row)] = Terrain.Coast
        for (let col = 0; col < 3; col++) map.terrain[at(col, row)] = Terrain.Mountain
      }
      map.terrain[HOME] = Terrain.Grassland
      map.terrain[SECOND] = Terrain.Grassland
    })
    const ground = settle(land, HOME, SECOND, THEIRS)
    const state: GameState = {
      ...game(...units),
      home: [HOME, THEIRS],
      cities: [[HOME, SECOND], [THEIRS]],
      towns: [{ ...town(HOME, 2), port: true }, town(SECOND, 2), town(THEIRS, 2)],
      treasury: [500, 0],
      relations: [[Relation.Peace, Relation.Peace], [Relation.Peace, Relation.Peace]],
    }
    return { ground, state }
  }

  it('knows the places over the sea where a city could stand, and keeps a ferry for them', () => {
    const { ground, state } = empire(unit(1, 0, HOME), unit(2, 0, SECOND), settlers(3, 0, HOME))
    const places = coloniesFor(ground, state, 0)
    expect(places.length).toBeGreaterThan(0)
    expect(places.every((hex) => hex % SIZE >= 7)).toBe(true)
    expect(navyPlan(ground, state, 0).ferries).toBe(1)
    expect(colonistOf(ground, state, 0)).toBe(3)
    // A nation of one city, or with no port, has none.
    expect(coloniesFor(ground, { ...state, cities: [[HOME], [THEIRS]] }, 0)).toEqual([])
    expect(coloniesFor(ground, { ...state, towns: state.towns.map((one) => ({ ...one, port: false })) }, 0)).toEqual([])
  })

  it('sends Settlers over the sea, and they found a city there', () => {
    const start = empire(ship(0, 0, OFF_HOME, 'sailing-ship'), unit(1, 0, HOME), unit(2, 0, SECOND), settlers(3, 0, HOME))
    let ground = start.ground
    let now = start.state
    let sailed = false
    for (let turn = 0; turn < 14 && now.cities[0].length < 3; turn++) {
      const side = playSide(ground, { ...now, turn: now.turn + 1 }, 0)
      ground = side.ground
      now = restSide(side.game, 0)
      if (now.units.some((one) => one.id === 3 && isWater(ground, one.hex))) sailed = true
    }
    expect(sailed).toBe(true)
    expect(now.cities[0].length).toBe(3)
    expect(now.cities[0][2] % SIZE).toBeGreaterThanOrEqual(7)
  })
})
