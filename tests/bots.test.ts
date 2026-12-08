import { describe, expect, it } from 'vitest'
import { FIRST_DIFFICULTY, NATIONS } from '../src/data/nations.ts'
import { playSide } from '../src/engine/ai/skirmishAi.ts'
import { isCivic } from '../src/engine/bots/cities.ts'
import { runScience } from '../src/engine/bots/government.ts'
import { isMilitaryOrder } from '../src/engine/bots/military.ts'
import { FIRST_BOTS, isBotTable, owedOf } from '../src/engine/bots/table.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { ratesOf, townsOf } from '../src/engine/city/city.ts'
import { startSide } from '../src/engine/city/turn.ts'
import { groundOf, inPlay, restSide, winnerOf } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { startGame } from '../src/engine/game/start.ts'
import { emptyDevelopment } from '../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../src/engine/map/generator.ts'
import { scienceOf } from '../src/engine/science/science.ts'
import { isMilitary, isSettlers } from '../src/engine/units/unit.ts'

/** A game of four nations on a small world, each played by the three bots with the table given for its seat. */
function botGame(seed: string, tables: readonly (BotTable | null)[]): { ground: Ground; game: GameState } {
  const map = generateMap(mapSettings(seed, 'small'))
  const ground = groundOf(map, emptyDevelopment(map))
  const started = startGame(ground, {
    nations: tables.map((_, seat) => NATIONS[seat % NATIONS.length]).map((one) => ({ name: one.name, color: one.color, leader: one.leader, personality: one.personality })),
    player: -1,
    difficulty: FIRST_DIFFICULTY,
  })
  return { ground, game: { ...started, bots: tables } }
}

/** Play so many turns of a game the computer plays on every side. */
function play(start: { ground: Ground; game: GameState }, turns: number): { ground: Ground; game: GameState } {
  let { ground, game } = start
  for (let turn = 0; turn < turns && winnerOf(game) === null; turn++) {
    game = { ...game, turn }
    for (let nation = 0; nation < game.nations.length && winnerOf(game) === null; nation++) {
      if (!inPlay(game, nation)) continue
      if (turn > 0 || nation > 0) {
        const side = startSide(ground, game, nation)
        game = side.game
        ground = side.ground
      }
      const side = playSide(ground, game, nation)
      ground = side.ground
      game = restSide(side.game, nation)
    }
  }
  return { ground, game }
}

const withShare = (share: number): BotTable => ({ ...FIRST_BOTS, government: { ...FIRST_BOTS.government, share } })

describe('the three bots', () => {
  it('tell their table from a playbook of the old rivals', () => {
    expect(isBotTable(FIRST_BOTS)).toBe(true)
    expect(isBotTable({ fieldPerCity: 1 })).toBe(false)
    expect(isBotTable(null)).toBe(false)
  })

  it('play a game beside the old rivals, the same way every time', () => {
    const tables = [FIRST_BOTS, null, FIRST_BOTS, null]
    const once = play(botGame('bots-test', tables), 40).game
    const twice = play(botGame('bots-test', tables), 40).game
    expect(once.units).toEqual(twice.units)
    expect(once.towns).toEqual(twice.towns)
    // Every nation has founded its capital, the bots' and the old rivals' alike.
    for (let nation = 0; nation < 4; nation++) expect(once.cities[nation].length).toBeGreaterThan(0)
  })

  it('raise more units the greater the share of Production their government gives the military', () => {
    const armedWith = (share: number): number => {
      const { game } = play(botGame('bots-share', [withShare(share), withShare(share), withShare(share), withShare(share)]), 60)
      // With a share of nothing the military is never owed anything: it has a city only when the city bot wants nothing there.
      if (share === 0) for (let nation = 0; nation < 4; nation++) expect(owedOf(game, nation)).toBeLessThanOrEqual(0)
      // With a share of everything the city bot never has a city the military wants: no Settlers are built.
      if (share === 100) expect(game.units.some(isSettlers)).toBe(false)
      return game.units.filter(isMilitary).length
    }
    const none = armedWith(0)
    const half = armedWith(50)
    const all = armedWith(100)
    expect(half).toBeGreaterThan(none)
    expect(all).toBeGreaterThanOrEqual(half)
  })

  it('share the cities between the two bots with a share between', () => {
    const { game } = play(botGame('bots-share', [withShare(50), withShare(50), withShare(50), withShare(50)]), 80)
    let military = 0
    let civic = 0
    for (let nation = 0; nation < 4; nation++) {
      for (const town of townsOf(game, nation)) {
        if (isMilitaryOrder(town.build)) military++
        if (isCivic(town.build)) civic++
      }
    }
    expect(military).toBeGreaterThan(0)
    expect(civic).toBeGreaterThan(0)
  })

  it('set the tax and Luxury their table names, and the rest to science', () => {
    const table: BotTable = { ...FIRST_BOTS, government: { ...FIRST_BOTS.government, tax: 20, luxury: 10 } }
    const { game } = play(botGame('bots-rates', [table, table, table, table]), 3)
    expect(ratesOf(game, 0)).toEqual({ tax: 20, science: 70, luxury: 10 })
  })

  it('make for the weapon that defends best when that is all a discovery is worth to them', () => {
    const only = (name: 'learnAttack' | 'learnDefense' | 'learnLand'): BotTable => ({
      ...FIRST_BOTS,
      government: { ...FIRST_BOTS.government, learnAttack: 0, learnDefense: 0, learnRule: 0, learnLand: 0, learnWorks: 0, [name]: 1 },
    })
    const { game } = botGame('bots-science', [FIRST_BOTS, FIRST_BOTS, FIRST_BOTS, FIRST_BOTS])
    // The spear is the nearest weapon that defends better than a club; the pike, two discoveries off, far better.
    expect(scienceOf(runScience(game, 0, only('learnDefense')), 0).researching).toBe('bronze-working')
    expect(scienceOf(runScience(game, 0, only('learnAttack')), 0).researching).toBe('bowmaking')
    expect(scienceOf(runScience(game, 0, only('learnLand')), 0).researching).toBe('farming')
  })
})
