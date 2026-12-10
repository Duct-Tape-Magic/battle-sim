import { describe, expect, it } from 'vitest'
import { DISCOVERIES } from '../src/data/discoveries.ts'
import { SITE_ON } from '../src/data/cities.ts'
import { seedFromString } from '../src/engine/core/rng.ts'
import { groundOf, holderOf, townAt } from '../src/engine/game/game.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { loadGame, saveGame } from '../src/engine/game/save.ts'
import { startSites, startSkirmish } from '../src/engine/game/start.ts'
import { gridDistance } from '../src/engine/hex/grid.ts'
import { emptyDevelopment } from '../src/engine/map/development.ts'
import { generateMap, mapSettings, WORLD_SIZES } from '../src/engine/map/generator.ts'
import { knows, scienceOf, startScience } from '../src/engine/science/science.ts'
import { HUT_MONEY, HUT_START_GAP, hutAt, hutCount, HUTS_STANDARD, openHut, placeHuts } from '../src/engine/units/huts.ts'
import { moveUnit } from '../src/engine/units/movement.ts'
import { at, field, game, MIDDLE, toward, unit } from './field.ts'

describe('huts', () => {
  it('are few: five on a standard world, and by its size on any other', () => {
    expect(HUTS_STANDARD).toBe(5)
    const hexes = (size: keyof typeof WORLD_SIZES): number => WORLD_SIZES[size].width * WORLD_SIZES[size].height
    expect(hutCount(hexes('standard'))).toBe(5)
    expect(hutCount(hexes('small'))).toBe(2)
    expect(hutCount(hexes('large'))).toBe(8)
  })

  it('stand on land a city could stand on, away from every start and far from one another, the same for the same world', () => {
    for (const seed of ['hut-1', 'hut-2', 'hut-3']) {
      const map = generateMap(mapSettings(seed, 'standard'))
      const ground = groundOf(map, emptyDevelopment(map))
      const starts = startSites(ground, 4)
      const huts = placeHuts(ground, starts)
      expect(huts).toHaveLength(5)
      expect(placeHuts(ground, starts)).toEqual(huts)
      expect(new Set(huts).size).toBe(huts.length)
      for (const hex of huts) {
        expect(SITE_ON[map.terrain[hex]]).toBeGreaterThan(0)
        for (const start of starts) expect(gridDistance(map, hex, start)).toBeGreaterThanOrEqual(HUT_START_GAP)
        for (const other of huts) if (other !== hex) expect(gridDistance(map, hex, other)).toBeGreaterThanOrEqual(10)
      }
    }
  })

  it('are in every new game', () => {
    const map = generateMap(mapSettings('hut-4', 'small'))
    const ground = groundOf(map, emptyDevelopment(map))
    const started = startSkirmish(ground)
    expect(started.huts).toHaveLength(2)
    expect(started.opened ?? []).toEqual([])
    for (const hex of started.huts ?? []) for (const one of started.units) expect(gridDistance(map, hex, one.hex)).toBeGreaterThanOrEqual(HUT_START_GAP)
  })

  /** A game on the test field with a hut in the middle, and luck that comes of a word. */
  const withHut = (luck: string, change: (state: GameState) => GameState = (state) => state): GameState =>
    change({ ...game(unit(0, 0, at(1, 1)), unit(1, 1, at(7, 7))), rng: seedFromString(luck), science: [startScience(), startScience()], huts: [MIDDLE] })

  it('hold a tribe that founds a city, money, or a discovery, about as often as one another, and never anything bad', () => {
    const ground = field()
    const kinds = { tribe: 0, money: 0, discovery: 0 }
    for (let k = 0; k < 300; k++) {
      const before = withHut(`luck-${k}`)
      const { game: after, ground: land } = openHut(ground, before, 0, MIDDLE)
      const find = after.opened?.[0]
      expect(find).toBeDefined()
      if (!find) continue
      kinds[find.kind]++
      expect(find.nation).toBe(0)
      expect(find.hex).toBe(MIDDLE)
      // The hut is gone, and nothing was taken away.
      expect(hutAt(after, MIDDLE)).toBe(false)
      expect(after.treasury[0]).toBeGreaterThanOrEqual(before.treasury[0])
      expect(after.units).toEqual(before.units)
      expect(scienceOf(after, 0).known.length).toBeGreaterThanOrEqual(scienceOf(before, 0).known.length)
      expect(after.treasury[1]).toBe(before.treasury[1])
      if (find.kind === 'tribe') {
        expect(holderOf(after, MIDDLE)).toBe(0)
        expect(townAt(after, MIDDLE)?.citizens).toBe(1)
        expect(land.development.cityAt[MIDDLE]).toBeGreaterThanOrEqual(0)
        expect(find.city).toBe(land.development.cities[land.development.cityAt[MIDDLE]].name)
        // A nation's first city is its capital.
        expect(after.home[0]).toBe(MIDDLE)
      } else if (find.kind === 'money') {
        expect(find.money).toBe(HUT_MONEY)
        expect(after.treasury[0]).toBe(before.treasury[0] + HUT_MONEY)
        expect(land).toBe(ground)
      } else {
        expect(find.key).not.toBeNull()
        expect(knows(before, 0, find.key)).toBe(false)
        expect(knows(after, 0, find.key)).toBe(true)
        expect(scienceOf(after, 0).known.length).toBe(scienceOf(before, 0).known.length + 1)
      }
    }
    for (const count of Object.values(kinds)) {
      expect(count).toBeGreaterThan(70)
      expect(count).toBeLessThan(130)
    }
  })

  it('hold money when what was drawn cannot be: nothing left to discover', () => {
    const ground = field()
    const all = DISCOVERIES.map((one) => one.key)
    let money = 0
    let tribe = 0
    for (let k = 0; k < 60; k++) {
      const before = withHut(`luck-${k}`, (state) => ({ ...state, science: state.science.map((one) => ({ ...one, known: all })) }))
      const find = openHut(ground, before, 0, MIDDLE).game.opened?.[0]
      expect(find?.kind).not.toBe('discovery')
      if (find?.kind === 'money') money++
      else tribe++
    }
    expect(money).toBeGreaterThan(tribe)
  })

  it('are kept in a save, with what was found, and a save from before huts has none', () => {
    const ground = field()
    const after = openHut(ground, { ...withHut('luck-1'), huts: [MIDDLE, at(0, 8)] }, 0, MIDDLE).game
    const back = loadGame(JSON.parse(JSON.stringify(saveGame(after, 'test', 'small'))))
    expect(back?.huts).toEqual([at(0, 8)])
    expect(back?.opened).toEqual(after.opened)
    const old = JSON.parse(JSON.stringify(saveGame(after, 'test', 'small')))
    delete old.game.huts
    delete old.game.opened
    const loaded = loadGame(old)
    expect(loaded).not.toBeNull()
    expect(loaded?.huts).toBeUndefined()
    expect(hutAt(loaded as GameState, MIDDLE)).toBe(false)
  })

  it('are opened by the first land unit to walk onto them, and only once', () => {
    const ground = field()
    const from = toward(ground, MIDDLE, 3)
    const before: GameState = { ...game(unit(0, 0, from), unit(1, 1, at(7, 7))), science: [startScience(), startScience()], huts: [MIDDLE, at(0, 8)] }
    const move = moveUnit(ground, before, 0, MIDDLE)
    expect(move).not.toBeNull()
    if (!move) return
    expect(move.game.huts).toEqual([at(0, 8)])
    expect(move.game.opened).toHaveLength(1)
    expect(move.game.opened?.[0].nation).toBe(0)
    // Nothing is there for the next unit, and there is no hut where there was none.
    expect(openHut(move.ground, move.game, 1, MIDDLE).game).toBe(move.game)
    expect(openHut(ground, before, 1, at(3, 3)).game).toBe(before)
  })
})
