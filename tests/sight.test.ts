import { describe, expect, it } from 'vitest'
import { FIRST_YEAR } from '../src/data/cities.ts'
import { Soldier } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { weaponByKey } from '../src/data/weapons.ts'
import { groundOf } from '../src/engine/game/game.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { CITY_SIGHT, explore, exploreCities, nearestSeen, seesHex, seesUnit, SIGHT, sightFrom, sightingsOf, sightOf } from '../src/engine/game/sight.ts'
import { startSkirmish } from './oldStart.ts'
import { gridDistance } from '../src/engine/hex/grid.ts'
import { developmentAt, planDevelopment } from '../src/engine/map/developmentPlan.ts'
import { generateMap, mapSettings } from '../src/engine/map/generator.ts'
import { destinations, knowledgeOf, moveUnit, reachOf } from '../src/engine/units/movement.ts'
import { startSide } from '../src/engine/city/turn.ts'
import { foundCity } from '../src/engine/units/settlers.ts'
import { at, field, game, MIDDLE, settle, settlers, SIZE, toward, town, unit } from './field.ts'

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
    const cavalry = unit(0, 0, MIDDLE, Soldier.Attacker, 'sabre-and-pistol')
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
    const cavalry = unit(0, 0, at(1, 4), Soldier.Attacker, 'sabre-and-pistol')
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
    const cavalry = unit(0, 0, at(1, 4), Soldier.Attacker, 'sabre-and-pistol')
    const state = game(cavalry, unit(1, 1, lair))
    const move = moveUnit(ground, state, 0, at(5, 4))
    if (!move) throw new Error('the move was refused')
    // It may come up beside the enemy, but not go on from there to another hex beside it.
    expect(move.stoppedShort).toBe(true)
    expect(move.path).toEqual([at(1, 4), at(2, 4), at(3, 4)])
    expect(move.game.units[0].movesLeft).toBe(2)
  })

  /**
   * A place beside a hex in the middle (a city, or an enemy), and two ways to it from two hexes off: the
   * short one by another hex beside the middle, and one through a forest that keeps clear of the middle.
   */
  const twoWays = (): { ground: ReturnType<typeof field>; from: number; place: number; short: number; clear: number } => {
    const plain = field()
    const place = toward(plain, MIDDLE, 0)
    const short = toward(plain, MIDDLE, 1)
    const both = (a: number, b: number, not: number): number => {
      for (let d = 0; d < 6; d++) {
        const hex = toward(plain, a, d)
        if (hex !== not && gridDistance(plain.map, hex, b) === 1) return hex
      }
      throw new Error('no such hex')
    }
    const clear = both(short, place, MIDDLE)
    const from = both(short, clear, place)
    const ground = field((map) => {
      map.terrain[clear] = Terrain.Forest
    })
    return { ground, from, place, short, clear }
  }

  it('in a city is not seen from two hexes off, and a unit sent beside the city goes round to get there', () => {
    const { ground: open, from, place, short, clear } = twoWays()
    const ground = settle(open, MIDDLE)
    const cavalry = unit(0, 0, from, Soldier.Attacker, 'sabre-and-pistol')
    const state: GameState = { ...game(cavalry, unit(1, 1, MIDDLE)), cities: [[], [MIDDLE]], towns: [town(MIDDLE)] }
    const known = knowledgeOf(ground, state, 0)
    expect(seesUnit(ground, known.sight, state.units[1])).toBe(false)
    // Its side plans the short way, by the other hex beside the city: the garrison would bar the step between the two.
    const reach = reachOf(ground, state, cavalry, known)
    expect(reach.canStop[place]).toBe(1)
    expect(reach.from[place]).toBe(short)
    // Sent there, it comes up from outside, through the forest, and arrives.
    const move = moveUnit(ground, state, 0, place)
    if (!move) throw new Error('the move was refused')
    expect(move.stoppedShort).toBe(false)
    expect(move.path).toEqual([from, clear, place])
    expect(move.game.units[0].hex).toBe(place)
    // The same with nobody in the city: it could not know.
    const empty = moveUnit(ground, { ...state, units: [cavalry] }, 0, place)
    expect(empty?.path).toEqual([from, clear, place])
  })

  it('in a city stops a unit that has no Movement for the way round', () => {
    const { ground: open, from, place, short } = twoWays()
    const ground = settle(open, MIDDLE)
    const infantry = unit(0, 0, from)
    const state: GameState = { ...game(infantry, unit(1, 1, MIDDLE)), cities: [[], [MIDDLE]], towns: [town(MIDDLE)] }
    expect(reachOf(ground, state, infantry, knowledgeOf(ground, state, 0)).canStop[place]).toBe(1)
    const move = moveUnit(ground, state, 0, place)
    if (!move) throw new Error('the move was refused')
    // Two steps are all it has, and the forest would take both: it goes the short way and is stopped beside the city.
    expect(move.stoppedShort).toBe(true)
    expect(move.path).toEqual([from, short])
    expect(move.game.units[0]).toMatchObject({ hex: short, movesLeft: 1 })
  })

  it('in the open stops a unit beside it, which then goes on by another way if it has one', () => {
    const { ground, from, place, short, clear } = twoWays()
    const cavalry = unit(0, 0, from, Soldier.Attacker, 'sabre-and-pistol')
    const state = game(cavalry, unit(1, 1, MIDDLE))
    const move = moveUnit(ground, state, 0, place)
    if (!move) throw new Error('the move was refused')
    // No city warned it: it took the short way, met the enemy's zone, saw the enemy, and went round through the forest.
    expect(move.path).toEqual([from, short, clear, place])
    expect(move.stoppedShort).toBe(false)
    expect(move.game.units[0]).toMatchObject({ hex: place, movesLeft: 0 })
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

describe('a unit once seen', () => {
  it('stays known where it stands until it moves, and its own units are not in the list', () => {
    const ground = field()
    const mine = unit(0, 0, MIDDLE)
    const beside = unit(1, 1, toward(ground, MIDDLE, 0))
    const far = unit(2, 1, at(7, 0))
    // Seen from the next hex: known.
    const first = sightingsOf(ground, game(mine, beside, far), 0, [])
    expect(first).toEqual([[1, beside.hex]])
    // The player's unit has gone (it fell, or walked off): the unit it saw is still known, for it has not moved.
    const alone = game(beside, far)
    const kept = sightingsOf(ground, alone, 0, first)
    expect(kept).toEqual([[1, beside.hex]])
    // Nothing changed: the very same list comes back.
    expect(sightingsOf(ground, alone, 0, kept)).toBe(kept)
    // It moves out of sight: it is known no longer, not even if it comes back to the same hex unseen.
    const away = { ...beside, hex: at(7, 2) }
    const lost = sightingsOf(ground, game(away, far), 0, kept)
    expect(lost).toEqual([])
    expect(sightingsOf(ground, alone, 0, lost)).toEqual([])
    // A unit that is gone from the game is gone from the list.
    expect(sightingsOf(ground, game(far), 0, kept)).toEqual([])
  })

  it('is known too if it is named: one that attacked out of the dark, or walked into an empty city', () => {
    const ground = field()
    const far = unit(2, 1, at(7, 0))
    const other = unit(3, 1, at(7, 2))
    const state = game(unit(0, 0, MIDDLE), far, other)
    expect(sightingsOf(ground, state, 0, [])).toEqual([])
    const named = sightingsOf(ground, state, 0, [], [2])
    expect(named).toEqual([[2, far.hex]])
    // It stays known without being named again; naming a unit of its own does nothing.
    expect(sightingsOf(ground, state, 0, named, [0])).toBe(named)
  })
})

describe('what a city sees', () => {
  const CITY = at(0, 4)
  const blank = (): Uint8Array => new Uint8Array(SIZE * SIZE)

  it('is the land 4 hexes every way, with nobody in it, and no further', () => {
    expect(CITY_SIGHT).toBe(4)
    const ground = settle(field(), CITY)
    // The first nation holds the city and has no unit anywhere near it.
    const state: GameState = { ...game(unit(0, 0, at(8, 8)), unit(1, 1, at(8, 0))), cities: [[CITY], []], towns: [town(CITY)] }
    const sight = sightOf(ground, state, 0)
    for (let hex = 0; hex < SIZE * SIZE; hex++) {
      if (gridDistance(ground.map, hex, at(8, 8)) <= 1) continue
      expect(sight.visible[hex]).toBe(gridDistance(ground.map, hex, CITY) <= CITY_SIGHT ? 1 : 0)
    }
    // The other nation sees nothing by it.
    expect(sightOf(ground, state, 1).visible[CITY]).toBe(0)
    // When the city changes hands, with no unit moved, so does what it shows.
    const taken: GameState = { ...state, cities: [[], [CITY]] }
    expect(sightOf(ground, taken, 0).visible[CITY]).toBe(0)
    expect(sightOf(ground, taken, 1).visible[CITY]).toBe(1)
  })

  it('shows a rival unit 4 hexes off and not one 5 off, and not one in a forest unless it is on the next hex', () => {
    const woods = at(2, 4)
    const beside = toward(field(), CITY, 0)
    const ground = settle(
      field((map) => {
        map.terrain[woods] = Terrain.Forest
        map.terrain[beside] = Terrain.Forest
      }),
      CITY,
    )
    const four = at(4, 4)
    const five = at(5, 4)
    expect(gridDistance(ground.map, CITY, four)).toBe(4)
    expect(gridDistance(ground.map, CITY, five)).toBe(5)
    expect(gridDistance(ground.map, CITY, woods)).toBe(2)
    const state: GameState = {
      ...game(unit(0, 0, at(8, 8)), unit(1, 1, four), unit(2, 1, five), unit(3, 1, woods), unit(4, 1, beside)),
      cities: [[CITY], []],
      towns: [town(CITY)],
    }
    const sight = sightOf(ground, state, 0)
    const seen = (id: number): boolean => seesUnit(ground, sight, state.units[id])
    expect(seen(1)).toBe(true)
    expect(seen(2)).toBe(false)
    expect(seen(3)).toBe(false)
    expect(seen(4)).toBe(true)
    // The units it shows are kept on the map as any unit seen is.
    expect(sightingsOf(ground, state, 0, []).map(([id]) => id)).toEqual([1, 4])
  })

  it('is explored at once when the city is founded, and when a turn starts for a game saved before cities could see', () => {
    const ground = field()
    const dark: GameState = { ...game(settlers(0, 0, CITY), unit(1, 1, at(8, 8))), explored: [blank(), blank()] }
    const founded = foundCity(ground, dark, 0)
    expect(founded).not.toBeNull()
    if (!founded) return
    for (let hex = 0; hex < SIZE * SIZE; hex++) {
      expect(founded.game.explored[0][hex]).toBe(gridDistance(ground.map, hex, CITY) <= CITY_SIGHT ? 1 : 0)
    }
    expect(count(founded.game.explored[1])).toBe(0)
    // A game in which the land round the city was never looked at: its cities look about them.
    const old: GameState = { ...founded.game, explored: [blank(), blank()] }
    expect(exploreCities(founded.ground, old, 0).explored[0]).toEqual(founded.game.explored[0])
    expect(startSide(founded.ground, old, 0).game.explored[0]).toEqual(founded.game.explored[0])
    // Nothing new to see, or no city: the same game.
    expect(exploreCities(founded.ground, founded.game, 0)).toBe(founded.game)
    expect(exploreCities(founded.ground, old, 1)).toBe(old)
  })

  it('is explored for the nation that takes the city', () => {
    const ground = settle(field(), CITY)
    const from = toward(ground, CITY, 0)
    const state: GameState = {
      ...game(unit(0, 0, from, Soldier.Attacker), unit(1, 1, at(8, 8))),
      cities: [[], [CITY]],
      towns: [town(CITY)],
      explored: [explore(ground, blank(), [from]), blank()],
    }
    const move = moveUnit(ground, state, 0, CITY)
    expect(move?.captured).toEqual([CITY])
    if (!move) return
    for (let hex = 0; hex < SIZE * SIZE; hex++) {
      if (gridDistance(ground.map, hex, CITY) <= CITY_SIGHT) expect(move.game.explored[0][hex]).toBe(1)
    }
  })
})

describe('a ship that sees further', () => {
  /** All of it open sea, and none of it seen yet by nation 0 but where the ship is. */
  const sea = () => field((map) => map.terrain.fill(Terrain.Ocean))
  /** How far from where it ends up a ship of this kind has uncovered the map, after one hex sailed. */
  const uncovered = (key: string): number => {
    const ground = sea()
    const start = game(unit(1, 0, MIDDLE, Soldier.Operator, key))
    // It knows the hex it is on and the six beside it, as a ship just launched in the dark would.
    const dark: GameState = { ...start, explored: start.explored.map((known, nation) => (nation === 0 ? explore(ground, new Uint8Array(known.length), [MIDDLE]) : known)) }
    const to = toward(ground, MIDDLE, 0)
    const moved = moveUnit(ground, dark, 1, to)
    if (!moved) throw new Error('the ship did not sail')
    let far = 0
    for (let hex = 0; hex < SIZE * SIZE; hex++) if (moved.game.explored[0][hex] === 1) far = Math.max(far, gridDistance(ground.map, to, hex))
    // Every hex that near is uncovered, not only one of them.
    for (let hex = 0; hex < SIZE * SIZE; hex++) if (gridDistance(ground.map, to, hex) <= far - 1) expect(moved.game.explored[0][hex]).toBe(1)
    return far
  }

  it('uncovers the map as far as it sees when it sails: a carrier or a destroyer 3 hexes, a battleship 2, the others 1', () => {
    // (The user, 14 December 2026: a carrier that had sailed showed the sea one hex round it and black beyond.)
    expect(weaponByKey('aircraft-carrier').sight).toBe(3)
    expect(weaponByKey('battleship').sight).toBe(2)
    // (One more than its sight behind it: the hex it sailed from uncovered the same way.)
    expect(uncovered('aircraft-carrier')).toBe(4)
    expect(uncovered('battleship')).toBe(3)
    expect(uncovered('destroyer')).toBe(4)
    expect(uncovered('frigate')).toBe(2)
  })
})
