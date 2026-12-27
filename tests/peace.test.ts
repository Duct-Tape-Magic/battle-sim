import { describe, expect, it } from 'vitest'
import { Building } from '../src/data/buildings.ts'
import { ROUTE_TRADE, ROUTE_TRADE_ABROAD, START_RATES } from '../src/data/economy.ts'
import { Government, GOVERNMENTS, REVOLUTION_TURNS } from '../src/data/governments.ts'
import { Personality } from '../src/data/nations.ts'
import { Soldier, Training } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { WONDERS } from '../src/data/wonders.ts'
import { runEconomy } from '../src/engine/ai/economy.ts'
import { governmentFor, worthUnder } from '../src/engine/ai/peace.ts'
import { playSide } from '../src/engine/ai/skirmishAi.ts'
import { buyPrice, orderBar, orderCost, orderName, setBuild, setRates, trainingAt } from '../src/engine/city/build.ts'
import { landOf, outputOf } from '../src/engine/city/city.ts'
import {
  chosenGovernment,
  governmentOf,
  governmentsOf,
  revolutionBar,
  startRevolution,
} from '../src/engine/city/government.ts'
import { startSide } from '../src/engine/city/turn.ts'
import { wonderHolder, wondersOf } from '../src/engine/city/wonders.ts'
import { groundAfter, Relation, restSide, scoreOf, scorePartsOf, takeCity, townAt } from '../src/engine/game/game.ts'
import type { BuildOrder, GameState, Ground, Town } from '../src/engine/game/game.ts'
import { SPECIAL_RESOURCE } from '../src/engine/map/types.ts'
import { bringsOf, soldiersOf } from '../src/engine/science/science.ts'
import { oddsBetween } from '../src/engine/units/battle.ts'
import { caravanWorth, errandsOf, runErrand } from '../src/engine/units/errands.ts'
import { FRESH, isCaravan } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { at, field, game, toward, town, unit } from './field.ts'

// Three cities on the small world: two of the first nation's, eight hexes apart, and one of the second's.
const HOME = at(0, 4)
const FAR = at(8, 4)
const THEIRS = at(4, 0)

const wonder = (key: string): number => WONDERS.find((one) => one.key === key)!.id
const order = (key: string): BuildOrder => ({ kind: 'wonder', wonder: wonder(key) })
const CARAVAN: BuildOrder = { kind: 'unit', soldier: Soldier.Caravan, weapon: null }

function land(change?: Parameters<typeof field>[0]): Ground {
  let ground = field(change)
  for (const [hex, name] of [[HOME, 'Home'], [FAR, 'Far'], [THEIRS, 'Theirs']] as const) ground = groundAfter(ground, { kind: 'city', hex, name })
  return ground
}

const PEACE = [
  [Relation.Peace, Relation.Peace],
  [Relation.Peace, Relation.Peace],
]

/** The first nation holds Home and Far, the second Theirs. They are at war unless a test makes peace. */
function world(...units: Unit[]): GameState {
  return {
    ...game(...units),
    home: [HOME, THEIRS],
    cities: [[HOME, FAR], [THEIRS]],
    towns: [town(HOME), town(FAR), town(THEIRS)],
    treasury: [200, 200],
  }
}

const ruledBy = (state: GameState, government: number, nation = 0): GameState => ({
  ...state,
  government: state.government.map((had, owner) => (owner === nation ? government : had)),
})

const knowing = (state: GameState, nation: number, ...more: string[]): GameState => ({
  ...state,
  science: state.science.map((one, owner) => (owner === nation ? { ...one, known: [...one.known, ...more] } : one)),
})

const withTowns = (state: GameState, change: (one: Town) => Town): GameState => ({ ...state, towns: state.towns.map(change) })

/** The game with a wonder standing in a city. */
const standing = (state: GameState, key: string, hex: number): GameState => ({
  ...state,
  wonders: state.wonders.map((had, id) => (id === wonder(key) ? hex : had)),
})

const carrier = (id: number, owner: number, hex: number, home: number, soldier: Unit['soldier'] = Soldier.Caravan): Unit => ({
  ...FRESH,
  id,
  owner,
  hex,
  soldier,
  weapon: null,
  movesLeft: 2,
  home,
})

describe('governments', () => {
  const ground = land()

  it('start as a chiefdom everywhere, and come with discoveries', () => {
    const state = world()
    expect(chosenGovernment(state, 0).id).toBe(Government.Chiefdom)
    expect(governmentsOf(state, 0).map((one) => one.key)).toEqual(['chiefdom', 'kingdom', 'republic'])
    expect(revolutionBar(state, 0, Government.Democracy)).toBe('not yet discovered')
    expect(revolutionBar(state, 0, Government.Chiefdom)).toBe('your government already')
    expect(startRevolution(state, 0, Government.Democracy)).toBeNull()
  })

  it('change by a revolution: two turns as a chiefdom with no science, then the new one begins', () => {
    const kingdom = { ...ruledBy(world(), Government.Kingdom), rates: [{ tax: 70, science: 30, luxury: 0 }, START_RATES] }
    const risen = startRevolution(kingdom, 0, Government.Republic)!
    expect(risen.revolution[0]).toEqual({ to: Government.Republic, left: REVOLUTION_TURNS })
    expect(governmentOf(risen, 0).id).toBe(Government.Chiefdom)
    expect(chosenGovernment(risen, 0).id).toBe(Government.Kingdom)
    // The rates are kept: no government limits them.
    expect(risen.rates[0]).toEqual({ tax: 70, science: 30, luxury: 0 })
    // A city on a river: 2 Trade from its own hex (1 as a road would bring, 1 for the river).
    // The kingdom's three tenths of it round to 1 science; in the revolution four tenths would, and it makes none.
    const river = land((map) => {
      map.rivers[HOME] = 1
    })
    expect(outputOf(river, kingdom, townAt(kingdom, HOME)!)).toMatchObject({ trade: 2, science: 1 })
    expect(outputOf(river, risen, townAt(risen, HOME)!)).toMatchObject({ trade: 2, science: 0 })
    expect(outputOf(ground, risen, townAt(risen, HOME)!).science).toBe(0)
    // A kingdom works its land as a chiefdom does: the city's own hex of rich grassland gives 3 Food of its 4 under both,
    // 9 with three hexes worked. (A republic would get 10.)
    expect(outputOf(ground, kingdom, townAt(kingdom, HOME)!).food).toBe(9)
    expect(outputOf(ground, risen, townAt(risen, HOME)!).food).toBe(9)
    expect(revolutionBar(risen, 0, Government.Kingdom)).toBe('a revolution is under way')

    const first = startSide(ground, risen, 0)
    expect(first.game.revolution[0]).toEqual({ to: Government.Republic, left: 1 })
    expect(first.events.some((event) => event.kind === 'government')).toBe(false)
    const second = startSide(ground, first.game, 0)
    expect(second.game.revolution[0]).toBeNull()
    expect(chosenGovernment(second.game, 0).id).toBe(Government.Republic)
    expect(second.events).toContainEqual({ kind: 'government', government: Government.Republic })
  })

  it('put no limit on any rate: every government may put anything from 0 to 100% into tax, science and Luxury', () => {
    const state = world()
    for (const government of [Government.Chiefdom, Government.Kingdom, Government.Republic, Government.Democracy]) {
      const ruled = ruledBy(state, government)
      for (const rates of [
        { tax: 100, science: 0, luxury: 0 },
        { tax: 0, science: 100, luxury: 0 },
        { tax: 0, science: 0, luxury: 100 },
      ]) {
        expect(setRates(ruled, 0, rates).rates[0]).toEqual(rates)
      }
    }
  })

  it("let a republic's and a democracy's cities celebrate We Love the President's Day, and grow a citizen a turn with Food to spare", () => {
    // Home works three hexes of sea with all its Trade in Luxury: under a republic 2 Trade from its own hex and 3 from each
    // hex of sea make 11 Luxury, enough to make all three citizens happy. Fish in the third hex (3 Food, and the same
    // 2 Trade as the bare sea) leave a kingdom's city Food to spare as well: 3 + 1 + 1 + 2 feed three and 1 is over.
    const coast = land((map) => {
      for (const d of [0, 1, 5]) map.terrain[toward(field(), HOME, d)] = Terrain.Ocean
      map.specials[toward(field(), HOME, 5)] = SPECIAL_RESOURCE
    })
    const sea = [0, 1, 5].map((d) => toward(coast, HOME, d))
    const merry = (government: number, citizens = 3, luxury = 100): GameState => {
      const working: Town = { ...town(HOME, citizens), auto: false, worked: sea.slice(0, citizens), food: 0 }
      // At peace: at war a republic has an unhappy citizen more in every city.
      const state = ruledBy({ ...world(), relations: PEACE, towns: [working, town(FAR), town(THEIRS)] }, government)
      return setRates(state, 0, { tax: 100 - luxury, science: 0, luxury })
    }
    const moodOf = (state: GameState) => outputOf(coast, state, townAt(state, HOME)!).mood
    expect(GOVERNMENTS.map((one) => one.celebrates)).toEqual([false, false, true, true])
    for (const government of [Government.Republic, Government.Democracy]) {
      expect(moodOf(merry(government))).toMatchObject({ happy: 3, content: 0, unhappy: 0, celebrating: true })
      // Not with fewer than 3 citizens, and not without the Luxury to make them happy.
      expect(moodOf(merry(government, 2)).celebrating).toBe(false)
      expect(moodOf(merry(government, 3, 0))).toMatchObject({ happy: 0, content: 3, celebrating: false })
    }
    // A kingdom's happy city does not celebrate.
    expect(moodOf(merry(Government.Kingdom))).toMatchObject({ happy: 3, unhappy: 0, celebrating: false })
    // A celebrating city with Food to spare grows by a citizen with an empty store, and keeps what it stores.
    const party = merry(Government.Republic)
    const surplus = outputOf(coast, party, townAt(party, HOME)!).surplus
    expect(surplus).toBeGreaterThan(0)
    const after = startSide(coast, party, 0)
    expect(townAt(after.game, HOME)).toMatchObject({ citizens: 4, food: surplus })
    expect(after.events).toContainEqual({ kind: 'celebrated', hex: HOME, citizens: 4 })
    // The same city in a kingdom has Food to spare too, and only stores it.
    const calm = merry(Government.Kingdom)
    expect(outputOf(coast, calm, townAt(calm, HOME)!).surplus).toBe(1)
    const quiet = startSide(coast, calm, 0)
    expect(townAt(quiet.game, HOME)).toMatchObject({ citizens: 3, food: 1 })
  })

  it('say how big a standing army the nation holds in peace', () => {
    expect(GOVERNMENTS.map((one) => one.name)).toEqual(['Chiefdom', 'Kingdom', 'Republic', 'Democracy'])
    expect(GOVERNMENTS.map((one) => one.peaceUnits)).toEqual([6, 8, null, null])
    expect(GOVERNMENTS.map((one) => one.afieldUnhappy)).toEqual([0, 0, 1, 2])
  })

  it('give a republic and a democracy 1 Trade more from every hex that gives any', () => {
    const coast = land((map) => {
      for (const d of [0, 1, 5]) map.terrain[toward(field(), HOME, d)] = Terrain.Ocean
    })
    const sea = [0, 1, 5].map((d) => toward(coast, HOME, d))
    const working: Town = { ...town(HOME, 3), auto: false, worked: sea }
    const state = { ...withTowns(world(), (one) => (one.hex === HOME ? working : one)), relations: PEACE }
    // 1 Trade from the city's own hex and 2 from each of three hexes of sea.
    expect(outputOf(coast, state, working).trade).toBe(7)
    // 1 more from each of the four: 2 and three times 3.
    expect(outputOf(coast, ruledBy(state, Government.Republic), working).trade).toBe(11)
    // A democracy gets 1 more again from each hex of sea, which gives 3 with the first: 2 and three times 4.
    expect(outputOf(coast, ruledBy(state, Government.Democracy), working).trade).toBe(14)
    expect(outputOf(coast, ruledBy(state, Government.Kingdom), working).trade).toBe(7)
  })

  it('make each military unit outside the cities weigh on the city it is homed to, in a republic and a democracy, at war or not', () => {
    const five: Town = { ...town(HOME, 5), auto: false, worked: landOf(ground, HOME).slice(0, 5) }
    const from = (home: number, ...units: Unit[]): Unit[] => units.map((one) => ({ ...one, home }))
    const armed = (...units: Unit[]) => withTowns(world(...units), (one) => (one.hex === HOME ? five : one))
    const mood = (now: GameState) => outputOf(ground, now, five).mood
    const [republic, democracy] = [Government.Republic, Government.Democracy]
    const out = (count: number) => armed(...from(HOME, ...Array.from({ length: count }, (_, id) => unit(id, 0, at(id, 8)))))
    // Three content and two unhappy, and war alone changes nothing.
    expect(mood(ruledBy(out(0), republic))).toMatchObject({ content: 3, unhappy: 2, unrest: 0 })
    // Each unit outside makes one unhappy in a republic and two in a democracy, at peace as at war.
    expect(mood(ruledBy(out(1), republic))).toMatchObject({ content: 2, unhappy: 3, unrest: 1 })
    expect(mood(ruledBy({ ...out(1), relations: PEACE }, republic))).toMatchObject({ unrest: 1 })
    expect(mood(ruledBy(out(2), republic))).toMatchObject({ content: 1, unhappy: 4, unrest: 2 })
    expect(mood(ruledBy(out(1), democracy))).toMatchObject({ content: 1, unhappy: 4, unrest: 2 })
    // The Assembly Hall takes one off for each unit: none left in a republic, one each in a democracy.
    expect(mood(standing(ruledBy(out(2), republic), 'assembly-hall', FAR))).toMatchObject({ content: 3, unrest: 0 })
    expect(mood(standing(ruledBy(out(2), democracy), 'assembly-hall', FAR))).toMatchObject({ content: 1, unrest: 2 })
    // Only its own units, and only outside the cities: not one another city raised, one with no home, or one in any city of the nation.
    for (const other of [from(FAR, unit(0, 0, at(0, 8))), [unit(0, 0, at(0, 8))], from(HOME, unit(0, 0, FAR)), from(HOME, unit(0, 0, HOME))]) {
      expect(mood(ruledBy(armed(...other), democracy))).toMatchObject({ content: 3, unhappy: 2, unrest: 0 })
    }
    // Units that are not military upset nobody.
    const calm = [Soldier.Settlers, Soldier.Sentinel].map((soldier, id) => ({ ...unit(id, 0, at(id, 8)), soldier, weapon: null }))
    expect(mood(ruledBy(armed(...from(HOME, ...calm)), democracy)).unrest).toBe(0)
  })

  it('count every unit, less what the buildings have to spare', () => {
    const mood = (count: number, ...built: number[]) => {
      const buildings = town(HOME, 5).buildings.map((had, id) => (built.includes(id) ? 1 : had))
      const five: Town = { ...town(HOME, 5), auto: false, worked: landOf(ground, HOME).slice(0, 5), buildings }
      const units = Array.from({ length: count }, (_, id) => ({ ...unit(id, 0, at(id, 8)), home: HOME }))
      const state = withTowns(world(...units), (one) => (one.hex === HOME ? five : one))
      return outputOf(ground, ruledBy(state, Government.Republic), five).mood
    }
    // The Temple makes all five content and has nothing to spare: each unit upsets one of them, down to the last.
    expect([0, 1, 3, 5, 7].map((count) => mood(count, Building.Temple).unhappy)).toEqual([0, 1, 3, 5, 5])
    // A Theater besides keeps three more content, and a Stadium four more (the user, 26 December 2026).
    expect([0, 1, 3, 4, 7].map((count) => mood(count, Building.Temple, Building.Theater).unhappy)).toEqual([0, 0, 0, 1, 4])
    expect([3, 7, 8].map((count) => mood(count, Building.Temple, Building.Theater, Building.Stadium).disorder)).toEqual([false, false, true])
    expect(mood(3, Building.Temple, Building.Theater)).toMatchObject({ unrest: 0, calmed: [{ label: 'Temple', citizens: 2 }, { label: 'Theater', citizens: 3 }] })
    expect(mood(4, Building.Temple, Building.Theater)).toMatchObject({ unrest: 1, unhappy: 1 })
  })

  it('are answered by the Luxury of entertainers, a step for each citizen upset', () => {
    // A city of 6 with this many entertaining and the rest on the land, no Luxury from Trade, and units outside.
    const mood = (count: number, entertaining: number) => {
      const units = Array.from({ length: count }, (_, id) => ({ ...unit(id, 0, at(id, 8)), home: HOME }))
      const six: Town = { ...town(HOME, 6), auto: false, worked: landOf(ground, HOME).slice(0, 6 - entertaining) }
      const state = { ...withTowns(world(...units), (one) => (one.hex === HOME ? six : one)), rates: [{ tax: 50, luxury: 0, science: 50 }, START_RATES] }
      return outputOf(ground, ruledBy(state, Government.Republic), six).mood
    }
    // Three on the land, all happy: a unit turns one content, and the next turns that one unhappy.
    expect(mood(0, 3)).toMatchObject({ happy: 3, content: 0, unhappy: 0 })
    expect(mood(1, 3)).toMatchObject({ happy: 2, content: 1, unhappy: 0 })
    expect(mood(2, 3)).toMatchObject({ happy: 2, content: 0, unhappy: 1, unrest: 1 })
    expect([3, 4].map((count) => mood(count, 3).disorder)).toEqual([false, true])
    // Two on the land and four steps: two make them happy, and the two left over answer two units.
    expect(mood(2, 4)).toMatchObject({ happy: 2, unhappy: 0, unrest: 0 })
    expect([4, 5].map((count) => mood(count, 4).disorder)).toEqual([false, true])
    // However many units, no more are unhappy than work the land.
    expect(mood(20, 3)).toMatchObject({ happy: 0, content: 0, unhappy: 3 })
  })

})

describe('wonders', () => {
  const ground = land()

  it('are ordered like a building, by the nation that knows how, one city at a time', () => {
    const state = world()
    const stones = order('standing-stones')
    expect(orderBar(state, 0, HOME, stones)).toBe('')
    expect(orderName(stones)).toBe('The Standing Stones')
    expect(orderCost(state, 0, stones)).toBe(120)
    expect(orderBar(state, 0, HOME, order('great-ironworks'))).toBe('not yet discovered')
    const working = setBuild(state, 0, HOME, stones)!
    expect(orderBar(working, 0, FAR, stones)).toBe('another of your cities is building it')
    // The other nation may race for it.
    expect(orderBar(working, 1, THEIRS, stones)).toBe('')
    // A wonder waits until another nation knows its discovery too.
    const ironworks = order('great-ironworks')
    const ahead = knowing(state, 0, 'chemistry')
    expect(orderBar(ahead, 0, HOME, ironworks)).toBe('no other nation has discovered it yet')
    expect(setBuild(ahead, 0, HOME, ironworks)).toBeNull()
    expect(orderBar(knowing(ahead, 1, 'chemistry'), 0, HOME, ironworks)).toBe('')
    // 4 money for each point of Production missing, and double from nothing.
    expect(buyPrice(working, 0, townAt(working, HOME)!)).toBe(120 * 4 * 2)
    const begun = withTowns(working, (one) => (one.hex === HOME ? { ...one, shields: 100 } : one))
    expect(buyPrice(begun, 0, townAt(begun, HOME)!)).toBe(20 * 4)
  })

  it('are built once: the first to finish has it, and every other city working on it stops', () => {
    const stones = order('standing-stones')
    let state = setBuild(world(), 0, HOME, stones)!
    state = setBuild(state, 1, THEIRS, stones)!
    state = withTowns(state, (one) => (one.hex === HOME ? { ...one, shields: 119 } : one.hex === THEIRS ? { ...one, shields: 60 } : one))
    const turn = startSide(ground, state, 0)
    expect(turn.game.wonders[wonder('standing-stones')]).toBe(HOME)
    expect(turn.events).toContainEqual({ kind: 'completed', hex: HOME, order: stones, unit: null })
    expect(townAt(turn.game, HOME)!.build).toBeNull()
    expect(wonderHolder(turn.game, wonder('standing-stones'))).toBe(0)
    // The rival's city keeps what it had stored, for its next order.
    expect(townAt(turn.game, THEIRS)).toMatchObject({ build: null, shields: 60 })
    expect(orderBar(turn.game, 1, THEIRS, stones)).toBe('already built')
  })

  it('begun in an older saved game wait, with their store, until another nation knows the discovery', () => {
    const ironworks = order('great-ironworks')
    const ahead = knowing(world(), 0, 'chemistry')
    const begun = withTowns(ahead, (one) => (one.hex === HOME ? { ...one, build: ironworks, shields: 500 } : one))
    const waiting = startSide(ground, begun, 0)
    expect(waiting.game.wonders[wonder('great-ironworks')]).toBe(-1)
    expect(townAt(waiting.game, HOME)!.build).toEqual(ironworks)
    expect(townAt(waiting.game, HOME)!.shields).toBeGreaterThanOrEqual(500)
    const built = startSide(ground, knowing(begun, 1, 'chemistry'), 0)
    expect(built.game.wonders[wonder('great-ironworks')]).toBe(HOME)
  })

  it('go with their city, and count 20 toward the score', () => {
    const state = standing(world(), 'standing-stones', HOME)
    expect(wondersOf(state, 0).map((one) => one.key)).toEqual(['standing-stones'])
    expect(scorePartsOf(state, 0).wonders).toBe(1)
    expect(scoreOf(state, 0) - scoreOf(world(), 0)).toBe(20)
    const taken = takeCity(state, 1, HOME)
    expect(wonderHolder(taken, wonder('standing-stones'))).toBe(1)
    expect(scorePartsOf(taken, 0).wonders).toBe(0)
    expect(scorePartsOf(taken, 1).wonders).toBe(1)
  })

  it('work for every city of the nation, or for their own city alone', () => {
    const sized = (citizens: number): GameState =>
      withTowns(world(), (one) => (one.hex === FAR ? { ...town(FAR, citizens), auto: false, worked: landOf(ground, FAR).slice(0, citizens) } : one))
    const far = (now: GameState) => outputOf(ground, now, townAt(now, FAR)!)
    // The Standing Stones, in Home, make a citizen content in Far too.
    const calmed = far(standing(sized(6), 'standing-stones', HOME)).mood.calmed
    expect(calmed).toContainEqual({ label: 'The Standing Stones', citizens: 1 })
    const state = sized(3)
    const plain = far(state)
    // The Royal Road gives every city 2 Trade; the Great Exhibition 2 Production.
    expect(far(standing(state, 'royal-road', HOME)).trade).toBe(plain.trade + 2)
    expect(far(standing(state, 'great-exhibition', HOME)).production).toBe(plain.production + 2)
    // The four percent wonders, a third of what they were: a city of five on the sea, and one of six in the forest.
    const built = (kind: number, citizens: number, rates: GameState['rates'][number]) => {
      const wild = land((map) => {
        for (const hex of landOf(ground, FAR)) map.terrain[hex] = kind
      })
      const guarded = { ...world(unit(0, 0, FAR), unit(1, 0, FAR), unit(2, 0, FAR)), relations: PEACE, rates: [rates, START_RATES] }
      const now = withTowns(guarded, (one) => (one.hex === FAR ? { ...town(FAR, citizens), auto: false, worked: landOf(wild, FAR).slice(0, citizens) } : one))
      return (key?: string, hex = HOME) => outputOf(wild, key ? standing(now, key, hex) : now, townAt(now, FAR)!)
    }
    // The House of Scholars 17% more science, wherever in the nation it stands (decision 196); the Research Institute 33%.
    const studious = built(Terrain.Ocean, 5, { tax: 0, science: 100, luxury: 0 })
    expect(studious().science).toBe(11)
    expect(studious('house-of-scholars', FAR).science).toBe(12)
    expect(studious('house-of-scholars', HOME).science).toBe(12)
    expect(studious('research-institute').science).toBe(14)
    // The Merchants' Hall 17% more tax and Luxury.
    const trading = built(Terrain.Ocean, 5, { tax: 100, science: 0, luxury: 0 })
    expect(trading().tax).toBe(11)
    expect(trading('merchants-hall').tax).toBe(12)
    const merry = built(Terrain.Ocean, 5, { tax: 0, science: 0, luxury: 100 })
    expect(merry('merchants-hall').luxury).toBe(Math.floor((merry().luxury * 117) / 100))
    expect(merry('merchants-hall').luxury).toBeGreaterThan(merry().luxury)
    // The Great Ironworks 8% more Production.
    const working = built(Terrain.Forest, 6, { tax: 100, science: 0, luxury: 0 })
    expect(working().production).toBe(13)
    expect(working('great-ironworks').production).toBe(14)
    expect(WONDERS.filter((one) => one.effect.endsWith('Percent')).map((one) => one.amount)).toEqual([17, 17, 8, 33])
    // No wonder works for its own city alone.
    expect(far(standing(sized(6), 'great-hospice', HOME)).mood.calmed).toContainEqual({ label: 'The Great Hospice', citizens: 2 })
    // Held by the other nation, a wonder does nothing for this one.
    expect(far(standing(state, 'royal-road', THEIRS)).trade).toBe(plain.trade)
  })

  it('stand in for a Granary and a Barracks, strengthen cities and sharpen attacks', () => {
    const state = world()
    expect(trainingAt(state, townAt(state, FAR)!)).toBe(Training.Conscript)
    expect(trainingAt(standing(state, 'grand-arsenal', HOME), townAt(state, FAR)!)).toBe(Training.Regular)

    // A city about to grow keeps half its Food with the Great Storehouse.
    const full = withTowns(state, (one) => (one.hex === FAR ? { ...one, food: 1000 } : one))
    expect(townAt(startSide(ground, full, 0).game, FAR)).toMatchObject({ citizens: 4, food: 0 })
    const kept = townAt(startSide(ground, standing(full, 'great-storehouse', HOME), 0).game, FAR)!
    expect(kept.citizens).toBe(4)
    expect(kept.food).toBeGreaterThan(0)
    const granary = withTowns(full, (one) => (one.hex === FAR ? { ...one, buildings: one.buildings.map((had, id) => (id === Building.Granary ? 1 : had)) } : one))
    expect(townAt(startSide(ground, granary, 0).game, FAR)!.food).toBe(kept.food)

    const attacker = unit(0, 1, toward(ground, HOME, 0))
    const defender = unit(1, 0, HOME)
    const fight = world(attacker, defender)
    const plain = oddsBetween(ground, attacker, defender, fight)
    const gated = oddsBetween(ground, attacker, defender, standing(fight, 'iron-gate', FAR))
    expect(gated.bonuses).toContainEqual({ label: 'The Iron Gate', percent: 25 })
    expect(gated.defense).toBeGreaterThan(plain.defense)
    const proven = oddsBetween(ground, attacker, defender, standing(fight, 'proving-ground', THEIRS))
    expect(proven.attackBonuses).toContainEqual({ label: 'The Proving Ground', percent: 10 })
  })
})

describe('caravans', () => {
  const ground = land()

  it('are out of the game for now: no city can be set to build one', () => {
    const state = knowing(world(), 0, 'trade')
    expect(orderBar(state, 0, HOME, CARAVAN)).toBe('not in the game for now')
    expect(setBuild(state, 0, HOME, CARAVAN)).toBeNull()
    expect(soldiersOf(state, 0).map((one) => one.id)).not.toContain(Soldier.Caravan)
    expect(bringsOf('trade')).not.toContain('Caravan')
    // A caravan there already is one still.
    expect(isCaravan(carrier(0, 0, HOME, HOME))).toBe(true)
  })

  it('add what they cost to a wonder in a city they stand in or beside', () => {
    const building = setBuild(world(carrier(0, 0, HOME, FAR), carrier(1, 0, toward(ground, HOME, 0), FAR)), 0, HOME, order('standing-stones'))!
    expect(caravanWorth(building, 0)).toBe(100)
    const inside = runErrand(ground, building, 0, 'help', HOME)!
    expect(townAt(inside, HOME)!.shields).toBe(100)
    expect(inside.units.map((one) => one.id)).toEqual([1])
    const beside = runErrand(ground, inside, 1, 'help', HOME)!
    expect(townAt(beside, HOME)!.shields).toBe(200)
    expect(beside.units).toHaveLength(0)
    // With no wonder in work there is nothing to help.
    const idle = world(carrier(0, 0, HOME, FAR))
    expect(errandsOf(ground, idle, idle.units[0]).find((one) => one.errand === 'help')?.bar).toBe('the city is building no wonder')
    expect(runErrand(ground, idle, 0, 'help', HOME)).toBeNull()
  })

  it('open a trade route between the city that built them and a far one', () => {
    const state = world(carrier(0, 0, FAR, HOME), carrier(1, 0, HOME, HOME))
    const bar = (now: GameState, id: number, city: number) =>
      errandsOf(ground, now, now.units.find((one) => one.id === id)!).find((one) => one.errand === 'route' && one.city === city)?.bar
    expect(bar(state, 0, FAR)).toBe('')
    expect(bar(state, 1, HOME)).toBe('this is the city that built it')
    const plain = outputOf(ground, state, townAt(state, HOME)!).trade
    const joined = runErrand(ground, state, 0, 'route', FAR)!
    expect(townAt(joined, HOME)!.routes).toEqual([FAR])
    expect(townAt(joined, FAR)!.routes).toEqual([HOME])
    expect(joined.units.map((one) => one.id)).toEqual([1])
    expect(outputOf(ground, joined, townAt(joined, HOME)!).trade).toBe(plain + ROUTE_TRADE)
    expect(outputOf(ground, joined, townAt(joined, FAR)!).trade).toBe(plain + ROUTE_TRADE)
    // The same two cities trade only once.
    const again = { ...joined, units: [carrier(2, 0, FAR, HOME)] }
    expect(bar(again, 2, FAR)).toBe('the two cities trade already')
  })

  it('trade with a nation at peace for more, and not at all with one at war', () => {
    const beside = toward(ground, THEIRS, 5)
    const state = world(carrier(0, 0, beside, HOME))
    const bar = (now: GameState) => errandsOf(ground, now, now.units[0]).find((one) => one.errand === 'route')?.bar
    expect(bar(state)).toBe('no trade with a nation you are at war with')
    const peace = { ...state, relations: PEACE }
    expect(bar(peace)).toBe('')
    const plain = outputOf(ground, peace, townAt(peace, HOME)!).trade
    const joined = runErrand(ground, peace, 0, 'route', THEIRS)!
    expect(outputOf(ground, joined, townAt(joined, HOME)!).trade).toBe(plain + ROUTE_TRADE_ABROAD)
    expect(outputOf(ground, joined, townAt(joined, THEIRS)!).trade).toBe(plain + ROUTE_TRADE_ABROAD)
    // War stops the trade; the route waits for peace.
    const war = { ...joined, relations: world().relations }
    expect(outputOf(ground, war, townAt(war, HOME)!).trade).toBe(plain)
    // Two cities too near one another do not trade.
    const near = groundAfter(ground, { kind: 'city', hex: at(3, 4), name: 'Near' })
    const close: GameState = { ...world(carrier(0, 0, at(3, 4), HOME)), cities: [[HOME, FAR, at(3, 4)], [THEIRS]], towns: [...world().towns, town(at(3, 4))] }
    expect(errandsOf(near, close, close.units[0]).find((one) => one.errand === 'route')?.bar).toContain('too near')
  })
})

describe("the computer's peaceful side", () => {
  const ground = land()
  const as = (personality: number, state: GameState): GameState => ({
    ...state,
    nations: state.nations.map((one, id) => (id === 0 ? { ...one, personality } : one)),
  })

  it('picks a government by what it would bring in, and never goes back', () => {
    const peace = { ...world(), relations: PEACE }
    // KNOWN has kingship and the republic. With no units to keep, a republic's Trade is all gain.
    expect(worthUnder(ground, peace, 0, Government.Republic)).toBeGreaterThan(worthUnder(ground, peace, 0, Government.Chiefdom))
    expect(governmentFor(ground, peace, 0)).toBe(Government.Republic)
    // Units cost no money: eight outside its cities change what each government brings in only by the unrest they bring,
    // and here that tips no city into disorder. A kingdom too goes on to a republic.
    const armed = { ...peace, units: [0, 1, 2, 3, 4, 5, 6, 7].map((id) => unit(id, 0, at(id, 8))) }
    expect(GOVERNMENTS.map((one) => worthUnder(ground, armed, 0, one.id))).toEqual(GOVERNMENTS.map((one) => worthUnder(ground, peace, 0, one.id)))
    expect(governmentFor(ground, ruledBy(armed, Government.Kingdom), 0)).toBe(Government.Republic)
    expect(governmentFor(ground, armed, 0)).toBe(Government.Republic)
    // A democracy brings in as much, and is the newer of the two.
    expect(governmentFor(ground, knowing(peace, 0, 'parliament'), 0)).toBe(Government.Democracy)
    expect(governmentFor(ground, ruledBy(peace, Government.Republic), 0)).toBe(-1)
    // Every nature chooses the same way: the warlike are no longer held to a kingdom.
    expect(runEconomy(ground, as(Personality.Aggressor, peace), 0).revolution[0]).toEqual({ to: Government.Republic, left: REVOLUTION_TURNS })
    // A nation in the middle of a revolution waits for it to end.
    expect(governmentFor(ground, startRevolution(peace, 0, Government.Kingdom)!, 0)).toBe(-1)
    const ran = runEconomy(ground, as(Personality.Trader, peace), 0)
    expect(ran.revolution[0]).toEqual({ to: Government.Republic, left: REVOLUTION_TURNS })
  })

  it('builds a wonder where it makes most when a city has nothing else to build, and no caravan', () => {
    // A kingdom that knows no building to put up, with all the units it wants: nothing is left but the peaceful side.
    const guards = [0, 1, 2, 3, 4, 5].map((id) => unit(id, 0, id % 2 === 0 ? HOME : FAR, Soldier.Defender))
    const peace = ruledBy(as(Personality.Aggressor, { ...world(...guards), relations: PEACE }), Government.Kingdom)
    const state: GameState = {
      ...withTowns(peace, (one) => ({ ...one, citizens: 2 })),
      science: peace.science.map((one, owner) => (owner === 0 ? { ...one, known: ['oars', 'trade', 'kingship'] } : one)),
    }
    const ran = runEconomy(ground, state, 0)
    const builds = [townAt(ran, HOME)!.build, townAt(ran, FAR)!.build]
    expect(builds.filter((one) => one?.kind === 'wonder')).toHaveLength(1)
    expect(builds).not.toContainEqual(CARAVAN)
  })

  it('sends a caravan it has to the wonder', () => {
    let state = setBuild({ ...world(carrier(0, 0, FAR, FAR), unit(1, 0, HOME), unit(2, 0, FAR)), relations: PEACE }, 0, HOME, order('standing-stones'))!
    state = { ...state, treasury: [0, 0] }
    for (let turn = 0; turn < 8 && state.units.some(isCaravan); turn++) {
      state = restSide(playSide(ground, { ...state, turn: state.turn + 1 }, 0).game, 0)
    }
    expect(state.units.some(isCaravan)).toBe(false)
    const home = townAt(state, HOME)!
    expect(home.build?.kind === 'wonder' ? home.shields : 50).toBeGreaterThanOrEqual(50)
  })
})
