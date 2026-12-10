import { describe, expect, it } from 'vitest'
import { Government } from '../src/data/governments.ts'
import {
  aimScore,
  alarmsOf,
  beginAssault,
  chooseObjective,
  defendersKnown,
  defenseKnown,
  HEXES_PER_DEFENDER,
  look,
  objectiveOf,
  pictureOf,
  raiseAlarms,
  shortfallAt,
  threatNear,
} from '../src/engine/ai/picture.ts'
import { DEFAULT_PLAYBOOK } from '../src/engine/ai/playbook.ts'
import type { Playbook } from '../src/engine/ai/playbook.ts'
import { GATHER_DISTANCE, playSide, READY_DISTANCE } from '../src/engine/ai/skirmishAi.ts'
import type { TurnStep } from '../src/engine/ai/skirmishAi.ts'
import { restSide } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { Soldier } from '../src/data/soldiers.ts'
import { gridDistance } from '../src/engine/hex/grid.ts'
import { numbersOf } from '../src/engine/units/unit.ts'
import { Terrain } from '../src/data/terrain.ts'
import { at, field, game, settle, settlers, town, unit } from './field.ts'

/** The same game on a later turn, with a unit moved. */
const later = (state: GameState, turn: number, id: number, hex: number): GameState => ({
  ...state,
  turn,
  units: state.units.map((one) => (one.id === id ? { ...one, hex } : one)),
})

describe("a rival's picture of the others", () => {
  const ground = field()
  const scout = unit(0, 1, at(2, 4))
  const seen = unit(1, 0, at(3, 4))
  const far = unit(2, 0, at(8, 8))

  it('holds the units it sees, and none that it does not', () => {
    const state = look(ground, game(scout, seen, far), 1, 5)
    expect(pictureOf(state, 1).units).toEqual([
      { id: 1, owner: 0, hex: at(3, 4), attack: numbersOf(seen).attack, defense: numbersOf(seen).defense, turn: 0 },
    ])
    // The other nation keeps none, and a nation that has never looked has an empty one.
    expect(pictureOf(state, 0).units).toEqual([])
    expect(pictureOf(game(scout, seen), 1)).toEqual({ units: [], cities: [] })
  })

  it('remembers a unit where it last stood once it has lost sight of the place, and then forgets it', () => {
    const first = look(ground, game(scout, seen), 1, 5)
    // The scout goes off, and so does the unit it saw: the scout does not know that.
    const away = later(later(first, 3, 0, at(0, 0)), 3, 1, at(8, 0))
    const still = look(ground, away, 1, 5)
    expect(pictureOf(still, 1).units).toEqual(pictureOf(first, 1).units)
    expect(threatNear(ground, still, 1, at(2, 4), 2)).toBe(numbersOf(seen).attack)
    expect(threatNear(ground, still, 1, at(7, 4), 2)).toBe(0)
    // Six turns on it has forgotten.
    expect(pictureOf(look(ground, { ...still, turn: 6 }, 1, 5), 1).units).toEqual([])
    expect(pictureOf(look(ground, { ...still, turn: 5 }, 1, 5), 1).units).toHaveLength(1)
  })

  it('knows a unit has gone when it looks at the place again, and where it is when it sees it elsewhere', () => {
    const first = look(ground, game(scout, seen), 1, 5)
    // The scout stays, and sees the hex empty.
    expect(pictureOf(look(ground, later(first, 1, 1, at(8, 0)), 1, 5), 1).units).toEqual([])
    // The scout follows it and sees it again: one unit in the picture, not two.
    const followed = look(ground, later(later(first, 2, 0, at(6, 0)), 2, 1, at(7, 0)), 1, 5)
    expect(pictureOf(followed, 1).units.map((one) => [one.id, one.hex, one.turn])).toEqual([[1, at(7, 0), 2]])
  })

  it('counts as a threat only the units of a nation it is at war with, and only those that fight', () => {
    const state = look(ground, game(scout, seen, settlers(3, 0, at(2, 3))), 1, 5)
    expect(pictureOf(state, 1).units).toHaveLength(2)
    expect(threatNear(ground, state, 1, at(2, 4), 2)).toBe(numbersOf(seen).attack)
    const peace = { ...state, relations: [[2, 2], [2, 2]] }
    expect(threatNear(ground, peace, 1, at(2, 4), 2)).toBe(0)
  })

  it('knows how a city was held when it last looked in, and does not know of one it has not seen', () => {
    const land = settle(ground, at(6, 4))
    const held: GameState = {
      ...game(unit(0, 1, at(5, 4)), unit(1, 0, at(6, 4)), unit(2, 0, at(6, 4)), settlers(3, 0, at(6, 4))),
      cities: [[at(6, 4)], []],
      towns: [town(at(6, 4))],
    }
    expect(defendersKnown(held, 1, at(6, 4))).toBeNull()
    const looked = look(land, held, 1, 5)
    expect(defendersKnown(looked, 1, at(6, 4))).toBe(2)
    expect(defenseKnown(held, 1, at(6, 4))).toBeNull()
    expect(defenseKnown(looked, 1, at(6, 4))).toBe(2 * numbersOf(unit(1, 0, at(6, 4))).defense)
    // It walks away and one defender leaves: it still believes in two, until it forgets the city altogether.
    const gone = { ...later(later(looked, 4, 0, at(0, 0)), 4, 2, at(8, 8)) }
    expect(defendersKnown(look(land, gone, 1, 5), 1, at(6, 4))).toBe(2)
    expect(defendersKnown(look(land, { ...gone, turn: 9 }, 1, 5), 1, at(6, 4))).toBeNull()
  })
})

describe("a rival's objective", () => {
  // Its own city is too far from the near one to see into it (a city sees 4 hexes: decision 188).
  const HOME = at(0, 4)
  const NEAR = at(5, 4)
  const FAR = at(8, 4)
  const ground = settle(field(), HOME, NEAR, FAR)
  const realm = (...units: Parameters<typeof game>): GameState => ({
    ...game(...units),
    home: [NEAR, HOME],
    cities: [[NEAR, FAR], [HOME]],
    towns: [town(HOME), town(NEAR), town(FAR)],
  })
  const enemy = (other: number): boolean => other === 0
  const choose = (state: GameState, turns = 10) => chooseObjective(ground, state, 1, turns, enemy, () => true)
  /** The picture of a rival that has looked into the near city and found four units there. */
  const knowing = (state: GameState): GameState => ({
    ...state,
    pictures: [
      { units: [], cities: [] },
      {
        units: [10, 11, 12, 13].map((id) => ({ id, owner: 0, hex: NEAR, attack: 6, defense: 6, turn: 0 })),
        cities: [{ hex: NEAR, turn: 0 }],
      },
    ],
  })

  it('is put off by defenders it knows of more than by distance', () => {
    expect(aimScore(3, 4, 0)).toBeGreaterThan(aimScore(6, null, 0))
    expect(aimScore(3, null, 0)).toBeLessThan(aimScore(6, null, 0))
    expect(aimScore(3, 1, 0) - aimScore(3, 0, 0)).toBe(HEXES_PER_DEFENDER)
    // A larger city draws it a little.
    expect(aimScore(5, 1, 8)).toBeLessThan(aimScore(5, 1, 0))
  })

  it('is the nearest city when it knows nothing of either, and the weaker held when it does', () => {
    expect(choose(realm()).hex).toBe(NEAR)
    expect(choose(knowing(realm())).hex).toBe(FAR)
    // A city it cannot march to is none.
    expect(chooseObjective(ground, realm(), 1, 10, enemy, (_, to) => to !== NEAR).hex).toBe(FAR)
    // With nobody to fight there is none.
    expect(chooseObjective(ground, realm(), 1, 10, () => false, () => true)).toMatchObject({ hex: -1 })
    // A free city is no objective: the nearest unit walks into it without one.
    const free = { ...realm(), cities: [[FAR], [HOME]] }
    expect(choose(free).hex).toBe(FAR)
    expect(choose({ ...free, cities: [[], [HOME]] }).hex).toBe(-1)
  })

  it('is kept for its turns whatever it learns, then chosen again; and chosen again at once when the city is taken', () => {
    const first = choose(realm())
    expect(objectiveOf(first.game, 1)).toEqual({ hex: NEAR, since: 0 })
    expect(objectiveOf(first.game, 0)).toBeNull()
    const learned = knowing({ ...first.game, turn: 9 })
    expect(choose(learned).hex).toBe(NEAR)
    const again = choose({ ...learned, turn: 10 })
    expect(objectiveOf(again.game, 1)).toEqual({ hex: FAR, since: 10 })
    // The city falls to it: it turns to the next.
    const taken = { ...first.game, turn: 2, cities: [[FAR], [HOME, NEAR]] }
    expect(objectiveOf(choose(taken).game, 1)).toEqual({ hex: FAR, since: 2 })
  })

  it('is where its soldiers march, in place of the city nearest each of them', () => {
    const book = { ...DEFAULT_PLAYBOOK, memoryTurns: 5, objectiveTurns: 10 }
    // Two guards and one more unit hold its first city; the fourth is free to hunt.
    const army = [unit(0, 1, HOME), unit(1, 1, HOME), unit(2, 1, HOME), unit(3, 1, at(1, 5))]
    const state = knowing(realm(...army))
    const aimed = playSide(ground, { ...state, playbooks: [null, book] }, 1)
    expect(objectiveOf(aimed.game, 1)).toEqual({ hex: FAR, since: 0 })
    const hunter = aimed.game.units.find((one) => one.id === 3)
    expect(hunter && gridDistance(ground.map, hunter.hex, FAR)).toBeLessThan(gridDistance(ground.map, at(1, 5), FAR))

    // A rival whose units each choose for themselves sends that one the same way, and keeps no objective.
    const own = playSide(ground, { ...state, playbooks: [null, { ...DEFAULT_PLAYBOOK, memoryTurns: 5, unitAim: true }] }, 1)
    expect(own.game.objectives).toBeUndefined()
    const chooser = own.game.units.find((one) => one.id === 3)
    expect(chooser && gridDistance(ground.map, chooser.hex, FAR)).toBeLessThan(gridDistance(ground.map, at(1, 5), FAR))

    // A rival with no such playbook keeps no picture and no objective, and plays as before.
    const plain = playSide(ground, realm(...army), 1)
    const other = plain.game.units.find((one) => one.id === 3)
    expect(other && gridDistance(ground.map, other.hex, NEAR)).toBeLessThan(gridDistance(ground.map, at(1, 5), NEAR))
    expect(plain.game.pictures).toBeUndefined()
    expect(plain.game.objectives).toBeUndefined()
  })
})

describe('a rival that masses', () => {
  const HOME = at(1, 4)
  const CITY = at(7, 4)
  const ground = settle(field(), HOME, CITY)
  const far = (hex: number): number => gridDistance(ground.map, hex, CITY)
  /** Its first city held by three units, three more free to hunt, and the enemy's city held by two Defenders. */
  const HUNTERS = [3, 4, 5]
  const scene = (): GameState => ({
    ...game(
      // All six carry muskets at their own Attack of 5: Defenders add nothing to it.
      unit(0, 1, HOME, Soldier.Defender),
      unit(1, 1, HOME, Soldier.Defender),
      unit(2, 1, HOME, Soldier.Defender),
      unit(3, 1, at(3, 3), Soldier.Defender),
      unit(4, 1, at(3, 4), Soldier.Defender),
      unit(5, 1, at(3, 5), Soldier.Defender),
      { ...unit(10, 0, CITY, Soldier.Defender), dugIn: true },
      { ...unit(11, 0, CITY, Soldier.Defender), dugIn: true },
    ),
    home: [CITY, HOME],
    cities: [[CITY], [HOME]],
    // Its first city is big enough for its tax to pay for the army.
    towns: [town(HOME, 8), town(CITY)],
    // With less money than it keeps back it buys nobody, so the army stays what it is.
    treasury: [0, 39],
    // A kingdom: its one city keeps three of the six for nothing.
    government: [Government.Chiefdom, Government.Kingdom],
  })
  const guardsDefense = numbersOf(unit(10, 0, CITY, Soldier.Defender)).defense
  /** It has looked into the city and seen the two Defenders. */
  const knowing = (state: GameState): GameState => ({
    ...state,
    pictures: [
      { units: [], cities: [] },
      {
        units: [10, 11].map((id) => ({ id, owner: 0, hex: CITY, attack: 6, defense: guardsDefense, turn: 0 })),
        cities: [{ hex: CITY, turn: 0 }],
      },
    ],
  })
  /** Play its side for some turns, the other side standing still. */
  const play = (state: GameState, book: Playbook, turns: number): { game: GameState; steps: TurnStep[] } => {
    let now: GameState = { ...state, playbooks: [null, book] }
    const steps: TurnStep[] = []
    for (let turn = state.turn; turn < state.turn + turns; turn++) {
      const side = playSide(ground, { ...now, turn }, 1)
      steps.push(...side.steps)
      now = restSide(side.game, 1)
    }
    return { game: now, steps }
  }
  const massing: Playbook = { ...DEFAULT_PLAYBOOK, memoryTurns: 20, objectiveTurns: 10, massRatio: 300, massWait: 20 }
  const hunters = (state: GameState) => state.units.filter((one) => HUNTERS.includes(one.id))

  it('gathers short of the city, spread over the land, and does not attack until it is strong enough', () => {
    // Three units with muskets are not three times the Defense of the two in the city.
    const after = play(knowing(scene()), massing, 6)
    expect(objectiveOf(after.game, 1)).toEqual({ hex: CITY, since: 0 })
    expect(after.steps.some((step) => step.kind === 'fight')).toBe(false)
    const waiting = hunters(after.game)
    expect(waiting).toHaveLength(3)
    for (const one of waiting) {
      expect(far(one.hex)).toBeGreaterThanOrEqual(GATHER_DISTANCE)
      expect(far(one.hex)).toBeLessThanOrEqual(READY_DISTANCE)
    }
    expect(new Set(waiting.map((one) => one.hex)).size).toBe(3)
    // The rival that does not mass has gone straight at the city.
    const plain = play(knowing(scene()), { ...massing, massRatio: 0 }, 6)
    expect(plain.steps.some((step) => step.kind === 'fight') || hunters(plain.game).some((one) => far(one.hex) < GATHER_DISTANCE)).toBe(true)
  })

  it('begins the assault when the Attack it has gathered is enough, and then attacks the city', () => {
    // A third and a little more of the Defense it knows of is enough for this one, once its three units are near
    // (3 × 5 against 2 × 19.5); and the assault makes them bold.
    const book = { ...massing, massRatio: 35, assaultBold: 75 }
    const first = play(knowing(scene()), book, 1)
    expect(objectiveOf(first.game, 1)).toEqual({ hex: CITY, since: 0 })
    const after = play(knowing(scene()), book, 8)
    expect(objectiveOf(after.game, 1)?.assault).toBe(true)
    const fights = after.steps.filter((step) => step.kind === 'fight')
    expect(fights.length).toBeGreaterThan(0)
    expect(fights.every((step) => step.kind === 'fight' && step.report.hex === CITY)).toBe(true)
  })

  it('attacks after waiting its turns even if it never grew strong enough', () => {
    const book = { ...massing, massWait: 4 }
    expect(objectiveOf(play(knowing(scene()), book, 4).game, 1)).toEqual({ hex: CITY, since: 0 })
    expect(objectiveOf(play(knowing(scene()), book, 5).game, 1)).toEqual({ hex: CITY, since: 4, assault: true })
  })

  it('gives its objective out as under assault from the turn it begins', () => {
    const chosen = chooseObjective(ground, { ...scene(), turn: 3 }, 1, 10, (other) => other === 0, () => true).game
    expect(objectiveOf(beginAssault({ ...chosen, turn: 7 }, 1), 1)).toEqual({ hex: CITY, since: 7, assault: true })
    expect(beginAssault(scene(), 1).objectives).toBeUndefined()
  })
})

describe('a rival that reacts', () => {
  const WEST = at(1, 4)
  const EAST = at(7, 4)
  const THEIRS = at(4, 0)
  /**
   * Each of its two cities works one forest, out of the way two hexes north of it: with its own hex that is 3
   * Production, which pays for the three units it may hold (1 each a turn).
   */
  const ground = ((): Ground => {
    const forests = [at(1, 2), at(7, 2)]
    const plain = settle(
      field((map) => {
        for (const hex of forests) map.terrain[hex] = Terrain.Forest
      }),
      WEST,
      EAST,
      THEIRS,
    )
    const workedBy = plain.development.workedBy.slice()
    workedBy[forests[0]] = plain.development.cityAt[WEST]
    workedBy[forests[1]] = plain.development.cityAt[EAST]
    return { ...plain, development: { ...plain.development, workedBy } }
  })()
  const RESERVE = [4, 5]
  const DECOYS = [20, 21, 22]
  // The enemy by the city are Attackers with crossbows, at 11 and half again; the city's own carry muskets at a Defense of 13.
  // So three of them call for both of the reserve, and one for nobody.
  const attack = numbersOf(unit(0, 0, 0, Soldier.Attacker, 'crossbow')).attack
  const defense = numbersOf(unit(0, 0, 0)).defense
  /**
   * Its two cities, the first held by three units and the second by one, and
   * two more between them free to hunt. Three enemy units stand beside the
   * second city, one to its west and two to its east.
   */
  const scene = (decoys = 3): GameState => ({
    ...game(
      unit(0, 1, WEST),
      unit(1, 1, WEST),
      unit(2, 1, WEST),
      unit(3, 1, EAST),
      unit(4, 1, at(4, 4)),
      unit(5, 1, at(4, 5)),
      { ...unit(10, 0, THEIRS, Soldier.Defender), dugIn: true },
      ...[at(6, 4), at(8, 4), at(8, 4)].slice(0, decoys).map((hex, k) => unit(DECOYS[k], 0, hex, Soldier.Attacker, 'crossbow')),
    ),
    home: [THEIRS, WEST],
    cities: [[THEIRS], [WEST, EAST]],
    towns: [town(WEST), town(EAST), town(THEIRS)],
    treasury: [0, 39],
  })
  const reacting: Playbook = { ...DEFAULT_PLAYBOOK, memoryTurns: 6, reactRatio: 100, alarmTurns: 5 }
  /** Play its side for some turns, attacking nobody. On turn 1 the enemy by the second city marches off out of sight. */
  const play = (state: GameState, book: Playbook, turns: number, feint = true): GameState => {
    let now: GameState = { ...state, playbooks: [null, book] }
    for (let turn = 0; turn < turns; turn++) {
      if (feint && turn === 1) now = { ...now, units: now.units.map((one) => (DECOYS.includes(one.id) ? { ...one, hex: at(8, 0) } : one)) }
      now = restSide(playSide(ground, { ...now, turn }, 1, () => 0).game, 1)
    }
    return now
  }
  const inEast = (state: GameState): number[] => state.units.filter((one) => one.owner === 1 && one.hex === EAST).map((one) => one.id)
  const far = (state: GameState, id: number): number => gridDistance(ground.map, state.units.find((one) => one.id === id)?.hex ?? -1, EAST)

  it('takes alarm at enemy strength near a city of its own, and is short there of what would answer it', () => {
    const seen = raiseAlarms(ground, look(ground, scene(), 1, 6), 1, 5)
    expect(alarmsOf(seen, 1)).toEqual([{ city: EAST, threat: 3 * attack, until: 5 }])
    expect(shortfallAt(seen, 1, alarmsOf(seen, 1)[0], 100)).toBe(3 * attack - defense)
    expect(shortfallAt(seen, 1, alarmsOf(seen, 1)[0], 50)).toBe(1.5 * attack - defense)
    // No enemy near, no alarm; and none for the nation that keeps no picture.
    expect(raiseAlarms(ground, look(ground, scene(0), 1, 6), 1, 5).alarms).toBeUndefined()
    expect(alarmsOf(seen, 0)).toEqual([])
  })

  it('keeps an alarm standing for its turns after the threat has gone, at the most it ever was, and then drops it', () => {
    const first = raiseAlarms(ground, look(ground, scene(), 1, 6), 1, 5)
    // Two of the three march off, and it sees them go.
    const fewer = { ...first, turn: 2, units: first.units.filter((one) => !DECOYS.slice(1).includes(one.id)) }
    expect(alarmsOf(raiseAlarms(ground, look(ground, fewer, 1, 6), 1, 5), 1)).toEqual([{ city: EAST, threat: 3 * attack, until: 7 }])
    // All gone: it stands until its turn is up.
    const gone = { ...first, turn: 2, units: first.units.filter((one) => !DECOYS.includes(one.id)) }
    const empty = look(ground, gone, 1, 6)
    expect(alarmsOf(raiseAlarms(ground, empty, 1, 5), 1)).toEqual([{ city: EAST, threat: 3 * attack, until: 5 }])
    expect(alarmsOf(raiseAlarms(ground, { ...empty, turn: 5 }, 1, 5), 1)).toHaveLength(1)
    expect(alarmsOf(raiseAlarms(ground, { ...empty, turn: 6 }, 1, 5), 1)).toEqual([])
    // A city it has lost has no alarm.
    expect(alarmsOf(raiseAlarms(ground, { ...empty, cities: [[THEIRS, EAST], [WEST]] }, 1, 5), 1)).toEqual([])
  })

  it('sends its reserve to the threatened city and has the city build a defender, where a rival that does not react marches on', () => {
    const after = play(scene(), reacting, 1, false)
    for (const id of RESERVE) expect(far(after, id)).toBeLessThan(far(scene(), id))
    expect(after.towns.find((one) => one.hex === EAST)?.build).toMatchObject({ kind: 'unit', soldier: Soldier.Defender })
    // The two guards of its first city stay where they are.
    expect(after.units.filter((one) => one.owner === 1 && one.hex === WEST).length).toBeGreaterThanOrEqual(2)
    // A rival with no such playbook leaves the city to its one defender.
    const plain = play(scene(), DEFAULT_PLAYBOOK, 4, false)
    expect(inEast(plain)).toEqual([3])
    expect(plain.alarms).toBeUndefined()
  })

  it('answers a threat in proportion: one enemy unit beside a city its guard can match calls nobody', () => {
    // The reserve comes up to the enemy as any hunter would, but nobody is called into the city.
    // It answers a threat with half as much Defense: the one unit in the city is enough against one beside it.
    const after = play(scene(1), { ...reacting, reactRatio: 50 }, 3, false)
    expect(alarmsOf(after, 1)).toHaveLength(1)
    expect(shortfallAt(after, 1, alarmsOf(after, 1)[0], 50)).toBeLessThanOrEqual(0)
    expect(inEast(after)).toEqual([3])
  })

  it('can be drawn off by a feint: the reserve stays in the city for the turns of the alarm after the enemy has gone', () => {
    // The enemy shows itself on turn 0 and is gone on turn 1. On turn 4 the reserve is in the city all the same.
    const drawn = play(scene(), reacting, 5)
    expect(inEast(drawn).sort()).toEqual([3, 4, 5])
    expect(alarmsOf(drawn, 1)).toEqual([{ city: EAST, threat: 3 * attack, until: 5 }])
    // When the alarm is over the reserve goes back to hunting, and the city keeps its own guard.
    const over = play(scene(), reacting, 9)
    expect(alarmsOf(over, 1)).toEqual([])
    expect(inEast(over)).toHaveLength(1)
  })
})
