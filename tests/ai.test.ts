import { describe, expect, it } from 'vitest'
import { RIVAL_CITY_GAP } from '../src/data/cities.ts'
import { gridDistance } from '../src/engine/hex/grid.ts'
import { cityBar } from '../src/engine/map/development.ts'
import { FIRST_YEAR } from '../src/data/cities.ts'
import { Personality, personalityDef } from '../src/data/nations.ts'
import { Soldier } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { DEFAULT_PLAYBOOK, playbookOf, RANGERS_EVERY } from '../src/engine/ai/playbook.ts'
import type { Playbook } from '../src/engine/ai/playbook.ts'
import { attackWill, endPlayerTurn, FAIR_CHANCE, guardsOf, HOME_GUARDS, playSide, valueOf, worthOf } from '../src/engine/ai/skirmishAi.ts'
import { oddsAgainst } from '../src/engine/units/battle.ts'
import { seedFromString } from '../src/engine/core/rng.ts'
import { Building, buildingDef } from '../src/data/buildings.ts'
import { discoveryDef } from '../src/data/discoveries.ts'
import { weaponByKey } from '../src/data/weapons.ts'
import { buyPrice, rearmPrice } from '../src/engine/city/build.ts'
import { budgetOf, outputOf } from '../src/engine/city/city.ts'
import { learn, openDiscoveries, scienceOf, startScience } from '../src/engine/science/science.ts'
import { Improvement } from '../src/data/improvements.ts'
import { COURTHOUSE_AT, runEconomy, runSettlers, rushNeeds, siteNear, unitRoom } from '../src/engine/ai/economy.ts'
import { guardPlan, RIVAL_STACK, stackOf } from '../src/engine/ai/guard.ts'
import { END_TURN } from '../src/data/economy.ts'
import { groundAfter, groundOf, restSide, townAt, unitById, winnerOf, wonOnScore } from '../src/engine/game/game.ts'
import type { GameState, Ground, Town } from '../src/engine/game/game.ts'
import { startSkirmish } from './oldStart.ts'
import { developmentAt, planDevelopment } from '../src/engine/map/developmentPlan.ts'
import { generateMap, mapSettings } from '../src/engine/map/generator.ts'
import { numbersOf } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { at, field, game, MIDDLE, settle, settlers, SIZE, toward, town, unit } from './field.ts'

/** The same game with the two sides' home cities set, each holding its own. */
const homes = (state: GameState, mine: number, theirs: number): GameState => ({
  ...state,
  home: [mine, theirs],
  cities: [mine >= 0 ? [mine] : [], theirs >= 0 ? [theirs] : []],
})

describe('who wins', () => {
  it('is the last side with any units', () => {
    expect(winnerOf(game(unit(0, 0, MIDDLE), unit(1, 1, at(0, 0))))).toBeNull()
    expect(winnerOf(game(unit(0, 0, MIDDLE), unit(1, 0, at(0, 0))))).toBe(0)
    expect(winnerOf(game(unit(3, 1, MIDDLE)))).toBe(1)
    expect(winnerOf(game())).toBeNull()
  })
})

describe("the computer's guard", () => {
  it('is the two units with the best Defense, and a unit at home stands in for one that is not there yet', () => {
    expect(HOME_GUARDS).toBe(2)
    const state = homes(
      game(
        unit(0, 1, MIDDLE, Soldier.Attacker, 'sabre-and-pistol'),
        unit(1, 1, MIDDLE),
        unit(2, 1, MIDDLE, Soldier.Attacker, 'cannon'),
        unit(3, 1, at(5, 4), Soldier.Defender),
        unit(4, 1, at(5, 5)),
        unit(5, 0, at(0, 0), Soldier.Defender),
      ),
      at(0, 0),
      MIDDLE,
    )
    // The Guards are a step from home: until they arrive, the Cavalry stay with the Infantry.
    expect(guardsOf(state, 1)).toEqual([3, 1, 0])
    const arrived = { ...state, units: state.units.map((one) => (one.id === 3 ? { ...one, hex: MIDDLE } : one)) }
    expect(guardsOf(arrived, 1)).toEqual([3, 1])
    // A side with no city to go home to keeps no guard.
    expect(guardsOf(game(unit(0, 1, MIDDLE)), 1)).toEqual([])
  })

  it('goes home, stays there and attacks nobody', () => {
    const ground = field()
    const home = at(6, 4)
    const state = homes(
      game(unit(0, 1, MIDDLE, Soldier.Defender), unit(1, 1, at(7, 4)), unit(2, 0, toward(ground, MIDDLE, 4))),
      at(0, 0),
      home,
    )
    // A unit of the player stands beside the guard, which leaves it alone and goes in.
    const turn = playSide(ground, state, 1)
    expect(turn.steps.every((step) => step.kind === 'move')).toBe(true)
    expect(unitById(turn.game, 0)?.hex).toBe(home)
    expect(unitById(turn.game, 1)?.hex).toBe(home)
    expect(turn.game.units).toHaveLength(3)
    // Once home, nothing more to do.
    expect(playSide(ground, restSide(turn.game, 1), 1).steps).toEqual([])
  })
})

describe("the computer's hunters", () => {
  it('attack a unit beside them when the chance is fair', () => {
    const ground = field()
    expect(FAIR_CHANCE).toBe(0.5)
    // A cannon's own Attack of 24 (Defenders add nothing to it) against Attackers with swords, at a Defense of 3.
    const gun = unit(0, 1, MIDDLE, Soldier.Defender, 'cannon')
    const state = game(gun, unit(1, 0, toward(ground, MIDDLE, 0), Soldier.Attacker, 'sword'))
    const turn = playSide(ground, state, 1)
    expect(turn.steps[0].kind).toBe('fight')
    if (turn.steps[0].kind !== 'fight') return
    expect(turn.steps[0].report.attacker.id).toBe(0)
    expect(turn.steps[0].report.chance).toBeCloseTo(24 / 27)
    expect(turn.game.units).toHaveLength(1)
  })

  it('pick the unit they are likeliest to beat', () => {
    const ground = field()
    const cavalry = unit(0, 1, MIDDLE, Soldier.Attacker, 'sabre-and-pistol')
    const weak = unit(2, 0, toward(ground, MIDDLE, 3), Soldier.Attacker, 'cannon')
    const state = game(cavalry, unit(1, 0, toward(ground, MIDDLE, 0), Soldier.Defender), weak)
    const first = playSide(ground, state, 1).steps[0]
    expect(first.kind === 'fight' && first.report.defender.id).toBe(2)
  })

  it('always have the will to attack at an even chance or better, and less and less below it', () => {
    expect(attackWill(1)).toBe(1)
    expect(attackWill(0.5)).toBe(1)
    expect(attackWill(0.4)).toBeCloseTo(0.64)
    expect(attackWill(0.3)).toBeCloseTo(0.36)
    expect(attackWill(0.1)).toBeCloseTo(0.04)
    expect(attackWill(0)).toBe(0)
    for (let chance = 0.02; chance <= 1; chance += 0.02) {
      expect(attackWill(chance)).toBeGreaterThanOrEqual(attackWill(chance - 0.02))
    }
  })

  it('attack at a poor chance only some of the time: about as often as their will says', () => {
    const ground = field((map) => {
      map.terrain[at(5, 4)] = Terrain.Hills
    })
    // Attackers with bows (2, and half again: 3) against Defenders with clubs dug in on hills (2, and half again, twice
    // over: 6): one chance in three, and a will of four in nine.
    const state = game(unit(0, 1, MIDDLE, Soldier.Attacker, 'bow'), { ...unit(1, 0, at(5, 4), Soldier.Defender, 'club'), dugIn: true })
    let attacks = 0
    const games = 2000
    for (let k = 0; k < games; k++) {
      const turn = playSide(ground, { ...state, rng: seedFromString(`nerve ${k}`) }, 1)
      if (turn.steps.length > 0) {
        expect(turn.steps[0].kind).toBe('fight')
        attacks++
      }
    }
    expect(attacks / games).toBeGreaterThan(4 / 9 - 0.04)
    expect(attacks / games).toBeLessThan(4 / 9 + 0.04)
    // The same game always decides the same way.
    expect(playSide(ground, state, 1)).toEqual(playSide(ground, state, 1))
  })

  it('decide by what a fight is worth when their playbook says so: what they would destroy against what they would lose', () => {
    const ground = field((map) => {
      map.terrain[at(5, 4)] = Terrain.Hills
    })
    // Bows against clubs dug in on hills: one chance in three, as above.
    const mine = unit(0, 1, MIDDLE, Soldier.Attacker, 'bow')
    const guards = { ...unit(1, 0, at(5, 4), Soldier.Defender, 'club'), dugIn: true }
    const gun = unit(2, 0, at(5, 4), Soldier.Attacker, 'cannon')
    const byValue = (state: GameState): GameState => ({ ...state, playbooks: [null, { ...DEFAULT_PLAYBOOK, byValue: true }] })

    // Alone, the Guards are not worth one chance in three: twice as likely to lose a unit as to destroy one.
    const alone = game(mine, guards)
    const odds = oddsAgainst(ground, alone, mine, at(5, 4))
    if (!odds) throw new Error('no fight')
    expect(odds.chance).toBeCloseTo(1 / 3)
    expect(worthOf(ground, alone, odds, at(5, 4))).toBeCloseTo(valueOf(guards) / 3 - (valueOf(mine) * 2) / 3)
    expect(worthOf(ground, alone, odds, at(5, 4))).toBeLessThan(0)
    // With a cannon on the same hex the whole stack falls with them, and the same chance is worth taking.
    const stacked = game(mine, guards, gun)
    const more = oddsAgainst(ground, stacked, mine, at(5, 4))
    if (!more) throw new Error('no fight')
    expect(more.defender.id).toBe(guards.id)
    expect(worthOf(ground, stacked, more, at(5, 4))).toBeCloseTo((valueOf(guards) + valueOf(gun)) / 3 - (valueOf(mine) * 2) / 3)
    expect(worthOf(ground, stacked, more, at(5, 4))).toBeGreaterThan(0)

    // It never attacks the one and always attacks the other, whatever the luck of the game.
    for (let k = 0; k < 40; k++) {
      const rng = seedFromString(`worth ${k}`)
      expect(playSide(ground, byValue({ ...alone, rng }), 1).steps).toEqual([])
      expect(playSide(ground, byValue({ ...stacked, rng }), 1).steps[0].kind).toBe('fight')
    }
    // In a city or a fort only the defender falls, so the stack counts for nothing there.
    const walled = settle(ground, at(5, 4))
    const inside = oddsAgainst(walled, stacked, mine, at(5, 4))
    if (!inside) throw new Error('no fight')
    expect(worthOf(walled, stacked, inside, at(5, 4))).toBeCloseTo(inside.chance * valueOf(inside.defender) - (1 - inside.chance) * valueOf(mine))
  })

  it('are readier to attack a stack and a city when their playbook makes them bolder there', () => {
    const ground = field((map) => {
      map.terrain[at(5, 4)] = Terrain.Hills
    })
    // Bows against clubs dug in on hills: one chance in three, as above.
    const mine = unit(0, 1, MIDDLE, Soldier.Attacker, 'bow')
    const guards = { ...unit(1, 0, at(5, 4), Soldier.Defender, 'club'), dugIn: true }
    const gun = unit(2, 0, at(5, 4), Soldier.Attacker, 'cannon')
    /** How often it attacks, at one chance in three, over many games. */
    const share = (land: Ground, state: GameState, book: Playbook | null): number => {
      let attacks = 0
      const games = 2000
      for (let k = 0; k < games; k++) {
        const turn = playSide(land, { ...state, rng: seedFromString(`bold ${k}`), playbooks: [null, book] }, 1)
        if (turn.steps.length > 0) attacks++
      }
      return attacks / games
    }
    const near = (got: number, want: number): void => {
      expect(got).toBeGreaterThan(want - 0.04)
      expect(got).toBeLessThan(want + 0.04)
    }
    const bold: Playbook = { ...DEFAULT_PLAYBOOK, boldAtStack: 25, boldAtCity: 20 }
    const stacked = game(mine, guards, gun)
    // A will of four in nine at one chance in three. Against two on a hex it asks for 37.5% and not 50%: a will of 79%.
    near(share(ground, stacked, null), 4 / 9)
    near(share(ground, stacked, bold), (1 / 3 / 0.375) ** 2)
    // One unit alone is no stack.
    near(share(ground, game(mine, guards), bold), 4 / 9)
    // In a city the stack does not count, and the city does.
    const walled = settle(ground, at(5, 4))
    const held = { ...stacked, cities: [[at(5, 4)], []], towns: [town(at(5, 4))] }
    const chance = oddsAgainst(walled, held, mine, at(5, 4))?.chance ?? 0
    expect(chance).toBeGreaterThan(0)
    expect(chance).toBeLessThan(0.4)
    near(share(walled, held, null), (chance / 0.5) ** 2)
    near(share(walled, held, bold), (chance / 0.4) ** 2)
    near(share(walled, held, { ...DEFAULT_PLAYBOOK, boldAtStack: 25 }), (chance / 0.5) ** 2)
  })

  it('pick by value the fight worth most, not the one they are likeliest to win', () => {
    const ground = field()
    const mine = unit(0, 1, MIDDLE, Soldier.Attacker, 'sabre-and-pistol')
    const lone = unit(1, 0, toward(ground, MIDDLE, 3), Soldier.Attacker, 'cannon')
    const pile = [2, 3, 4].map((id) => unit(id, 0, toward(ground, MIDDLE, 0), Soldier.Attacker, 'cannon'))
    const state = game(mine, lone, ...pile)
    const first = playSide(ground, { ...state, playbooks: [null, { ...DEFAULT_PLAYBOOK, byValue: true }] }, 1).steps[0]
    expect(first.kind === 'fight' && first.report.hex).toBe(pile[0].hex)
  })

  it('hold where they stand when they will not attack, and attack whatever the chance when told to', () => {
    const ground = field((map) => {
      map.terrain[at(5, 4)] = Terrain.Hills
    })
    const state = game(unit(0, 1, MIDDLE), { ...unit(1, 0, at(5, 4), Soldier.Defender), dugIn: true })
    const held = playSide(ground, state, 1, () => 0)
    expect(held.steps).toEqual([])
    // The hunter that held fortifies where it stands.
    expect(held.game.units).toEqual([{ ...state.units[0], fortified: true }, state.units[1]])
    expect(playSide(ground, state, 1, () => 1).steps[0].kind).toBe('fight')
  })

  it('march on the nearest city that is not their own when they see nobody', () => {
    const ground = settle(field(), at(7, 4))
    const infantry = unit(0, 1, at(1, 4))
    const state = homes(game(infantry, unit(1, 0, at(8, 0))), at(7, 4), -1)
    const turn = playSide(ground, state, 1)
    expect(turn.steps).toHaveLength(1)
    expect(unitById(turn.game, 0)).toMatchObject({ hex: at(3, 4), movesLeft: 0 })
    // With no city to make for and nobody in sight, they stay.
    expect(playSide(field(), game(infantry, unit(1, 0, at(8, 0))), 1).steps).toEqual([])
  })

  it('take a free city by walking in, and go on to the next', () => {
    const free = at(3, 4)
    const ground = settle(field(), free, at(8, 4))
    const cavalry = unit(0, 1, at(1, 4), Soldier.Attacker, 'sabre-and-pistol')
    const state = homes(game(cavalry, unit(1, 0, at(8, 0))), at(8, 4), -1)
    const turn = playSide(ground, state, 1)
    expect(turn.game.cities[1]).toEqual([free])
    const [first] = turn.steps
    expect(first.kind === 'move' && first.captured).toEqual([free])
    // With Movement left it has set off for the next one, the player's.
    expect(turn.steps.length).toBeGreaterThan(1)
    expect(unitById(turn.game, 0)!.hex).not.toBe(free)
  })

  it('halt on the way when a unit comes into sight, and attack it in the same turn if they can', () => {
    const ground = settle(field(), at(8, 4))
    const cavalry = unit(0, 1, at(2, 4), Soldier.Attacker, 'sabre-and-pistol')
    // The player's gun stands beside the way to the city, out of sight at first.
    const gun = unit(1, 0, toward(ground, at(5, 4), 1), Soldier.Attacker, 'cannon')
    const state = homes(game(cavalry, gun), at(8, 4), -1)
    const turn = playSide(ground, state, 1)
    expect(turn.steps.map((step) => step.kind)).toEqual(['move', 'fight'])
    const [march, fight] = turn.steps
    expect(march.kind === 'move' && march.path).toEqual([at(2, 4), at(3, 4), at(4, 4), at(5, 4)])
    expect(fight.kind === 'fight' && fight.report.defender.id).toBe(1)
  })

  it('send Rangers to the high ground beside an enemy, and attack from it', () => {
    // The player's city, with a hill beside it, off the straight way to it.
    const city = at(6, 4)
    const hill = toward(field(), city, 2)
    const ground = settle(
      field((map) => {
        map.terrain[hill] = Terrain.Hills
      }),
      city,
    )
    /** Where a unit of these soldiers fights the city's guard from, marching on it from the west. */
    const fightsFrom = (soldier: typeof Soldier.Ranger | typeof Soldier.Attacker) => {
      let now = homes(game(unit(0, 1, at(2, 4), soldier, 'sword'), unit(1, 0, city, Soldier.Defender, 'club')), city, -1)
      for (let turn = 0; turn < 5; turn++) {
        const played = playSide(ground, { ...now, turn: now.turn + 1 }, 1)
        const fight = played.steps.find((step) => step.kind === 'fight')
        if (fight?.kind === 'fight') return { hex: fight.report.attacker.hex, bonuses: fight.report.attackBonuses.map((bonus) => bonus.label) }
        now = restSide(played.game, 1)
      }
      return { hex: -1, bonuses: [] as string[] }
    }
    expect(fightsFrom(Soldier.Ranger)).toEqual({ hex: hill, bonuses: ['Rangers from hills'] })
    // Attackers go straight at it, and fight from the flat.
    const plain = fightsFrom(Soldier.Attacker)
    expect(plain.hex).toBeGreaterThanOrEqual(0)
    expect(plain.hex).not.toBe(hill)
  })

  it('send the hardest hitters in first', () => {
    const ground = field()
    const target = unit(9, 0, MIDDLE, Soldier.Defender)
    const infantry = unit(0, 1, toward(ground, MIDDLE, 0))
    const gun = unit(1, 1, toward(ground, MIDDLE, 3), Soldier.Attacker, 'cannon')
    const first = playSide(ground, game(infantry, gun, target), 1).steps[0]
    expect(first.kind === 'fight' && first.report.attacker.id).toBe(1)
  })
})

describe("the computer's money", () => {
  const ground = groundAfter(field(), { kind: 'city', hex: MIDDLE, name: 'Home' })
  /** A game in which the computer holds the city in the middle, as its capital, with this much money. */
  const realm = (home: Town, money: number, ...units: Unit[]): GameState => ({
    ...game(...units),
    home: [-1, MIDDLE],
    cities: [[], [MIDDLE]],
    towns: [home],
    treasury: [0, money],
  })

  const MUSKET = weaponByKey('musket').id
  /** A Defender in the city with the weapon that defends best of those the nation knows: a guard it has no need to relieve. */
  const guard = (id: number): Unit => unit(id, 1, MIDDLE, Soldier.Defender, 'musket')
  const build = (state: GameState) => townAt(runEconomy(ground, state, 1), MIDDLE)!.build

  it('gives a city with nobody in it a defender before anything else', () => {
    // Of the weapons it knows the musket defends best.
    expect(build(realm(town(MIDDLE, 3), 50))).toEqual({ kind: 'unit', soldier: Soldier.Defender, weapon: MUSKET })
    // Even with more units in the field than it can pay for.
    const many = [0, 1, 2, 3, 4, 5, 6, 7].map((id) => unit(id, 1, at(id, 0)))
    expect(build(realm(town(MIDDLE, 3), 50, ...many))).toEqual({ kind: 'unit', soldier: Soldier.Defender, weapon: MUSKET })
    // A nation that has discovered nothing yet raises Defenders with clubs.
    const bare = { ...realm(town(MIDDLE, 3), 50), science: [startScience(), startScience()] }
    expect(build(bare)).toEqual({ kind: 'unit', soldier: Soldier.Defender, weapon: weaponByKey('club').id })
  })

  it('raises Rangers as one in every ten of its units for the field, unless its playbook says otherwise', () => {
    // A city with enough built that a unit is next, a guard in it, Settlers out, and money put by to keep more units.
    const home: Town = { ...town(MIDDLE, 3), buildings: town(MIDDLE).buildings.map((_, id) => (id < 6 ? 1 : 0)) }
    // Its playbook lets it keep many units for the field, so that the next order is always a unit.
    const roomy = (every?: number) => ({ ...DEFAULT_PLAYBOOK, fieldBesides: 12, ...(every === undefined ? {} : { rangersEvery: every }) })
    const realmOf = (armed: number, every?: number): GameState => ({
      ...realm(home, 1500, guard(0), ...Array.from({ length: armed - 1 }, (_, k) => unit(k + 1, 1, at(0, k + 1))), settlers(9, 1, at(0, 0))),
      playbooks: [null, roomy(every)],
    })
    // Left to itself, the tenth unit is Rangers. With a playbook that says every fourth, the fourth is.
    expect(RANGERS_EVERY).toBe(10)
    expect(build(realmOf(3))).not.toMatchObject({ soldier: Soldier.Ranger })
    const order = build(realmOf(3, 4))
    expect(order).toMatchObject({ kind: 'unit', soldier: Soldier.Ranger })
    // The fifth is Attackers on foot, and the Rangers carry the weapon they do.
    const foot = build(realmOf(4, 4))
    expect(foot).toMatchObject({ kind: 'unit', soldier: Soldier.Attacker })
    expect(order?.kind === 'unit' && order.weapon).toBe(foot?.kind === 'unit' ? foot.weapon : -1)
    // None at all for a playbook that says 0, and one in five for one that says 5.
    expect(build(realmOf(3, 0))).toMatchObject({ kind: 'unit' })
    expect(build(realmOf(3, 0))).not.toMatchObject({ soldier: Soldier.Ranger })
    expect(build(realmOf(4, 5))).toMatchObject({ kind: 'unit', soldier: Soldier.Ranger })
  })

  it('raises Defenders for its cities and nobody else for the field', () => {
    const home: Town = { ...town(MIDDLE, 3), buildings: town(MIDDLE).buildings.map((_, id) => (id < 6 ? 1 : 0)) }
    const roomy = { ...DEFAULT_PLAYBOOK, fieldBesides: 12 }
    // A city that only Attackers hold orders Defenders before anything else: the Attackers are wanted in the field.
    const taken = { ...realm(home, 1500, unit(0, 1, MIDDLE), settlers(9, 1, at(0, 0))), playbooks: [null, roomy] }
    expect(build(taken)).toEqual({ kind: 'unit', soldier: Soldier.Defender, weapon: MUSKET })
    // The old way took any unit for a guard.
    expect(build({ ...taken, playbooks: [null, { ...roomy, mixed: true }] })).not.toMatchObject({ soldier: Soldier.Defender })
    // Whatever place of its shopping list comes up, the field gets no Defenders.
    for (let armed = 1; armed <= 4; armed++) {
      const others = Array.from({ length: armed - 1 }, (_, k) => unit(k + 1, 1, at(0, k + 1)))
      const state = { ...realm(home, 1500, guard(0), ...others, settlers(9, 1, at(0, 0))), playbooks: [null, roomy] }
      const order = build(state)
      expect(order).toMatchObject({ kind: 'unit' })
      expect(order).not.toMatchObject({ soldier: Soldier.Defender })
    }
  })

  it('sends no more military units out of its cities than its playbook says beyond what its government holds in peace', () => {
    const capped = (state: GameState, over: number): GameState => ({ ...state, playbooks: [null, { ...DEFAULT_PLAYBOOK, unitsOver: over }] })
    // A chiefdom holds 6 in peace. With none said there is no end to them.
    const empty = realm(town(MIDDLE, 3), 50)
    expect(unitRoom(empty, 1)).toBe(Infinity)
    expect(unitRoom(capped(empty, 0), 1)).toBe(6)
    expect(unitRoom(capped(empty, 2), 1)).toBe(8)
    // With room, an empty city gets its defender as always.
    expect(build(capped(empty, 0))).toEqual({ kind: 'unit', soldier: Soldier.Defender, weapon: MUSKET })
    // With six units in the field already it has all it means to have there. An empty city still orders its
    // defender: a guard stays in the city, and a unit in a city is at peace.
    const six = [0, 1, 2, 3, 4, 5].map((id) => unit(id, 1, at(id, 0)))
    const full = capped(realm(town(MIDDLE, 3), 50, ...six), 0)
    expect(unitRoom(full, 1)).toBe(0)
    expect(build(full)).toEqual({ kind: 'unit', soldier: Soldier.Defender, weapon: MUSKET })
    // With its guard in the city, a nation that would raise a unit for the field raises none when it is full.
    const home: Town = { ...town(MIDDLE, 3), buildings: town(MIDDLE).buildings.map((_, id) => (id < 10 ? 1 : 0)) }
    const roomy = { ...DEFAULT_PLAYBOOK, fieldBesides: 12 }
    const fielded = (over: number | undefined): GameState => ({
      ...realm(home, 1500, guard(10), ...six, settlers(9, 1, at(0, 8))),
      playbooks: [null, over === undefined ? roomy : { ...roomy, unitsOver: over }],
    })
    expect(build(fielded(undefined))).toMatchObject({ kind: 'unit' })
    expect(build(fielded(1))).toMatchObject({ kind: 'unit' })
    expect(build(fielded(0))).not.toMatchObject({ kind: 'unit' })
    // Units in its cities and Settlers take none of the room.
    expect(unitRoom(capped(realm(town(MIDDLE, 3), 50, guard(0), guard(1), unit(2, 1, MIDDLE)), 0), 1)).toBe(6)
    expect(unitRoom(capped(realm(town(MIDDLE, 3), 50, settlers(9, 1, at(0, 0))), 0), 1)).toBe(6)
  })

  it('keeps three of a kind to a hex by habit, or as many as its playbook says', () => {
    // An enemy beside the city: with four more guards wanted near an enemy, the city wants as many as the nation stacks.
    const seen = realm(town(MIDDLE, 3), 50, guard(0), unit(1, 0, at(3, 4)))
    const near = (most?: number): GameState => ({ ...seen, playbooks: [null, { ...DEFAULT_PLAYBOOK, guardNear: 4, ...(most === undefined ? {} : { stackMost: most }) }] })
    expect(RIVAL_STACK).toBe(3)
    expect(stackOf(near(), 1)).toBe(3)
    expect(guardPlan(ground, near(), 1).get(MIDDLE)).toBe(3)
    expect(stackOf(near(5), 1)).toBe(5)
    expect(guardPlan(ground, near(5), 1).get(MIDDLE)).toBe(5)
  })

  it('then sends out Settlers, from a city of three citizens or more, and only one unit of them', () => {
    const settlersOrder = { kind: 'unit', soldier: Soldier.Settlers, weapon: null }
    expect(build(realm(town(MIDDLE, 3), 50, guard(0)))).toEqual(settlersOrder)
    expect(build(realm(town(MIDDLE, 2), 50, guard(0)))).not.toEqual(settlersOrder)
    expect(build(realm(town(MIDDLE, 3), 50, guard(0), settlers(1, 1, at(0, 0))))).not.toEqual(settlersOrder)
  })

  it("then puts up the buildings its personality likes, while it can pay their keep and its science has not given way", () => {
    // A Trader starts with a Market hall.
    const state = realm(town(MIDDLE, 3), 50, guard(0), settlers(1, 1, at(0, 0)))
    expect(build(state)).toEqual({ kind: 'building', building: Building.MarketHall })
    // Buildings whose keep takes more than its tax: it puts all its Trade into tax and still stays short, and orders
    // nothing it would have to keep: a wonder costs no keep. (Units cost no money: their cities pay for them in Production.)
    const kept: readonly number[] = [Building.Barracks, Building.Granary, Building.Temple, Building.Library]
    const costly: Town = { ...town(MIDDLE, 3), buildings: town(MIDDLE).buildings.map((_, id) => (kept.includes(id) ? 1 : 0)) }
    const stretched = runEconomy(ground, { ...state, towns: [costly] }, 1)
    expect(stretched.rates[1]).toEqual({ tax: 100, science: 0, luxury: 0 })
    expect(budgetOf(ground, stretched, 1).net).toBeLessThan(0)
    expect(townAt(stretched, MIDDLE)!.build).toEqual({ kind: 'wonder', wonder: 0 })
  })

  it('goes on putting up buildings with a tax and Luxury it chose itself', () => {
    // A Trader likes 40% in science. With 60% in tax and 10% in Luxury by its playbook its science is lower than that,
    // and not for want of money: it can pay for a Market hall as before.
    const state = realm(town(MIDDLE, 3), 50, guard(0), settlers(1, 1, at(0, 0)))
    const next = runEconomy(ground, { ...state, playbooks: [null, { ...DEFAULT_PLAYBOOK, taxRate: 60, luxuryRate: 10 }] }, 1)
    expect(next.rates[1]).toEqual({ tax: 60, science: 30, luxury: 10 })
    expect(budgetOf(ground, next, 1).net).toBe(1)
    expect(townAt(next, MIDDLE)!.build).toEqual({ kind: 'building', building: Building.MarketHall })
  })

  it('puts up a Courthouse first in a city that loses enough to corruption', () => {
    // A chiefdom that holds sixteen cities loses 48% of everything: the small city in the middle loses 2 a turn.
    const many = (state: GameState): GameState => ({ ...state, cities: [[], [MIDDLE, ...Array.from({ length: 15 }, () => -1)]] })
    // It has Settlers enough out for a nation of that size.
    const out = [1, 2, 3, 4, 5, 6, 7, 8].map((id) => settlers(id, 1, at(id, 0)))
    const state = many(learn(realm(town(MIDDLE, 3), 50, guard(0), ...out), 1, 'laws'))
    const output = outputOf(ground, state, state.towns[0])
    expect(output.corruption.percent).toBe(48)
    expect(output.corruption.production + output.corruption.trade).toBe(2)
    // Left to itself it waits for a loss of 3, and puts up what its personality likes.
    expect(COURTHOUSE_AT).toBe(3)
    expect(build(state)).toEqual({ kind: 'building', building: Building.MarketHall })
    // A playbook that says 2 orders the Courthouse first. Not in a nation that loses nothing.
    const keen = (one: GameState): GameState => ({ ...one, playbooks: [null, { ...DEFAULT_PLAYBOOK, courthouseAt: 2 }] })
    expect(build(keen(state))).toEqual({ kind: 'building', building: Building.Courthouse })
    const small = learn(realm(town(MIDDLE, 3), 50, guard(0), settlers(1, 1, at(0, 0))), 1, 'laws')
    expect(build(keen(small))).toEqual({ kind: 'building', building: Building.MarketHall })
  })

  it('sets the rates its personality likes, and picks the oldest discovery to work toward', () => {
    const next = runEconomy(ground, realm(town(MIDDLE, 3), 50), 1)
    expect(next.rates[1]).toEqual(personalityDef(Personality.Trader).rates)
    const chosen = discoveryDef(scienceOf(next, 1).researching!)
    expect(chosen.age).toBe(Math.min(...openDiscoveries(next, 1).map((one) => one.age)))
  })

  it('calms a city that keeps entertainers, with a Temple', () => {
    const state = realm(town(MIDDLE, 8), 50, guard(0), settlers(1, 1, at(0, 0)))
    expect(outputOf(ground, state, state.towns[0]).mood.entertainers).toBeGreaterThan(0)
    expect(build(state)).toEqual({ kind: 'building', building: Building.Temple })
  })

  it('buys what a city has begun, while it keeps 40 back', () => {
    const begun: Town = { ...town(MIDDLE, 2), shields: 10, build: { kind: 'building', building: Building.MarketHall } }
    const state = realm(begun, 1000, guard(0), settlers(1, 1, at(0, 0)))
    const price = buyPrice(state, 1, begun)!
    expect(price).toBe((buildingDef(Building.MarketHall).cost - 10) * 2)
    const next = runEconomy(ground, state, 1)
    expect(next.treasury[1]).toBe(1000 - price)
    expect(townAt(next, MIDDLE)!.shields).toBe(buildingDef(Building.MarketHall).cost)
    // Not with too little over, and not an order nothing has gone into yet.
    expect(runEconomy(ground, { ...state, treasury: [0, price + 39] }, 1).treasury[1]).toBe(price + 39)
    const fresh = realm(town(MIDDLE, 2), 1000, guard(0), settlers(1, 1, at(0, 0)))
    expect(runEconomy(ground, fresh, 1).treasury[1]).toBe(1000)
  })

  it('gives a unit in one of its cities a newer weapon once it has one, one unit a turn', () => {
    const state = learn(realm(town(MIDDLE, 2), 1000, unit(0, 1, MIDDLE), unit(1, 1, MIDDLE), settlers(2, 1, at(0, 0))), 1, 'rifling')
    const rifle = weaponByKey('rifle').id
    const next = runEconomy(ground, state, 1)
    expect(next.units.map((one) => one.weapon)).toEqual([rifle, MUSKET, null])
    expect(next.treasury[1]).toBe(1000 - rearmPrice(state, 1, rifle))
  })
})

describe("the computer's guards", () => {
  const ground = groundAfter(field(), { kind: 'city', hex: MIDDLE, name: 'Home' })
  const PIKE = weaponByKey('pike').id
  const MUSKET = weaponByKey('musket').id
  /** The computer holds the city in the middle with this much money. Its nation knows muskets, which defend better than pikes. */
  const realm = (money: number, ...units: Unit[]): GameState => ({
    ...game(...units),
    home: [-1, MIDDLE],
    cities: [[], [MIDDLE]],
    towns: [town(MIDDLE, 3)],
    treasury: [0, money],
  })
  const old = (id: number): Unit => unit(id, 1, MIDDLE, Soldier.Defender, 'pike')

  it('gives them the weapon that defends best before it spends on anything else, as many as it has money for', () => {
    const price = rearmPrice(realm(0), 1, MUSKET)
    // Two guards and an Attacker in the city, all with pikes, and money for two muskets: the guards get them.
    const state = realm(2 * price, old(0), old(1), unit(2, 1, MIDDLE, Soldier.Attacker, 'pike'), settlers(3, 1, at(0, 0)))
    const next = runEconomy(ground, state, 1)
    expect(next.units.map((one) => one.weapon)).toEqual([MUSKET, MUSKET, PIKE, null])
    expect(next.treasury[1]).toBe(0)
    // With money for one, one: what it keeps back for other things is not kept back from this.
    expect(DEFAULT_PLAYBOOK.reserve).toBeGreaterThan(0)
    const one = runEconomy(ground, { ...state, treasury: [0, price] }, 1)
    expect(one.units.map((unit) => unit.weapon)).toEqual([MUSKET, PIKE, PIKE, null])
    // A Defender out of its cities keeps what it carries.
    const out = runEconomy(ground, realm(2 * price, unit(0, 1, at(0, 2), Soldier.Defender, 'pike'), unit(1, 1, MIDDLE, Soldier.Defender, 'musket')), 1)
    expect(out.units[0].weapon).toBe(PIKE)
  })

  it('makes a Defender with the better weapon to relieve one it has no money to rearm', () => {
    const relief = { kind: 'unit', soldier: Soldier.Defender, weapon: MUSKET }
    const state = realm(0, old(0), settlers(1, 1, at(0, 0)))
    expect(townAt(runEconomy(ground, state, 1), MIDDLE)!.build).toEqual(relief)
    // A guard with muskets needs none, and the old way never made one.
    const kept = realm(0, unit(0, 1, MIDDLE, Soldier.Defender, 'musket'), settlers(1, 1, at(0, 0)))
    expect(townAt(runEconomy(ground, kept, 1), MIDDLE)!.build).not.toEqual(relief)
    const mixed = { ...state, playbooks: [null, { ...DEFAULT_PLAYBOOK, mixed: true }] }
    expect(townAt(runEconomy(ground, mixed, 1), MIDDLE)!.build).not.toEqual(relief)
  })

  it('lets the old guard go when the new one has come', () => {
    /** The same realm with its capital elsewhere, so that this city wants one Defender and no more, and too little money to rearm anyone. */
    const city = (...units: Unit[]): GameState => ({ ...realm(10, ...units), home: [-1, -1] })
    expect(rearmPrice(city(), 1, MUSKET)).toBeGreaterThan(10)
    // With two that are not armed alike, the worse armed goes, whichever came first.
    for (const [first, second] of [
      ['pike', 'musket'],
      ['musket', 'pike'],
    ]) {
      const next = runEconomy(ground, city(unit(0, 1, MIDDLE, Soldier.Defender, first), unit(1, 1, MIDDLE, Soldier.Defender, second)), 1)
      expect(next.units.map((one) => one.weapon)).toEqual([MUSKET])
    }
    // Two armed alike both stay.
    expect(runEconomy(ground, city(old(0), old(1)), 1).units).toHaveLength(2)
    // So do an old guard and a new one where the city wants two: in its capital, which keeps two, or under a leader who does.
    const pair = [old(0), unit(1, 1, MIDDLE, Soldier.Defender, 'musket')]
    expect(DEFAULT_PLAYBOOK.homeGuards).toBe(2)
    expect(runEconomy(ground, realm(10, ...pair), 1).units).toHaveLength(2)
    expect(runEconomy(ground, realm(10, ...pair, old(2)), 1).units.map((one) => one.id)).toEqual([0, 1])
    const careful = { ...city(...pair), nations: game().nations.map((one) => ({ ...one, personality: Personality.Fortress })) }
    expect(personalityDef(Personality.Fortress).garrison).toBe(2)
    expect(runEconomy(ground, careful, 1).units).toHaveLength(2)
    // The old way lets nobody go.
    const mixed = { ...city(...pair), playbooks: [null, { ...DEFAULT_PLAYBOOK, mixed: true }] }
    expect(runEconomy(ground, mixed, 1).units).toHaveLength(2)
  })
})

describe("the computer's Settlers", () => {
  const open = groundAfter(field(), { kind: 'city', hex: MIDDLE, name: 'Home' })
  /** The same country with mountains everywhere but under the city and on the one hex beside it: no land worth a second city. */
  const sites = [...Array(SIZE * SIZE).keys()].filter((hex) => hex !== MIDDLE && hex !== toward(open, MIDDLE, 3))
  const shut: Ground = groundAfter(
    field((map) => {
      for (const hex of sites) map.terrain[hex] = Terrain.Mountain
    }),
    { kind: 'city', hex: MIDDLE, name: 'Home' },
  )
  const realm = (...units: Unit[]): GameState => ({
    ...game(...units),
    home: [-1, MIDDLE],
    cities: [[], [MIDDLE]],
    towns: [town(MIDDLE)],
  })

  it('keep their cities apart by their own choice: the game would let them found beside one', () => {
    const from = toward(open, MIDDLE, 3)
    // The hex beside the city would take a city, by the rules.
    expect(cityBar(open.map, open.development, from)).toBe('')
    // The rival's Settlers, standing on it, go for a place further off.
    const site = siteNear(open, realm(), 1, from)
    expect(site).toBeGreaterThanOrEqual(0)
    expect(gridDistance(open.map, site, MIDDLE)).toBeGreaterThanOrEqual(RIVAL_CITY_GAP)
  })

  it('found a city on a good site within reach', () => {
    const from = toward(open, MIDDLE, 3)
    expect(siteNear(open, realm(), 1, from)).toBeGreaterThanOrEqual(0)
    expect(siteNear(shut, realm(), 1, from)).toBe(-1)
    let state = realm(settlers(0, 1, from))
    let land = open
    for (let turn = 0; turn < 6 && state.cities[1].length < 2; turn++) {
      const went = runSettlers(land, state, 1)
      land = went.ground
      state = restSide(went.game, 1)
    }
    expect(state.cities[1]).toHaveLength(2)
    expect(state.units).toEqual([])
    expect(land.development.cities).toHaveLength(2)
    expect(state.towns[1]).toMatchObject({ hex: state.cities[1][1], citizens: 1 })
  })

  it('improve the land of their cities when there is nowhere to found one', () => {
    const beside = toward(shut, MIDDLE, 3)
    const went = runSettlers(shut, realm(settlers(0, 1, beside)), 1)
    expect(went.ground).toBe(shut)
    // Farmland takes 5 turns on grassland.
    expect(unitById(went.game, 0)).toMatchObject({ hex: beside, job: { build: Improvement.Farmland, left: 5 } })
    // At work already, they are left to it.
    expect(runSettlers(shut, went.game, 1).game).toBe(went.game)
  })
})

describe('a city the computer has just taken', () => {
  it('keeps the hunter that took it, as the one unit its nation leaves in each city', () => {
    const free = at(3, 4)
    const ground = settle(field(), free, at(8, 4))
    const cavalry = unit(0, 1, at(1, 4), Soldier.Attacker, 'sabre-and-pistol')
    const plain = homes(game(cavalry, unit(1, 0, at(8, 0))), at(8, 4), -1)
    const state: GameState = {
      ...plain,
      nations: plain.nations.map((nation, id) => (id === 1 ? { ...nation, personality: Personality.Aggressor } : nation)),
      towns: [town(free), town(at(8, 4))],
    }
    const turn = playSide(ground, state, 1)
    expect(turn.game.cities[1]).toEqual([free])
    expect(unitById(turn.game, 0)!.hex).toBe(free)
    // It is still there twenty turns on; a second unit that comes into the city marches on.
    const second = unit(2, 1, free, Soldier.Attacker, 'sabre-and-pistol')
    const rested = restSide(turn.game, 1)
    const later = playSide(ground, { ...rested, units: [...rested.units, second], turn: 20 }, 1)
    expect(later.game.units.filter((one) => one.owner === 1 && one.hex === free)).toHaveLength(1)
  })
})

describe("the computer's wrecking", () => {
  const farm = toward(field(), MIDDLE, 0)
  /** A free city far off, so that holding the one in the middle does not win the game. */
  const far = at(0, 8)
  /** A city in the middle with one improvement on the hex east of it. */
  const country = (improvement: number): Ground =>
    settle(
      groundAfter(groundAfter(field(), { kind: 'city', hex: MIDDLE, name: 'Home' }), { kind: 'improve', hex: farm, improvement }),
      far,
    )
  /** The computer's hunter on that hex, beside a guard dug in in the city, which `holder` holds (-1: nobody). */
  const siege = (holder: number): GameState => ({
    ...game(unit(0, 1, farm), { ...unit(1, 0, MIDDLE, Soldier.Defender), dugIn: true }),
    home: [holder === 0 ? MIDDLE : -1, -1],
    cities: [holder === 0 ? [MIDDLE] : [], holder === 1 ? [MIDDLE] : []],
    towns: [town(MIDDLE), town(far)],
  })
  const never = (): number => 0

  it('wrecks the land of your city that a hunter stands on, while it holds beside a unit it will not attack', () => {
    for (const improvement of [Improvement.Farmland, Improvement.Mine, Improvement.LumberCamp]) {
      const ground = country(improvement)
      expect(ground.development.workedBy[farm]).toBe(0)
      const turn = playSide(ground, siege(0), 1, never)
      expect(turn.steps.map((step) => step.kind)).toEqual(['wreck'])
      const step = turn.steps[0]
      expect(step.kind === 'wreck' && step.improvement).toBe(improvement)
      expect(step.kind === 'wreck' && step.city).toBe(MIDDLE)
      // The land is bare again, the game has it on record, and it took the unit's turn.
      expect(turn.ground.development.improvements[farm]).toBe(Improvement.None)
      expect(turn.game.changes).toEqual([{ kind: 'wreck', hex: farm }])
      expect(unitById(turn.game, 0)!.movesLeft).toBe(0)
      expect(unitById(turn.game, 0)!.hex).toBe(farm)
    }
  })

  it('attacks instead when it has the will to', () => {
    const turn = playSide(country(Improvement.Farmland), siege(0), 1, () => 1)
    expect(turn.steps[0].kind).toBe('fight')
    expect(turn.game.changes).toEqual([])
  })

  it('leaves a fort alone, and a road', () => {
    expect(playSide(country(Improvement.Fort), siege(0), 1, never).steps).toEqual([])
    const road = settle(groundAfter(groundAfter(field(), { kind: 'city', hex: MIDDLE, name: 'Home' }), { kind: 'road', hex: farm }), far)
    expect(road.development.roads[farm]).not.toBe(0)
    const turn = playSide(road, siege(0), 1, never)
    expect(turn.steps).toEqual([])
    expect(turn.ground.development.roads[farm]).not.toBe(0)
  })

  it('leaves the land of a free city alone, and of its own', () => {
    const ground = country(Improvement.Farmland)
    expect(playSide(ground, siege(-1), 1, never).steps).toEqual([])
    // Its own city, with one of your units beside the hunter on the far side.
    const own: GameState = {
      ...siege(1),
      units: [unit(0, 1, farm), { ...unit(1, 0, toward(ground, farm, 0), Soldier.Defender), dugIn: true }],
    }
    expect(playSide(ground, own, 1, never).steps).toEqual([])
  })

  it('does not stop to wreck on the march', () => {
    // Nobody beside it: it walks into the empty city instead.
    const state: GameState = { ...siege(0), units: [unit(0, 1, farm), unit(1, 0, at(8, 8))] }
    const turn = playSide(country(Improvement.Farmland), state, 1, never)
    expect(turn.steps[0].kind).toBe('move')
    expect(turn.ground.development.improvements[farm]).toBe(Improvement.Farmland)
    expect(turn.game.cities[1]).toEqual([MIDDLE])
  })
})

describe('ending the turn', () => {
  it('starts each nation\'s turn with its tax and upkeep, and counts the turn', () => {
    // A city on a river.
    const ground = groundAfter(
      field((map) => {
        map.rivers[MIDDLE] = 1
      }),
      { kind: 'city', hex: MIDDLE, name: 'Home' },
    )
    const state: GameState = {
      ...game(unit(0, 0, MIDDLE), unit(1, 1, at(0, 0))),
      home: [MIDDLE, -1],
      cities: [[MIDDLE], []],
      // A second city, free, so that holding one is not holding four in five.
      towns: [town(MIDDLE, 3), town(at(8, 8))],
      treasury: [100, 100],
    }
    const end = endPlayerTurn(ground, state)
    expect(end.game.turn).toBe(1)
    // Three citizens on grassland: the 2 Trade of the city's own hex (1 as a road would bring, 1 for the river),
    // half of it tax. Its one unit stands in the city, which pays for it in Production, not money.
    expect(end).toMatchObject({ income: 1, upkeep: 0 })
    // The computer has no city, and its one unit outside any city is one of the 3 a chiefdom keeps for nothing.
    expect(end.game.treasury).toEqual([101, 100])
    // 10 Food come in (4 from the city's own hex under a chiefdom, 2 from each of three hexes) and 6 are eaten.
    expect(townAt(end.game, MIDDLE)!.food).toBe(4)
  })


  it('counts the fortifying of the player\'s units that stayed put before the computer attacks them', () => {
    const ground = field()
    const mine = { ...unit(0, 0, MIDDLE, Soldier.Defender, 'spear'), fortified: true }
    const gun = unit(1, 1, toward(ground, MIDDLE, 0), Soldier.Attacker, 'cannon')
    const end = endPlayerTurn(ground, game(mine, gun))
    expect(end.rested.units[0].dugIn).toBe(true)
    // Attack 36 against Defenders with spears dug in (6.75, not 4.5): the gun attacks, and meets them dug in.
    expect(end.steps).toHaveLength(1)
    const hard = end.steps[0]
    expect(hard.kind === 'fight' && hard.report.defense).toBe(6.75)
    expect(end.game.units.every((one) => one.movesLeft === numbersOf(one).movement)).toBe(true)
    // Against plain spearmen, dug in (4.5), it is fair, and the report shows the digging in.
    const soft = endPlayerTurn(ground, game({ ...unit(0, 0, MIDDLE, Soldier.Attacker, 'spear'), fortified: true }, gun))
    expect(soft.steps).toHaveLength(1)
    const step = soft.steps[0]
    expect(step.kind === 'fight' && step.report.bonuses).toEqual([{ label: 'Fortified', percent: 50 }])
    // Without the order, standing still gives nothing.
    const bare = endPlayerTurn(ground, game(unit(0, 0, MIDDLE, Soldier.Attacker, 'spear'), gun)).steps[0]
    expect(bare.kind === 'fight' && bare.report.bonuses).toEqual([])
  })

  it('moves nobody once the game is won', () => {
    const ground = field()
    const alone = game(unit(0, 0, MIDDLE))
    const end = endPlayerTurn(ground, alone)
    expect(end.steps).toEqual([])
    expect(winnerOf(end.game)).toBe(0)
    expect(end.game.turn).toBe(0)
  })

  it('ends the game as the year 2000 comes: the last turn is played, and no other begins', () => {
    const ground = settle(field(), at(1, 4), at(7, 4))
    const start: GameState = {
      ...homes(game(unit(0, 0, at(1, 4)), unit(1, 1, at(7, 4))), at(1, 4), at(7, 4)),
      towns: [town(at(1, 4)), town(at(7, 4))],
    }
    // Autumn 1998 is a turn like any other.
    const before = endPlayerTurn(ground, { ...start, turn: END_TURN - 5 })
    expect(before.game.turn).toBe(END_TURN - 4)
    expect(winnerOf(before.game)).toBeNull()
    // Autumn 1999 is the last: the count goes to 800, and no tax is paid for a turn that never comes.
    const last = { ...start, turn: END_TURN - 1 }
    expect(winnerOf(last)).toBeNull()
    const end = endPlayerTurn(ground, last)
    expect(end.game.turn).toBe(END_TURN)
    expect(end.events).toEqual([])
    expect(end.income).toBe(0)
    expect(end.game.treasury[0]).toBe(restSide(last, 0).treasury[0])
    expect(winnerOf(end.game)).not.toBeNull()
    expect(wonOnScore(end.game)).toBe(true)
  })
})

describe('a skirmish against the computer', () => {
  const map = generateMap(mapSettings('lost-garrison-63', 'small'))
  const ground = groundOf(map, developmentAt(planDevelopment(map), FIRST_YEAR))

  it('takes cities from a player who never moves, and keeps its guard at home', () => {
    let state = startSkirmish(ground)
    expect(state.cities).toEqual([[state.home[0]], [state.home[1]]])
    // The land changes as the computer's Settlers found cities: each turn is played on the land the last one left.
    let land = ground
    for (let turn = 0; turn < 30 && winnerOf(state) === null; turn++) {
      const end = endPlayerTurn(land, state)
      state = end.game
      land = end.ground
    }
    // Free cities at first, and in the end the player's own: the game is over.
    expect(state.cities[1].length).toBeGreaterThan(2)
    if (winnerOf(state) === null) {
      // Its guards may have been relieved by better-armed units, but two stand at home.
      const there = guardsOf(state, 1).filter((id) => unitById(state, id)?.hex === state.home[1])
      expect(there.length).toBeGreaterThanOrEqual(HOME_GUARDS)
    } else {
      expect(winnerOf(state)).toBe(1)
      expect(state.cities[0]).toEqual([])
      expect(state.units.every((one) => one.owner === 1)).toBe(true)
    }
    // Every city is held by one side at most.
    const held = [...state.cities[0], ...state.cities[1]]
    expect(new Set(held).size).toBe(held.length)
  })

  it('plays the same way every time', () => {
    const play = (): GameState => {
      let state = startSkirmish(ground)
      let land = ground
      for (let turn = 0; turn < 10; turn++) {
        const end = endPlayerTurn(land, state)
        state = end.game
        land = end.ground
      }
      return state
    }
    expect(play()).toEqual(play())
  })
})

describe('a rival that makes for a weapon', () => {
  const ground = groundAfter(field(), { kind: 'city', hex: MIDDLE, name: 'Home' })
  const RIFLES: Playbook = { ...DEFAULT_PLAYBOOK, rush: 'rifle' }
  /** A game in which the computer holds the city in the middle and makes for rifles, knowing only what every nation starts with. */
  const realm = (money: number, ...units: Unit[]): GameState => ({
    ...game(...units),
    home: [-1, MIDDLE],
    cities: [[], [MIDDLE]],
    towns: [town(MIDDLE, 3)],
    treasury: [0, money],
    science: [startScience(), startScience()],
    playbooks: [null, RIFLES],
  })
  /** The same with every discovery made that rifles need. */
  const armed = (state: GameState): GameState => rushNeeds(state, 1).reduce((now, key) => learn(now, 1, key), state)

  it('needs rifling and everything it rests on, and nothing else', () => {
    const needs = rushNeeds(realm(50), 1)
    expect(needs).toContain('rifling')
    expect(needs).toContain('gunpowder')
    expect(needs).not.toContain('farming')
    expect(needs).not.toContain('oars')
    expect(needs).not.toContain('crossbow')
    // Fewer than the 38 discoveries older than rifling, which it would otherwise make first.
    expect(needs.length).toBeLessThan(30)
    expect(rushNeeds({ ...realm(50), playbooks: [null, DEFAULT_PLAYBOOK] }, 1)).toEqual([])
    expect(rushNeeds(armed(realm(50)), 1)).toEqual([])
  })

  it('makes for a government when its playbook says so, before its weapons or between them', () => {
    const laws = (book: Partial<Playbook>): GameState => ({ ...realm(50), playbooks: [null, { ...RIFLES, ...book }] })
    // The republic before any weapon: the republic and what it rests on, and nothing of rifles.
    const first = rushNeeds(laws({ republicAfter: 0 }), 1)
    expect(first).toContain('republic')
    expect(first).toContain('philosophy')
    expect(first).not.toContain('rifling')
    expect(first).not.toContain('kingship')
    // Once it knows the republic it goes on to rifles.
    const republican = first.reduce((now, key) => learn(now, 1, key), laws({ republicAfter: 0 }))
    expect(rushNeeds(republican, 1)).toContain('rifling')
    expect(rushNeeds(republican, 1)).not.toContain('republic')
    // After its one weapon: rifles first, and then the republic.
    expect(rushNeeds(laws({ republicAfter: 1 }), 1)).toContain('rifling')
    expect(rushNeeds(laws({ republicAfter: 1 }), 1)).not.toContain('republic')
    expect(rushNeeds(armed(laws({ republicAfter: 1 })), 1)).toContain('republic')
    // Farming and Mining the same way, and before a government due with them: Farming needs nothing, Mining bronze.
    expect(rushNeeds(laws({ farmingAfter: 0, kingdomAfter: 0 }), 1)).toEqual(['farming'])
    expect(rushNeeds(learn(laws({ farmingAfter: 0, miningAfter: 0 }), 1, 'farming'), 1)).toContain('mining')
    expect(rushNeeds(laws({ farmingAfter: 1 }), 1)).not.toContain('farming')
    expect(rushNeeds(armed(laws({ farmingAfter: 1 })), 1)).toEqual(['farming'])
    // Any other discovery by its key, after the named ones: the compass (a Harbor) and what it rests on.
    const harbor = rushNeeds(laws({ learnAfter: { compass: 0 } }), 1)
    expect(harbor).toContain('compass')
    expect(harbor).not.toContain('rifling')
    expect(rushNeeds(laws({ farmingAfter: 0, learnAfter: { compass: 0 } }), 1)).toEqual(['farming'])
    expect(rushNeeds(laws({ learnAfter: { compass: 1 } }), 1)).not.toContain('compass')
    expect(rushNeeds(harbor.reduce((now, key) => learn(now, 1, key), laws({ learnAfter: { compass: 0 } })), 1)).toContain('rifling')
    // Kingship comes before the republic when both are due, and Parliament last.
    const all = { kingdomAfter: 0, republicAfter: 0, democracyAfter: 0 }
    expect(rushNeeds(laws(all), 1)).toContain('kingship')
    expect(rushNeeds(laws(all), 1)).not.toContain('republic')
    const crowned = learn(rushNeeds(laws(all), 1).reduce((now, key) => learn(now, 1, key), laws(all)), 1, 'republic')
    expect(rushNeeds(learn(learn(crowned, 1, 'philosophy'), 1, 'republic'), 1)).toContain('parliament')
  })

  it('works only toward what leads there, and leaves anything else it was at', () => {
    const next = runEconomy(ground, realm(50, unit(0, 1, MIDDLE)), 1)
    expect(rushNeeds(next, 1)).toContain(scienceOf(next, 1).researching)
    const astray = realm(50, unit(0, 1, MIDDLE))
    const farming = { ...astray, science: [startScience(), { ...startScience(), researching: 'farming', beakers: 7 }] }
    const back = runEconomy(ground, farming, 1)
    expect(rushNeeds(back, 1)).toContain(scienceOf(back, 1).researching)
    // What it had stored carries over.
    expect(scienceOf(back, 1).beakers).toBe(7)
  })

  it('puts all its Trade into science until it is there, unless its playbook names its tax and Luxury', () => {
    // No government caps science: a chiefdom puts all of it there.
    const rushing = runEconomy(ground, realm(150, unit(0, 1, MIDDLE)), 1)
    expect(rushing.rates[1]).toEqual({ tax: 0, science: 100, luxury: 0 })
    const there = runEconomy(ground, armed(realm(150, unit(0, 1, MIDDLE))), 1)
    expect(there.rates[1]).toEqual(personalityDef(Personality.Trader).rates)
    // A playbook's own rates hold whatever it is making for; science gets the rest.
    const named = (state: GameState, taxRate: number, luxuryRate: number): GameState => ({
      ...state,
      playbooks: (state.playbooks ?? []).map((book, nation) => (nation === 1 && book ? { ...book, taxRate, luxuryRate } : book)),
    })
    expect(runEconomy(ground, named(realm(150, unit(0, 1, MIDDLE)), 30, 20), 1).rates[1]).toEqual({ tax: 30, science: 50, luxury: 20 })
    expect(runEconomy(ground, named(armed(realm(150, unit(0, 1, MIDDLE))), 30, 20), 1).rates[1]).toEqual({ tax: 30, science: 50, luxury: 20 })
    // No government limits a rate: a chiefdom may put 80% into Luxury.
    expect(runEconomy(ground, named(realm(150, unit(0, 1, MIDDLE)), 0, 80), 1).rates[1]).toEqual({ tax: 0, science: 20, luxury: 80 })
  })

  it('then orders nothing on land but soldiers with rifles, and rearms its soldiers with them', () => {
    const RIFLE = weaponByKey('rifle').id
    // An empty city wants a defender: of the weapons it knows a pike would do, and its Defenders are given rifles.
    const state = armed(realm(50))
    expect(townAt(runEconomy(ground, state, 1), MIDDLE)!.build).toEqual({ kind: 'unit', soldier: Soldier.Defender, weapon: RIFLE })
    // The unit in its city, armed with a club, is given rifles while there is money for it.
    const rich = armed(realm(2000, { ...unit(0, 1, MIDDLE), weapon: weaponByKey('club').id }))
    expect(unitById(runEconomy(ground, rich, 1), 0)?.weapon).toBe(RIFLE)
  })

  it('with several goals works toward the first it cannot raise, and orders the last it can', () => {
    const LANCERS: Playbook = { ...DEFAULT_PLAYBOOK, goals: ['lance', 'ranger:rifle'] }
    const start: GameState = { ...realm(50), playbooks: [null, LANCERS] }
    // Lances first: the stirrup and what it rests on. The soldiers need no discovery.
    const first = rushNeeds(start, 1)
    expect(first).toContain('stirrup')
    expect(first).not.toContain('rifling')
    expect(townAt(runEconomy(ground, start, 1), MIDDLE)!.build).not.toEqual({ kind: 'unit', soldier: Soldier.Attacker, weapon: weaponByKey('lance').id })
    // With lances its empty city is given Defenders, and it works toward Rangers with rifles. The Defenders carry
    // the hand weapon that defends best, not the lance its field army makes for.
    const lancers = first.reduce((now, key) => learn(now, 1, key), start)
    const second = rushNeeds(lancers, 1)
    expect(second).toContain('rifling')
    const guard = townAt(runEconomy(ground, lancers, 1), MIDDLE)!.build
    expect(guard).toMatchObject({ kind: 'unit', soldier: Soldier.Defender })
    expect(guard).not.toMatchObject({ weapon: weaponByKey('lance').id })
    // The old way gave them the lance too.
    const old: GameState = { ...lancers, playbooks: [null, { ...LANCERS, mixed: true }] }
    expect(townAt(runEconomy(ground, old, 1), MIDDLE)!.build).toEqual({ kind: 'unit', soldier: Soldier.Defender, weapon: weaponByKey('lance').id })
    // With both it holds the city with rifles, and has nothing left to make for.
    const both = second.reduce((now, key) => learn(now, 1, key), lancers)
    expect(rushNeeds(both, 1)).toEqual([])
    expect(townAt(runEconomy(ground, both, 1), MIDDLE)!.build).toEqual({ kind: 'unit', soldier: Soldier.Defender, weapon: weaponByKey('rifle').id })
  })

  it('changes its numbers with the turn when its playbook has stages', () => {
    const STAGED: Playbook = { ...DEFAULT_PLAYBOOK, settlersEvery: 1, stages: [{ from: 50, change: { goals: ['lance'] } }, { from: 80, change: { settlersEvery: 5 } }] }
    const at = (turn: number): GameState => ({ ...realm(50), turn, playbooks: [null, STAGED] })
    expect(playbookOf(at(49), 1).goals).toBeUndefined()
    expect(rushNeeds(at(49), 1)).toEqual([])
    expect(rushNeeds(at(50), 1)).toContain('stirrup')
    expect(playbookOf(at(50), 1).settlersEvery).toBe(1)
    // A later stage keeps what the earlier ones changed.
    expect(playbookOf(at(80), 1).settlersEvery).toBe(5)
    expect(playbookOf(at(80), 1).goals).toEqual(['lance'])
    // The same table comes back each time.
    expect(playbookOf(at(60), 1)).toBe(playbookOf(at(70), 1))
  })
})
