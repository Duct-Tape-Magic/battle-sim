import { describe, expect, it } from 'vitest'
import { Building, buildingDef } from '../src/data/buildings.ts'
import { Improvement } from '../src/data/improvements.ts'
import {
  CITY_POWER,
  DIFFICULTIES,
  FIRST_DIFFICULTY,
  Grade,
  LEVEL_RIVALS,
  MOST_NATIONS,
  NATIONS,
  PEACE_TURNS,
  Personality,
  PERSONALITIES,
  TALK_TURNS,
  BROKEN_PEACE_TURNS,
} from '../src/data/nations.ts'
import { Government, GOVERNMENTS, REVOLUTION_TURNS } from '../src/data/governments.ts'
import { Soldier, START_DEFENDERS } from '../src/data/soldiers.ts'
import { drillOf } from '../src/engine/units/training.ts'
import { weaponByKey } from '../src/data/weapons.ts'
import { askPeace, eagerness, peaceBar, runDiplomacy, settleMeetings, stanceOf } from '../src/engine/ai/diplomacyAi.ts'
import { dealPlayers, DEFAULT_PLAYBOOK, gradeOf, oddRivals, personalityOf, playbookOf, PLAYER_PLAYBOOKS } from '../src/engine/ai/playbook.ts'
import { endPlayerTurn, playSide } from '../src/engine/ai/skirmishAi.ts'
import { orderCost, rearmPrice } from '../src/engine/city/build.ts'
import { outputOf } from '../src/engine/city/city.ts'
import { startRevolution } from '../src/engine/city/government.ts'
import { discoveryCost } from '../src/engine/science/science.ts'
import {
  answerTalk,
  declareWar,
  makePeace,
  meetingPlace,
  meetingsOf,
  peaceWait,
  powerOf,
  strengthBeside,
  tributeFrom,
  truceWait,
  warBar,
} from '../src/engine/diplomacy/diplomacy.ts'
import { atWar, groundAfter, groundOf, hasMet, inPlay, Relation, relationOf, unitById, winnerOf } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { mostNations, START_GAP, startGame, startSites, startSkirmish } from '../src/engine/game/start.ts'
import { gridDistance } from '../src/engine/hex/grid.ts'
import { cityBar, emptyDevelopment } from '../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../src/engine/map/generator.ts'
import { attackHex, canAttack } from '../src/engine/units/battle.ts'
import { moveUnit, reachOf } from '../src/engine/units/movement.ts'
import { numbersOf } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { wreckTarget } from '../src/engine/units/wreck.ts'
import { cleanSetup, DEFAULT_SETUP, setupFor } from '../src/ui/setup.ts'
import { Terrain } from '../src/data/terrain.ts'
import { at, field, game, MIDDLE, settle, SIZE, toward, town, unit } from './field.ts'

/** A game of this many nations on the small world, the first of them the player's, none having met. */
function nations(count: number, ...units: Unit[]): GameState {
  const two = game(...units)
  const each = <T,>(value: () => T): T[] => Array.from({ length: count }, value)
  return {
    ...two,
    nations: each(() => two.nations[1]).map((nation, id) => ({ ...nation, name: `N${id}` })),
    explored: each(() => two.explored[0]),
    home: each(() => -1),
    cities: each(() => []),
    treasury: each(() => 1000),
    rates: each(() => two.rates[0]),
    science: each(() => two.science[0]),
    drills: each(() => Soldier.Defender),
    relations: each(() => each(() => Relation.Unmet)),
    spoke: each(() => each(() => 0)),
  }
}

/** The same game with two nations standing a given way with one another. */
function related(state: GameState, a: number, b: number, relation: number): GameState {
  return {
    ...state,
    relations: state.relations.map((row, x) => row.map((old, y) => ((x === a && y === b) || (x === b && y === a) ? relation : old))),
  }
}

/** The same game with a nation of a given personality. */
function ruled(state: GameState, nation: number, personality: number): GameState {
  return { ...state, nations: state.nations.map((one, id) => (id === nation ? { ...one, personality } : one)) }
}

const WEST = at(1, 4)
const EAST = at(7, 4)
/** Two cities, the player's in the west and a rival's in the east; `free` adds a city nobody holds. */
function realm(free: boolean, ...units: Unit[]): { ground: Ground; state: GameState } {
  const ground = free ? settle(field(), WEST, EAST, at(4, 0)) : settle(field(), WEST, EAST)
  const state: GameState = {
    ...game(...units),
    home: [WEST, EAST],
    cities: [[WEST], [EAST]],
    towns: [town(WEST), town(EAST), ...(free ? [town(at(4, 0))] : [])],
  }
  return { ground, state }
}

/** This many Infantry of a nation on one row, with ids from `first`. */
function army(first: number, owner: number, count: number, row: number): Unit[] {
  return Array.from({ length: count }, (_, index) => unit(first + index, owner, at(index % SIZE, row)))
}

describe('war and peace', () => {
  it('are at war until they meet, and each nation is at peace with itself', () => {
    const state = nations(3)
    expect(atWar(state, 0, 1)).toBe(true)
    expect(hasMet(state, 0, 1)).toBe(false)
    expect(relationOf(state, 1, 1)).toBe(Relation.Peace)
    expect(hasMet(related(state, 0, 1, Relation.War), 1, 0)).toBe(true)
  })

  it('meet when a unit of one stands beside a unit or a city of the other', () => {
    const ground = settle(field(), EAST)
    const apart = nations(3, unit(0, 0, at(0, 0)), unit(1, 1, at(4, 0)), unit(2, 2, at(8, 8)))
    expect(meetingsOf(ground, apart)).toEqual([])
    const beside = nations(3, unit(0, 0, at(3, 0)), unit(1, 1, at(4, 0)), unit(2, 2, at(8, 8)))
    expect(meetingsOf(ground, beside)).toEqual([[0, 1]])
    // Nations that have met do not meet again.
    expect(meetingsOf(ground, related(beside, 0, 1, Relation.Peace))).toEqual([])
    const atCity: GameState = { ...nations(3, unit(0, 2, toward(ground, EAST, 3))), cities: [[], [EAST], []] }
    expect(meetingsOf(ground, atCity)).toEqual([[1, 2]])
  })

  it('have a place where they met: the other nation\'s unit beside one\'s own unit or city, or its city beside one\'s unit', () => {
    const ground = settle(field(), EAST)
    const apart = nations(3, unit(0, 0, at(0, 0)), unit(1, 1, at(4, 0)), unit(2, 2, at(8, 8)))
    expect(meetingPlace(ground, apart, 0, 1)).toBe(-1)
    const beside = nations(3, unit(0, 0, at(3, 0)), unit(1, 1, at(4, 0)), unit(2, 2, at(8, 8)))
    expect(meetingPlace(ground, beside, 0, 1)).toBe(at(4, 0))
    expect(meetingPlace(ground, beside, 1, 0)).toBe(at(3, 0))
    expect(meetingPlace(ground, beside, 0, 2)).toBe(-1)
    // A unit of nation 2 beside the city of nation 1, which has nobody in it: for nation 1 the place is that unit,
    // for nation 2 it is the city.
    const walker = toward(ground, EAST, 3)
    const atCity: GameState = { ...nations(3, unit(0, 2, walker)), cities: [[], [EAST], []] }
    expect(meetingPlace(ground, atCity, 1, 2)).toBe(walker)
    expect(meetingPlace(ground, atCity, 2, 1)).toBe(EAST)
  })

  it('forbid an attack at peace, and allow it again once war is declared', () => {
    const ground = field()
    const beside = toward(ground, MIDDLE, 0)
    const war = game(unit(0, 0, MIDDLE), unit(1, 1, beside))
    const peace = makePeace(war, 0, 1)
    expect(canAttack(ground, war, war.units[0], beside)).toBe(true)
    expect(canAttack(ground, peace, peace.units[0], beside)).toBe(false)
    expect(attackHex(ground, peace, 0, beside)).toBeNull()
    expect(warBar(war, 0, 1)).toBe('already at war')
    expect(declareWar(war, 0, 1)).toBeNull()
    expect(warBar(peace, 0, 1)).toBe('')
    const again = declareWar({ ...peace, turn: 9 }, 0, 1)!
    expect(relationOf(again, 1, 0)).toBe(Relation.War)
    expect(again.spoke[0][1]).toBe(9)
    expect(canAttack(ground, again, again.units[0], beside)).toBe(true)
    // Nations that have not met cannot declare what they already have.
    expect(warBar(nations(3, unit(0, 2, MIDDLE)), 0, 2)).toBe('you have not met')
    expect(warBar(nations(3), 0, 2)).toBe('it is no more')
  })

  it('close the cities of a nation at peace, and open them again in war', () => {
    const { ground, state } = realm(false, unit(0, 0, toward(settle(field(), WEST, EAST), EAST, 3)))
    const peace = makePeace(state, 0, 1)
    expect(reachOf(ground, peace, peace.units[0]).canStop[EAST]).toBe(0)
    expect(moveUnit(ground, peace, 0, EAST)).toBeNull()
    const taken = moveUnit(ground, state, 0, EAST)!
    expect(taken.captured).toEqual([EAST])
  })

  it('let a unit march past the units of a nation at peace, but not stop among them', () => {
    const ground = field()
    const guest = toward(ground, MIDDLE, 0)
    const beyond = toward(ground, guest, 0)
    const cavalry = unit(0, 0, MIDDLE, Soldier.Attacker, 'sabre-and-pistol')
    const war = game(cavalry, unit(1, 1, guest))
    const peace = makePeace(war, 0, 1)
    const blocked = reachOf(ground, war, cavalry)
    expect(blocked.left[guest]).toBe(-1)
    const open = reachOf(ground, peace, cavalry)
    expect(open.left[guest]).toBeGreaterThan(0)
    expect(open.canStop[guest]).toBe(0)
    expect(open.canStop[beyond]).toBe(1)
    expect(moveUnit(ground, peace, 0, guest)).toBeNull()
    expect(unitById(moveUnit(ground, peace, 0, beyond)!.game, 0)!.hex).toBe(beyond)
  })

  it('give the units of a nation at peace no zone of control', () => {
    const ground = field()
    // Two hexes beside the rival's unit that are beside one another.
    const first = toward(ground, MIDDLE, 3)
    const second = [0, 1, 2, 3, 4, 5]
      .map((direction) => toward(ground, first, direction))
      .find((hex) => hex !== MIDDLE && [0, 1, 2, 3, 4, 5].some((direction) => toward(ground, MIDDLE, direction) === hex))!
    const mine = { ...unit(0, 0, first, Soldier.Attacker, 'sabre-and-pistol') }
    const war = game(mine, unit(1, 1, MIDDLE))
    expect(reachOf(ground, war, mine).from[second]).not.toBe(first)
    expect(reachOf(ground, makePeace(war, 0, 1), mine).from[second]).toBe(first)
  })

  it('forbid wrecking the land of a nation at peace', () => {
    const farm = toward(field(), MIDDLE, 0)
    const ground = groundAfter(groundAfter(field(), { kind: 'city', hex: MIDDLE, name: 'Home' }), {
      kind: 'improve',
      hex: farm,
      improvement: Improvement.Farmland,
    })
    const state: GameState = { ...game(unit(0, 0, farm)), home: [-1, MIDDLE], cities: [[], [MIDDLE]], towns: [town(MIDDLE)] }
    expect(wreckTarget(ground, state.units[0], state)).not.toBeNull()
    expect(wreckTarget(ground, state.units[0], makePeace(state, 0, 1))).toBeNull()
  })
})

describe('a peace that is made', () => {
  /** The same game with a nation under a government. */
  const under = (state: GameState, nation: number, government: number): GameState => ({
    ...state,
    government: state.government.map((had, id) => (id === nation ? government : had)),
  })
  /** A peace the first two nations made on turn 10, as it stands some turns later. */
  const peaceAfter = (turns: number, first: number, second: number = Government.Chiefdom): GameState => ({
    ...makePeace(under(under({ ...game(unit(0, 0, at(0, 0)), unit(1, 1, at(8, 8))), turn: 10 }, 0, first), 1, second), 0, 1),
    turn: 10 + turns,
  })

  it('holds each government its own number of turns: 0, 3, 6 and 15', () => {
    expect(GOVERNMENTS.map((one) => one.peaceHold)).toEqual([0, 3, 6, 15])
    // A chiefdom can break it the turn it is made.
    expect(warBar(peaceAfter(0, Government.Chiefdom), 0, 1)).toBe('')
    expect(relationOf(declareWar(peaceAfter(0, Government.Chiefdom), 0, 1)!, 0, 1)).toBe(Relation.War)
    const holds: [number, number][] = [
      [Government.Kingdom, 3],
      [Government.Republic, 6],
      [Government.Democracy, 15],
    ]
    for (const [government, hold] of holds) {
      const name = GOVERNMENTS[government].name.toLowerCase()
      expect(warBar(peaceAfter(0, government), 0, 1)).toBe(`a ${name} keeps a peace ${hold} turns: ${hold} more`)
      expect(declareWar(peaceAfter(0, government), 0, 1)).toBeNull()
      expect(peaceWait(peaceAfter(hold - 1, government), 0, 1)).toBe(1)
      expect(declareWar(peaceAfter(hold - 1, government), 0, 1)).toBeNull()
      expect(warBar(peaceAfter(hold, government), 0, 1)).toBe('')
      expect(relationOf(declareWar(peaceAfter(hold, government), 0, 1)!, 0, 1)).toBe(Relation.War)
    }
  })

  it('is gone for both once either breaks it: the one still held fights back at once', () => {
    const ground = field()
    const beside = toward(ground, MIDDLE, 0)
    const peace = { ...peaceAfter(1, Government.Democracy, Government.Chiefdom), units: [unit(0, 0, MIDDLE), unit(1, 1, beside)] }
    // The democracy is held; the chiefdom is not.
    expect(peaceWait(peace, 0, 1)).toBe(14)
    expect(peaceWait(peace, 1, 0)).toBe(0)
    expect(canAttack(ground, peace, peace.units[0], beside)).toBe(false)
    const broken = declareWar(peace, 1, 0)!
    expect(relationOf(broken, 0, 1)).toBe(Relation.War)
    expect(canAttack(ground, broken, broken.units[0], beside)).toBe(true)
    expect(canAttack(ground, broken, broken.units[1], MIDDLE)).toBe(true)
    // A new peace is a new count.
    const again = makePeace({ ...broken, turn: 30 }, 0, 1)
    expect(peaceWait(again, 0, 1)).toBe(15)
  })

  it('once broken cannot be made again for five turns, whoever broke it and whoever asks', () => {
    const { ground, state } = realm(false, ...army(0, 0, 3, 0), ...army(10, 1, 3, 8))
    expect(BROKEN_PEACE_TURNS).toBe(5)
    for (const breaker of [0, 1]) {
      const broken = declareWar({ ...makePeace({ ...state, turn: 3 }, 0, 1), turn: 10 }, breaker, 1 - breaker)!
      expect(truceWait(broken, 0, 1)).toBe(5)
      expect(truceWait(broken, 1, 0)).toBe(5)
      const next = { ...broken, turn: 11 }
      expect(peaceBar(next, 1)).toBe('the peace was broken: 4 more turns of war')
      expect(askPeace(ground, next, 1)).toBeNull()
      expect(peaceBar({ ...broken, turn: 14 }, 1)).toBe('the peace was broken: 1 more turn of war')
      expect(peaceBar({ ...broken, turn: 15 }, 1)).toBe('')
      // A peace made then can be broken again, and counts anew.
      const again = declareWar({ ...makePeace({ ...broken, turn: 15 }, 0, 1), turn: 40 }, 0, 1)!
      expect(truceWait(again, 0, 1)).toBe(5)
    }
  })

  it('leaves two nations that met at war, or saved before the rule, free to make peace', () => {
    expect(truceWait({ ...game(unit(0, 0, at(0, 0)), unit(1, 1, at(8, 8))), turn: 1 }, 0, 1)).toBe(0)
    const broken = declareWar({ ...peaceAfter(0, Government.Chiefdom), turn: 12 }, 0, 1)!
    const { broken: _none, ...saved } = broken
    expect(truceWait(saved, 0, 1)).toBe(0)
  })

  it('counts again from a tribute paid to keep it', () => {
    const old = peaceAfter(40, Government.Kingdom)
    expect(warBar(old, 0, 1)).toBe('')
    const asked: GameState = { ...old, treasury: [300, 40], talks: [{ from: 1, kind: 'tribute', money: 100 }] }
    const paid = answerTalk(asked, 1, true)
    expect(paid.treasury).toEqual([200, 140])
    expect(peaceWait(paid, 0, 1)).toBe(3)
    expect(declareWar(paid, 0, 1)).toBeNull()
    // Talking of it without paying changes nothing, and neither does a no: that is war.
    expect(relationOf(answerTalk(asked, 1, false), 0, 1)).toBe(Relation.War)
  })

  it('holds a nation in a revolution as the chiefdom it is meanwhile, and nobody in a game saved before the rule', () => {
    const held = peaceAfter(0, Government.Democracy)
    expect(peaceWait(held, 0, 1)).toBe(15)
    const turning = startRevolution(under(held, 0, Government.Republic), 0, Government.Kingdom)!
    expect(turning.revolution[0]).toEqual({ to: Government.Kingdom, left: REVOLUTION_TURNS })
    expect(peaceWait(turning, 0, 1)).toBe(0)
    const { peaceFrom: _none, ...saved } = held
    expect(warBar(saved, 0, 1)).toBe('')
  })

  it('holds a rival too: it neither breaks the peace nor asks a price for it meanwhile', () => {
    const { ground, state } = realm(false, ...army(0, 0, 1, 0), ...army(10, 1, 6, 8))
    const strong = under(ruled(state, 1, Personality.Aggressor), 1, Government.Democracy)
    // A peace made on turn 190: its sixteen turns of talk are long past by turn 200, but a democracy is held to turn 205.
    const peace = { ...makePeace({ ...strong, turn: 190 }, 0, 1), spoke: strong.spoke }
    for (let turn = 190; turn < 205; turn++) {
      const now = { ...peace, turn }
      expect(runDiplomacy(ground, now, 1)).toBe(now)
    }
    let demand: GameState | null = null
    for (let turn = 205; turn < 400 && !demand; turn++) {
      const next = runDiplomacy(ground, { ...peace, turn }, 1)
      if (next.talks.length > 0) demand = next
    }
    expect(demand!.talks[0]).toMatchObject({ from: 1, kind: 'tribute' })
  })
})

describe('how strong a nation is', () => {
  it("is its units' Attack and Defense, and something for each city", () => {
    const { state } = realm(false, ...army(0, 0, 2, 0), ...army(10, 1, 4, 8))
    const each = numbersOf(state.units[0])
    expect(powerOf(state, 0)).toBe(CITY_POWER + 2 * (each.attack + each.defense))
    expect(powerOf(state, 1)).toBe(CITY_POWER + 4 * (each.attack + each.defense))
    expect(strengthBeside(state, 0, 0)).toBe(100)
    expect(strengthBeside(state, 1, 0)).toBeGreaterThan(150)
    expect(strengthBeside(state, 0, 1)).toBeLessThan(70)
  })

  it('sets the tribute at a quarter of the money of the one who pays, and never under 50', () => {
    const state = game()
    expect(tributeFrom({ ...state, treasury: [1000, 0] }, 0)).toBe(250)
    expect(tributeFrom({ ...state, treasury: [1011, 0] }, 0)).toBe(260)
    expect(tributeFrom({ ...state, treasury: [60, 0] }, 0)).toBe(50)
  })
})

describe('where a nation the computer plays stands', () => {
  it('is for peace with an equal, and with a nation it cannot march to', () => {
    const { ground, state } = realm(false, ...army(0, 0, 3, 0), ...army(10, 1, 3, 8))
    expect(stanceOf(ground, state, 1, 0)).toEqual({ kind: 'peace', money: 0 })
    // However strong, it has no quarrel across water.
    const sea = field((map) => {
      for (let row = 0; row < SIZE; row++) map.terrain[at(4, row)] = 0
    })
    const island = settle(sea, WEST, EAST)
    const strong = { ...state, units: [...army(0, 0, 1, 0), ...army(10, 1, 3, 8), ...army(20, 1, 3, 7)] }
    expect(stanceOf(island, strong, 1, 0).kind).toBe('peace')
    expect(stanceOf(ground, strong, 1, 0).kind).toBe('war')
  })

  it('asks a price when it is the stronger, and wants war when it is sure and has nothing better to do', () => {
    const units = [...army(0, 0, 1, 0), ...army(10, 1, 6, 8)]
    const shut = realm(false, ...units)
    const open = realm(true, ...units)
    const rich = { ...open.state, treasury: [1000, 0] }
    expect(stanceOf(shut.ground, shut.state, 1, 0).kind).toBe('war')
    // With a free city still to be had, a Trader takes money instead; an Aggressor does not wait.
    expect(stanceOf(open.ground, rich, 1, 0)).toEqual({ kind: 'tribute', money: 250 })
    expect(stanceOf(open.ground, ruled(rich, 1, Personality.Aggressor), 1, 0).kind).toBe('war')
    // It fights one war at a time.
    const third = { ...nations(3, ...units), home: [WEST, EAST, -1], cities: [[WEST], [EAST], [at(4, 0)]], towns: open.state.towns }
    const busy = related(related(third, 1, 0, Relation.Peace), 1, 2, Relation.War)
    expect(stanceOf(open.ground, busy, 1, 0).kind).toBe('tribute')
  })

  it('is surer of war the stronger it is, and each personality asks for more or less', () => {
    const even = realm(false, ...army(0, 0, 3, 0), ...army(10, 1, 3, 8)).state
    expect(eagerness(ruled(even, 1, Personality.Aggressor), 1, 0)).toBe(1)
    expect(eagerness(ruled(even, 1, Personality.Trader), 1, 0)).toBeCloseTo(0.4)
    expect(eagerness(ruled(even, 1, Personality.Fortress), 1, 0)).toBe(0)
    expect(PERSONALITIES.map((one) => one.garrison)).toEqual([1, 2, 1, 1])
  })
})

describe('a meeting', () => {
  it('with the player brings word from the rival, and they are at war until it is answered', () => {
    const { ground, state } = realm(false, unit(0, 0, MIDDLE), unit(1, 1, toward(field(), MIDDLE, 0)))
    const unmet = related(state, 0, 1, Relation.Unmet)
    const met = settleMeetings(ground, unmet)
    expect(relationOf(met, 0, 1)).toBe(Relation.War)
    expect(met.talks).toEqual([{ from: 1, kind: 'peace', money: 0 }])
    // Met already: nothing more is said.
    expect(settleMeetings(ground, met)).toBe(met)
  })

  it('between two nations the computer plays is settled at once', () => {
    const ground = settle(field(), WEST, EAST)
    const base = { ...nations(3), home: [-1, WEST, EAST], cities: [[], [WEST], [EAST]], towns: [town(WEST), town(EAST)] }
    const side = toward(ground, MIDDLE, 0)
    const even: GameState = { ...base, units: [unit(0, 1, MIDDLE), unit(1, 2, side)] }
    expect(relationOf(settleMeetings(ground, even), 1, 2)).toBe(Relation.Peace)
    const uneven: GameState = { ...base, units: [unit(0, 1, MIDDLE), unit(1, 2, side), ...army(10, 2, 6, 8)] }
    const fought = settleMeetings(ground, uneven)
    expect(relationOf(fought, 1, 2)).toBe(Relation.War)
    expect(fought.talks).toEqual([])
  })
})

describe('answering a rival', () => {
  const talking = (kind: 'peace' | 'tribute' | 'war', money = 0): GameState => ({
    ...game(),
    turn: 5,
    treasury: [300, 40],
    talks: [{ from: 1, kind, money }],
  })

  it('makes peace on a yes and war on a no', () => {
    const yes = answerTalk(talking('peace'), 1, true)
    expect(relationOf(yes, 0, 1)).toBe(Relation.Peace)
    expect(yes.talks).toEqual([])
    expect(yes.spoke[1][0]).toBe(5)
    const no = answerTalk(talking('peace'), 1, false)
    expect(relationOf(no, 0, 1)).toBe(Relation.War)
    expect(no.talks).toEqual([])
  })

  it('pays a tribute, if the player has it', () => {
    const paid = answerTalk(talking('tribute', 250), 1, true)
    expect(paid.treasury).toEqual([50, 290])
    expect(relationOf(paid, 0, 1)).toBe(Relation.Peace)
    const short = talking('tribute', 400)
    expect(answerTalk(short, 1, true)).toBe(short)
    const refused = answerTalk(makePeace(short, 0, 1), 1, false)
    expect(refused.treasury).toEqual([300, 40])
    expect(relationOf(refused, 0, 1)).toBe(Relation.War)
  })

  it('puts away word of war whatever the answer, and ignores an answer to nothing', () => {
    expect(answerTalk(talking('war'), 1, true).talks).toEqual([])
    expect(relationOf(answerTalk(talking('war'), 1, true), 0, 1)).toBe(Relation.War)
    const quiet = game()
    expect(answerTalk(quiet, 1, true)).toBe(quiet)
  })
})

describe('the player asking for peace', () => {
  it('gets an answer at once, and cannot ask again the same turn', () => {
    const { ground, state } = realm(false, ...army(0, 0, 3, 0), ...army(10, 1, 3, 8))
    const now = { ...state, turn: 3 }
    expect(peaceBar(now, 1)).toBe('')
    const asked = askPeace(ground, now, 1)!
    expect(asked.talks).toEqual([{ from: 1, kind: 'peace', money: 0 }])
    expect(peaceBar(asked, 1)).toBe('it waits for your answer')
    const refused = answerTalk(asked, 1, false)
    expect(peaceBar(refused, 1)).toBe('you have talked this turn')
    expect(askPeace(ground, refused, 1)).toBeNull()
    expect(peaceBar({ ...refused, turn: 4 }, 1)).toBe('')
    expect(peaceBar(makePeace(now, 0, 1), 1)).toBe('already at peace')
  })
})

describe("a rival's turn", () => {
  it('asks the player for peace once a war has run eight turns, if it does not want the war', () => {
    const { ground, state } = realm(false, ...army(0, 0, 3, 0), ...army(10, 1, 3, 8))
    const early = { ...state, turn: TALK_TURNS - 1 }
    expect(runDiplomacy(ground, early, 1)).toBe(early)
    const asked = runDiplomacy(ground, { ...state, turn: TALK_TURNS }, 1)
    expect(asked.talks).toEqual([{ from: 1, kind: 'peace', money: 0 }])
    // It waits for the answer, and says nothing more meanwhile.
    expect(runDiplomacy(ground, { ...asked, turn: 40 }, 1).talks).toHaveLength(1)
    // The player makes no moves of this kind for it.
    expect(runDiplomacy(ground, { ...state, turn: TALK_TURNS }, 0).talks).toEqual([])
  })

  it('keeps a peace sixteen turns, and then a strong Aggressor demands money or war', () => {
    const { ground, state } = realm(false, ...army(0, 0, 1, 0), ...army(10, 1, 6, 8))
    const peace = makePeace(ruled(state, 1, Personality.Aggressor), 0, 1)
    for (let turn = 0; turn < PEACE_TURNS; turn++) {
      const now = { ...peace, turn }
      expect(runDiplomacy(ground, now, 1)).toBe(now)
    }
    let demand: GameState | null = null
    for (let turn = PEACE_TURNS; turn < 200 && !demand; turn++) {
      const next = runDiplomacy(ground, { ...peace, turn }, 1)
      if (next.talks.length > 0) demand = next
    }
    expect(demand!.talks[0]).toMatchObject({ from: 1, kind: 'tribute' })
    expect(relationOf(demand!, 0, 1)).toBe(Relation.Peace)
    // A weak one never does.
    const weak = makePeace(realm(false, ...army(0, 0, 6, 0), ...army(10, 1, 1, 8)).state, 0, 1)
    for (let turn = PEACE_TURNS; turn < 200; turn++) {
      const now = { ...weak, turn }
      expect(runDiplomacy(ground, now, 1)).toBe(now)
    }
  })

  it('leaves the player alone while they are at peace', () => {
    const { ground, state } = realm(false, unit(0, 0, at(6, 4)), ...army(10, 1, 4, 8))
    const peace = makePeace(state, 0, 1)
    const turn = playSide(ground, peace, 1)
    expect(turn.steps.some((step) => step.kind === 'fight')).toBe(false)
    expect(turn.game.cities[0]).toEqual([WEST])
    expect(unitById(turn.game, 0)).toBeTruthy()
  })
})

describe('what a personality keeps in its cities', () => {
  /**
   * The rival holds a second city with one Infantry in it and a free city to march on. The second city stands in a
   * forest, which gives it the 2 Production that pays for the two units a Fortress-builder keeps in it (1 each a turn).
   */
  const held = (personality: number, inCity: number): { ground: Ground; state: GameState } => {
    const forest = field((map) => {
      map.terrain[at(7, 0)] = Terrain.Forest
    })
    const ground = settle(forest, WEST, EAST, at(7, 0), at(1, 0))
    const units = Array.from({ length: inCity }, (_, id) => unit(id, 1, at(7, 0)))
    const state: GameState = {
      ...ruled(game(...units, unit(50, 0, at(0, 8))), 1, personality),
      home: [-1, EAST],
      cities: [[], [EAST, at(7, 0)]],
      towns: [town(WEST), town(EAST), town(at(7, 0)), town(at(1, 0))],
    }
    return { ground, state }
  }
  const stayed = (personality: number, inCity: number): number => {
    const { ground, state } = held(personality, inCity)
    const turn = playSide(ground, state, 1)
    // Two of its units go home as the capital's guard; the rest hunt or hold the city.
    return turn.game.units.filter((one) => one.owner === 1 && one.hex === at(7, 0)).length
  }

  it('is one unit for all but a Fortress-builder, which keeps two', () => {
    // Five units: two are the guard of the capital, three are hunters.
    expect(stayed(Personality.Aggressor, 5)).toBe(1)
    expect(stayed(Personality.Trader, 5)).toBe(1)
    expect(stayed(Personality.Technologist, 5)).toBe(1)
    expect(stayed(Personality.Fortress, 5)).toBe(2)
  })
})

describe('the difficulty level', () => {
  it('is five levels made of three players, the easy one the 1.0 playbook', () => {
    expect(DIFFICULTIES).toHaveLength(5)
    expect(LEVEL_RIVALS).toHaveLength(5)
    expect(PLAYER_PLAYBOOKS).toHaveLength(3)
    expect(PLAYER_PLAYBOOKS[Grade.Easy]).toBe(DEFAULT_PLAYBOOK)
    expect(new Set(PLAYER_PLAYBOOKS.map((book) => JSON.stringify(book))).size).toBe(3)
    // With three rivals: all easy; two easy and a medium; all medium; two medium and a hard; all hard.
    const rivals = (level: number): number[] => dealPlayers(level, 4, 0, 'a world').slice(1).sort()
    expect(DIFFICULTIES.map((_, level) => rivals(level))).toEqual([
      [Grade.Easy, Grade.Easy, Grade.Easy],
      [Grade.Easy, Grade.Easy, Grade.Medium],
      [Grade.Medium, Grade.Medium, Grade.Medium],
      [Grade.Medium, Grade.Medium, Grade.Hard],
      [Grade.Hard, Grade.Hard, Grade.Hard],
    ])
  })

  it('keeps the mix with more rivals or fewer: one in three is the odd one, and one of two', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(oddRivals)).toEqual([0, 1, 1, 1, 2, 2, 2])
    for (let nations = 2; nations <= 8; nations++) {
      for (const player of [0, nations - 1, -1]) {
        const dealt = dealPlayers(3, nations, player, 'a world')
        expect(dealt).toHaveLength(nations)
        const rivals = dealt.filter((_, nation) => nation !== player)
        expect(rivals.filter((grade) => grade === Grade.Hard)).toHaveLength(oddRivals(rivals.length))
        expect(rivals.filter((grade) => grade === Grade.Medium)).toHaveLength(rivals.length - oddRivals(rivals.length))
      }
    }
    // Which rival is the odd one goes by the world: the same world, the same deal; another world, in time another.
    expect(dealPlayers(1, 4, 0, 'a world')).toEqual(dealPlayers(1, 4, 0, 'a world'))
    const places = new Set(Array.from({ length: 40 }, (_, k) => dealPlayers(1, 4, 0, `world ${k}`).indexOf(Grade.Medium)))
    expect([...places].sort()).toEqual([1, 2, 3])
  })

  it('chooses the playbook each rival plays by, unless the game gives a nation its own', () => {
    const { state } = realm(false)
    DIFFICULTIES.forEach((_, id) => {
      const grades = dealPlayers(id, 2, 0, 'a world')
      const hard = { ...state, difficulty: id, grades }
      expect(gradeOf(hard, 1)).toBe(LEVEL_RIVALS[id].most)
      expect(playbookOf(hard, 1)).toBe(PLAYER_PLAYBOOKS[LEVEL_RIVALS[id].most])
      expect(playbookOf({ ...hard, playbooks: [null, DEFAULT_PLAYBOOK] }, 1)).toBe(DEFAULT_PLAYBOOK)
      // A ruler keeps its own nature at every level: only the numbers it plays by change.
      expect(personalityOf(hard, 1).name).toBe(personalityOf(state, 1).name)
      expect(personalityOf(hard, 1).warAt).toBe(PLAYER_PLAYBOOKS[LEVEL_RIVALS[id].most].minds[state.nations[1].personality].warAt)
    })
  })

  it('deals a game saved before the levels were mixes its players in the order of the nations', () => {
    const { state } = realm(false)
    const four = { ...state, nations: [...state.nations, ...state.nations], player: 1 }
    // No deal was written down: the first rival is the odd one.
    expect([0, 2, 3].map((nation) => gradeOf({ ...four, difficulty: 3 }, nation))).toEqual([Grade.Hard, Grade.Medium, Grade.Medium])
    expect([0, 2, 3].map((nation) => gradeOf({ ...four, difficulty: 1 }, nation))).toEqual([Grade.Medium, Grade.Easy, Grade.Easy])
    expect([0, 2, 3].map((nation) => gradeOf({ ...four, difficulty: 4 }, nation))).toEqual([Grade.Hard, Grade.Hard, Grade.Hard])
    expect(playbookOf({ ...four, difficulty: 0 }, 0)).toBe(DEFAULT_PLAYBOOK)
    // A deal written down is kept to.
    expect(gradeOf({ ...four, difficulty: 3, grades: [1, 1, 2, 1] }, 2)).toBe(Grade.Hard)
  })

  it("changes nothing of anyone's income or prices", () => {
    const { ground, state } = realm(false)
    const [mine, theirs] = state.towns
    const even = outputOf(ground, state, mine)
    const barracks = { kind: 'building', building: Building.Barracks } as const
    const cost = buildingDef(Building.Barracks).cost
    const musket = weaponByKey('musket')
    DIFFICULTIES.forEach((_, id) => {
      const hard = { ...state, difficulty: id }
      expect(outputOf(ground, hard, mine)).toMatchObject({ production: even.production, trade: even.trade })
      expect(outputOf(ground, hard, theirs)).toEqual(outputOf(ground, state, theirs))
      expect(orderCost(hard, 0, barracks)).toBe(cost)
      expect(orderCost(hard, 1, barracks)).toBe(cost)
      expect(rearmPrice(hard, 1, musket.id)).toBe(rearmPrice(state, 0, musket.id))
      expect(discoveryCost(hard, 1)).toBe(discoveryCost(state, 0))
    })
  })
})

describe('a new game', () => {
  const map = generateMap(mapSettings('lost-garrison-63', 'small'))
  const ground = groundOf(map, emptyDevelopment(map))
  const roster = (count: number) =>
    NATIONS.slice(0, count).map((nation) => ({
      name: nation.name,
      color: nation.color,
      leader: nation.leader,
      personality: nation.personality,
    }))

  it('has eight invented nations to draw on, two of each personality', () => {
    expect(NATIONS).toHaveLength(8)
    expect(MOST_NATIONS).toBe(8)
    expect(new Set(NATIONS.map((nation) => nation.name)).size).toBe(8)
    expect(new Set(NATIONS.map((nation) => nation.color)).size).toBe(8)
    for (const personality of PERSONALITIES) {
      expect(NATIONS.filter((nation) => nation.personality === personality.id)).toHaveLength(2)
    }
  })

  it('gives each nation its Settlers and a Defender with clubs on empty land, well apart, none of them having met', () => {
    const most = mostNations(ground)
    expect(most).toBeGreaterThanOrEqual(2)
    const count = Math.min(4, most)
    const state = startGame(ground, { nations: roster(count), player: 0, difficulty: 3 })
    expect(state.nations).toHaveLength(count)
    // Nothing is built, and nobody has a city or a home yet.
    expect(ground.development.cities).toEqual([])
    expect(state.towns).toEqual([])
    expect(state.cities).toEqual(state.nations.map(() => []))
    expect(state.home).toEqual(state.nations.map(() => -1))
    // Every nation's Settlers first, with the numbers they always had, and then every nation's Defender.
    expect(START_DEFENDERS).toBe(1)
    const club = weaponByKey('club').id
    expect(state.units.map((one) => [one.owner, one.soldier, one.weapon])).toEqual([
      ...state.nations.map((_, nation) => [nation, Soldier.Settlers, null]),
      ...state.nations.map((_, nation) => [nation, Soldier.Defender, club]),
    ])
    expect(state.units.map((one) => one.id)).toEqual(state.units.map((_, at) => at))
    expect(state.nextId).toBe(state.units.length)
    // No city built them: they have no home and cost nothing to keep.
    expect(state.units.every((one) => one.home < 0)).toBe(true)
    const sites = startSites(ground, count)
    expect(state.units.map((one) => one.hex)).toEqual([...sites, ...sites])
    for (const site of sites) {
      // Each stands where a city can be founded at once.
      expect(cityBar(map, ground.development, site)).toBe('')
      for (const other of sites) if (other !== site) expect(gridDistance(map, site, other)).toBeGreaterThanOrEqual(START_GAP)
    }
    // Every nation trains Defenders until it says otherwise.
    for (let nation = 0; nation < count; nation++) expect(drillOf(state, nation)).toBe(Soldier.Defender)
    expect(state.difficulty).toBe(3)
    // The level deals the rivals their players: on the fourth, one hard and the rest medium.
    expect(state.grades).toEqual(dealPlayers(3, count, 0, ground.map.seed))
    expect(state.talks).toEqual([])
    for (let a = 0; a < count; a++) {
      expect(inPlay(state, a)).toBe(true)
      for (let b = 0; b < count; b++) if (a !== b) expect(hasMet(state, a, b)).toBe(false)
    }
    // The player finds the land as they go; the computer knows it.
    expect(state.explored[0].includes(0)).toBe(true)
    expect(state.explored[1].includes(0)).toBe(false)
    // The same world gives the same start, and a skirmish starts at war.
    expect(startGame(ground, { nations: roster(count), player: 0, difficulty: 3 })).toEqual(state)
    expect(relationOf(startSkirmish(ground), 0, 1)).toBe(Relation.War)
    // Nobody has won on the first turn, though no city stands.
    expect(winnerOf(state)).toBeNull()
  })

  it('leaves out the nations the world has no room for', () => {
    const state = startGame(ground, { nations: roster(8), player: 0, difficulty: FIRST_DIFFICULTY })
    expect(state.nations.length).toBeLessThanOrEqual(mostNations(ground))
    expect(state.nations.length).toBe(Math.max(2, startSites(ground, 8).length))
  })

  it('is set up from what the player chose: the same world brings the same rivals', () => {
    expect(cleanSetup(null)).toEqual(DEFAULT_SETUP)
    expect(cleanSetup({ nation: 99, rivals: 0, difficulty: 7, ownName: '  A very long name for a nation indeed  ' })).toEqual({
      ...DEFAULT_SETUP,
      ownName: 'A very long name for a n',
    })
    const most = mostNations(ground)
    const chosen = setupFor({ ...DEFAULT_SETUP, nation: 1, rivals: 7, difficulty: 4 }, ground)
    expect(chosen.player).toBe(0)
    expect(chosen.difficulty).toBe(4)
    expect(chosen.nations).toHaveLength(Math.min(8, most))
    expect(chosen.nations[0]).toMatchObject({ name: NATIONS[1].name, leader: NATIONS[1].leader })
    expect(new Set(chosen.nations.map((nation) => nation.name)).size).toBe(chosen.nations.length)
    expect(setupFor({ ...DEFAULT_SETUP, nation: 1, rivals: 7, difficulty: 4 }, ground)).toEqual(chosen)
    expect(setupFor({ ...DEFAULT_SETUP, rivals: 1 }, ground).nations).toHaveLength(2)
    // A nation of the player's own takes a roster nation's color, and that nation stays out.
    const own = setupFor({ ...DEFAULT_SETUP, nation: -1, ownName: 'Clarkia', ownColor: 2, rivals: 7 }, ground)
    expect(own.nations[0]).toMatchObject({ name: 'Clarkia', color: NATIONS[2].color, leader: '' })
    expect(own.nations.slice(1).some((nation) => nation.color === NATIONS[2].color)).toBe(false)
    expect(setupFor({ ...DEFAULT_SETUP, nation: -1 }, ground).nations[0].name).toBe('Your nation')
  })

  it('plays through turns with every nation the world holds, the same way every time', () => {
    const play = (): GameState => {
      let state = startGame(ground, setupFor({ ...DEFAULT_SETUP, rivals: 7 }, ground))
      let land = ground
      for (let turn = 0; turn < 12 && winnerOf(state) === null; turn++) {
        // The player says yes to whatever is asked that it can pay.
        for (const talk of state.talks) state = answerTalk(state, talk.from, true)
        const end = endPlayerTurn(land, state)
        state = end.game
        land = end.ground
      }
      return state
    }
    const state = play()
    expect(state.turn).toBe(12)
    const held = state.cities.flat()
    expect(new Set(held).size).toBe(held.length)
    // Every rival has founded its capital, and it is its home. The player, who gave no order, has not.
    for (let nation = 1; nation < state.nations.length; nation++) {
      expect(state.cities[nation].length).toBeGreaterThanOrEqual(1)
      expect(state.home[nation]).toBe(state.cities[nation][0])
    }
    expect(state.cities[0]).toEqual([])
    expect(winnerOf(state)).toBeNull()
    expect(play()).toEqual(state)
  })
})
