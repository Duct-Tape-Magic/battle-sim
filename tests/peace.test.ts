import { describe, expect, it } from 'vitest'
import { Building } from '../src/data/buildings.ts'
import { ROUTE_TRADE, ROUTE_TRADE_ABROAD, START_RATES, STIR_TURNS } from '../src/data/economy.ts'
import { Government, GOVERNMENTS, REVOLUTION_TURNS } from '../src/data/governments.ts'
import { Personality } from '../src/data/nations.ts'
import { Soldier, Training } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { WONDERS } from '../src/data/wonders.ts'
import { runEconomy } from '../src/engine/ai/economy.ts'
import { governmentFor, worthUnder } from '../src/engine/ai/peace.ts'
import { playSide } from '../src/engine/ai/skirmishAi.ts'
import { buyPrice, orderBar, orderCost, orderName, setBuild, setRates, trainingAt } from '../src/engine/city/build.ts'
import { freeUnitsOf, landOf, outputOf, upkeepOf } from '../src/engine/city/city.ts'
import {
  chosenGovernment,
  fitRates,
  governmentOf,
  governmentsOf,
  revolutionBar,
  startRevolution,
} from '../src/engine/city/government.ts'
import { startSide } from '../src/engine/city/turn.ts'
import { wonderHolder, wondersOf } from '../src/engine/city/wonders.ts'
import { seedFromString } from '../src/engine/core/rng.ts'
import { groundAfter, Relation, restSide, scoreOf, scorePartsOf, takeCity, townAt } from '../src/engine/game/game.ts'
import type { BuildOrder, GameState, Ground, Town } from '../src/engine/game/game.ts'
import { scienceOf } from '../src/engine/science/science.ts'
import { oddsBetween } from '../src/engine/units/battle.ts'
import { caravanWorth, errandsOf, hasEmbassy, runErrand, stealable } from '../src/engine/units/errands.ts'
import { FRESH, isCaravan, isEnvoy } from '../src/engine/units/unit.ts'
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
    // A chiefdom takes no rate above 60 percent: what is over goes to the next.
    expect(risen.rates[0]).toEqual({ tax: 60, science: 40, luxury: 0 })
    // A city on a river: 2 Trade from its own hex (1 as a road would bring, 1 for the river).
    // The kingdom's three tenths of it round to 1 science; in the revolution four tenths would, and it makes none.
    const river = land((map) => {
      map.rivers[HOME] = 1
    })
    expect(outputOf(river, kingdom, townAt(kingdom, HOME)!)).toMatchObject({ trade: 2, science: 1 })
    expect(outputOf(river, risen, townAt(risen, HOME)!)).toMatchObject({ trade: 2, science: 0 })
    expect(outputOf(ground, risen, townAt(risen, HOME)!).science).toBe(0)
    // A kingdom works its land as a chiefdom does: the city's own hex of rich grassland gives 2 Food of its 3 under both,
    // 8 with three hexes worked. (A republic would get 9.)
    expect(outputOf(ground, kingdom, townAt(kingdom, HOME)!).food).toBe(8)
    expect(outputOf(ground, risen, townAt(risen, HOME)!).food).toBe(8)
    expect(revolutionBar(risen, 0, Government.Kingdom)).toBe('a revolution is under way')

    const first = startSide(ground, risen, 0)
    expect(first.game.revolution[0]).toEqual({ to: Government.Republic, left: 1 })
    expect(first.events.some((event) => event.kind === 'government')).toBe(false)
    const second = startSide(ground, first.game, 0)
    expect(second.game.revolution[0]).toBeNull()
    expect(chosenGovernment(second.game, 0).id).toBe(Government.Republic)
    expect(second.events).toContainEqual({ kind: 'government', government: Government.Republic })
  })

  it('cap tax and Luxury, 60 percent for a chiefdom and up to 100 for a democracy, and never science', () => {
    const state = world()
    expect(setRates(state, 0, { tax: 70, science: 30, luxury: 0 })).toBe(state)
    expect(setRates(state, 0, { tax: 0, science: 30, luxury: 70 })).toBe(state)
    expect(setRates(ruledBy(state, Government.Kingdom), 0, { tax: 70, science: 30, luxury: 0 }).rates[0].tax).toBe(70)
    // Science has no limit under any government.
    for (const government of [Government.Chiefdom, Government.Kingdom, Government.Republic, Government.Democracy]) {
      expect(setRates(ruledBy(state, government), 0, { tax: 0, science: 100, luxury: 0 }).rates[0].science).toBe(100)
    }
    expect(fitRates({ tax: 100, science: 0, luxury: 0 }, 60)).toEqual({ tax: 60, science: 40, luxury: 0 })
    expect(fitRates({ tax: 0, science: 100, luxury: 0 }, 80)).toEqual({ tax: 0, science: 100, luxury: 0 })
    expect(fitRates({ tax: 20, science: 0, luxury: 80 }, 60)).toEqual({ tax: 20, science: 20, luxury: 60 })
  })

  it('say how many military units the nation keeps for nothing', () => {
    const units = [0, 1, 2, 3, 4, 5, 6].map((id) => unit(id, 0, at(id, 8)))
    const state = world(...units)
    expect(GOVERNMENTS.map((one) => one.name)).toEqual(['Chiefdom', 'Kingdom', 'Republic', 'Democracy'])
    expect(GOVERNMENTS.map((one) => freeUnitsOf(ruledBy(state, one.id), 0))).toEqual([6, 10, 5, 0])
    // 3 money a turn for each of its seven beyond those.
    expect(GOVERNMENTS.map((one) => upkeepOf(ruledBy(state, one.id), 0))).toEqual([3, 0, 6, 21])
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

  it('make a war hard to bear for a republic and a democracy, and let units keep order elsewhere', () => {
    const five: Town = { ...town(HOME, 5), auto: false, worked: landOf(ground, HOME).slice(0, 5) }
    const state = withTowns(world(unit(0, 0, HOME), unit(1, 0, HOME)), (one) => (one.hex === HOME ? five : one))
    const mood = (now: GameState) => outputOf(ground, now, five).mood
    // A chiefdom at war: three content, two unhappy, and the two units make both content.
    expect(mood(state)).toMatchObject({ content: 5, unhappy: 0, war: 0, disorder: false })
    // A republic at war: two content, three unhappy, one of them by the war, and units calm nobody.
    expect(mood(ruledBy(state, Government.Republic))).toMatchObject({ content: 2, unhappy: 3, war: 1, disorder: true })
    // A democracy's two units stand in the city, at peace: three content, and the war makes two of those unhappy.
    expect(mood(ruledBy(state, Government.Democracy))).toMatchObject({ content: 1, unhappy: 4, war: 2, unrest: 0 })
    // At peace the war weighs on nobody.
    expect(mood({ ...ruledBy(state, Government.Republic), relations: PEACE })).toMatchObject({ content: 3, unhappy: 2, war: 0 })
    // The Assembly Hall takes the weight of war away.
    expect(mood(standing(ruledBy(state, Government.Democracy), 'assembly-hall', FAR))).toMatchObject({ content: 3, unhappy: 2, war: 0 })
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
    // The House of Scholars half as much science again, in its own city only.
    const studious = { ...state, rates: [{ tax: 40, science: 60, luxury: 0 }, START_RATES] }
    const science = far(studious).science
    expect(science).toBeGreaterThan(0)
    expect(far(standing(studious, 'house-of-scholars', FAR)).science).toBe(Math.floor(science * 1.5))
    expect(far(standing(studious, 'house-of-scholars', HOME)).science).toBe(science)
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

  it('are built without a weapon, and remember the city that built them', () => {
    const state = knowing(world(), 0, 'trade')
    expect(orderBar(state, 0, HOME, CARAVAN)).toBe('')
    expect(orderBar(state, 0, HOME, { ...CARAVAN, weapon: 0 } as BuildOrder)).toBe('carries no weapon')
    const ready = withTowns(setBuild(state, 0, HOME, CARAVAN)!, (one) => (one.hex === HOME ? { ...one, shields: 50 } : one))
    const made = startSide(ground, ready, 0).game.units[0]
    expect(isCaravan(made)).toBe(true)
    expect(made).toMatchObject({ hex: HOME, home: HOME, weapon: null })
  })

  it('add what they cost to a wonder in a city they stand in or beside', () => {
    const building = setBuild(world(carrier(0, 0, HOME, FAR), carrier(1, 0, toward(ground, HOME, 0), FAR)), 0, HOME, order('standing-stones'))!
    expect(caravanWorth(building, 0)).toBe(50)
    const inside = runErrand(ground, building, 0, 'help', HOME)!
    expect(townAt(inside.game, HOME)!.shields).toBe(50)
    expect(inside.game.units.map((one) => one.id)).toEqual([1])
    const beside = runErrand(ground, inside.game, 1, 'help', HOME)!
    expect(townAt(beside.game, HOME)!.shields).toBe(100)
    expect(beside.game.units).toHaveLength(0)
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
    const joined = runErrand(ground, state, 0, 'route', FAR)!.game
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
    const joined = runErrand(ground, peace, 0, 'route', THEIRS)!.game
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

describe('envoys', () => {
  const ground = land()
  const beside = toward(ground, THEIRS, 5)
  const envoy = (id = 0): Unit => carrier(id, 0, beside, HOME, Soldier.Envoy)
  const bar = (now: GameState, errand: string) => errandsOf(ground, now, now.units[0]).find((one) => one.errand === errand)?.bar

  it('act on a city of another nation they stand beside', () => {
    const state = world(envoy())
    expect(isEnvoy(state.units[0])).toBe(true)
    expect(errandsOf(ground, state, state.units[0]).map((one) => `${one.errand} ${one.city}`)).toEqual([
      `embassy ${THEIRS}`,
      `steal ${THEIRS}`,
      `stir ${THEIRS}`,
    ])
    // Away from any city there is nothing to do.
    const away = world(carrier(0, 0, at(4, 4), HOME, Soldier.Envoy))
    expect(errandsOf(ground, away, away.units[0])).toEqual([])
  })

  it('open an embassy, once', () => {
    const state = world(envoy())
    expect(hasEmbassy(state, 0, 1)).toBe(false)
    const opened = runErrand(ground, state, 0, 'embassy', THEIRS)!.game
    expect(hasEmbassy(opened, 0, 1)).toBe(true)
    expect(hasEmbassy(opened, 1, 0)).toBe(false)
    expect(opened.units).toHaveLength(0)
    expect(bar({ ...opened, units: [envoy(1)] }, 'embassy')).toBe('you have an embassy with them already')
  })

  it('steal a discovery six times in ten, and are lost either way', () => {
    const state = knowing(world(envoy()), 1, 'steel', 'rifling')
    expect(stealable(state, 0, 1)).toEqual(['steel', 'rifling'])
    expect(bar(world(envoy()), 'steal')).toBe('they know nothing you do not')
    let stolen = 0
    let caught = 0
    for (let k = 0; k < 40; k++) {
      const done = runErrand(ground, { ...state, rng: seedFromString(`luck ${k}`) }, 0, 'steal', THEIRS)!
      expect(done.game.units).toHaveLength(0)
      if (done.stolen === null) {
        caught++
        expect(scienceOf(done.game, 0).known).toEqual(scienceOf(state, 0).known)
      } else {
        stolen++
        expect(['steel', 'rifling']).toContain(done.stolen)
        expect(scienceOf(done.game, 0).known).toContain(done.stolen)
      }
    }
    expect(stolen).toBeGreaterThan(caught)
    expect(caught).toBeGreaterThan(5)
  })

  it('stir a city up for money: three turns of disorder', () => {
    // Theirs is the other nation's capital: Far, held by the second nation here, is not.
    const state: GameState = { ...world(carrier(0, 0, toward(ground, FAR, 3), HOME, Soldier.Envoy)), cities: [[HOME], [THEIRS, FAR]] }
    const stir = (now: GameState) => errandsOf(ground, now, now.units[0]).find((one) => one.errand === 'stir')!
    expect(stir(state)).toMatchObject({ city: FAR, bar: '', price: 45 })
    expect(stir({ ...state, treasury: [44, 0] }).bar).toBe('not enough money')
    expect(stir(ruledBy(state, Government.Democracy, 1)).bar).toBe('the people of a democracy cannot be stirred up')
    expect(bar(world(envoy()), 'stir')).toBe('a capital cannot be stirred up')

    let now = runErrand(ground, state, 0, 'stir', FAR)!.game
    expect(now.treasury[0]).toBe(155)
    expect(townAt(now, FAR)!.stirred).toBe(STIR_TURNS)
    expect(outputOf(ground, now, townAt(now, FAR)!)).toMatchObject({ production: 0, trade: 0, mood: { disorder: true } })
    // The city still feeds itself: its citizens stay on the land.
    expect(outputOf(ground, now, townAt(now, FAR)!).worked).toHaveLength(3)
    for (let turn = 0; turn < STIR_TURNS; turn++) now = startSide(ground, now, 1).game
    expect(townAt(now, FAR)!.stirred).toBe(0)
    expect(outputOf(ground, now, townAt(now, FAR)!).mood.disorder).toBe(false)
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
    // With ten units a republic would pay for five of them, and a kingdom keeps them all for nothing: a kingdom stays one.
    const armed = { ...peace, units: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((id) => unit(id, 0, id % 2 === 0 ? HOME : FAR)) }
    expect(governmentFor(ground, ruledBy(armed, Government.Kingdom), 0)).toBe(-1)
    // A chiefdom with that army becomes a kingdom, not a republic.
    expect(governmentFor(ground, armed, 0)).toBe(Government.Kingdom)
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

  it('builds a wonder where it makes most when a city has nothing else to build, and caravans to help it', () => {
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
    expect(builds).toContainEqual(CARAVAN)
  })

  it('sends a caravan to the wonder, and an envoy to steal from a nation that knows more', () => {
    let state = setBuild({ ...world(carrier(0, 0, FAR, FAR), unit(1, 0, HOME), unit(2, 0, FAR)), relations: PEACE }, 0, HOME, order('standing-stones'))!
    state = { ...state, treasury: [0, 0] }
    for (let turn = 0; turn < 8 && state.units.some(isCaravan); turn++) {
      state = restSide(playSide(ground, { ...state, turn: state.turn + 1 }, 0).game, 0)
    }
    expect(state.units.some(isCaravan)).toBe(false)
    const home = townAt(state, HOME)!
    expect(home.build?.kind === 'wonder' ? home.shields : 50).toBeGreaterThanOrEqual(50)

    let spying = knowing({ ...world(carrier(0, 0, HOME, HOME, Soldier.Envoy), unit(1, 0, HOME), unit(2, 0, FAR)), relations: PEACE }, 1, 'steel')
    const before = scienceOf(spying, 0).known.length
    let gone = false
    const thefts = []
    for (let turn = 0; turn < 10 && !gone; turn++) {
      const side = playSide(ground, { ...spying, turn: spying.turn + 1 }, 0)
      thefts.push(...side.steps.filter((step) => step.kind === 'theft'))
      spying = restSide(side.game, 0)
      gone = !spying.units.some(isEnvoy)
    }
    expect(gone).toBe(true)
    // Stolen or caught: it knows at most what the other knew.
    const gained = scienceOf(spying, 0).known.length - before
    expect(gained).toBeLessThanOrEqual(1)
    // The turn says so, so that the nation stolen from can be told.
    expect(thefts).toHaveLength(1)
    expect(thefts[0]).toMatchObject({ kind: 'theft', city: THEIRS, stolen: gained === 1 ? 'steel' : null })
  })
})
