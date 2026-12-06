import { describe, expect, it } from 'vitest'
import { CANDIDATE_TURNS, CANDIDATES, EXPERIENCE_PER_LEVEL, GeneralType, SEATS, Tactic } from '../src/data/cabinet.ts'
import { Soldier } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { weaponByKey } from '../src/data/weapons.ts'
import { bestGeneral, runCabinetAi } from '../src/engine/ai/economy.ts'
import {
  ageOf,
  cabinetOf,
  commandOf,
  dismiss,
  feeOf,
  freshCandidates,
  hire,
  hireBar,
  ledInPerson,
  rankOf,
  runCabinet,
  salariesOf,
  salaryOf,
  setCommander,
} from '../src/engine/cabinet/cabinet.ts'
import type { Cabinet, Official } from '../src/engine/cabinet/cabinet.ts'
import { orderBar } from '../src/engine/city/build.ts'
import { budgetOf, costsOf, incomeOf } from '../src/engine/city/city.ts'
import { startSide } from '../src/engine/city/turn.ts'
import { seedFromString } from '../src/engine/core/rng.ts'
import { groundAfter, groundOf, unitById } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { loadGame, saveGame } from '../src/engine/game/save.ts'
import { startGame, SKIRMISH_SETUP } from '../src/engine/game/start.ts'
import { emptyDevelopment } from '../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../src/engine/map/generator.ts'
import { attackHex, oddsBetween } from '../src/engine/units/battle.ts'
import type { Battle } from '../src/engine/units/battle.ts'
import { numbersOf } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { battleText } from '../src/ui/battleText.ts'
import { cabinetNews, commandChoices, commandLine } from '../src/ui/cabinetText.ts'
import { at, field, game, MIDDLE, NO_CABINET, settle, town, unit } from './field.ts'

const HOME = MIDDLE
const EAST = at(5, 4)
const MUSKET = weaponByKey('musket').id

/** A general, 40 years old as the game starts unless the test says otherwise. */
function general(id: number, more: Partial<Official> = {}): Official {
  return { id, name: `Person ${id}`, born: -40, ability: 1, specialty: GeneralType.Attacker, trait: Tactic.Ambush, experience: 0, ...more }
}

/** The game with these generals on the first nation's staff, and more of the staff if the test wants. */
function seated(state: GameState, officials: Official[], more: Partial<Cabinet> = {}): GameState {
  return { ...state, cabinets: [{ ...NO_CABINET, officials, ...more }, NO_CABINET] }
}

/** The field with a city in the middle, and a game in which the first nation holds it. */
function country(change?: Parameters<typeof field>[0]): Ground {
  return groundAfter(field(change), { kind: 'city', hex: HOME, name: 'Home' })
}
function realm(...units: Unit[]): GameState {
  return { ...game(...units), home: [HOME, -1], cities: [[HOME], []], towns: [town(HOME, 4)], treasury: [150, 150] }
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

describe('the staff a game starts with', () => {
  const map = generateMap(mapSettings('lost-garrison-63', 'small'))
  const start = startGame(groundOf(map, emptyDevelopment(map)), SKIRMISH_SETUP)

  it('has nobody in office, and four seats', () => {
    expect(SEATS).toBe(4)
    for (const nation of [0, 1]) expect(cabinetOf(start, nation).officials).toEqual([])
  })

  it('has three candidates waiting, of level 1 to 3, aged 30 to 50', () => {
    for (const nation of [0, 1]) {
      const { candidates, refreshAt } = cabinetOf(start, nation)
      expect(candidates).toHaveLength(CANDIDATES)
      for (const one of candidates) {
        expect(one.ability).toBeGreaterThanOrEqual(1)
        expect(one.ability).toBeLessThanOrEqual(3)
        expect(ageOf(one, 0)).toBeGreaterThanOrEqual(30)
        expect(ageOf(one, 0)).toBeLessThanOrEqual(50)
      }
      expect(refreshAt).toBe(CANDIDATE_TURNS)
    }
  })

  it('gives everyone a number of their own', () => {
    const everyone = [0, 1].flatMap((nation) => cabinetOf(start, nation).candidates)
    expect(new Set(everyone.map((one) => one.id)).size).toBe(everyone.length)
    expect(start.nextOfficial).toBe(everyone.length)
  })
})

describe('hiring and paying', () => {
  it('costs 20 for each level, and then 1 a turn for each', () => {
    const able = general(7, { ability: 3 })
    expect(feeOf(able)).toBe(60)
    expect(salaryOf(able)).toBe(3)
    const state = seated(realm(), [general(0)], { candidates: [able] })
    const hired = hire(state, 0, 7) as GameState
    expect(hired.treasury).toEqual([90, 150])
    expect(cabinetOf(hired, 0).officials.map((one) => one.id)).toEqual([0, 7])
    expect(cabinetOf(hired, 0).candidates).toEqual([])
    expect(salariesOf(hired, 0)).toBe(4)
    expect(costsOf(country(), hired, 0)).toBe(4)
    expect(budgetOf(country(), hired, 0).salaries).toBe(4)
    // The salaries go out with the upkeep at the start of the turn.
    const turn = startSide(country(), hired, 0)
    expect(turn.game.treasury[0]).toBe(90 + incomeOf(country(), hired, 0) - 4)
  })

  it('is refused without the money or a seat, and for someone who is not waiting', () => {
    const able = general(7, { ability: 4 })
    const state = seated(realm(), [], { candidates: [able] })
    expect(hireBar(state, 0, 7)).toBe('')
    expect(hireBar({ ...state, treasury: [79, 0] }, 0, 7)).toBe('not enough money')
    expect(hireBar(state, 0, 8)).toBe('no longer available')
    const full = seated(realm(), Array.from({ length: SEATS }, (_, id) => general(id)), { candidates: [able] })
    expect(hireBar(full, 0, 7)).toBe('no empty seat')
    expect(hire(full, 0, 7)).toBeNull()
  })

  it('loses the newest unit when the money runs out, and with no unit the general hired last', () => {
    const units = [0, 1, 2].map((id) => unit(id, 0, HOME))
    const poor = { ...seated(realm(...units), [general(0, { ability: 5 }), general(1, { ability: 5 })]), treasury: [0, 0] }
    const turn = startSide(country(), poor, 0)
    expect(turn.events.filter((event) => event.kind === 'deserted')).toHaveLength(1)
    expect(turn.game.units.map((one) => one.id)).toEqual([0, 1])
    expect(cabinetOf(turn.game, 0).officials).toHaveLength(2)
    const bare = { ...poor, units: [] }
    const next = startSide(country(), bare, 0)
    expect(next.events.find((event) => event.kind === 'resigned')).toMatchObject({ official: { id: 1 }, units: 0 })
    expect(cabinetOf(next.game, 0).officials.map((one) => one.id)).toEqual([0])
    expect(next.game.treasury[0]).toBe(0)
  })

  it("frees the seat when a general is dismissed, and leaves the general's units with no commander", () => {
    const led = { ...unit(0, 0, HOME), commander: 3, inPerson: true }
    const under = { ...unit(1, 0, HOME), commander: 3 }
    const state = seated(realm(led, under), [general(3), general(4)])
    const after = dismiss(state, 0, 3)
    expect(cabinetOf(after, 0).officials.map((one) => one.id)).toEqual([4])
    expect(after.units.map((one) => [one.commander, one.inPerson])).toEqual([
      [-1, false],
      [-1, false],
    ])
  })

  it('brings new candidates forward every three years, in place of those still waiting', () => {
    const state = seated(realm(), [], { candidates: [general(50)], refreshAt: 12 })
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
    const state = seated(realm(), [general(0, { born: -40 }), general(1, { born: -150 })])
    // The first is fifty-four in the fifteenth year; the old general would go, but it is not the turn of the year.
    expect(runCabinet({ ...state, turn: 57 }, 0).events).toEqual([])
    const turn = runCabinet({ ...state, turn: 56 }, 0)
    expect(turn.events).toEqual([{ kind: 'retired', official: expect.objectContaining({ id: 1 }), units: 0 }])
    expect(cabinetOf(turn.game, 0).officials.map((one) => one.id)).toEqual([0])
  })

  it('retires more of the old with every year of age', () => {
    const left = (age: number): number => {
      let gone = 0
      for (let k = 0; k < 400; k++) {
        const state = { ...seated(realm(), [general(0, { born: 10 - age })]), turn: 40, rng: seedFromString(`age ${k}`) }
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
    const old = general(1, { born: -150 })
    const state = { ...seated(realm({ ...unit(0, 0, HOME), commander: 1 }, { ...unit(1, 0, HOME), commander: 1, inPerson: true }), [old]), turn: 4 }
    const turn = runCabinet(state, 0)
    expect(turn.events).toEqual([{ kind: 'retired', official: expect.objectContaining({ id: 1 }), units: 2 }])
    expect(turn.game.units.every((one) => one.commander === -1 && !one.inPerson)).toBe(true)
    expect(cabinetNews(turn.events[0], 4).text).toBe('General Person 1 has retired at 151. 2 units are left with no commander.')
  })
})

describe('generals', () => {
  it('gain 1 experience a turn and 5 for every fight their nation wins, and a level for every 60', () => {
    const ground = field()
    const state = seated(game(unit(0, 0, MIDDLE), unit(1, 1, EAST)), [general(0)])
    expect(cabinetOf(runCabinet(state, 0).game, 0).officials[0].experience).toBe(1)
    const won = fight(ground, state, 0, EAST, (battle) => battle.report.won)
    expect(cabinetOf(won.game, 0).officials.map((one) => one.experience)).toEqual([5])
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
    const raiders = { kind: 'unit', soldier: Soldier.Raiders, weapon: MUSKET } as const
    expect(orderBar(state, 0, HOME, raiders)).toBe('needs the Ambush tactic')
    expect(orderBar(withTactics(state, 0, Tactic.Ambush), 0, HOME, raiders)).toBe('')
    const hills = field((map) => {
      map.terrain[MIDDLE] = Terrain.Hills
    })
    const raid = game(unit(0, 0, MIDDLE, Soldier.Raiders), unit(1, 1, EAST))
    expect(odds(hills, raid).attackBonuses).toEqual([{ label: 'Ambush', percent: 100 }])
    expect(odds(hills, raid).attack).toBe(odds(hills, raid).baseAttack * 2)
    expect(odds(field(), raid).attackBonuses).toEqual([])
  })
})

describe("the computer's staff", () => {
  const ground = country()
  /** A city by the sea, rich enough in Trade to pay a general. */
  const rich = (): Ground =>
    country((map) => {
      for (let d = 0; d < 6; d++) map.terrain[ground.neighbors[HOME * 6 + d]] = Terrain.Ocean
    })

  it('hires the ablest candidate it can pay, one a turn, and keeps money back', () => {
    const sea = [0, 1, 2, 3].map((d) => ground.neighbors[HOME * 6 + d])
    const state = {
      ...seated(realm(), [], { candidates: [general(10, { ability: 3 }), general(11, { ability: 1 }), general(12, { ability: 2 })] }),
      towns: [{ ...town(HOME, 4), auto: false, worked: sea }],
      treasury: [400, 0],
    }
    expect(budgetOf(rich(), state, 0).tax).toBe(5)
    // Four citizens on the sea pay 5 in tax a turn: a Trader's salaries may take a fifth of it, which pays a general of level 1.
    const after = runCabinetAi(rich(), state, 0)
    expect(cabinetOf(after, 0).officials.map((one) => one.id)).toEqual([11])
    expect(after.treasury[0]).toBe(380)
    // It keeps 40 back: with 59 in hand it hires nobody.
    expect(runCabinetAi(rich(), { ...state, treasury: [59, 0] }, 0).treasury[0]).toBe(59)
    // A city that pays too little hires nobody.
    expect(runCabinetAi(ground, state, 0).treasury[0]).toBe(400)
  })

  it('gives every unit a subordinate of the general who adds the most, who leads its hardest hitter in person', () => {
    const weak = general(0, { ability: 1 })
    const strong = general(1, { ability: 3, specialty: GeneralType.AllRounder })
    const state = seated(realm(unit(0, 0, HOME), unit(1, 0, HOME, Soldier.Gunners, 'cannon')), [weak, strong])
    expect(bestGeneral(state, 0)).toBe(1)
    expect(bestGeneral(realm(), 0)).toBe(-1)
    const after = runCabinetAi(ground, state, 0)
    expect(after.units.map((one) => [one.commander, one.inPerson])).toEqual([
      [1, false],
      [1, true],
    ])
  })
})

describe('saving a staff', () => {
  it('comes back as it was', () => {
    const state = seated(realm({ ...unit(0, 0, HOME), commander: 1, inPerson: true }), [general(1)], {
      candidates: [general(2, { ability: 3 })],
      tactics: [Tactic.HomeGuard],
    })
    const back = loadGame(JSON.parse(JSON.stringify(saveGame(state, 'seed', 'small'))))
    expect(back).toEqual(state)
  })

  it('turns away a save from an earlier game, and any version it does not know', () => {
    const written = JSON.parse(JSON.stringify(saveGame(realm(unit(0, 0, HOME)), 'seed', 'small')))
    expect(loadGame(written)).not.toBeNull()
    expect(loadGame({ ...written, version: 5 })).toBeNull()
    expect(loadGame({ ...written, version: 4 })).toBeNull()
    expect(loadGame({ ...written, version: 99 })).toBeNull()
  })
})
