import { describe, expect, it } from 'vitest'
import { Soldier } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { weaponByKey, weaponDef } from '../src/data/weapons.ts'
import { stanceOf } from '../src/engine/ai/diplomacyAi.ts'
import { playSide } from '../src/engine/ai/skirmishAi.ts'
import { betterCraft, craftOf, craftOrder, liesOverseas } from '../src/engine/bots/fleet.ts'
import { FIRST_BOTS, wholeTable } from '../src/engine/bots/table.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { ownsCity, Relation, restSide, townAt, unitById } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { isWater } from '../src/engine/units/movement.ts'
import { isShip } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { at, field, game, KNOWN, settle, settlers, town, unit } from './field.ts'

/** Two shores with a strait between: land in columns 0 to 2 and 7 to 8, coastal water in columns 3 to 6. */
const strait = (): Ground =>
  field((map) => {
    for (let row = 0; row < 9; row++) for (let col = 3; col < 7; col++) map.terrain[at(col, row)] = Terrain.Coast
  })

const HOME = at(2, 4)
const SECOND = at(0, 1)
const THEIRS = at(7, 4)
const OFF_HOME = at(3, 4)

const ship = (id: number, owner: number, hex: number, weapon = 'galley'): Unit => unit(id, owner, hex, Soldier.Operator, weapon)
const plane = (id: number, owner: number, hex: number, weapon = 'bomber'): Unit => unit(id, owner, hex, Soldier.Operator, weapon)

/** The bots play nation 0 by this table; the old rivals play nation 1. */
const bots = (state: GameState, table: BotTable = FIRST_BOTS): GameState => ({ ...state, bots: [table, null] })
const withMilitary = (more: Partial<BotTable['military']>): BotTable => ({ ...FIRST_BOTS, military: { ...FIRST_BOTS.military, ...more } })

/** Nation 0 holds two cities on the west shore, one of them a port; nation 1 holds one on the east shore. */
function world(...units: Unit[]): { ground: Ground; state: GameState } {
  const ground = settle(strait(), HOME, SECOND, THEIRS)
  const state: GameState = bots({
    ...game(...units),
    player: -1,
    home: [HOME, THEIRS],
    cities: [[HOME, SECOND], [THEIRS]],
    towns: [{ ...town(HOME, 2), port: true }, town(SECOND, 2), { ...town(THEIRS, 2), port: true }],
    treasury: [0, 0],
  })
  return { ground, state }
}

/** Nation 0 holds a city in the west and nation 1 one in the east, with land all the way between. */
const WEST = at(0, 4)
const EAST = at(8, 4)
function twoCities(...units: Unit[]): { ground: Ground; state: GameState } {
  return {
    ground: settle(field(), WEST, EAST),
    state: bots({ ...game(...units), player: -1, home: [WEST, EAST], cities: [[WEST], [EAST]], towns: [town(WEST), town(EAST)] }),
  }
}

const AIR = { ...KNOWN, known: [...KNOWN.known, 'engine', 'flight', 'radio', 'electricity', 'helicopter', 'heavy-aircraft'] }

describe("the military bot's ships", () => {
  it('are ferries while every city to take lies over the sea, and warships for its ports', () => {
    const { ground, state } = world(unit(1, 0, HOME))
    expect(liesOverseas(ground, state, 0)).toBe(true)
    const port = townAt(state, HOME)!
    const first = craftOrder(ground, state, 0, port, FIRST_BOTS, craftOf(ground, state, 0), 1)
    expect(first?.kind === 'unit' && first.weapon !== null && weaponDef(first.weapon).carries > 0).toBe(true)
    // The inland city builds no ship.
    expect(craftOrder(ground, state, 0, townAt(state, SECOND)!, FIRST_BOTS, craftOf(ground, state, 0), 1)).toBeNull()
    // With its ferries afloat, a warship if its table asks for one to a port, and nothing if it asks for none.
    const ferried = {
      ...state,
      units: [...state.units, ship(2, 0, HOME, 'sailing-ship'), ship(3, 0, HOME, 'sailing-ship')],
      science: [{ ...KNOWN, known: [...KNOWN.known, 'steel-hulls'] }, KNOWN],
    }
    const one = craftOrder(ground, ferried, 0, port, withMilitary({ warships: 1 }), craftOf(ground, ferried, 0), 1)
    expect(one).toEqual({ kind: 'unit', soldier: Soldier.Operator, weapon: weaponByKey('battleship').id })
    expect(craftOrder(ground, ferried, 0, port, withMilitary({ warships: 0 }), craftOf(ground, ferried, 0), 1)).toBeNull()
    // At peace with the nation over the water there is nothing to take there, and no ferry.
    const peace: GameState = { ...state, relations: [[Relation.Peace, Relation.Peace], [Relation.Peace, Relation.Peace]] }
    expect(liesOverseas(ground, peace, 0)).toBe(false)
    expect(craftOrder(ground, peace, 0, port, withMilitary({ warships: 0 }), craftOf(ground, peace, 0), 1)).toBeNull()
  })

  it('carry its field units over the sea to a city they can take, and land them', () => {
    const beside = [0, 1, 2, 3, 4, 5]
      .map((d) => strait().neighbors[OFF_HOME * 6 + d])
      .filter((hex) => hex >= 0 && hex !== HOME && strait().map.terrain[hex] !== Terrain.Coast)
    const { ground, state } = world(
      ship(0, 0, OFF_HOME, 'sailing-ship'),
      unit(1, 0, HOME, Soldier.Defender, 'pike'),
      unit(3, 0, SECOND, Soldier.Defender, 'pike'),
      unit(4, 0, beside[0]),
      unit(5, 0, beside[1]),
    )
    let now: GameState = { ...state, treasury: [100, 0] }
    let boarded = false
    for (let turn = 0; turn < 14 && !ownsCity(now, 0, THEIRS); turn++) {
      now = restSide(playSide(ground, { ...now, turn: now.turn + 1 }, 0).game, 0)
      if (now.units.some((one) => one.owner === 0 && !isShip(one) && isWater(ground, one.hex))) boarded = true
    }
    expect(boarded).toBe(true)
    expect(ownsCity(now, 0, THEIRS)).toBe(true)
    // The Defenders stayed at home.
    expect(unitById(now, 1)?.hex).toBe(HOME)
    expect(unitById(now, 3)?.hex).toBe(SECOND)
  })

  it('fight an enemy ship beside them at good odds, lie off an enemy city on the coast, and stay in port at peace', () => {
    const guards = [unit(2, 0, HOME, Soldier.Defender, 'pike'), unit(3, 0, SECOND, Soldier.Defender, 'pike')]
    const met = world(ship(0, 0, OFF_HOME, 'frigate'), ship(1, 1, at(4, 4)), ...guards)
    const fights = playSide(met.ground, met.state, 0).steps.filter((step) => step.kind === 'fight')
    expect(fights.length).toBeGreaterThan(0)
    expect(fights[0].kind === 'fight' && fights[0].report.attacker.id).toBe(0)
    // That frigate carries, and nobody was aboard (`broadside`). With soldiers aboard it risks them too, and does not fire; nor with the rule off.
    const laden = world(ship(0, 0, OFF_HOME, 'frigate'), ship(1, 1, at(4, 4)), unit(4, 0, OFF_HOME), ...guards)
    expect(playSide(laden.ground, laden.state, 0).steps.filter((step) => step.kind === 'fight')).toEqual([])
    const quiet = bots(met.state, withMilitary({ broadside: 0 }))
    expect(playSide(met.ground, quiet, 0).steps.filter((step) => step.kind === 'fight')).toEqual([])
    const { ground, state } = world(ship(0, 0, HOME, 'battleship'), ...guards)
    let now = state
    for (let turn = 0; turn < 3; turn++) now = restSide(playSide(ground, { ...now, turn: now.turn + 1 }, 0).game, 0)
    const frigate = unitById(now, 0)
    expect(frigate && isWater(ground, frigate.hex)).toBe(true)
    expect(frigate && ground.neighbors.slice(frigate.hex * 6, frigate.hex * 6 + 6).includes(THEIRS)).toBe(true)
    // At peace it stays in port. (The port makes 1 Production, enough for the frigate alone: here the city's guard is
    // left out, or the frigate, the one unit there it may move, would step out of a city that cannot pay for both.)
    const inPort = world(ship(0, 0, HOME, 'battleship'), guards[1])
    const peace: GameState = { ...inPort.state, relations: [[Relation.Peace, Relation.Peace], [Relation.Peace, Relation.Peace]] }
    expect(unitById(playSide(inPort.ground, peace, 0).game, 0)?.hex).toBe(HOME)
  })

  it('give it a quarrel with a nation its ferries can land beside', () => {
    const { ground, state } = world(...[0, 1, 2, 3, 4, 5, 6, 7].map((id) => unit(id, 0, HOME)))
    expect(stanceOf(ground, state, 0, 1).kind).toBe('war')
    const noPort: GameState = { ...state, towns: state.towns.map((one) => ({ ...one, port: false })) }
    expect(stanceOf(ground, noPort, 0, 1).kind).toBe('peace')
  })

  it('are turned into newer ones of their sort', () => {
    const { state } = world(ship(0, 0, HOME, 'galley'))
    expect(betterCraft(state, 0, state.units[0], FIRST_BOTS)?.carries).toBeGreaterThan(weaponByKey('galley').carries)
  })
})

describe("the military bot's aircraft", () => {
  it('are a share of its field units by its table, and all bombers now that no fighter is made', () => {
    const { ground, state } = twoCities(...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((id) => unit(id, 0, WEST)))
    const knowing = { ...state, science: [AIR, KNOWN] }
    const west = townAt(knowing, WEST)!
    // Nine field units and a share of ten in a hundred: one aircraft, a bomber.
    const bomber = craftOrder(ground, knowing, 0, west, FIRST_BOTS, craftOf(ground, knowing, 0), 9)
    expect(bomber).toEqual({ kind: 'unit', soldier: Soldier.Operator, weapon: weaponByKey('bomber').id })
    const one = { ...knowing, units: [...knowing.units, plane(20, 0, WEST)] }
    expect(craftOrder(ground, one, 0, west, FIRST_BOTS, craftOf(ground, one, 0), 9)).toBeNull()
    // No fighter is made any more: where its table would have a fighter it builds another bomber.
    expect(craftOrder(ground, one, 0, west, FIRST_BOTS, craftOf(ground, one, 0), 20)).toEqual({ kind: 'unit', soldier: Soldier.Operator, weapon: weaponByKey('bomber').id })
    // With no aircraft in its table it builds none; and none before it can.
    expect(craftOrder(ground, knowing, 0, west, withMilitary({ aircraft: 0 }), craftOf(ground, knowing, 0), 9)).toBeNull()
    expect(craftOrder(ground, state, 0, west, FIRST_BOTS, craftOf(ground, state, 0), 9)).toBeNull()
    const jets = { ...one, science: [{ ...AIR, known: [...AIR.known, 'jet-engine'] }, KNOWN] }
    expect(betterCraft(jets, 0, plane(21, 0, WEST), FIRST_BOTS)?.key).toBe('jet-bomber')
    expect(betterCraft(one, 0, plane(21, 0, WEST), FIRST_BOTS)).toBeNull()
    // An attack helicopter it builds none of, and counts as neither a bomber nor a support plane.
    const heli = { ...knowing, units: [...knowing.units, plane(22, 0, WEST, 'attack-helicopter')] }
    expect(craftOf(ground, heli, 0)).toMatchObject({ planes: 0, bombers: 0, aircraft: 0 })
  })

  it('are met with an anti-aircraft gun in a city an enemy aircraft it sees can reach', () => {
    // The aircraft flies where the city sees it: one it does not see, in its own city across the field, calls for no gun.
    const { ground, state } = twoCities(plane(0, 1, at(3, 4)), unit(1, 0, WEST, Soldier.Defender, 'pike'))
    const knowing = { ...state, science: [AIR, AIR] }
    const west = townAt(knowing, WEST)!
    // (The best it can make against aircraft: with Heavy aircraft known, the Air defense.)
    const gun = { kind: 'unit', soldier: Soldier.Defender, weapon: weaponByKey('air-defense').id }
    const unseen = { ...knowing, units: knowing.units.map((one) => (one.id === 0 ? { ...one, hex: EAST } : one)) }
    expect(craftOrder(ground, unseen, 0, west, withMilitary({ aircraft: 0 }), craftOf(ground, unseen, 0), 0)).toBeNull()
    expect(craftOrder(ground, knowing, 0, west, withMilitary({ aircraft: 0 }), craftOf(ground, knowing, 0), 0)).toEqual(gun)
    expect(craftOrder(ground, knowing, 0, west, withMilitary({ aircraft: 0, flak: 0 }), craftOf(ground, knowing, 0), 0)).toBeNull()
    const gunned = { ...knowing, units: [...knowing.units, unit(2, 0, WEST, Soldier.Defender, 'anti-aircraft-gun')] }
    expect(craftOrder(ground, gunned, 0, west, withMilitary({ aircraft: 0 }), craftOf(ground, gunned, 0), 0)).toBeNull()
    // The gun stays in its city when the army moves.
    expect(unitById(playSide(ground, gunned, 0).game, 2)?.hex).toBe(WEST)
  })

  it('attack from the air what they see and are likely to beat, and move up when they see nothing', () => {
    const victim = settlers(0, 1, at(3, 4))
    const { ground, state } = twoCities(victim, unit(1, 0, at(2, 4)), plane(2, 0, WEST), unit(3, 0, WEST, Soldier.Defender, 'pike'))
    const turn = playSide(ground, state, 0)
    // It flies up beside them first, and attacks from there.
    const first = turn.steps[0]
    expect(first.kind).toBe('move')
    if (first.kind === 'move') expect(first.unit.id).toBe(2)
    const second = turn.steps[1]
    expect(second.kind).toBe('fight')
    if (second.kind === 'fight') {
      expect(second.report.attacker.id).toBe(2)
      expect(second.report.hex).toBe(at(3, 4))
    }
    // It is not left in the air when the turn is out.
    expect(unitById(turn.game, 2)?.aloft).toBeUndefined()
    // With nothing in sight and nothing to bomb, it flies to its city nearest the enemy.
    const FRONT = at(4, 4)
    const quiet: GameState = {
      ...state,
      units: [plane(2, 0, WEST, 'fighter'), unit(3, 0, WEST, Soldier.Defender, 'pike')],
      cities: [[WEST, FRONT], [EAST]],
      towns: [town(WEST), town(EAST), town(FRONT)],
    }
    expect(unitById(playSide(settle(ground, FRONT), quiet, 0).game, 2)?.hex).toBe(FRONT)
  })

  it('bomb a city in their range at the chance their table asks, and fighters bomb nothing', () => {
    const bombed = (state: GameState): number => playSide(settle(field(), WEST, EAST), state, 0).steps.filter((step) => step.kind === 'bomb').length
    const { state } = twoCities(plane(0, 0, WEST), unit(1, 0, WEST, Soldier.Defender, 'pike'), unit(2, 1, EAST))
    expect(bombed(state)).toBe(1)
    expect(bombed(bots(state, withMilitary({ bombAt: 100, attackAt: 100 })))).toBe(0)
    expect(bombed({ ...state, units: [plane(0, 0, WEST, 'jet-fighter'), unit(1, 0, WEST, Soldier.Defender, 'pike'), unit(2, 1, EAST)] })).toBe(0)
  })

  it('reads a table from before the ships and aircraft with the first table\'s numbers for them', () => {
    const { aircraft: _a, ferries: _f, ...old } = FIRST_BOTS.military
    const whole = wholeTable({ ...FIRST_BOTS, military: old as BotTable['military'] })
    expect(whole.military.aircraft).toBe(FIRST_BOTS.military.aircraft)
    expect(whole.military.ferries).toBe(FIRST_BOTS.military.ferries)
  })
})
