import { describe, expect, it } from 'vitest'
import {
  CANDIDATE_TURNS,
  CANDIDATES,
  EXPERIENCE_PER_LEVEL,
  Field,
  GeneralType,
  OfficialKind,
  Portfolio,
  Quirk,
  SEATS,
  Tactic,
} from '../src/data/cabinet.ts'
import { FIRST_YEAR } from '../src/data/cities.ts'
import { Soldier, Training } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { weaponByKey } from '../src/data/weapons.ts'
import { bestGeneral, runCabinetAi, runEconomy } from '../src/engine/ai/economy.ts'
import {
  advocateBonus,
  ageOf,
  cabinetOf,
  commandOf,
  dismiss,
  EMPTY_CABINET,
  feeOf,
  freshCandidates,
  hire,
  hireBar,
  ledInPerson,
  newestOf,
  openInventions,
  rankOf,
  runCabinet,
  salariesOf,
  salaryOf,
  setCommander,
  setProject,
  settlingTurns,
  turnsLeft,
  workRate,
} from '../src/engine/cabinet/cabinet.ts'
import type { Cabinet, Official } from '../src/engine/cabinet/cabinet.ts'
import { costsOf, incomeOf, taxOf, unrestOf, upkeepOf } from '../src/engine/city/city.ts'
import { strengthBeside } from '../src/engine/diplomacy/diplomacy.ts'
import { buyUnit, priceFor, rearm, rearmBar, unitBar, weaponsForSale } from '../src/engine/city/market.ts'
import { startSide } from '../src/engine/city/turn.ts'
import { seedFromString } from '../src/engine/core/rng.ts'
import { groundAfter, unitById } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { loadGame, saveGame } from '../src/engine/game/save.ts'
import { startSkirmish } from '../src/engine/game/skirmish.ts'
import { developmentAt, planDevelopment } from '../src/engine/map/developmentPlan.ts'
import { generateMap, mapSettings } from '../src/engine/map/generator.ts'
import { groundOf } from '../src/engine/game/game.ts'
import { attackHex, oddsBetween } from '../src/engine/units/battle.ts'
import type { Battle } from '../src/engine/units/battle.ts'
import { numbersOf } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { battleText } from '../src/ui/battleText.ts'
import { cabinetNews, commandChoices, commandLine } from '../src/ui/cabinetText.ts'
import { at, field, game, MIDDLE, NO_CABINET, settle, stocked, town, unit } from './field.ts'

const HOME = MIDDLE
const EAST = at(5, 4)
const MUSKET = weaponByKey('musket').id
const RIFLED = weaponByKey('rifled-musket').id

/** An official, 40 years old as the game starts unless the test says otherwise. */
function official(id: number, kind: number, more: Partial<Official> = {}): Official {
  return { id, name: `Person ${id}`, kind, born: FIRST_YEAR - 40, ability: 1, specialty: 0, trait: 0, experience: 0, project: null, ...more }
}

const inventor = (id: number, more: Partial<Official> = {}): Official =>
  official(id, OfficialKind.Inventor, { specialty: Field.SmallArms, trait: Quirk.Precise, ...more })
const general = (id: number, more: Partial<Official> = {}): Official =>
  official(id, OfficialKind.General, { specialty: GeneralType.Attacker, trait: Tactic.Ambush, ...more })
const advocate = (id: number, portfolio: number, ability = 1): Official =>
  official(id, OfficialKind.Advocate, { specialty: portfolio, ability })

/** The game with these officials in the first nation's cabinet, and more of the cabinet if the test wants. */
function seated(state: GameState, officials: Official[], more: Partial<Cabinet> = {}): GameState {
  return { ...state, cabinets: [{ ...NO_CABINET, officials, ...more }, NO_CABINET] }
}

/** The field with a city in the middle, and a game in which the first nation holds it. */
function country(change?: Parameters<typeof field>[0]): Ground {
  return groundAfter(field(change), { kind: 'city', hex: HOME, name: 'Home' })
}
function realm(...units: Unit[]): GameState {
  return { ...game(...units), home: [HOME, -1], cities: [[HOME], []], towns: [town(HOME, 5)], treasury: [150, 150] }
}

/** The same fight with other luck, until it goes the way the test needs. */
function fight(ground: Ground, state: GameState, unitId: number, hex: number, wanted: (battle: Battle) => boolean): Battle {
  for (let k = 0; k < 500; k++) {
    const battle = attackHex(ground, { ...state, rng: seedFromString(`luck ${k}`) }, unitId, hex)
    if (!battle) throw new Error('the attack was refused')
    if (wanted(battle)) return battle
  }
  throw new Error('the fight never went that way')
}

describe('the cabinet a game starts with', () => {
  const map = generateMap(mapSettings('lost-garrison-63', 'small'))
  const start = startSkirmish(groundOf(map, developmentAt(planDevelopment(map), FIRST_YEAR)))

  it('has an inventor, a general and an advocate of ability 1 for each nation, none of them young', () => {
    for (const nation of [0, 1]) {
      const { officials } = cabinetOf(start, nation)
      expect(officials.map((one) => one.kind)).toEqual([OfficialKind.Inventor, OfficialKind.General, OfficialKind.Advocate])
      for (const one of officials) {
        expect(one.ability).toBe(1)
        expect(ageOf(one, 0)).toBeGreaterThanOrEqual(40)
        expect(ageOf(one, 0)).toBeLessThanOrEqual(50)
      }
    }
  })

  it('has five candidates waiting, at least one of each kind, aged 30 to 50', () => {
    for (const nation of [0, 1]) {
      const { candidates, refreshAt } = cabinetOf(start, nation)
      expect(candidates).toHaveLength(CANDIDATES)
      expect(new Set(candidates.map((one) => one.kind)).size).toBe(3)
      for (const one of candidates) {
        expect(one.ability).toBeGreaterThanOrEqual(1)
        expect(one.ability).toBeLessThanOrEqual(4)
        expect(ageOf(one, 0)).toBeGreaterThanOrEqual(30)
        expect(ageOf(one, 0)).toBeLessThanOrEqual(50)
      }
      expect(refreshAt).toBe(CANDIDATE_TURNS)
    }
  })

  it('gives everyone a number of their own', () => {
    const everyone = [0, 1].flatMap((nation) => [...cabinetOf(start, nation).officials, ...cabinetOf(start, nation).candidates])
    expect(new Set(everyone.map((one) => one.id)).size).toBe(everyone.length)
    expect(start.nextOfficial).toBe(everyone.length)
  })
})

describe('hiring and paying', () => {
  it('costs 25 for each point of ability, and then 2 a turn for each', () => {
    const able = inventor(7, { ability: 3 })
    expect(feeOf(able)).toBe(75)
    expect(salaryOf(able)).toBe(6)
    const state = seated(realm(), [general(0)], { candidates: [able] })
    const hired = hire(state, 0, 7) as GameState
    expect(hired.treasury).toEqual([75, 150])
    expect(cabinetOf(hired, 0).officials.map((one) => one.id)).toEqual([0, 7])
    expect(cabinetOf(hired, 0).candidates).toEqual([])
    expect(salariesOf(hired, 0)).toBe(8)
    expect(costsOf(hired, 0)).toBe(upkeepOf(hired, 0) + 8)
    // The salaries go out with the upkeep at the start of the turn.
    const turn = startSide(country(), hired, 0)
    expect(turn.game.treasury[0]).toBe(75 + incomeOf(hired, 0) - 8)
  })

  it('is refused without the money or a seat, and for someone who is not waiting', () => {
    const able = inventor(7, { ability: 4 })
    const state = seated(realm(), [], { candidates: [able] })
    expect(hireBar(state, 0, 7)).toBe('')
    expect(hireBar({ ...state, treasury: [99, 0] }, 0, 7)).toBe('not enough money')
    expect(hireBar(state, 0, 8)).toBe('no longer available')
    const full = seated(realm(), Array.from({ length: SEATS }, (_, id) => advocate(id, Portfolio.Treasury)), { candidates: [able] })
    expect(hireBar(full, 0, 7)).toBe('no empty seat')
    expect(hire(full, 0, 7)).toBeNull()
  })

  it('loses the newest unit when the money runs out, and with no unit the official hired last', () => {
    const poor = { ...seated(realm(unit(0, 0, HOME), unit(1, 0, HOME)), [general(0, { ability: 5 }), inventor(1, { ability: 5 })]), treasury: [0, 0], tax: [10, 30] }
    const turn = startSide(country(), poor, 0)
    expect(turn.events[0]).toMatchObject({ kind: 'deserted' })
    expect(turn.game.units.map((one) => one.id)).toEqual([0])
    expect(cabinetOf(turn.game, 0).officials).toHaveLength(2)
    const bare = { ...poor, units: [] }
    const next = startSide(country(), bare, 0)
    expect(next.events[0]).toMatchObject({ kind: 'resigned', official: { id: 1 }, units: 0 })
    expect(cabinetOf(next.game, 0).officials.map((one) => one.id)).toEqual([0])
    expect(next.game.treasury[0]).toBe(0)
  })

  it('frees the seat when an official is dismissed, and leaves a general\'s units with no commander', () => {
    const led = { ...unit(0, 0, HOME), commander: 3, inPerson: true }
    const under = { ...unit(1, 0, HOME), commander: 3 }
    const state = seated(realm(led, under), [general(3), inventor(4)])
    const after = dismiss(state, 0, 3)
    expect(cabinetOf(after, 0).officials.map((one) => one.id)).toEqual([4])
    expect(after.units.map((one) => [one.commander, one.inPerson])).toEqual([
      [-1, false],
      [-1, false],
    ])
  })

  it('brings new candidates forward every three years, in place of those still waiting', () => {
    const state = seated(realm(), [], { candidates: [inventor(50)], refreshAt: 12 })
    expect(runCabinet({ ...state, turn: 11 }, 0).events).toEqual([])
    const turn = runCabinet({ ...state, turn: 12 }, 0)
    expect(turn.events).toEqual([{ kind: 'candidates' }])
    const { candidates, refreshAt } = cabinetOf(turn.game, 0)
    expect(candidates).toHaveLength(CANDIDATES)
    expect(candidates.some((one) => one.id === 50)).toBe(false)
    expect(refreshAt).toBe(24)
    // Luck decides who comes, and the same luck brings the same people.
    expect(freshCandidates(state, 0)).toEqual(freshCandidates(state, 0))
  })
})

describe('growing old', () => {
  it('lets nobody under 55 retire, and only at the turn of the year', () => {
    const state = seated(realm(), [inventor(0, { born: FIRST_YEAR - 40 }), general(1, { born: FIRST_YEAR - 150 })])
    // Fifty-four at the start of 1814; the old general would go, but it is not the turn of the year.
    expect(runCabinet({ ...state, turn: 57 }, 0).events).toEqual([])
    const turn = runCabinet({ ...state, turn: 56 }, 0)
    expect(turn.events).toEqual([{ kind: 'retired', official: expect.objectContaining({ id: 1 }), units: 0 }])
    expect(cabinetOf(turn.game, 0).officials.map((one) => one.id)).toEqual([0])
  })

  it('retires more of the old with every year of age', () => {
    const left = (age: number): number => {
      let gone = 0
      for (let k = 0; k < 400; k++) {
        const state = { ...seated(realm(), [inventor(0, { born: FIRST_YEAR + 10 - age })]), turn: 40, rng: seedFromString(`age ${k}`) }
        if (runCabinet(state, 0).events.length > 0) gone++
      }
      return gone / 400
    }
    expect(left(54)).toBe(0)
    expect(left(55)).toBeGreaterThan(0.01)
    expect(left(55)).toBeLessThan(0.09)
    expect(left(60)).toBeGreaterThan(0.17)
    expect(left(60)).toBeLessThan(0.31)
    expect(left(80)).toBe(1)
  })

  it('counts the units a retiring general leaves with no commander', () => {
    const old = general(1, { born: FIRST_YEAR - 150 })
    const state = { ...seated(realm({ ...unit(0, 0, HOME), commander: 1 }, { ...unit(1, 0, HOME), commander: 1, inPerson: true }), [old]), turn: 4 }
    const turn = runCabinet(state, 0)
    expect(turn.events).toEqual([{ kind: 'retired', official: expect.objectContaining({ id: 1 }), units: 2 }])
    expect(turn.game.units.every((one) => one.commander === -1 && !one.inPerson)).toBe(true)
    expect(cabinetNews(turn.events[0], 4).text).toBe('General Person 1 has retired at 151. 2 units are left with no commander.')
  })
})

describe('inventors', () => {
  it('can work on what follows a weapon the nation has, and on nothing further down the line', () => {
    const state = seated(realm(), [inventor(0)])
    expect(openInventions(state, 0).map((one) => one.key)).toEqual(['rifled-musket', 'carbine-and-revolver', 'rifled-cannon'])
    expect(setProject(state, 0, 0, 'breech-loading-rifle')).toBe(state)
    const working = setProject(state, 0, 0, 'rifled-musket')
    expect(cabinetOf(working, 0).officials[0].project).toBe('rifled-musket')
    // Only an inventor takes a project.
    const others = seated(realm(), [general(0)])
    expect(setProject(others, 0, 0, 'rifled-musket')).toBe(others)
  })

  it('do their Ingenuity in work each turn, twice that in their own field, and a helper adds 60%', () => {
    const own = inventor(0, { ability: 2, project: 'rifled-musket' })
    const outsider = inventor(1, { ability: 3, specialty: Field.Artillery, project: 'rifled-musket' })
    expect(workRate(seated(realm(), [own]).cabinets[0], 'rifled-musket')).toBe(4)
    expect(workRate(seated(realm(), [outsider]).cabinets[0], 'rifled-musket')).toBe(3)
    // The one who does the most leads: 4, and 60% of the other's 3.
    const both = seated(realm(), [outsider, own]).cabinets[0]
    expect(workRate(both, 'rifled-musket')).toBeCloseTo(5.8)
    expect(turnsLeft(seated(realm(), [outsider, own]), 0, 'rifled-musket')).toBe(7)
    expect(turnsLeft(seated(realm(), []), 0, 'rifled-musket')).toBeNull()
  })

  it('finish a weapon that carries the lead inventor\'s name and quirk, and are then free', () => {
    const lead = inventor(0, { ability: 2, project: 'rifled-musket', trait: Quirk.Sturdy })
    const helper = inventor(1, { ability: 1, specialty: Field.Artillery, project: 'rifled-musket', trait: Quirk.Frugal })
    let state = seated(realm(), [lead, helper], { progress: { 'rifled-musket': 30 } })
    let turn = runCabinet(state, 0)
    expect(turn.events).toEqual([])
    expect(cabinetOf(turn.game, 0).progress['rifled-musket']).toBeCloseTo(34.6)
    state = turn.game
    turn = runCabinet(state, 0)
    expect(turn.events).toEqual([])
    turn = runCabinet(turn.game, 0)
    expect(turn.events).toEqual([{ kind: 'invented', key: 'rifled-musket', by: 'Person 0', quirk: Quirk.Sturdy }])
    const cabinet = cabinetOf(turn.game, 0)
    expect(cabinet.invented).toEqual([{ key: 'rifled-musket', by: 'Person 0', quirk: Quirk.Sturdy }])
    expect(cabinet.progress).toEqual({})
    expect(cabinet.officials.map((one) => one.project)).toEqual([null, null])
    // The next of the line is open now, and the rifled musket is no longer.
    expect(openInventions(turn.game, 0).map((one) => one.key)).toContain('breech-loading-rifle')
    expect(openInventions(turn.game, 0).map((one) => one.key)).not.toContain('rifled-musket')
    expect(cabinetNews(turn.events[0], 0).text).toBe(
      'Person 0 finished the rifled musket. Your cities can buy it now. It is Sturdy: Defense +10%. Person 0 needs a new project.',
    )
  })

  it('keep the work done on an invention they are taken off', () => {
    const state = seated(realm(), [inventor(0, { project: 'rifled-musket' })], { progress: { 'rifled-musket': 12 } })
    const off = setProject(state, 0, 0, null)
    expect(cabinetOf(runCabinet(off, 0).game, 0).progress['rifled-musket']).toBe(12)
  })
})

describe('new weapons', () => {
  /** The first nation has invented the rifled musket, and its city has plenty of them. */
  const invented = (quirk: number): GameState => ({
    ...seated(realm(unit(0, 0, HOME)), [], { invented: [{ key: 'rifled-musket', by: 'Person 0', quirk }] }),
    towns: [stocked(town(HOME, 5), 'rifled-musket', quirk)],
  })

  it('are sold only to the nation that invented them', () => {
    const state = invented(Quirk.None)
    expect(weaponsForSale(state, 0).map((one) => one.key)).toEqual(['musket', 'rifled-musket', 'sabre-and-lance', 'field-gun'])
    expect(weaponsForSale(state, 1).map((one) => one.key)).toEqual(['musket', 'sabre-and-lance', 'field-gun'])
    expect(unitBar(state, 0, HOME, Soldier.Infantry, RIFLED)).toBe('')
    expect(unitBar(realm(), 0, HOME, Soldier.Infantry, RIFLED)).toBe('not invented yet')
    expect(newestOf(state, 0, 'musket').key).toBe('rifled-musket')
    expect(newestOf(state, 1, 'musket').key).toBe('musket')
    expect(newestOf(state, 0, 'field-gun').key).toBe('field-gun')
  })

  it('carry the quirk of their design: more Attack, more Defense, or a lower price', () => {
    // Conscripts with a rifled musket: 32 for the soldiers and 50 for the weapon.
    expect(priceFor(invented(Quirk.None), 0, HOME, Soldier.Infantry, RIFLED, Training.Conscript)).toBe(82)
    expect(priceFor(invented(Quirk.Frugal), 0, HOME, Soldier.Infantry, RIFLED, Training.Conscript)).toBe(75)
    const plain = buyUnit(invented(Quirk.None), 0, HOME, Soldier.Infantry, RIFLED) as GameState
    const precise = buyUnit(invented(Quirk.Precise), 0, HOME, Soldier.Infantry, RIFLED) as GameState
    expect(precise.orders[0].quirk).toBe(Quirk.Precise)
    const made = (state: GameState): Unit => startSide(country(), state, 0).game.units[1]
    expect(numbersOf(made(precise)).attack).toBeCloseTo(numbersOf(made(plain)).attack * 1.1)
    expect(numbersOf(made(precise)).defense).toBe(numbersOf(made(plain)).defense)
    const sturdy = made(buyUnit(invented(Quirk.Sturdy), 0, HOME, Soldier.Infantry, RIFLED) as GameState)
    expect(numbersOf(sturdy).defense).toBeCloseTo(numbersOf(made(plain)).defense * 1.1)
  })

  it('can be given to a unit standing in a city of its nation, for the price of the weapon', () => {
    const veteran = { ...unit(0, 0, HOME), training: Training.Veteran, wins: 1, commander: 5 }
    const state = { ...invented(Quirk.Precise), units: [veteran, unit(1, 0, EAST)] }
    expect(rearmBar(state, 0, RIFLED)).toBe('')
    expect(rearmBar(state, 1, RIFLED)).toBe('only in a city of yours')
    expect(rearmBar(state, 0, MUSKET)).toBe('it has this weapon')
    expect(rearmBar(state, 0, weaponByKey('rifled-cannon').id)).toBe('not invented yet')
    expect(rearmBar({ ...state, treasury: [49, 0] }, 0, RIFLED)).toBe('not enough money')
    const armed = rearm(state, 0, RIFLED) as GameState
    expect(armed.treasury).toEqual([100, 150])
    expect(unitById(armed, 0)).toMatchObject({ weapon: RIFLED, quirk: Quirk.Precise, training: Training.Veteran, wins: 1, commander: 5 })
    expect(rearm(state, 1, RIFLED)).toBeNull()
    // Back to the musket: the quirk of the other design goes with it.
    expect(unitById(rearm(armed, 0, MUSKET) as GameState, 0)).toMatchObject({ weapon: MUSKET, quirk: Quirk.None })
  })
})

describe('generals', () => {
  it('gain 1 experience a turn and 5 for every fight their nation wins, and a level for every 60', () => {
    const ground = field()
    const state = seated(game(unit(0, 0, MIDDLE), unit(1, 1, EAST)), [general(0), inventor(1)])
    expect(cabinetOf(runCabinet(state, 0).game, 0).officials[0].experience).toBe(1)
    const won = fight(ground, state, 0, EAST, (battle) => battle.report.won)
    expect(cabinetOf(won.game, 0).officials.map((one) => one.experience)).toEqual([5, 0])
    const lost = fight(ground, state, 0, EAST, (battle) => !battle.report.won)
    expect(cabinetOf(lost.game, 0).officials[0].experience).toBe(0)
    expect(rankOf(general(0, { ability: 2 }))).toBe(2)
    expect(rankOf(general(0, { ability: 2, experience: EXPERIENCE_PER_LEVEL - 1 }))).toBe(2)
    expect(rankOf(general(0, { ability: 2, experience: EXPERIENCE_PER_LEVEL }))).toBe(3)
    expect(rankOf(general(0, { ability: 4, experience: 10 * EXPERIENCE_PER_LEVEL }))).toBe(5)
  })

  it('develop their tactic for the nation on reaching level 5, and it stays when they go', () => {
    const rising = general(0, { ability: 4, experience: EXPERIENCE_PER_LEVEL - 1, trait: Tactic.DeepTrenches })
    const turn = runCabinet(seated(realm(), [rising]), 0)
    expect(turn.events).toEqual([{ kind: 'tactic', tactic: Tactic.DeepTrenches, by: 'Person 0' }])
    expect(cabinetOf(turn.game, 0).tactics).toEqual([Tactic.DeepTrenches])
    // Once only.
    expect(runCabinet(turn.game, 0).events).toEqual([])
    expect(cabinetOf(dismiss(turn.game, 0, 0), 0).tactics).toEqual([Tactic.DeepTrenches])
    expect(cabinetNews(turn.events[0], 0).text).toBe(
      'General Person 0 developed Deep trenches: Your dug-in units defend at +100% instead of +50%.',
    )
  })
})

describe('the commander slot', () => {
  const ground = field()
  const attacker = general(0, { ability: 2 })
  const defender = general(1, { specialty: GeneralType.Defender, ability: 3 })
  const fresh = seated(game(unit(0, 0, MIDDLE), unit(1, 0, MIDDLE), unit(2, 1, EAST)), [attacker, defender])
  const bonuses = (state: GameState, from: number, to: number) => {
    const odds = oddsBetween(ground, unitById(state, from) as Unit, unitById(state, to) as Unit, state)
    return { attack: odds.attackBonuses, defense: odds.bonuses }
  }

  it('takes a general in person, a general\'s subordinate, or nobody', () => {
    const led = setCommander(fresh, 0, 0, true)
    expect(unitById(led, 0)).toMatchObject({ commander: 0, inPerson: true, commandSince: 0 })
    const under = setCommander(led, 1, 0, false)
    expect(unitById(under, 1)).toMatchObject({ commander: 0, inPerson: false })
    expect(unitById(setCommander(under, 0, -1, false), 0)).toMatchObject({ commander: -1, inPerson: false })
    // No such general, and Settlers take none.
    expect(setCommander(fresh, 0, 9, true)).toBe(fresh)
  })

  it('adds nothing until the nation\'s next turn', () => {
    const led = setCommander(fresh, 0, 0, true)
    expect(bonuses(led, 0, 2).attack).toEqual([])
    expect(commandLine(led, unitById(led, 0) as Unit)).toBe('Led by General Person 0: Attack +20%, from next turn')
    const later = { ...led, turn: 1 }
    expect(bonuses(later, 0, 2).attack).toEqual([{ label: 'General Person 0', percent: 20 }])
    expect(commandLine(later, unitById(later, 0) as Unit)).toBe('Led by General Person 0: Attack +20%')
  })

  it('gives the bonus of the general\'s type for each level, and half of it through a subordinate', () => {
    const state = { ...setCommander(setCommander(fresh, 0, 0, true), 1, 0, false), turn: 1 }
    expect(bonuses(state, 0, 2).attack).toEqual([{ label: 'General Person 0', percent: 20 }])
    expect(bonuses(state, 1, 2).attack).toEqual([{ label: "0's subordinate", percent: 10 }])
    expect(commandOf(state, unitById(state, 1) as Unit)).toMatchObject({ attackPercent: 10, defensePercent: 0 })
    // A Defender helps the unit that is attacked, and not the one that attacks.
    const guarded = { ...setCommander(fresh, 0, 1, true), turn: 1 }
    expect(bonuses(guarded, 0, 2).attack).toEqual([])
    expect(bonuses(guarded, 2, 0).defense).toEqual([{ label: 'General Person 1', percent: 30 }])
    const odds = oddsBetween(ground, unitById(guarded, 2) as Unit, unitById(guarded, 0) as Unit, guarded)
    expect(odds.defense).toBeCloseTo(odds.baseDefense * 1.3)
  })

  it('lets a general lead one unit in person: the unit they led before is left to a subordinate', () => {
    const first = setCommander(fresh, 0, 0, true)
    const moved = setCommander(first, 1, 0, true)
    expect(unitById(moved, 0)).toMatchObject({ commander: 0, inPerson: false })
    expect(unitById(moved, 1)).toMatchObject({ commander: 0, inPerson: true })
    expect(ledInPerson(moved, 0, 0)?.id).toBe(1)
  })

  it('counts a Besieger only against a city or fort, and a Raider only out of rough land', () => {
    const besieger = general(0, { specialty: GeneralType.Besieger, ability: 2 })
    const raider = general(1, { specialty: GeneralType.Raider, ability: 2 })
    const rough = field((map) => {
      map.terrain[MIDDLE] = Terrain.Forest
    })
    const walled = settle(field(), EAST)
    const led = (who: number): GameState => ({
      ...seated(game({ ...unit(0, 0, MIDDLE), commander: who, inPerson: true }, unit(2, 1, EAST)), [besieger, raider]),
      turn: 1,
    })
    const attack = (land: Ground, state: GameState) =>
      oddsBetween(land, unitById(state, 0) as Unit, unitById(state, 2) as Unit, state).attackBonuses
    expect(attack(ground, led(0))).toEqual([])
    expect(attack(walled, led(0))).toEqual([{ label: 'General Person 0', percent: 30 }])
    expect(attack(ground, led(1))).toEqual([])
    expect(attack(rough, led(1))).toEqual([{ label: 'General Person 1', percent: 30 }])
  })

  it('is filled when the unit is bought, and the general comes in person only if free to', () => {
    const state = seated(realm(), [attacker])
    const first = buyUnit(state, 0, HOME, Soldier.Infantry, MUSKET, 0, true) as GameState
    const second = buyUnit(first, 0, HOME, Soldier.Infantry, MUSKET, 0, true) as GameState
    expect(second.orders.map((order) => [order.commander, order.inPerson])).toEqual([
      [0, true],
      [0, false],
    ])
    const mustered = startSide(country(), { ...second, turn: 1 }, 0).game
    expect(mustered.units.map((one) => [one.commander, one.inPerson])).toEqual([
      [0, true],
      [0, false],
    ])
    // Bought last turn, its commander counts from the turn it musters.
    const enemy = unit(9, 1, EAST)
    const odds = oddsBetween(country(), mustered.units[0], enemy, { ...mustered, units: [...mustered.units, enemy] })
    expect(odds.attackBonuses).toEqual([{ label: 'General Person 0', percent: 20 }])
    // A general who has gone since leads nobody.
    const gone = startSide(country(), dismiss({ ...second, turn: 1 }, 0, 0), 0).game
    expect(gone.units.every((one) => one.commander === -1)).toBe(true)
  })

  it('offers the choices in words', () => {
    const led = setCommander(fresh, 0, 0, true)
    expect(commandChoices(led, 0, unitById(led, 1) as Unit).map((choice) => choice.label)).toEqual([
      'No commander',
      'General Person 0: Attack +20% (leaves the unit they lead now)',
      "0's subordinate: Attack +10%",
      'General Person 1: Defense +30%',
      "1's subordinate: Defense +15%",
    ])
    expect(commandChoices(led, 0, unitById(led, 0) as Unit)[1].label).toBe('General Person 0: Attack +20%')
  })
})

describe('a general in a lost fight', () => {
  const ground = field()
  const state = {
    ...seated(game({ ...unit(0, 0, MIDDLE), commander: 0, inPerson: true }, { ...unit(1, 0, at(0, 0)), commander: 0 }, unit(2, 1, EAST)), [general(0)]),
    turn: 1,
  }

  it('gets away half the time, and then leads no unit', () => {
    const battle = fight(ground, state, 0, EAST, (one) => !one.report.won && one.report.generals[0]?.escaped === true)
    expect(battle.report.generals).toEqual([{ official: expect.objectContaining({ id: 0 }), escaped: true }])
    expect(cabinetOf(battle.game, 0).officials.map((one) => one.id)).toEqual([0])
    expect(ledInPerson(battle.game, 0, 0)).toBeNull()
    expect(unitById(battle.game, 1)?.commander).toBe(0)
    expect(battleText(battle.report, 0, 'city').outcome).toBe(
      'Your Infantry with musket was destroyed. General Person 0 got away, and leads no unit now.',
    )
  })

  it('is lost the other half, and the units their subordinates led have no commander', () => {
    const battle = fight(ground, state, 0, EAST, (one) => !one.report.won && one.report.generals[0]?.escaped === false)
    expect(cabinetOf(battle.game, 0).officials).toEqual([])
    expect(unitById(battle.game, 1)?.commander).toBe(-1)
    expect(battleText(battle.report, 0, 'city').outcome).toBe(
      'Your Infantry with musket was destroyed. General Person 0 was lost with the unit.',
    )
    let escaped = 0
    for (let k = 0; k < 400; k++) {
      const one = attackHex(ground, { ...state, rng: seedFromString(`escape ${k}`) }, 0, EAST) as Battle
      if (!one.report.won && one.report.generals[0].escaped) escaped++
      if (one.report.won) expect(one.report.generals).toEqual([])
    }
    expect(escaped).toBeGreaterThan(40)
  })

  it('puts no general at risk who leads through a subordinate', () => {
    const battle = fight(ground, state, 2, MIDDLE, (one) => one.report.won)
    // The unit in the middle was led in person: its general is in the report. A subordinate's unit would not be.
    expect(battle.report.generals).toHaveLength(1)
    const under = { ...state, units: state.units.map((one) => ({ ...one, inPerson: false })) }
    expect(fight(ground, under, 2, MIDDLE, (one) => one.report.won).report.generals).toEqual([])
  })

  it('shows the attacker\'s bonuses in the report', () => {
    const battle = fight(ground, state, 0, EAST, (one) => one.report.won)
    expect(numbersOf(state.units[0]).attack).toBe(6)
    expect(battleText(battle.report, 0, 'city').attack).toBe('6.6 (6, General Person 0 +10%)')
  })
})

describe('tactics in a fight', () => {
  const withTactics = (state: GameState, nation: number, ...tactics: number[]): GameState => ({
    ...state,
    cabinets: state.cabinets.map((cabinet, owner) => (owner === nation ? { ...cabinet, tactics } : cabinet)),
  })
  const odds = (ground: Ground, state: GameState) => oddsBetween(ground, state.units[0], state.units[1], state)

  it('Woods cover: +50% in forest or jungle in place of +25%', () => {
    const woods = field((map) => {
      map.terrain[EAST] = Terrain.Forest
    })
    const state = game(unit(0, 0, MIDDLE), unit(1, 1, EAST))
    expect(odds(woods, state).bonuses).toEqual([{ label: 'Forest', percent: 25 }])
    expect(odds(woods, withTactics(state, 1, Tactic.WoodsCover)).bonuses).toEqual([{ label: 'Forest (woods cover)', percent: 50 }])
    // It is the defender's tactic, and it does nothing on open land.
    expect(odds(woods, withTactics(state, 0, Tactic.WoodsCover)).bonuses).toEqual([{ label: 'Forest', percent: 25 }])
    expect(odds(field(), withTactics(state, 1, Tactic.WoodsCover)).bonuses).toEqual([])
  })

  it('Deep trenches: +100% dug in, in place of +50%', () => {
    const state = game(unit(0, 0, MIDDLE), { ...unit(1, 1, EAST), dugIn: true })
    expect(odds(field(), state).bonuses).toEqual([{ label: 'Dug in', percent: 50 }])
    expect(odds(field(), withTactics(state, 1, Tactic.DeepTrenches)).bonuses).toEqual([{ label: 'Dug in (deep trenches)', percent: 100 }])
  })

  it('River crossing: the defender gets nothing for the river', () => {
    const river = field((map) => {
      map.rivers[MIDDLE] |= 1 << 0
      map.rivers[EAST] |= 1 << 3
    })
    const state = game(unit(0, 0, MIDDLE), unit(1, 1, EAST))
    expect(odds(river, state).bonuses).toHaveLength(1)
    expect(odds(river, withTactics(state, 0, Tactic.RiverCrossing)).bonuses).toEqual([])
    expect(odds(river, withTactics(state, 1, Tactic.RiverCrossing)).bonuses).toHaveLength(1)
  })

  it('Home guard: Militia defend at double in a city of their own', () => {
    const walled = settle(field(), EAST)
    const militia = unit(1, 1, EAST, Soldier.Militia)
    const state = { ...game(unit(0, 0, MIDDLE), militia), cities: [[], [EAST]], towns: [town(EAST)] }
    expect(odds(walled, state).bonuses).toEqual([])
    expect(odds(walled, withTactics(state, 1, Tactic.HomeGuard)).bonuses).toEqual([{ label: 'Home guard', percent: 100 }])
    // Not for other soldiers, and not outside a city of theirs.
    const infantry = { ...state, units: [state.units[0], unit(1, 1, EAST)] }
    expect(odds(walled, withTactics(infantry, 1, Tactic.HomeGuard)).bonuses).toEqual([])
    expect(odds(walled, withTactics({ ...state, cities: [[], []] }, 1, Tactic.HomeGuard)).bonuses).toEqual([])
  })

  it('Ambush: Raiders can be raised, and attack at double out of rough land', () => {
    const state = realm()
    expect(unitBar(state, 0, HOME, Soldier.Raiders, MUSKET)).toBe('needs the Ambush tactic')
    expect(unitBar(withTactics(state, 0, Tactic.Ambush), 0, HOME, Soldier.Raiders, MUSKET)).toBe('')
    const hills = field((map) => {
      map.terrain[MIDDLE] = Terrain.Hills
    })
    const raid = game(unit(0, 0, MIDDLE, Soldier.Raiders), unit(1, 1, EAST))
    expect(odds(hills, raid).attackBonuses).toEqual([{ label: 'Ambush', percent: 100 }])
    expect(odds(hills, raid).attack).toBe(odds(hills, raid).baseAttack * 2)
    expect(odds(field(), raid).attackBonuses).toEqual([])
  })
})

describe('advocates', () => {
  it('add 4% for each point of Skill: more tax, cheaper soldiers, less upkeep', () => {
    const plain = realm(unit(0, 0, HOME), unit(1, 0, HOME), unit(2, 0, at(0, 0)), unit(3, 0, at(0, 0)), unit(4, 0, at(0, 0)))
    const home = plain.towns[0]
    expect(taxOf(plain, home)).toBe(30)
    expect(taxOf(seated(plain, [advocate(0, Portfolio.Treasury, 5)]), home)).toBe(36)
    // 40 for the soldiers of a Regular unit of Infantry, 30 for the musket: 12% off the soldiers only.
    expect(priceFor(plain, 0, HOME, Soldier.Infantry, MUSKET, Training.Regular)).toBe(70)
    expect(priceFor(seated(plain, [advocate(0, Portfolio.Recruiting, 3)]), 0, HOME, Soldier.Infantry, MUSKET, Training.Regular)).toBe(65)
    expect(upkeepOf(plain, 0)).toBe(30)
    expect(upkeepOf(seated(plain, [advocate(0, Portfolio.Supply, 5)]), 0)).toBe(24)
    // Nobody else gains by it.
    expect(upkeepOf(seated(plain, [advocate(0, Portfolio.Supply, 5)]), 1)).toBe(0)
  })

  it('of Diplomacy make every rival reckon itself 4% weaker for each point of Skill', () => {
    const even = game(unit(0, 0, HOME), unit(1, 1, at(0, 0)))
    expect(strengthBeside(even, 1, 0)).toBe(100)
    const spoken = seated(even, [advocate(0, Portfolio.Diplomacy, 5)])
    expect(strengthBeside(spoken, 1, 0)).toBe(80)
    // The nation that has the advocate reckons as before.
    expect(strengthBeside(spoken, 0, 1)).toBe(100)
  })

  it('count a second advocate of the same portfolio at half', () => {
    const state = seated(realm(), [advocate(0, Portfolio.Treasury, 2), advocate(1, Portfolio.Treasury, 4), advocate(2, Portfolio.Supply, 1)])
    expect(advocateBonus(state, 0, Portfolio.Treasury)).toBe(20)
    expect(advocateBonus(state, 0, Portfolio.Supply)).toBe(4)
    expect(advocateBonus(state, 0, Portfolio.Recruiting)).toBe(0)
  })

  it('Morale: a city the nation takes settles three turns sooner for each point', () => {
    const taken = { ...town(HOME, 3), taken: 0 }
    const state = { ...realm(), towns: [taken], turn: 10 }
    expect(settlingTurns(state, 0)).toBe(20)
    expect(unrestOf(state, taken).parts[0]).toEqual({ label: 'Taken lately (10 more turns)', points: 2 })
    const calmed = seated(state, [advocate(0, Portfolio.Morale, 2)])
    expect(settlingTurns(calmed, 0)).toBe(14)
    expect(unrestOf(calmed, taken).parts[0]).toEqual({ label: 'Taken lately (4 more turns)', points: 2 })
    expect(unrestOf(seated(state, [advocate(0, Portfolio.Morale, 4)]), taken).parts).toEqual([])
  })
})

describe("the computer's cabinet", () => {
  it('puts an idle inventor on an invention of their own field', () => {
    const gunner = inventor(0, { specialty: Field.Artillery })
    const smith = inventor(1)
    const after = runCabinetAi(seated(realm(), [gunner, smith]), 0)
    expect(cabinetOf(after, 0).officials.map((one) => one.project)).toEqual(['rifled-cannon', 'rifled-musket'])
    // With their own field done, they take what nobody is on.
    const next = runCabinetAi(seated(realm(), [inventor(0), inventor(1)]), 0)
    expect(cabinetOf(next, 0).officials.map((one) => one.project)).toEqual(['rifled-musket', 'carbine-and-revolver'])
  })

  it('hires one candidate a turn, of the kind it has fewest of, while it can pay', () => {
    const state = {
      ...seated(realm(), [inventor(0), advocate(1, Portfolio.Treasury)], {
        candidates: [inventor(10, { ability: 4 }), general(11, { ability: 1 }), general(12, { ability: 2 })],
      }),
      towns: [town(HOME, 7)],
      treasury: [400, 0],
    }
    const after = runCabinetAi(state, 0)
    expect(cabinetOf(after, 0).officials.map((one) => one.id)).toEqual([0, 1, 12])
    expect(after.treasury[0]).toBe(350)
    // Salaries stay within a quarter of its tax: 42 a turn here, so 10 at most.
    const dear = seated(state, [inventor(0, { ability: 5 }), advocate(1, Portfolio.Treasury, 1)], { candidates: [general(12, { ability: 2 })] })
    expect(runCabinetAi(dear, 0).treasury[0]).toBe(400)
    // And it keeps 60 back for units: with 100 it takes the cheaper general, with 80 nobody.
    expect(runCabinetAi({ ...state, treasury: [100, 0] }, 0).treasury[0]).toBe(75)
    expect(runCabinetAi({ ...state, treasury: [80, 0] }, 0).treasury[0]).toBe(80)
  })

  it('gives every unit a subordinate of the general who adds the most', () => {
    const weak = general(0, { ability: 1 })
    const strong = general(1, { ability: 3, specialty: GeneralType.AllRounder })
    const state = seated(realm(unit(0, 0, HOME), unit(1, 0, HOME)), [weak, strong])
    expect(bestGeneral(state, 0)).toBe(1)
    expect(bestGeneral(realm(), 0)).toBe(-1)
    const after = runCabinetAi(state, 0)
    expect(after.units.map((one) => [one.commander, one.inPerson])).toEqual([
      [1, false],
      [1, false],
    ])
  })

  it('buys the newest weapon of each line, and re-arms the units at home', () => {
    const state = {
      ...seated(realm(unit(0, 0, HOME), unit(1, 0, at(0, 0))), [general(0)], { invented: [{ key: 'rifled-musket', by: 'X', quirk: Quirk.None }] }),
      towns: [stocked(town(HOME, 7), 'rifled-musket')],
      treasury: [400, 0],
    }
    const after = runEconomy(country(), state, 0)
    // The unit at home is re-armed; the one in the field keeps its musket.
    expect(unitById(after, 0)?.weapon).toBe(RIFLED)
    expect(unitById(after, 1)?.weapon).toBe(MUSKET)
    const infantry = after.orders.filter((order) => order.soldier === Soldier.Infantry)
    expect(infantry.length).toBeGreaterThan(0)
    expect(infantry.every((order) => order.weapon === RIFLED && order.commander === 0 && !order.inPerson)).toBe(true)
  })
})

describe('saving a cabinet', () => {
  it('comes back as it was', () => {
    const state = seated(realm({ ...unit(0, 0, HOME), commander: 1, inPerson: true, quirk: Quirk.Sturdy }), [inventor(0, { project: 'rifled-musket' }), general(1)], {
      candidates: [advocate(2, Portfolio.Supply, 3)],
      invented: [{ key: 'rifled-cannon', by: 'X', quirk: Quirk.Frugal }],
      progress: { 'rifled-musket': 12.4 },
      tactics: [Tactic.HomeGuard],
    })
    const back = loadGame(JSON.parse(JSON.stringify(saveGame(state, 'seed', 'small'))))
    expect(back).toEqual(state)
  })

  it('reads a save from before there was a cabinet: empty seats, and candidates on the next turn', () => {
    const old = realm(unit(0, 0, HOME))
    const written = JSON.parse(JSON.stringify(saveGame(old, 'seed', 'small')))
    written.version = 1
    delete written.game.cabinets
    delete written.game.nextOfficial
    for (const one of written.game.units) {
      delete one.quirk
      delete one.commander
      delete one.inPerson
      delete one.commandSince
    }
    written.game.orders = [{ nation: 0, hex: HOME, soldier: Soldier.Infantry, weapon: MUSKET, training: 0 }]
    const back = loadGame(written) as GameState
    expect(back.cabinets).toEqual([EMPTY_CABINET, EMPTY_CABINET])
    expect(back.units[0]).toMatchObject({ quirk: 0, commander: -1, inPerson: false })
    expect(back.orders[0]).toMatchObject({ quirk: 0, commander: -1, inPerson: false })
    const turn = startSide(country(), back, 0)
    expect(turn.events).toContainEqual({ kind: 'candidates' })
    expect(cabinetOf(turn.game, 0).candidates).toHaveLength(CANDIDATES)
    // A save from a version this game does not know is turned away.
    expect(loadGame({ ...written, version: 3 })).toBeNull()
  })
})
