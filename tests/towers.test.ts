import { describe, expect, it } from 'vitest'
import { Soldier, TOWER_SIGHT } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { refuelSide, Relation, restSide, roomToLand, towerBase } from '../src/engine/game/game.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { loadGame, saveGame } from '../src/engine/game/save.ts'
import { seesHex, seesUnit, sightOf } from '../src/engine/game/sight.ts'
import { gridDistance } from '../src/engine/hex/grid.ts'
import { basesFor, basesOf } from '../src/engine/units/air.ts'
import { getOff, getOffBar } from '../src/engine/units/airlift.ts'
import { oddsBetween } from '../src/engine/units/battle.ts'
import { moveUnit } from '../src/engine/units/movement.ts'
import { buildTower, takeTower, towerAt, towerBar } from '../src/engine/units/towers.ts'
import { airTurns, isAloft, isLandUnit, isMilitary, numbersOf } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { at, field, game, MIDDLE, settle, SIZE, toward, town, unit } from './field.ts'

const sentinel = (id: number, owner: number, hex: number): Unit => ({ ...unit(id, owner, hex), soldier: Soldier.Sentinel, weapon: null, movesLeft: 3 })
const unseen = (state: GameState): GameState => ({ ...state, explored: state.nations.map(() => new Uint8Array(SIZE * SIZE)) })

describe('a Sentinel', () => {
  const ground = field()

  it('cannot fight, moves 3, sees 2 hexes and is no military unit', () => {
    const one = sentinel(0, 0, MIDDLE)
    expect(numbersOf(one)).toEqual({ attack: 0, defense: 0, movement: 3 })
    expect(isMilitary(one)).toBe(false)
    expect(isLandUnit(one)).toBe(true)
    // Whatever attacks it wins.
    expect(oddsBetween(ground, unit(1, 1, toward(ground, MIDDLE, 0)), one).chance).toBe(1)
    const sight = sightOf(ground, game(one), 0)
    for (let hex = 0; hex < SIZE * SIZE; hex++) expect(seesHex(ground, sight, hex)).toBe(gridDistance(ground.map, MIDDLE, hex) <= 2)
  })

  it('builds a watchtower where it stands, at once, and is used up', () => {
    const before = unseen(game(sentinel(0, 0, at(0, 4)), unit(1, 0, at(0, 0))))
    const after = buildTower(ground, before, 0)
    expect(after?.units.map((one) => one.id)).toEqual([1])
    expect(after && towerAt(after, at(0, 4))).toEqual({ hex: at(0, 4), owner: 0 })
    // It has looked about it already, as far as it sees.
    for (let hex = 0; hex < SIZE * SIZE; hex++) expect(after?.explored[0][hex]).toBe(gridDistance(ground.map, at(0, 4), hex) <= TOWER_SIGHT ? 1 : 0)
  })

  it('builds one only on land with no city and no watchtower, with Movement left', () => {
    const bar = (one: Unit, state = game(one), land = ground) => towerBar(land, state, one)
    const one = sentinel(0, 0, MIDDLE)
    expect(bar(one)).toBe('')
    expect(bar({ ...one, movesLeft: 0 })).toBe('no Movement left')
    expect(bar(unit(0, 0, MIDDLE))).not.toBe('')
    expect(bar(one, { ...game(one), towers: [{ hex: MIDDLE, owner: 1 }] })).toBe('a watchtower stands here')
    expect(bar(one, game(one), settle(ground, MIDDLE))).toBe('a city stands here')
    expect(bar(one, game(one), field((map) => (map.terrain[MIDDLE] = Terrain.Coast)))).toBe('it needs land')
    expect(buildTower(ground, game({ ...one, movesLeft: 0 }), 0)).toBeNull()
  })
})

describe('a watchtower', () => {
  const ground = field()
  const withTower = (owner: number, ...units: Unit[]): GameState => ({ ...unseen(game(...units)), towers: [{ hex: MIDDLE, owner }] })

  it('sees 7 hexes for its holder, with nobody in it, and nobody hides beside it', () => {
    const wooded = field((map) => map.terrain.fill(Terrain.Forest))
    const far = unit(1, 1, at(8, 4))
    const beside = unit(2, 1, toward(ground, MIDDLE, 0))
    const state = withTower(0, unit(0, 0, at(0, 0)), far, beside)
    expect(TOWER_SIGHT).toBe(7)
    const open = sightOf(ground, state, 0)
    expect(seesHex(ground, open, at(8, 4))).toBe(true)
    expect(seesUnit(ground, open, far)).toBe(true)
    expect(seesHex(ground, sightOf(ground, state, 1), at(0, 0))).toBe(false)
    // In the forest a unit is hidden from it, unless it is on the next hex.
    const dark = sightOf(wooded, state, 0)
    expect(dark.visible[at(8, 4)]).toBe(1)
    expect(seesUnit(wooded, dark, far)).toBe(false)
    expect(seesUnit(wooded, dark, beside)).toBe(true)
    // Another holder, and what is seen is another's at once.
    const taken = { ...state, towers: [{ hex: MIDDLE, owner: 1 }] }
    expect(seesHex(ground, sightOf(ground, taken, 0), at(8, 4))).toBe(false)
    expect(seesHex(ground, sightOf(ground, taken, 1), at(0, 0))).toBe(true)
  })

  it('is taken by an enemy land unit that walks onto it or over it, and stands for good', () => {
    const from = at(3, 4)
    const walker = unit(0, 0, from)
    // It knows only the two hexes it walks over.
    const state = withTower(1, walker, unit(1, 1, at(8, 8)))
    for (const hex of [from, MIDDLE]) state.explored[0][hex] = 1
    const went = moveUnit(ground, state, 0, MIDDLE)
    expect(went?.game.towers).toEqual([{ hex: MIDDLE, owner: 0 }])
    expect(went?.game.explored[0][at(8, 4)]).toBe(1)
    // At peace with its holder it is only walked over.
    const peace = { ...state, relations: state.relations.map((row) => row.map(() => Relation.Peace)) }
    expect(takeTower(ground, peace, 0, MIDDLE)).toBe(peace)
    // Its own nation's stays as it is.
    expect(takeTower(ground, state, 1, MIDDLE)).toBe(state)
    // A nation that is no more leaves it to whoever comes.
    const alone = { ...peace, units: [walker], cities: peace.cities.map(() => []) }
    expect(takeTower(ground, alone, 0, MIDDLE).towers).toEqual([{ hex: MIDDLE, owner: 0 }])
  })

  it('is kept in a saved game, and a game from before there were any has none', () => {
    const state = withTower(1, unit(0, 0, at(1, 1)), unit(1, 1, at(7, 7)))
    const back = (one: GameState) => loadGame(JSON.parse(JSON.stringify(saveGame(one, 'free-4', 'small'))), SIZE * SIZE)
    expect(back(state)?.towers).toEqual([{ hex: MIDDLE, owner: 1 }])
    expect(back(game(unit(0, 0, at(1, 1)), unit(1, 1, at(7, 7))))?.towers).toBeUndefined()
  })

  /** A machine of the first nation's with money to refuel it, at war with the second. */
  const airport = (owner: number, ...units: Unit[]): GameState => ({ ...game(...units), treasury: [1000, 0], towers: [{ hex: MIDDLE, owner }] })
  const machine = (id: number, hex: number, weapon: string): Unit => unit(id, 0, hex, Soldier.Operator, weapon)

  it('is an airport: aircraft land there, are refuelled, and are not lost', () => {
    const bomber = { ...machine(0, at(2, 4), 'bomber'), aloft: airTurns(machine(0, 0, 'bomber')) - 1, fired: 1 }
    const state = airport(0, bomber)
    expect(basesOf(state, 0)).toContain(MIDDLE)
    expect(basesFor(ground, state, bomber)).toContain(MIDDLE)
    const down = moveUnit(ground, state, 0, MIDDLE)
    const after = down?.game.units[0]
    expect(after && isAloft(after)).toBe(false)
    expect(after?.fired ?? 0).toBe(0)
    expect(down?.refuel).toBeGreaterThan(0)
    expect(down?.game.treasury[0]).toBe(1000 - (down?.refuel ?? 0))
    expect(down && restSide(down.game, 0).units).toHaveLength(1)
    // Any number of them.
    expect(roomToLand(state, 0, MIDDLE)).toBe(Infinity)
    // In the open beside it, it is lost as before.
    const open = moveUnit(ground, state, 0, at(3, 4))
    expect(open && restSide(open.game, 0).units).toHaveLength(0)
  })

  it('refills a tank that comes to it, or that waits there for the money', () => {
    const tank = { ...machine(0, at(3, 4), 'tank'), fired: 2 }
    const there = moveUnit(ground, airport(0, tank), 0, MIDDLE)
    expect(there?.game.units[0].fired ?? 0).toBe(0)
    expect(there?.refuel).toBeGreaterThan(0)
    const waits = airport(0, { ...tank, hex: MIDDLE })
    expect(refuelSide(waits, 0)).toMatchObject({ units: 1, vehicles: 1 })
    // Away from it, nothing.
    expect(refuelSide(airport(0, tank), 0).units).toBe(0)
  })

  it('is no base for another nation, with another nation standing at it, or under another nation\'s city', () => {
    const plane = machine(0, at(2, 4), 'bomber')
    expect(towerBase(airport(1, plane), 0, MIDDLE)).toBe(false)
    expect(towerBase(airport(0, plane, unit(1, 1, MIDDLE)), 0, MIDDLE)).toBe(false)
    const city = { ...airport(0, plane), cities: [[], [MIDDLE]], towns: [town(MIDDLE)] }
    expect(towerBase(city, 0, MIDDLE)).toBe(false)
    expect(basesOf(city, 0)).toEqual([])
  })

  it('lets the units aboard a support plane that has landed there get off', () => {
    const rider = unit(1, 0, MIDDLE)
    const state = airport(0, { ...machine(0, MIDDLE, 'support-plane'), cargo: [rider] })
    expect(getOffBar(ground, state, 0, 1)).toBe('')
    expect(getOff(ground, state, 0, 1)?.units.map((one) => one.id).sort()).toEqual([0, 1])
  })
})
