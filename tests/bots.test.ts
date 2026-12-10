import { describe, expect, it } from 'vitest'
import { FIRST_DIFFICULTY, NATIONS, RIVALS_ARE_BOTS } from '../src/data/nations.ts'
import { Soldier } from '../src/data/soldiers.ts'
import { endPlayerTurn, playSide } from '../src/engine/ai/skirmishAi.ts'
import { isCivic } from '../src/engine/bots/cities.ts'
import { runScience } from '../src/engine/bots/government.ts'
import { isMilitaryOrder } from '../src/engine/bots/military.ts'
import { botsOf, FIRST_BOTS, isBotTable, owedOf, wholeTable } from '../src/engine/bots/table.ts'
import { TRAINED_BOTS } from '../src/engine/bots/trained.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { ratesOf, townsOf } from '../src/engine/city/city.ts'
import { startSide } from '../src/engine/city/turn.ts'
import { groundOf, inPlay, restSide, winnerOf } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { startGame } from '../src/engine/game/start.ts'
import { emptyDevelopment } from '../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../src/engine/map/generator.ts'
import { scienceOf } from '../src/engine/science/science.ts'
import { isMilitary } from '../src/engine/units/unit.ts'
import { DEFAULT_SETUP, setupFor } from '../src/ui/setup.ts'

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
function play(start: { ground: Ground; game: GameState }, turns: number, from = 0): { ground: Ground; game: GameState } {
  let { ground, game } = start
  for (let turn = from; turn < from + turns && winnerOf(game) === null; turn++) {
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

/** The first table with one share of Production for the military in every age. */
const withShare = (share: number): BotTable => ({
  ...FIRST_BOTS,
  government: { ...FIRST_BOTS.government, share, share2: share, share3: share, share4: share, share5: share, share6: share },
})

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
      // Counted at turn 40, before the wars of the armed worlds have thinned their armies out.
      const { game } = play(botGame('bots-share', [withShare(share), withShare(share), withShare(share), withShare(share)]), 40)
      // With a share of nothing the military is never owed anything: it has a city only when the city bot wants nothing there.
      if (share === 0) for (let nation = 0; nation < 4; nation++) expect(owedOf(game, nation)).toBeLessThanOrEqual(0)
      return game.units.filter(isMilitary).length
    }
    const none = armedWith(0)
    const half = armedWith(50)
    const all = armedWith(100)
    // Since a city's own hex gives 1 more Food (decision 192) the city bot of this table often wants nothing in these
    // first turns, and the military has the city then whatever its share: none and half can come to the same.
    expect(half).toBeGreaterThanOrEqual(none)
    expect(all).toBeGreaterThanOrEqual(half)
    expect(all).toBeGreaterThan(none)
  })

  it('share the cities between the two bots with a share between', () => {
    // Counted every ten turns from turn 60 to 100: a unit takes a city some turns to build.
    let world = play(botGame('bots-share', [withShare(50), withShare(50), withShare(50), withShare(50)]), 60)
    let military = 0
    let civic = 0
    for (let look = 0; look < 5; look++) {
      if (look > 0) world = play(world, 10, 50 + 10 * look)
      for (let nation = 0; nation < 4; nation++) {
        for (const town of townsOf(world.game, nation)) {
          if (isMilitaryOrder(town.build)) military++
          if (isCivic(town.build)) civic++
        }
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

  it('hold their first city with the Defender they begin with when their table says so, and send it out when it does not', () => {
    // No guards for a city as such: only what the table says of the first city keeps anybody in it.
    const table = (homeGuards: number): BotTable => ({ ...FIRST_BOTS, military: { ...FIRST_BOTS.military, guards: 0, guardsNear: 0, homeGuards } })
    const held = (homeGuards: number): boolean[] => {
      const { game } = play(botGame('bots-home', [table(homeGuards), table(homeGuards), table(homeGuards), table(homeGuards)]), 12)
      return game.nations.map((_, nation) => game.units.some((unit) => unit.owner === nation && unit.hex === game.home[nation] && isMilitary(unit)))
    }
    expect(FIRST_BOTS.military.homeGuards).toBe(1)
    expect(held(1)).toEqual([true, true, true, true])
    expect(held(0)).toContain(false)
  })

  it('raise Militia to hold their cities when their table says so, and Defenders when it does not', () => {
    // Two guards a city: the Defender a nation begins with, and one more that its first city has to build.
    const table = (militia: number): BotTable => ({ ...FIRST_BOTS, military: { ...FIRST_BOTS.military, guards: 2, guardsNear: 0, militia } })
    const after = (militia: number): GameState => play(botGame('bots-militia', [table(militia), table(militia), table(militia), table(militia)]), 30).game
    expect(FIRST_BOTS.military.militia).toBe(0)
    for (const one of TRAINED_BOTS) expect(one.military.militia).toBe(0)
    const plain = after(0)
    expect(plain.units.some((unit) => unit.soldier === Soldier.Militia)).toBe(false)
    expect(plain.units.filter((unit) => unit.soldier === Soldier.Defender).length).toBeGreaterThan(4)
    const cheap = after(1)
    const militia = cheap.units.filter((unit) => unit.soldier === Soldier.Militia)
    expect(militia.length).toBeGreaterThan(0)
    // They are guards: every one stands in a city of its nation, and no more Defenders were built than the four the nations began with.
    for (const unit of militia) expect(cheap.cities[unit.owner]).toContain(unit.hex)
    expect(cheap.units.filter((unit) => unit.soldier === Soldier.Defender).length).toBeLessThanOrEqual(4)
  })

  it('make for the weapon that defends best when that is all a discovery is worth to them', () => {
    const only = (name: 'learnAttack' | 'learnDefense' | 'learnLand'): BotTable => ({
      ...FIRST_BOTS,
      government: { ...FIRST_BOTS.government, learnAttack: 0, learnDefense: 0, learnRule: 0, learnLand: 0, learnWorks: 0, [name]: 1 },
    })
    const { game } = botGame('bots-science', [FIRST_BOTS, FIRST_BOTS, FIRST_BOTS, FIRST_BOTS])
    // The spear is the nearest weapon that defends better than a club; the pike, two discoveries off, far better.
    expect(scienceOf(runScience(game, 0, only('learnDefense')), 0).researching).toBe('bronze-working')
    // To attack: the bow hits twice as hard as the club and is one discovery off; the chariot hits no harder and is two.
    expect(scienceOf(runScience(game, 0, only('learnAttack')), 0).researching).toBe('bowmaking')
    expect(scienceOf(runScience(game, 0, only('learnLand')), 0).researching).toBe('farming')
  })
})

describe('the rivals of a new game', () => {
  const world = (seed: string): Ground => {
    const map = generateMap(mapSettings(seed, 'small'))
    return groundOf(map, emptyDevelopment(map))
  }
  const roster = NATIONS.slice(0, 4).map((one) => ({ name: one.name, color: one.color, leader: one.leader, personality: one.personality }))

  it('are three whole tables for the three bots: the easy, the medium and the hard player', () => {
    expect(TRAINED_BOTS).toHaveLength(3)
    for (const table of TRAINED_BOTS) {
      expect(isBotTable(table)).toBe(true)
      expect(wholeTable(table)).toEqual(table)
    }
  })

  it('are the three bots when the game is set up so, each with the table of its grade, and nobody plays the player', () => {
    const ground = world('rivals-bots')
    for (const difficulty of [0, 1, 2, 3, 4]) {
      const game = startGame(ground, { nations: roster, player: 0, difficulty, bots: true })
      expect(game.bots?.[0]).toBeNull()
      for (let nation = 1; nation < game.nations.length; nation++) {
        expect(game.bots?.[nation]).toBe(TRAINED_BOTS[game.grades?.[nation] ?? -1])
        expect(botsOf(game, nation)).not.toBeNull()
      }
    }
    // The hardest level is three hard players, the easiest three easy ones.
    expect(startGame(ground, { nations: roster, player: 0, difficulty: 4, bots: true }).bots?.slice(1)).toEqual([TRAINED_BOTS[2], TRAINED_BOTS[2], TRAINED_BOTS[2]])
    expect(startGame(ground, { nations: roster, player: 0, difficulty: 0, bots: true }).bots?.slice(1)).toEqual([TRAINED_BOTS[0], TRAINED_BOTS[0], TRAINED_BOTS[0]])
  })

  it('are the old rivals in a game not set up so', () => {
    const game = startGame(world('rivals-old'), { nations: roster, player: 0, difficulty: 2 })
    expect(game.bots).toBeUndefined()
    expect(botsOf(game, 1)).toBeNull()
  })

  it('are the three bots in the game the app starts, and play their turns in it', () => {
    const ground = world('rivals-app')
    expect(RIVALS_ARE_BOTS).toBe(true)
    let game = startGame(ground, setupFor(DEFAULT_SETUP, ground))
    expect(game.bots?.filter((table) => table !== null)).toHaveLength(DEFAULT_SETUP.rivals)
    let land = ground
    for (let turn = 0; turn < 12; turn++) {
      const end = endPlayerTurn(land, game)
      game = end.game
      land = end.ground
    }
    // Every rival has founded its first city, and what it plays by came through the turns.
    for (let nation = 1; nation < game.nations.length; nation++) expect(game.cities[nation].length).toBeGreaterThan(0)
    expect(game.bots?.filter((table) => table !== null)).toHaveLength(DEFAULT_SETUP.rivals)
  })
})
