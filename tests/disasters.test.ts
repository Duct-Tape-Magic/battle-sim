import { describe, expect, it } from 'vitest'
import { Building } from '../src/data/buildings.ts'
import { DISASTER_TURNS, DISASTERS, PIRATES_MONEY } from '../src/data/disasters.ts'
import type { DisasterKind } from '../src/data/disasters.ts'
import { Terrain } from '../src/data/terrain.ts'
import { WONDERS } from '../src/data/wonders.ts'
import { seedFromString } from '../src/engine/core/rng.ts'
import { couldStrike, runDisaster, strike } from '../src/engine/city/disasters.ts'
import type { GameState, Town } from '../src/engine/game/game.ts'
import { townAt } from '../src/engine/game/game.ts'
import { RIOT_FRAMES, riotPixels } from '../src/render/riotArt.ts'
import { disasterNews } from '../src/ui/disasterText.ts'
import { field, game, MIDDLE, settle, toward, town, unit } from './field.ts'

const having = (one: Town, ...buildings: number[]): Town => ({ ...one, buildings: one.buildings.map((had, id) => (buildings.includes(id) ? 1 : had)) })
const holding = (one: Town, money = 0): GameState => ({ ...game(unit(0, 0, 0), unit(1, 1, 80)), cities: [[MIDDLE], []], towns: [one], treasury: [money, 0] })
const hit = (state: GameState, kind: DisasterKind) => {
  const def = DISASTERS.find((one) => one.kind === kind)!
  const { game: after, event } = strike(state, 0, state.towns[0], def, () => 0)
  return { after, event, town: townAt(after, MIDDLE)! }
}

describe('natural disasters', () => {
  const plain = settle(field(), MIDDLE)

  it('each take one clear thing', () => {
    const city = { ...having(town(MIDDLE, 8), Building.Temple), food: 9, shields: 12 }
    expect(hit(holding(city), 'famine').town).toMatchObject({ citizens: 7, food: 0, shields: 12 })
    expect(hit(holding(city), 'flood').town).toMatchObject({ citizens: 7, food: 0 })
    expect(hit(holding(city), 'plague').town).toMatchObject({ citizens: 6, food: 9 })
    for (const kind of ['fire', 'earthquake'] as const) expect(hit(holding(city), kind).town).toMatchObject({ citizens: 8, buildings: town(MIDDLE, 8).buildings })
    const raid = hit(holding(city, 500), 'pirates')
    expect(raid.town).toMatchObject({ citizens: 8, shields: 0 })
    expect(raid.after.treasury).toEqual([500 - 8 * PIRATES_MONEY, 0])
    // No more than there is.
    expect(hit(holding(city, 15), 'pirates').after.treasury[0]).toBe(0)
  })

  it('are kept out by the right building, or the wonder that stands for one', () => {
    const stops: [DisasterKind, number][] = [['famine', Building.Granary], ['plague', Building.Waterworks], ['fire', Building.Waterworks], ['pirates', Building.Barracks]]
    for (const [kind, building] of stops) {
      const state = holding({ ...having(town(MIDDLE, 8), building), food: 9, shields: 12 }, 100)
      const { after, event } = hit(state, kind)
      expect(after).toBe(state)
      expect(event.stopped).not.toBe('')
      expect(disasterNews(event, 'Home').good).toBe(true)
    }
    for (const [kind, effect] of [['famine', 'granary'], ['pirates', 'barracks']] as const) {
      const wonder = WONDERS.find((one) => one.effect === effect)!
      const bare = holding({ ...town(MIDDLE, 8), food: 9, shields: 12 }, 100)
      const state = { ...bare, wonders: WONDERS.map((one) => (one === wonder ? MIDDLE : -1)) }
      expect(hit(state, kind).event.stopped).toBe(wonder.name)
    }
  })

  it('never take the last citizen, or a building another one there needs', () => {
    expect(hit(holding({ ...town(MIDDLE, 1), food: 5 }), 'famine').town).toMatchObject({ citizens: 1, food: 0 })
    const both = having(town(MIDDLE, 8), Building.Library, Building.University)
    const after = hit(holding(both), 'fire').town
    expect([after.buildings[Building.Library], after.buildings[Building.University]]).toEqual([1, 0])
  })

  it('strike only where they belong', () => {
    const city = { ...having(town(MIDDLE, 8), Building.Temple), food: 9, shields: 12 }
    const could = (kind: DisasterKind, ground = plain, one: Town = city) => couldStrike(ground, holding(one, 50), 0, one, kind)
    expect((['famine', 'plague', 'fire', 'flood', 'earthquake', 'pirates'] as const).map((kind) => could(kind))).toEqual([true, true, true, false, false, false])
    expect(could('flood', settle(field((map) => (map.rivers[MIDDLE] = 1)), MIDDLE))).toBe(true)
    expect(could('earthquake', settle(field((map) => (map.terrain[toward(field(), MIDDLE, 0)] = Terrain.Hills)), MIDDLE))).toBe(true)
    expect(could('pirates', plain, { ...city, port: true })).toBe(true)
  })

  it('come about once in fifty turns, the same for the same game, and leave its luck alone', () => {
    const state = holding({ ...town(MIDDLE, 8), food: 9 })
    let struck = 0
    for (let k = 0; k < 3000; k++) {
      const now = { ...state, rng: seedFromString(`luck-${k}`) }
      const { game: after, event } = runDisaster(plain, now, 0)
      expect(after.rng).toBe(now.rng)
      if (event) struck++
    }
    expect(struck).toBeGreaterThan(3000 / DISASTER_TURNS / 2)
    expect(struck).toBeLessThan((3000 / DISASTER_TURNS) * 1.6)
    expect(runDisaster(plain, state, 0)).toEqual(runDisaster(plain, state, 0))
  })

  it('are told in plain words', () => {
    const city = { ...having(town(MIDDLE, 8), Building.Temple), food: 9, shields: 12 }
    const news = (kind: DisasterKind) => disasterNews(hit(holding(city, 500), kind).event, 'Home').text
    expect(news('famine')).toBe('Famine in Home: it lost 1 citizen and its stored Food.')
    expect(news('plague')).toBe('Plague in Home: it lost 2 citizens.')
    expect(news('fire')).toBe('Fire in Home: it lost its Temple.')
    expect(news('pirates')).toBe('Pirates raided Home: they took 12 stored Production and 80 money.')
  })
})

describe('the riot over a city in disorder', () => {
  it('has a picture for every frame, each different from the one before', () => {
    for (let frame = 0; frame < RIOT_FRAMES; frame++) {
      const now = riotPixels(frame)
      expect(now.some((ink) => ink !== 0)).toBe(true)
      expect(now).not.toEqual(riotPixels((frame + 1) % RIOT_FRAMES))
    }
  })
})
