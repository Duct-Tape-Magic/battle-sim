import { describe, expect, it } from 'vitest'
import { FIRST_YEAR } from '../src/data/cities.ts'
import { Soldier } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { groundOf } from '../src/engine/game/game.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { explore, nearestSeen, seesHex, seesUnit, SIGHT, sightFrom, sightOf } from '../src/engine/game/sight.ts'
import { startSkirmish } from '../src/engine/game/skirmish.ts'
import { gridDistance } from '../src/engine/hex/grid.ts'
import { developmentAt, planDevelopment } from '../src/engine/map/developmentPlan.ts'
import { generateMap, mapSettings } from '../src/engine/map/generator.ts'
import { destinations, knowledgeOf, moveUnit, reachOf } from '../src/engine/units/movement.ts'
import { at, field, game, MIDDLE, SIZE, toward, unit } from './field.ts'

const count = (list: Uint8Array): number => list.reduce((sum, value) => sum + value, 0)

/** The same game, in which a side has seen only what its units see now. */
function fogged(state: GameState, ground: ReturnType<typeof field>, nation: number): GameState {
  const seen = explore(
    ground,
    new Uint8Array(SIZE * SIZE),
    state.units.filter((one) => one.owner === nation).map((one) => one.hex),
  )
  return { ...state, explored: state.explored.map((known, k) => (k === nation ? seen : known)) }
}

describe('what a unit sees', () => {
  it('is the hexes next to it, one further from hills and two further from a mountain', () => {
    expect(SIGHT).toBe(1)
    const ground = field((map) => {
      map.terrain[at(2, 2)] = Terrain.Hills
      map.terrain[at(6, 6)] = Terrain.Mountain
    })
    expect(sightFrom(ground, MIDDLE)).toBe(1)
    expect(sightFrom(ground, at(2, 2))).toBe(2)
    expect(sightFrom(ground, at(6, 6))).toBe(3)
    const open = sightOf(ground, game(unit(0, 0, MIDDLE)), 0)
    expect(count(open.visible)).toBe(7)
    expect(open.visible[MIDDLE]).toBe(1)
    expect(open.visible[toward(ground, MIDDLE, 0)]).toBe(1)
    expect(open.visible[at(6, 4)]).toBe(0)
    // Two rings from the hills: 1 + 6 + 12.
    expect(count(sightOf(ground, game(unit(0, 0, at(2, 2))), 0).visible)).toBe(19)
    const high = sightOf(ground, game(unit(0, 0, MIDDLE), unit(1, 0, at(2, 2))), 0)
    for (let hex = 0; hex < SIZE * SIZE; hex++) {
      const seen = gridDistance(ground.map, hex, MIDDLE) <= 1 || gridDistance(ground.map, hex, at(2, 2)) <= 2
      expect(high.visible[hex]).toBe(seen ? 1 : 0)
    }
    // The other side's units see nothing for this side.
    expect(count(sightOf(ground, game(unit(0, 1, MIDDLE)), 0).visible)).toBe(0)
  })

  it('includes a unit of the other side only on a hex it can see', () => {
    const ground = field()
    const mine = unit(0, 0, MIDDLE)
    const beside = unit(1, 1, toward(ground, MIDDLE, 0))
    const far = unit(2, 1, at(7, 4))
    const state = game(mine, beside, far)
    const sight = sightOf(ground, state, 0)
    expect(seesUnit(ground, sight, mine)).toBe(true)
    expect(seesUnit(ground, sight, beside)).toBe(true)
    expect(seesUnit(ground, sight, far)).toBe(false)
    expect(nearestSeen(ground, state, sight, MIDDLE)).toBe(beside)
    expect(nearestSeen(ground, game(mine, far), sightOf(ground, game(mine, far), 0), MIDDLE)).toBeNull()
  })

  it('does not reach into forest or jungle from further off than the next hex', () => {
    const ground = field((map) => {
      map.terrain[MIDDLE] = Terrain.Hills
      map.terrain[at(6, 4)] = Terrain.Forest
      map.terrain[at(2, 4)] = Terrain.Jungle
      map.terrain[toward(ground0, MIDDLE, 1)] = Terrain.Forest
    })
    const watcher = unit(0, 0, MIDDLE)
    const sight = sightOf(ground, game(watcher), 0)
    // Two hexes off, from the hills: the land is seen, but not who is in the trees.
    expect(sight.visible[at(6, 4)]).toBe(1)
    expect(seesHex(ground, sight, at(6, 4))).toBe(false)
    expect(seesHex(ground, sight, at(2, 4))).toBe(false)
    expect(seesHex(ground, sight, at(4, 2))).toBe(true)
    // On the next hex the trees hide nothing.
    expect(seesHex(ground, sight, toward(ground, MIDDLE, 1))).toBe(true)
  })
})

/** A plain field, only to look up neighbors while another is being shaped. */
const ground0 = field()

describe('the land a side knows', () => {
  it('grows with what its units see, and is never lost', () => {
    const ground = field()
    const none = new Uint8Array(SIZE * SIZE)
    const first = explore(ground, none, [MIDDLE])
    expect(count(first)).toBe(7)
    expect(count(none)).toBe(0)
    // Nothing new: the very same array comes back.
    expect(explore(ground, first, [MIDDLE])).toBe(first)
    const second = explore(ground, first, [toward(ground, MIDDLE, 0)])
    expect(count(second)).toBe(10)
    for (let hex = 0; hex < first.length; hex++) if (first[hex] === 1) expect(second[hex]).toBe(1)
  })

  it('is all a unit can be sent over, and grows along the way it goes', () => {
    const ground = field()
    const cavalry = unit(0, 0, MIDDLE, Soldier.Cavalry, 'sabre-and-lance')
    const state = fogged(game(cavalry), ground, 0)
    // With Movement for four hexes it can still be sent only to the six it has seen.
    const reach = reachOf(ground, state, cavalry, knowledgeOf(ground, state, 0))
    expect(destinations(reach)).toHaveLength(6)
    expect(moveUnit(ground, state, 0, at(6, 4))).toBeNull()
    const east = toward(ground, MIDDLE, 0)
    const move = moveUnit(ground, state, 0, east)
    if (!move) throw new Error('the move was refused')
    expect(move.stoppedShort).toBe(false)
    expect(count(move.game.explored[0])).toBe(10)
    expect(move.game.explored[0][at(6, 4)]).toBe(1)
    // The other side's knowledge is untouched, and so is the game before.
    expect(move.game.explored[1]).toBe(state.explored[1])
    expect(count(state.explored[0])).toBe(7)
    // Now it can go on to what it has just seen.
    expect(moveUnit(ground, move.game, 0, at(6, 4))?.game.units[0].hex).toBe(at(6, 4))
  })

  it('opens further from high ground passed on the way', () => {
    const ground = field((map) => {
      map.terrain[at(5, 4)] = Terrain.Hills
    })
    const state = fogged(game(unit(0, 0, MIDDLE)), ground, 0)
    const move = moveUnit(ground, state, 0, at(5, 4))
    expect(move?.game.explored[0][at(7, 4)]).toBe(1)
  })
})

describe('an enemy nobody saw', () => {
  /** A corridor one hex wide, running east. */
  const corridor = (): ReturnType<typeof field> =>
    field((map) => {
      map.terrain.fill(Terrain.Ocean)
      for (let col = 0; col < SIZE; col++) map.terrain[at(col, 4)] = Terrain.Grassland
    })

  it('is not planned round, and stops a unit that runs into it', () => {
    const ground = corridor()
    const cavalry = unit(0, 0, at(1, 4), Soldier.Cavalry, 'sabre-and-lance')
    const state = game(cavalry, unit(1, 1, at(4, 4)))
    // Knowing everything, the unit could not be sent past the enemy.
    expect(reachOf(ground, state, cavalry).canStop[at(5, 4)]).toBe(0)
    // Not seeing it, its side plans straight through.
    expect(reachOf(ground, state, cavalry, knowledgeOf(ground, state, 0)).canStop[at(5, 4)]).toBe(1)
    const move = moveUnit(ground, state, 0, at(5, 4))
    if (!move) throw new Error('the move was refused')
    expect(move.stoppedShort).toBe(true)
    expect(move.path).toEqual([at(1, 4), at(2, 4), at(3, 4)])
    // It keeps the Movement it had not spent, and now sees what stopped it.
    expect(move.game.units[0]).toMatchObject({ hex: at(3, 4), movesLeft: 2 })
    expect(seesUnit(ground, sightOf(ground, move.game, 0), move.game.units[1])).toBe(true)
  })

  it('stops it with its zone of control too', () => {
    const ground = corridor()
    // One hex of land north of the corridor, beside two of its hexes, with an enemy on it.
    const lair = toward(ground, at(3, 4), 1)
    expect(toward(ground, at(4, 4), 2)).toBe(lair)
    ground.map.terrain[lair] = Terrain.Grassland
    const cavalry = unit(0, 0, at(1, 4), Soldier.Cavalry, 'sabre-and-lance')
    const state = game(cavalry, unit(1, 1, lair))
    const move = moveUnit(ground, state, 0, at(5, 4))
    if (!move) throw new Error('the move was refused')
    // It may come up beside the enemy, but not go on from there to another hex beside it.
    expect(move.stoppedShort).toBe(true)
    expect(move.path).toEqual([at(1, 4), at(2, 4), at(3, 4)])
    expect(move.game.units[0].movesLeft).toBe(2)
  })

  it('does not stop a unit that it only bars from going further', () => {
    const ground = corridor()
    const infantry = unit(0, 0, at(2, 4))
    const state = game(infantry, unit(1, 1, at(4, 4)))
    const move = moveUnit(ground, state, 0, at(3, 4))
    expect(move?.stoppedShort).toBe(false)
    expect(move?.game.units[0]).toMatchObject({ hex: at(3, 4), movesLeft: 1 })
    // Barred at the first step, the unit stays where it is and nothing changes.
    const beside = game(unit(0, 0, at(3, 4)), unit(1, 1, at(4, 4)))
    expect(moveUnit(ground, beside, 0, at(4, 4))).toBeNull()
  })
})

describe('a skirmish in the fog', () => {
  const map = generateMap(mapSettings('lost-garrison-63', 'small'))
  const ground = groundOf(map, developmentAt(planDevelopment(map), FIRST_YEAR))
  const start = startSkirmish(ground)

  it('starts with the player knowing only the land round the army, and the computer all of it', () => {
    const mine = start.explored[0]
    expect(count(start.explored[1])).toBe(mine.length)
    expect(count(mine)).toBeGreaterThan(7)
    expect(count(mine)).toBeLessThan(80)
    for (const one of start.units) expect(mine[one.hex]).toBe(one.owner === 0 ? 1 : 0)
    // Everything known is within sight of one of the player's units.
    for (let hex = 0; hex < mine.length; hex++) {
      if (mine[hex] !== 1) continue
      const near = start.units.some(
        (one) => one.owner === 0 && gridDistance(map, one.hex, hex) <= sightFrom(ground, one.hex),
      )
      expect(near).toBe(true)
    }
    expect(start.home).toHaveLength(2)
    expect(mine[start.home[0]]).toBe(1)
  })

  it('shows the player none of the enemy army', () => {
    const sight = sightOf(ground, start, 0)
    for (const one of start.units) expect(seesUnit(ground, sight, one)).toBe(one.owner === 0)
  })
})
