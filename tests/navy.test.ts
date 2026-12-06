import { describe, expect, it } from 'vitest'
import { Soldier } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { weaponByKey } from '../src/data/weapons.ts'
import { navyPlan, shipOrder } from '../src/engine/ai/economy.ts'
import { betterShip, ferryFor, onOpenSea, warshipFor } from '../src/engine/ai/navy.ts'
import { guardsOf, playSide } from '../src/engine/ai/skirmishAi.ts'
import { ownsCity, Relation, restSide } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { isWater } from '../src/engine/units/movement.ts'
import { isShip } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { at, field, game, KNOWN, settle, town, unit } from './field.ts'

/** Two shores with a strait between: land in columns 0 to 2 and 7 to 8, coastal water in columns 3 to 6. */
const strait = (): Ground =>
  field((map) => {
    for (let row = 0; row < 9; row++) for (let col = 3; col < 7; col++) map.terrain[at(col, row)] = Terrain.Coast
  })

const HOME = at(2, 4)
const SECOND = at(0, 1)
const THEIRS = at(7, 4)
const OFF_HOME = at(3, 4)

const ship = (id: number, owner: number, hex: number, weapon = 'galley'): Unit => unit(id, owner, hex, Soldier.Sailors, weapon)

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
  it('are a ferry that carries most, and warships in turn: the best, a cheaper one, a submarine', () => {
    const early = game()
    expect(ferryFor(early, 0)?.key).toBe('sailing-ship')
    expect(warshipFor(early, 0)).toBeNull()
    const late = knowing(early, 'naval-gunnery', 'steam-engine', 'ironclads', 'steel-hulls', 'submarines')
    expect(ferryFor(late, 0)?.key).toBe('transport')
    expect(warshipFor(late, 0, 0)?.key).toBe('battleship')
    expect(warshipFor(late, 0, 1)?.key).toBe('ironclad')
    expect(warshipFor(late, 0, 2)?.key).toBe('submarine')
    expect(betterShip(late, 0, ship(0, 0, OFF_HOME))?.key).toBe('transport')
    expect(betterShip(late, 0, ship(0, 0, OFF_HOME, 'frigate'))?.key).toBe('ironclad')
    expect(betterShip(late, 0, ship(0, 0, OFF_HOME, 'submarine'))).toBeNull()
    expect(betterShip(late, 0, ship(0, 0, OFF_HOME, 'transport'))).toBeNull()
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
    // At war over the strait: a ferry, and no warship while it can build none.
    expect(navyPlan(ground, state, 0)).toEqual({ warships: 2, ferries: 1 })
    const peace: GameState = { ...state, relations: [[Relation.Peace, Relation.Peace], [Relation.Peace, Relation.Peace]] }
    expect(navyPlan(ground, peace, 0)).toEqual({ warships: 1, ferries: 0 })
    const unmet: GameState = { ...state, relations: [[Relation.Unmet, Relation.Unmet], [Relation.Unmet, Relation.Unmet]] }
    expect(navyPlan(ground, unmet, 0)).toEqual({ warships: 1, ferries: 1 })
    // A nation of one city builds no ships.
    expect(navyPlan(ground, { ...state, cities: [[HOME], [THEIRS]] }, 0)).toEqual({ warships: 0, ferries: 0 })

    // Its port is set to build the ferry; the inland city can build no ship.
    const plan = navyPlan(ground, state, 0)
    const [port, inland] = state.towns
    expect(shipOrder(state, 0, port, plan)).toEqual({ kind: 'unit', soldier: Soldier.Sailors, weapon: weaponByKey('sailing-ship').id })
    expect(shipOrder(state, 0, inland, plan)).toBeNull()
    // A ferry another city is building counts as built.
    const building: GameState = { ...state, towns: [port, { ...inland, build: { kind: 'unit', soldier: Soldier.Sailors, weapon: weaponByKey('galley').id } }] }
    expect(shipOrder(building, 0, port, plan)).toBeNull()
    // With frigates it wants warships too, once the ferry is there.
    const armed = knowing({ ...state, units: [ship(2, 0, OFF_HOME, 'sailing-ship')] }, 'naval-gunnery')
    expect(shipOrder(armed, 0, port, plan)).toEqual({ kind: 'unit', soldier: Soldier.Sailors, weapon: weaponByKey('frigate').id })
    expect(shipOrder(knowing({ ...armed, units: [...armed.units, ship(3, 0, OFF_HOME, 'frigate'), ship(4, 0, OFF_HOME, 'frigate')] }), 0, port, plan)).toBeNull()
  })
})

describe('the computer\'s ships', () => {
  it('are never the guards of its first city', () => {
    const { state } = world(ship(0, 0, HOME, 'battleship'), unit(1, 0, HOME), unit(2, 0, HOME))
    expect(guardsOf(state, 0)).toEqual([1, 2])
  })

  it('attack an enemy ship beside them at good odds', () => {
    const { ground, state } = world(ship(0, 0, OFF_HOME, 'frigate'), ship(1, 1, at(4, 4)), unit(2, 0, HOME), unit(3, 0, SECOND))
    const turn = playSide(ground, state, 0)
    const fights = turn.steps.filter((step) => step.kind === 'fight')
    expect(fights.length).toBeGreaterThan(0)
    expect(fights[0].kind === 'fight' && fights[0].report.attacker.id).toBe(0)
  })

  it('make for an enemy ship they see, and for the enemy coast when they see none', () => {
    const { ground, state } = world(ship(0, 0, OFF_HOME, 'frigate'), unit(2, 0, HOME), unit(3, 0, SECOND))
    const turn = playSide(ground, state, 0)
    const frigate = turn.game.units.find((one) => one.id === 0)
    // Off their city by the end of the turn: beside it, on the water.
    expect(frigate && isWater(ground, frigate.hex)).toBe(true)
    expect(frigate && ground.neighbors.slice(frigate.hex * 6, frigate.hex * 6 + 6).includes(THEIRS)).toBe(true)
  })

  it('stay in port at peace', () => {
    const { ground, state } = world(ship(0, 0, HOME, 'frigate'), unit(2, 0, HOME), unit(3, 0, SECOND))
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
      unit(1, 0, HOME, Soldier.Guards, 'pike'),
      unit(2, 0, HOME, Soldier.Guards, 'pike'),
      unit(3, 0, SECOND),
      unit(4, 0, beside[0]),
      unit(5, 0, beside[1]),
    )
    let now = state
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
