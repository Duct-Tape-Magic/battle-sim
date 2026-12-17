import { describe, expect, it } from 'vitest'
import { botStance } from '../src/engine/bots/government.ts'
import { invasionOf, runInvasion, withInvasion } from '../src/engine/bots/invasion.ts'
import { farAhead, teamedOn } from '../src/engine/bots/share.ts'
import { TRAINED_BOTS } from '../src/engine/bots/trained.ts'
import { FIRST_BOTS, wholeTable } from '../src/engine/bots/table.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { freshRule, Relation } from '../src/engine/game/game.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { Soldier } from '../src/data/soldiers.ts'
import { at, field, game, graphs, settle, SIZE, town, unit } from './field.ts'

/**
 * Teaming up (14 December 2026). The user: "Let's build a team-up effect for anyone who has a large lead, where the rivals team
 * up on people who have a large lead." And: "A large lead counts as a 30% lead above any other nation. Team up means that the
 * other rivals don't fight as much, and they tend to attack the nation that's ahead." A rival with `teamAt`: while another
 * nation's power (the three graphs together, since 17 December 2026) is that share of the next nation's or more, it stands for peace with every nation but that one, plans no
 * invasion of them, and (`teamWar`) stands for war with the one ahead.
 */
const table = (government: Partial<BotTable['government']> = {}, cities: Partial<BotTable['cities']> = {}): BotTable =>
  wholeTable({ ...FIRST_BOTS, government: { ...FIRST_BOTS.government, warAt: 170, wars: 1, teamAt: 130, teamWar: 1, ...government }, cities: { ...FIRST_BOTS.cities, ...cities } })
const WEST = at(1, 4)
const MID = at(4, 4)
const EAST = at(7, 4)
const ground = settle(field(), WEST, MID, EAST)
const all = (value: number): number[][] => [0, 1, 2].map(() => [value, value, value])

/** Three nations at peace, each with one city of so many citizens, their power graphs as their citizens, and the units named. */
function world(citizens: readonly [number, number, number], ...units: ReturnType<typeof unit>[]): GameState {
  const two = game(...units)
  const known = new Uint8Array(SIZE * SIZE).fill(1)
  return {
    ...two,
    ...freshRule(3),
    nations: [...two.nations, { name: 'C', color: 0x2e8b57, leader: '', personality: 2 }],
    explored: [known, known, known],
    home: [WEST, MID, EAST],
    cities: [[WEST], [MID], [EAST]],
    towns: [town(WEST, citizens[0]), town(MID, citizens[1]), town(EAST, citizens[2])],
    treasury: [100, 100, 100],
    rates: [two.rates[0], two.rates[0], two.rates[0]],
    science: [two.science[0], two.science[0], two.science[0]],
    drills: [Soldier.Defender, Soldier.Defender, Soldier.Defender],
    relations: all(Relation.Peace),
    spoke: all(0),
    powers: graphs(...citizens),
  }
}

describe('the nation that is far ahead', () => {
  it('is the one whose Power is 30 in 100 above the next, to every nation but itself', () => {
    const led = world([10, 3, 14])
    expect([farAhead(led, 0, table()), farAhead(led, 1, table()), farAhead(led, 2, table())]).toEqual([2, 2, -1])
    // 12 against 10 is not enough.
    expect(farAhead(world([10, 3, 12]), 0, table())).toBe(-1)
  })

  it('goes by the ends of the lines in the Power window, and is nobody before a turn has ended', () => {
    const led = world([10, 3, 12])
    expect(farAhead({ ...led, powers: graphs(10, 3, 14) }, 0, table())).toBe(2)
    expect(farAhead({ ...led, powers: graphs(14, 3, 10) }, 1, table())).toBe(0)
    expect(farAhead({ ...world([10, 3, 14]), powers: undefined }, 1, table())).toBe(-1)
  })

  it('is nobody to a rival without the number, or one short of its first cities', () => {
    const led = world([3, 3, 13])
    expect(farAhead(led, 0, wholeTable(FIRST_BOTS))).toBe(-1)
    expect(farAhead(led, 0, table({ teamAt: 0 }))).toBe(-1)
    expect(farAhead(led, 0, table({}, { firstCities: 6 }))).toBe(-1)
    expect(farAhead(led, 0, table({}, { firstCities: 1 }))).toBe(2)
  })
})

describe('a rival while another nation is far ahead', () => {
  // The first nation has an army: far stronger than the second, far weaker than the third.
  const army = [1, 2, 3, 4].map((id) => unit(id, 0, WEST))
  const guards = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22].map((id) => unit(id, 2, EAST))
  const led = world([3, 3, 30], ...army, ...guards)
  const plain = table({ teamAt: 0 })

  it('would fight the weak nation and leave the strong one alone, without the number', () => {
    expect(farAhead(led, 0, table())).toBe(2)
    expect(botStance(ground, led, 0, 1, plain)).toBe('war')
    expect(botStance(ground, led, 0, 2, plain)).toBe('peace')
  })

  it('stands for peace with every other nation, and for war with the one ahead', () => {
    expect(botStance(ground, led, 0, 1, table())).toBe('peace')
    expect(botStance(ground, led, 0, 2, table())).toBe('war')
    // The second nation, with no army at all, does the same.
    expect(botStance(ground, led, 1, 0, table())).toBe('peace')
    expect(botStance(ground, led, 1, 2, table())).toBe('war')
  })

  it('goes to war with the one ahead only as with any nation, when its table says so', () => {
    const mild = table({ teamWar: 0 })
    expect(botStance(ground, led, 0, 1, mild)).toBe('peace')
    expect(botStance(ground, led, 0, 2, mild)).toBe('peace')
  })

  it('is not changed for the nation ahead itself', () => {
    expect(botStance(ground, led, 2, 0, table())).toBe(botStance(ground, led, 2, 0, plain))
    expect(botStance(ground, led, 2, 1, table())).toBe(botStance(ground, led, 2, 1, plain))
  })

  it('drops a plan to invade another nation', () => {
    const invading = (government: Partial<BotTable['government']>): BotTable => {
      const one = table(government)
      return { ...one, military: { ...one.military, invade: 1, invadeAt: 60, invadeUnits: 60, invadeShare: 60 } }
    }
    const planned = withInvasion(led, 0, { target: 1, phase: 'deploy', muster: WEST, bySea: false, need: 4, since: 0, gainAt: 0, cities: 1 })
    expect(invasionOf(runInvasion(ground, planned, 0, invading({ teamAt: 0 })), 0)?.target).toBe(1)
    expect(invasionOf(runInvasion(ground, planned, 0, invading({})), 0)?.target).not.toBe(1)
  })
})

describe('the Power window of a game whose rivals team up', () => {
  it('names the lead they team up at, and the nation that far ahead', () => {
    const led = world([10, 3, 14])
    expect(teamedOn({ ...led, bots: [null, table(), table()] })).toEqual({ lead: 30, nation: 2 })
    // The player far ahead is named as any nation is.
    expect(teamedOn({ ...world([14, 3, 10]), player: 0, bots: [null, table(), table()] })).toEqual({ lead: 30, nation: 0 })
    expect(teamedOn({ ...world([10, 3, 12]), bots: [null, table(), table()] })).toEqual({ lead: 30, nation: -1 })
  })

  it('says nothing in a game whose rivals do not', () => {
    const led = world([10, 3, 14])
    expect(teamedOn(led)).toEqual({ lead: 0, nation: -1 })
    expect(teamedOn({ ...led, bots: [null, table({ teamAt: 0 }), wholeTable(FIRST_BOTS)] })).toEqual({ lead: 0, nation: -1 })
  })
})

describe('the rivals of the levels', () => {
  it('team up at level 5 only, on a nation 30 in 100 ahead, with war on it', () => {
    expect(TRAINED_BOTS.map((one) => one.government.teamAt ?? 0)).toEqual([0, 0, 130])
    expect(TRAINED_BOTS[2].government.teamWar).toBe(1)
  })
})
