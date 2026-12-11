import { describe, expect, it } from 'vitest'
import { claimLand, setAuto, toggleWork } from '../src/engine/city/build.ts'
import { isWorked, landClaims, landOf, outputOf, reachOf, workBar, workedOf } from '../src/engine/city/city.ts'
import { startSide } from '../src/engine/city/turn.ts'
import { groundAfter, groundSince, townAt } from '../src/engine/game/game.ts'
import type { GameState, Ground, Town } from '../src/engine/game/game.ts'
import { landAfter } from '../src/engine/map/development.ts'
import { SPECIAL_SHIELD } from '../src/engine/map/types.ts'
import { field, game, MIDDLE, toward, town } from './field.ts'

/**
 * Two cities side by side (11 December 2026). A hex is worked by one city
 * at a time, and either city in reach may put a citizen on it while the
 * other has none there.
 */
const HOME = MIDDLE
const bare = field()
const NEXT = toward(bare, HOME, 0)

/** The field with a city in the middle and a second on the hex beside it, founded after it. */
function twoCities(change?: Parameters<typeof field>[0]): Ground {
  const first = groundAfter(field(change), { kind: 'city', hex: HOME, name: 'Home' })
  return groundAfter(first, { kind: 'city', hex: NEXT, name: 'Next' })
}

/** A game in which the first nation holds both cities. */
function realm(home: Town, next: Town): GameState {
  return { ...game(), home: [HOME, -1], cities: [[HOME, NEXT], []], towns: [home, next], treasury: [150, 150] }
}

const byHand = (hex: number, citizens: number, worked: number[]): Town => ({ ...town(hex, citizens), auto: false, worked })

describe('two cities side by side', () => {
  const ground = twoCities()
  // A hex both cities reach that the first city has, and one that the second has.
  const shared = reachOf(ground, NEXT).filter((hex) => reachOf(ground, HOME).includes(hex))
  const homes = shared.filter((hex) => landOf(ground, HOME).includes(hex))
  const nexts = shared.filter((hex) => landOf(ground, NEXT).includes(hex))

  it('reach every hex within two of them but each other, whichever city has it', () => {
    expect(reachOf(ground, HOME)).toHaveLength(17)
    expect(reachOf(ground, HOME)).not.toContain(NEXT)
    expect(homes.length).toBeGreaterThan(0)
    expect(nexts.length).toBeGreaterThan(0)
    // Between them every hex in the reach of both is one city's land, and no hex is both's.
    for (const hex of shared) expect(landOf(ground, HOME).includes(hex)).not.toBe(landOf(ground, NEXT).includes(hex))
  })

  it('let a city put a citizen on a hex the other has and is not working: the hex goes to it', () => {
    const hex = homes[0]
    const state = realm(byHand(HOME, 1, []), byHand(NEXT, 1, []))
    expect(workBar(ground, state, NEXT, hex)).toBe('')
    const after = toggleWork(ground, state, 0, NEXT, hex)
    expect(townAt(after, NEXT)!.worked).toEqual([hex])
    const now = groundSince(ground, state, after)
    expect(landOf(now, NEXT)).toContain(hex)
    expect(landOf(now, HOME)).not.toContain(hex)
    expect(workedOf(now, after, townAt(after, NEXT)!)).toEqual([hex])
    // The change is kept with the game's, so a saved game comes back with it.
    expect(landAfter(ground.map, ground.development, ground.neighbors, after.changes.slice(state.changes.length))).toEqual(now.development)
  })

  it('bar a hex the other city has a citizen on, and free it the moment that citizen is taken off', () => {
    const hex = homes[0]
    const state = realm(byHand(HOME, 1, [hex]), byHand(NEXT, 1, []))
    expect(isWorked(ground, state, hex)).toBe(true)
    expect(workBar(ground, state, NEXT, hex)).toBe('Home has a citizen on this hex')
    expect(toggleWork(ground, state, 0, NEXT, hex)).toBe(state)
    // The first city takes its citizen off: the second can have the hex at once, in the same turn.
    const freed = toggleWork(ground, state, 0, HOME, hex)
    expect(workBar(ground, freed, NEXT, hex)).toBe('')
    const taken = toggleWork(ground, freed, 0, NEXT, hex)
    const now = groundSince(ground, freed, taken)
    expect(workedOf(now, taken, townAt(taken, NEXT)!)).toEqual([hex])
    // And now the first city is barred from it, until the second lets go.
    expect(workBar(now, taken, HOME, hex)).toBe('Next has a citizen on this hex')
    const back = toggleWork(now, taken, 0, NEXT, hex)
    const again = toggleWork(now, back, 0, HOME, hex)
    expect(workedOf(groundSince(now, back, again), again, townAt(again, HOME)!)).toEqual([hex])
  })

  it('bar a hex out of reach, a city\'s own hex and the other city\'s', () => {
    const state = realm(byHand(HOME, 1, []), byHand(NEXT, 1, []))
    const far = toward(ground, toward(ground, toward(ground, HOME, 3), 3), 3)
    for (const hex of [far, HOME, NEXT]) {
      expect(workBar(ground, state, HOME, hex)).not.toBe('')
      expect(toggleWork(ground, state, 0, HOME, hex)).toBe(state)
    }
  })

  it('need a free citizen for a hex taken from the other city too', () => {
    const state = realm(byHand(HOME, 1, []), byHand(NEXT, 1, [nexts[0]]))
    expect(toggleWork(ground, state, 0, NEXT, homes[0])).toBe(state)
  })
})

describe('a city on auto beside another', () => {
  // One hex the first city has, within reach of both, is the only one with rich soil: the best land there is.
  const plain = twoCities()
  const prize = reachOf(plain, NEXT).filter((hex) => landOf(plain, HOME).includes(hex))[0]
  const ground = twoCities((map) => {
    map.specials.fill(0)
    map.specials[prize] = SPECIAL_SHIELD
  })

  it('takes a hex in its reach that it would work and the other city is not working', () => {
    const state = realm(byHand(HOME, 1, []), town(NEXT, 1))
    expect(landOf(ground, HOME)).toContain(prize)
    expect(landClaims(ground, state, townAt(state, NEXT)!)).toEqual([prize])
    const after = claimLand(ground, state, NEXT)
    const now = groundSince(ground, state, after)
    expect(landOf(now, NEXT)).toContain(prize)
    expect(outputOf(now, after, townAt(after, NEXT)!).worked).toEqual([prize])
    // With the hex its own it asks for nothing more.
    expect(landClaims(now, after, townAt(after, NEXT)!)).toEqual([])
    expect(claimLand(now, after, NEXT)).toBe(after)
  })

  it('leaves a hex the other city has a citizen on, and takes none when placed by hand', () => {
    const working = realm(byHand(HOME, 1, [prize]), town(NEXT, 1))
    expect(landClaims(ground, working, townAt(working, NEXT)!)).toEqual([])
    const hand = realm(byHand(HOME, 1, []), byHand(NEXT, 1, []))
    expect(landClaims(ground, hand, townAt(hand, NEXT)!)).toEqual([])
  })

  it('takes it as its nation\'s turn starts, and when it is put on auto', () => {
    const state = realm(byHand(HOME, 1, []), town(NEXT, 1))
    const began = startSide(ground, state, 0)
    expect(landOf(began.ground, NEXT)).toContain(prize)
    expect(began.game.changes).toContainEqual({ kind: 'land', city: NEXT, hexes: [prize] })
    const hand = realm(byHand(HOME, 1, []), byHand(NEXT, 1, []))
    const auto = setAuto(ground, hand, 0, NEXT, true)
    expect(landOf(groundSince(ground, hand, auto), NEXT)).toContain(prize)
  })
})

describe('a city razed beside two others', () => {
  it('leaves the others the land they have, and its own goes back to the nearest city that reaches it', () => {
    const ground = twoCities()
    const hex = reachOf(ground, NEXT).filter((one) => landOf(ground, HOME).includes(one))[0]
    const state = realm(byHand(HOME, 1, []), byHand(NEXT, 1, []))
    const taken = toggleWork(ground, state, 0, NEXT, hex)
    const now = groundSince(ground, state, taken)
    // A third city far from that hex comes and goes.
    const third = toward(now, toward(now, toward(now, HOME, 3), 3), 3)
    const built = groundAfter(now, { kind: 'city', hex: third, name: 'Third' })
    const razed = groundAfter(built, { kind: 'raze', hex: third })
    expect(landOf(razed, NEXT)).toContain(hex)
    expect(landOf(built, HOME).length).toBeLessThan(landOf(now, HOME).length)
    expect(landOf(razed, NEXT)).toEqual(landOf(now, NEXT))
    expect(landOf(razed, HOME)).toEqual(landOf(now, HOME))
  })
})
