import { describe, expect, it } from 'vitest'
import { TRADE_TURNS } from '../src/data/nations.ts'
import { askTrade, askTradeBar, runBotDiplomacy, takesInTrade, tradesWith } from '../src/engine/bots/diplomacy.ts'
import { FIRST_BOTS, wholeTable } from '../src/engine/bots/table.ts'
import { TRAINED_BOTS } from '../src/engine/bots/trained.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { endPlayerTurn } from '../src/engine/ai/skirmishAi.ts'
import { answerTalk, talkFrom } from '../src/engine/diplomacy/diplomacy.ts'
import { couldTake, tradeBar, tradeScience, turnsSinceTrade, withoutStaleOffers, withTraded } from '../src/engine/diplomacy/trade.ts'
import { Relation, relationOf } from '../src/engine/game/game.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { loadGame, saveGame } from '../src/engine/game/save.ts'
import { discoveryCost, scienceOf } from '../src/engine/science/science.ts'
import { talkText } from '../src/ui/diplomacyText.ts'
import { graphs, at, field, game, settle, town } from './field.ts'

/**
 * Trading science (15 December 2026). The user: "I want there to be a science trade option allowed where nations that have
 * met can offer to trade science." And, asked: one discovery for one; only at peace; a rival agrees by whichever of two rules
 * wins more games (always, or never with a nation far ahead).
 */
const WEST = at(1, 4)
const EAST = at(7, 4)
const ground = settle(field(), WEST, EAST)
const PEACE = [[Relation.Unmet, Relation.Peace], [Relation.Peace, Relation.Unmet]]
// A rival that stands for war with nobody (it may have no war at all), so that what it does at peace is seen.
const table = (tradeScience: number): BotTable => wholeTable({ ...FIRST_BOTS, government: { ...FIRST_BOTS.government, wars: 0, tradeScience } })

/**
 * Two nations at peace with a city each. The first knows Bronze working, Mining and Riding; the second Bronze working, Writing
 * and Coinage. So the first could take Writing (40) or Coinage (150), and the second Mining (40) or Riding (40): Drill and The
 * wheel, which nobody knows, are in nobody's reach.
 */
function world(change: Partial<GameState> = {}): GameState {
  return {
    ...game(),
    turn: 20,
    home: [WEST, EAST],
    cities: [[WEST], [EAST]],
    towns: [town(WEST, 3), town(EAST, 3)],
    relations: PEACE,
    science: [
      { known: ['bronze-working', 'mining', 'riding'], researching: 'coinage', beakers: 30 },
      { known: ['bronze-working', 'writing', 'coinage'], researching: 'riding', beakers: 7 },
    ],
    bots: [null, table(1)],
    ...change,
  }
}

describe('what a nation could take in a trade', () => {
  it('is what the other knows and it could work toward now', () => {
    expect(couldTake(world(), 0, 1)).toEqual(['writing', 'coinage'])
    expect(couldTake(world(), 1, 0)).toEqual(['riding', 'mining'])
    // Trade needs Coinage and Writing: it is not open to a nation with neither, whoever knows it.
    const more = world({ science: [world().science[0], { ...world().science[1], known: ['bronze-working', 'writing', 'coinage', 'trade'] }] })
    expect(couldTake(more, 0, 1)).toEqual(['writing', 'coinage'])
  })
})

describe('a trade of science', () => {
  it('gives each nation one discovery, the one it chose', () => {
    const done = tradeScience(world(), 0, 1, 'writing', 'mining')
    expect(done).not.toBeNull()
    expect(scienceOf(done!, 0).known).toEqual(['bronze-working', 'mining', 'riding', 'writing'])
    expect(scienceOf(done!, 1).known).toEqual(['bronze-working', 'writing', 'coinage', 'mining'])
    // What each was working toward, and what it had stored, stand.
    expect([scienceOf(done!, 0).researching, scienceOf(done!, 0).beakers]).toEqual(['coinage', 30])
    expect([scienceOf(done!, 1).researching, scienceOf(done!, 1).beakers]).toEqual(['riding', 7])
  })

  it('leaves a nation that takes what it was working toward with its science stored and nothing chosen', () => {
    const done = tradeScience(world(), 0, 1, 'coinage', 'riding')!
    expect([scienceOf(done, 0).researching, scienceOf(done, 0).beakers]).toEqual([null, 30])
    expect([scienceOf(done, 1).researching, scienceOf(done, 1).beakers]).toEqual([null, 7])
  })

  it('is one for one: nothing is traded for a discovery a side could not take', () => {
    expect(tradeScience(world(), 0, 1, 'writing', 'drill')).toBeNull()
    expect(tradeScience(world(), 0, 1, 'trade', 'mining')).toBeNull()
    expect(tradeScience(world(), 0, 1, 'mining', 'mining')).toBeNull()
  })

  it('needs two nations that have met and are at peace, each with something for the other', () => {
    expect(tradeBar(world(), 0, 1)).toBe('')
    expect(tradeBar(world({ relations: [[0, Relation.War], [Relation.War, 0]] }), 0, 1)).toBe('only at peace')
    expect(tradeBar(world({ relations: [[0, Relation.Unmet], [Relation.Unmet, 0]] }), 0, 1)).toBe('you have not met')
    const same = world({ science: [world().science[0], world().science[0]] })
    expect(tradeBar(same, 0, 1)).toBe('it knows nothing you could learn now')
    const poorer = world({ science: [{ known: ['bronze-working'], researching: null, beakers: 0 }, world().science[1]] })
    expect(tradeBar(poorer, 0, 1)).toBe('you know nothing it could learn now')
    expect(tradeScience(poorer, 0, 1, 'writing', 'mining')).toBeNull()
  })

  it('is made by a pair once in so many turns', () => {
    const done = tradeScience(world(), 0, 1, 'writing', 'mining')!
    expect(turnsSinceTrade(done, 0, 1)).toBe(0)
    expect(turnsSinceTrade(done, 1, 0)).toBe(0)
    expect(tradeBar(done, 0, 1)).toBe(`you talked of a trade this turn: again in ${TRADE_TURNS} turns`)
    expect(tradeScience(done, 0, 1, 'coinage', 'riding')).toBeNull()
    const later = { ...done, turn: done.turn + TRADE_TURNS - 1 }
    expect(tradeBar(later, 1, 0)).toBe(`you talked of a trade ${TRADE_TURNS - 1} turns ago: again in 1 turn`)
    expect(tradeBar({ ...done, turn: done.turn + TRADE_TURNS }, 0, 1)).toBe('')
    // A game saved before the rule has no trade noted: the pair is free.
    expect(tradeBar({ ...world(), traded: undefined }, 0, 1)).toBe('')
  })
})

describe('a rival asked to trade science', () => {
  it('takes the discovery that would cost it most, and of equals the one it works toward', () => {
    expect(takesInTrade(world(), 1, 0)).toBe('riding')
    expect(takesInTrade(world({ science: [world().science[0], { ...world().science[1], researching: 'mining' }] }), 1, 0)).toBe('mining')
    // Coinage costs 150 and Writing 40.
    expect([discoveryCost(world(), 0, 'coinage'), discoveryCost(world(), 0, 'writing')]).toEqual([150, 40])
    expect(takesInTrade(world(), 0, 1)).toBe('coinage')
    expect(takesInTrade(world({ science: [world().science[0], world().science[0]] }), 0, 1)).toBeNull()
  })

  it('never agrees without the number, always at 1, and at 2 not with a nation far ahead', () => {
    expect(tradesWith(world(), 1, 0, wholeTable(FIRST_BOTS))).toBe(false)
    expect(tradesWith(world(), 1, 0, table(0))).toBe(false)
    expect(tradesWith(world(), 1, 0, null)).toBe(false)
    expect(tradesWith(world(), 1, 0, table(1))).toBe(true)
    expect(tradesWith(world(), 1, 0, table(2))).toBe(true)
    // More than 30 in 100 ahead on the power graphs.
    const led = world({ powers: graphs(14, 10) })
    expect(tradesWith(led, 1, 0, table(1))).toBe(true)
    expect(tradesWith(led, 1, 0, table(2))).toBe(false)
    // The nation ahead trades with the one behind.
    expect(tradesWith(led, 0, 1, table(2))).toBe(true)
  })

  it('trades with the player who asks: the player names what they take, the rival takes what it likes best', () => {
    expect(askTradeBar(world(), 1)).toBe('')
    const done = askTrade(world(), 1, 'writing')!
    expect(scienceOf(done, 0).known).toContain('writing')
    expect(scienceOf(done, 1).known).toContain('riding')
    expect(askTradeBar(done, 1)).toContain('again in')
  })

  it('tells the player why it will not', () => {
    expect(askTradeBar(world({ bots: [null, table(0)] }), 1)).toBe('it does not trade')
    expect(askTrade(world({ bots: [null, table(0)] }), 1, 'writing')).toBeNull()
    const led = world({ powers: graphs(14, 10), bots: [null, table(2)] })
    expect(askTradeBar(led, 1)).toBe('it does not trade with a nation far ahead')
    expect(askTradeBar(world({ talks: [{ from: 1, kind: 'peace', money: 0 }] }), 1)).toBe('it waits for your answer')
  })
})

describe('a rival that trades science, at the start of its turn', () => {
  it('offers the player a trade and says what it takes', () => {
    const offered = runBotDiplomacy(ground, world(), 1, table(1))
    expect(talkFrom(offered, 1)).toEqual({ from: 1, kind: 'trade', money: 0, takes: 'riding' })
    expect(talkText(offered, talkFrom(offered, 1)!)).toMatchObject({ title: 'B offers a trade of science', yes: 'Trade', no: 'Refuse' })
    expect(talkText(offered, talkFrom(offered, 1)!).text).toContain('It takes Horse riding.')
    // And says nothing with a table that does not trade.
    expect(runBotDiplomacy(ground, world(), 1, table(0)).talks).toEqual([])
  })

  it('trades when the player says yes and names what they take', () => {
    const offered = runBotDiplomacy(ground, world(), 1, table(1))
    const done = answerTalk(offered, 1, true, 'coinage')
    expect(done.talks).toEqual([])
    expect(scienceOf(done, 0).known).toContain('coinage')
    expect(scienceOf(done, 1).known).toContain('riding')
    expect(relationOf(done, 0, 1)).toBe(Relation.Peace)
  })

  it('stays at peace when the player refuses, and does not ask again for a while', () => {
    const offered = runBotDiplomacy(ground, world(), 1, table(1))
    const refused = answerTalk(offered, 1, false)
    expect(refused.talks).toEqual([])
    expect(relationOf(refused, 0, 1)).toBe(Relation.Peace)
    expect(scienceOf(refused, 0).known).toEqual(world().science[0].known)
    expect(scienceOf(refused, 1).known).toEqual(world().science[1].known)
    expect(runBotDiplomacy(ground, refused, 1, table(1)).talks).toEqual([])
    expect(runBotDiplomacy(ground, { ...refused, turn: refused.turn + TRADE_TURNS }, 1, table(1)).talks).toHaveLength(1)
  })

  it('withdraws an offer the player can no longer take up, and may offer again', () => {
    const offered = runBotDiplomacy(ground, world(), 1, table(1))
    expect(withoutStaleOffers(offered)).toBe(offered)
    // The player has discovered all that the rival could give since (the user's report of 22 December 2026).
    const [mine, theirs] = offered.science
    const learned = { ...offered, science: [{ ...mine, known: [...mine.known, 'writing', 'coinage'] }, theirs] }
    expect(couldTake(learned, 0, 1)).toEqual([])
    expect(withoutStaleOffers(learned).talks).toEqual([])
    // No refusal is noted: the pair is as free to trade as before.
    expect(turnsSinceTrade(withoutStaleOffers(learned), 0, 1)).toBe(turnsSinceTrade(world(), 0, 1))
    // Or the rival has found out what it asked for.
    const found = { ...offered, science: [mine, { ...theirs, known: [...theirs.known, 'riding'] }] }
    expect(withoutStaleOffers(found).talks).toEqual([])
    // A save that holds such an offer is read without it; other talk stays.
    const read = (state: GameState) => loadGame(JSON.parse(JSON.stringify(saveGame(state, 'a world', 'small'))))!
    expect(read(learned).talks).toEqual([])
    expect(read(offered).talks).toHaveLength(1)
    const peace = { ...learned, talks: [{ from: 1, kind: 'peace' as const, money: 0 }] }
    expect(withoutStaleOffers(peace)).toBe(peace)
  })

  it('withdraws an offer at the start of the turn the player makes the discovery themselves', () => {
    // The player lacks only Coinage of what the rival knows, and has the science for it in store.
    const near = world({
      science: [
        { known: ['bronze-working', 'mining', 'riding', 'writing'], researching: 'coinage', beakers: 1000 },
        { known: ['bronze-working', 'writing', 'coinage'], researching: null, beakers: 0 },
      ],
    })
    expect(runBotDiplomacy(ground, near, 1, table(1)).talks).toHaveLength(1)
    const next = endPlayerTurn(ground, near).game
    expect(scienceOf(next, 0).known).toContain('coinage')
    expect(next.talks.filter((talk) => talk.kind === 'trade' && couldTake(next, 0, 1).length === 0)).toEqual([])
  })

  it('trades with another rival when both tables trade, each taking what it likes best', () => {
    const rivals = world({ player: -1, bots: [table(1), table(1)] })
    const done = runBotDiplomacy(ground, rivals, 1, table(1))
    expect(scienceOf(done, 1).known).toContain('riding')
    expect(scienceOf(done, 0).known).toContain('coinage')
    expect(done.talks).toEqual([])
    // Not when the other's table does not trade, nor when the other is far ahead for a table that minds.
    const alone = runBotDiplomacy(ground, world({ player: -1, bots: [table(0), table(1)] }), 1, table(1))
    expect(scienceOf(alone, 1).known).toEqual(world().science[1].known)
    const led = world({ player: -1, powers: graphs(14, 10), bots: [table(1), table(2)] })
    expect(scienceOf(runBotDiplomacy(ground, led, 1, table(2)), 1).known).toEqual(world().science[1].known)
  })

  it('notes a trade the same both ways', () => {
    const noted = withTraded(world(), 0, 1)
    expect([noted.traded?.[0]?.[1], noted.traded?.[1]?.[0]]).toEqual([20, 20])
  })
})

describe('the rivals of the levels', () => {
  it('all trade science, but never with the nation far ahead', () => {
    expect(TRAINED_BOTS.map((one) => one.government.tradeScience)).toEqual([2, 2, 2])
  })

  it('trade in a game saved before there were trades', () => {
    const { tradeScience: _, ...government } = table(0).government
    const old = { ...world(), bots: [null, { ...table(0), government }] }
    const read = (state: GameState) => loadGame(JSON.parse(JSON.stringify(saveGame(state, 'a world', 'small'))))!
    expect(askTradeBar(old, 1)).toBe('it does not trade')
    expect(read(old).bots?.map((one) => one?.government.tradeScience)).toEqual([undefined, 2])
    expect(askTradeBar(read(old), 1)).toBe('')
    // A table that says it never trades keeps its word.
    expect(read({ ...old, bots: [null, table(0)] }).bots?.[1]?.government.tradeScience).toBe(0)
  })
})
