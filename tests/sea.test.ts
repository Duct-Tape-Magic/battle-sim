import { describe, expect, it } from 'vitest'
import { Building, HARBOR_FOOD } from '../src/data/buildings.ts'
import { Soldier } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { DISCOVERIES, discoveryDef } from '../src/data/discoveries.ts'
import { GONE_WEAPON, weaponByKey, weaponsNow } from '../src/data/weapons.ts'
import { bringsOf } from '../src/engine/science/science.ts'
import { seedFromString } from '../src/engine/core/rng.ts'
import { yieldFor, yieldOf } from '../src/engine/city/city.ts'
import { restSide, roomAboard, unitsAt } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { adrift, attackHex, canAttack, oddsAgainst, targetsOf } from '../src/engine/units/battle.ts'
import type { Battle } from '../src/engine/units/battle.ts'
import { setFortified } from '../src/engine/units/fortify.ts'
import { moveUnit, reachOf } from '../src/engine/units/movement.ts'
import { besideWater, newTown } from '../src/engine/units/settlers.ts'
import { carriesOf, isShip } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { at, field, game, MIDDLE, settle, town, unit } from './field.ts'

/**
 * Land to the west, sea to the east: columns 0 to 4 are grass, 5 and 6 are
 * coastal water, 7 and 8 are ocean. MIDDLE is on the shore.
 */
const shore = (): Ground =>
  field((map) => {
    for (let row = 0; row < 9; row++) {
      for (let col = 5; col < 9; col++) map.terrain[at(col, row)] = col < 7 ? Terrain.Coast : Terrain.Ocean
    }
  })

const OFFSHORE = at(5, 4)
const FURTHER = at(6, 4)
const DEEP = at(7, 4)

const ship = (id: number, owner: number, hex: number, weapon = 'galley'): Unit => unit(id, owner, hex, Soldier.Operator, weapon)

/** A game in which nation 0 holds the city at MIDDLE. */
function withPort(ground: Ground, ...units: Unit[]): { ground: Ground; state: GameState } {
  const settled = settle(ground, MIDDLE)
  return { ground: settled, state: { ...game(...units), cities: [[MIDDLE], []], towns: [{ ...town(MIDDLE), port: true }] } }
}

/** The same fight with other luck, until it goes the way the test needs. */
function fight(ground: Ground, state: GameState, unitId: number, hex: number, won: boolean): Battle {
  for (let k = 0; k < 500; k++) {
    const battle = attackHex(ground, { ...state, rng: seedFromString(`luck ${k}`) }, unitId, hex)
    if (!battle) throw new Error('the attack was refused')
    if (battle.report.won === won) return battle
  }
  throw new Error('the fight never went that way')
}

describe('a ship', () => {
  it('is a unit of Sailors with a ship for a weapon, and carries what its kind carries', () => {
    expect(isShip(ship(0, 0, OFFSHORE))).toBe(true)
    expect(isShip(unit(0, 0, MIDDLE))).toBe(false)
    expect(carriesOf(ship(0, 0, OFFSHORE, 'galley'))).toBe(2)
    expect(carriesOf(ship(0, 0, OFFSHORE, 'sailing-ship'))).toBe(3)
    // (The user, 14 December 2026: "Allow Frigate to carry 4 units and up its cost to 120.")
    expect(carriesOf(ship(0, 0, OFFSHORE, 'frigate'))).toBe(4)
    expect(weaponByKey('frigate')).toMatchObject({ carries: 4, cost: 120 })
    expect(carriesOf(ship(0, 0, OFFSHORE, 'battleship'))).toBe(0)
    expect(carriesOf(unit(0, 0, MIDDLE))).toBe(0)
  })

  it('keeps to the water, one Movement a hex', () => {
    const ground = shore()
    const frigate = ship(0, 0, OFFSHORE, 'frigate')
    const reach = reachOf(ground, game(frigate), frigate)
    expect(reach.canStop[FURTHER]).toBe(1)
    expect(reach.left[FURTHER]).toBe(5)
    expect(reach.left[DEEP]).toBe(4)
    for (let row = 0; row < 9; row++) expect(reach.canStop[at(4, row)], `row ${row}`).toBe(0)
    expect(moveUnit(ground, game(frigate), 0, MIDDLE)).toBeNull()
  })

  it('keeps to the coast if it is a galley', () => {
    const ground = shore()
    const galley = ship(0, 0, FURTHER)
    const reach = reachOf(ground, game(galley), galley)
    expect(reach.canStop[OFFSHORE]).toBe(1)
    expect(reach.canStop[at(6, 6)]).toBe(1)
    for (let row = 0; row < 9; row++) expect(reach.canStop[at(7, row)], `row ${row}`).toBe(0)
    const sailing = ship(0, 0, FURTHER, 'sailing-ship')
    expect(reachOf(ground, game(sailing), sailing).canStop[DEEP]).toBe(1)
  })

  it('puts in at a city of its own nation beside the water, and at no other', () => {
    const galley = ship(0, 0, OFFSHORE)
    const { ground, state } = withPort(shore(), galley, ship(1, 1, FURTHER))
    expect(reachOf(ground, state, galley).canStop[MIDDLE]).toBe(1)
    const docked = moveUnit(ground, state, 0, MIDDLE)
    expect(docked?.game.units[0].hex).toBe(MIDDLE)
    expect(docked?.game.units[0].movesLeft).toBe(2)
    // And sails out again.
    const out = docked ? reachOf(ground, docked.game, docked.game.units[0]) : null
    expect(out?.canStop[at(5, 3)]).toBe(1)
    // The other nation's galley cannot come in, and takes no city.
    const raider = state.units[1]
    const alone = { ...state, units: [raider] }
    expect(reachOf(ground, alone, raider).left[MIDDLE]).toBe(-1)
    expect(moveUnit(ground, alone, 1, MIDDLE)).toBeNull()
  })

  it('shares a hex with any number of ships, and a city with any number of soldiers', () => {
    const fourth = ship(3, 0, OFFSHORE)
    const fleet = [ship(0, 0, FURTHER), ship(1, 0, FURTHER), ship(2, 0, FURTHER)]
    expect(reachOf(shore(), game(...fleet, fourth), fourth).canStop[FURTHER]).toBe(1)
    const { ground, state } = withPort(shore(), fourth, unit(4, 0, MIDDLE), unit(5, 0, MIDDLE), unit(6, 0, MIDDLE))
    expect(reachOf(ground, state, fourth).canStop[MIDDLE]).toBe(1)
  })

  it('gets nothing from fortifying: it stands on sentry', () => {
    const rested = restSide(setFortified(setFortified(game(ship(0, 0, OFFSHORE), unit(1, 0, MIDDLE)), 0, true), 1, true), 0)
    expect(rested.units[0].fortified).toBe(true)
    expect(rested.units[0].dugIn).toBe(false)
    expect(rested.units[1].dugIn).toBe(true)
  })

  it('holds no zone of control, and minds none', () => {
    const ground = shore()
    // Two enemy ships off the shore do not pin a unit that walks along it.
    const walker = unit(0, 0, at(4, 3))
    const state = game(walker, ship(1, 1, at(5, 3), 'frigate'), ship(2, 1, at(5, 5), 'frigate'))
    const reach = reachOf(ground, state, walker)
    expect(reach.from[MIDDLE]).toBe(at(4, 3))
    // And a ship sails straight past enemy soldiers on the shore.
    const frigate = ship(0, 0, at(5, 2), 'frigate')
    const guarded = game(frigate, unit(1, 1, at(4, 3)), unit(2, 1, at(4, 5)))
    expect(reachOf(ground, guarded, frigate).left[at(5, 6)]).toBe(2)
  })
})

describe('boarding', () => {
  it('is a step onto water where a ship of the unit\'s side has room, and ends its move', () => {
    const ground = shore()
    const infantry = unit(0, 0, MIDDLE)
    const galley = ship(1, 0, OFFSHORE)
    const state = game(infantry, galley)
    const reach = reachOf(ground, state, infantry)
    expect(reach.canStop[OFFSHORE]).toBe(1)
    expect(reach.left[OFFSHORE]).toBe(0)
    const boarded = moveUnit(ground, state, 0, OFFSHORE)
    expect(boarded?.game.units[0].hex).toBe(OFFSHORE)
    expect(boarded?.game.units[0].movesLeft).toBe(0)
    // No ship, no step; and no boarding another nation's ship.
    expect(reachOf(ground, game(infantry), infantry).left[OFFSHORE]).toBe(-1)
    expect(reachOf(ground, game(infantry, ship(1, 1, OFFSHORE)), infantry).left[OFFSHORE]).toBe(-1)
    // A battleship carries nobody.
    expect(reachOf(ground, game(infantry, ship(1, 0, OFFSHORE, 'battleship')), infantry).left[OFFSHORE]).toBe(-1)
  })

  it('fills a ship: a galley takes two units and no third', () => {
    const ground = shore()
    const third = unit(0, 0, MIDDLE)
    const galley = ship(1, 0, OFFSHORE)
    const full = game(third, galley, unit(2, 0, OFFSHORE), unit(3, 0, OFFSHORE))
    expect(roomAboard(full, 0, OFFSHORE)).toBe(0)
    expect(reachOf(ground, full, third).left[OFFSHORE]).toBe(-1)
    const half = game(third, galley, unit(2, 0, OFFSHORE))
    expect(roomAboard(half, 0, OFFSHORE)).toBe(1)
    expect(reachOf(ground, half, third).canStop[OFFSHORE]).toBe(1)
    // A second ship on the hex makes more room.
    expect(reachOf(ground, game(...full.units, ship(4, 0, OFFSHORE)), third).canStop[OFFSHORE]).toBe(1)
  })

  it('lets the ship carry the units where it goes, and lets them step ashore there', () => {
    const ground = shore()
    const state = game(ship(0, 0, OFFSHORE), unit(1, 0, OFFSHORE), unit(2, 0, OFFSHORE))
    const sailed = moveUnit(ground, state, 0, at(5, 6))
    expect(sailed?.path).toEqual([OFFSHORE, at(5, 5), at(5, 6)])
    expect(sailed?.game.units.map((one) => one.hex)).toEqual([at(5, 6), at(5, 6), at(5, 6)])
    // The units aboard keep their own Movement, and land with it.
    const landing = sailed ? reachOf(ground, sailed.game, sailed.game.units[1]) : null
    expect(landing?.canStop[at(4, 6)]).toBe(1)
    const ashore = sailed ? moveUnit(ground, sailed.game, 1, at(4, 6)) : null
    expect(ashore?.game.units[1].hex).toBe(at(4, 6))
    expect(ashore?.game.units[0].hex).toBe(at(5, 6))
  })

  it('takes only as many as the ship carries when two ships share the hex', () => {
    const ground = shore()
    const state = game(ship(0, 0, OFFSHORE), ship(1, 0, OFFSHORE), unit(2, 0, OFFSHORE), unit(3, 0, OFFSHORE), unit(4, 0, OFFSHORE))
    const sailed = moveUnit(ground, state, 0, FURTHER)
    expect(unitsAt(sailed?.game ?? state, FURTHER).map((one) => one.id)).toEqual([0, 2, 3])
    expect(unitsAt(sailed?.game ?? state, OFFSHORE).map((one) => one.id)).toEqual([1, 4])
    expect(adrift(ground, sailed?.game.units ?? [], new Set())).toEqual([])
  })

  it('lets a loaded ship put in at its city however many stand there', () => {
    const galley = ship(0, 0, OFFSHORE)
    const aboard = [unit(1, 0, OFFSHORE), unit(2, 0, OFFSHORE)]
    const crowded = withPort(shore(), galley, ...aboard, unit(3, 0, MIDDLE), unit(4, 0, MIDDLE))
    expect(reachOf(crowded.ground, crowded.state, galley).canStop[MIDDLE]).toBe(1)
    const docked = moveUnit(crowded.ground, crowded.state, 0, MIDDLE)
    expect(docked?.game.units.map((one) => one.hex)).toEqual([MIDDLE, MIDDLE, MIDDLE, MIDDLE, MIDDLE])
  })

  it('does not let the units aboard fight', () => {
    const ground = shore()
    const state = game(ship(0, 0, OFFSHORE, 'sailing-ship'), unit(1, 0, OFFSHORE), unit(2, 1, MIDDLE))
    expect(canAttack(ground, state, state.units[1], MIDDLE)).toBe(false)
    // The ship itself may fire on the shore.
    expect(canAttack(ground, state, state.units[0], MIDDLE)).toBe(true)
  })
})

describe('a fight at sea', () => {
  it('is between ships: soldiers cannot attack a ship off the shore', () => {
    const ground = shore()
    const state = game(unit(0, 0, MIDDLE), ship(1, 1, OFFSHORE))
    expect(canAttack(ground, state, state.units[0], OFFSHORE)).toBe(false)
  })

  it('is met by the best ship, and takes everything on the hex down with it', () => {
    const ground = shore()
    const frigate = ship(0, 0, FURTHER, 'frigate')
    // Guards with pikes would defend better than a galley, but aboard they do not fight.
    const state = game(frigate, ship(1, 1, OFFSHORE), unit(2, 1, OFFSHORE, Soldier.Defender, 'pike'), unit(3, 1, OFFSHORE))
    const odds = oddsAgainst(ground, state, frigate, OFFSHORE)
    expect(odds?.defender.id).toBe(1)
    // The frigate's 32 against the galley's 1.
    expect(odds?.chance).toBeCloseTo(32 / 33)
    const { game: after, report } = fight(ground, state, 0, OFFSHORE, true)
    expect(report.destroyed.map((one) => one.id).sort()).toEqual([1, 2, 3])
    // The winner stays where it was, one Movement the poorer.
    expect(after.units).toHaveLength(1)
    expect(after.units[0].hex).toBe(FURTHER)
    expect(after.units[0].movesLeft).toBe(5)
  })

  it('loses the attacker and those aboard it if it goes the other way', () => {
    const ground = shore()
    const state = game(ship(0, 0, FURTHER, 'sailing-ship'), unit(1, 0, FURTHER), ship(2, 1, OFFSHORE, 'frigate'))
    const { game: after, report } = fight(ground, state, 0, OFFSHORE, false)
    expect(report.destroyed.map((one) => one.id)).toEqual([0, 1])
    expect(after.units.map((one) => one.id)).toEqual([2])
  })

  it('leaves the units of another ship on the hex aboard that ship', () => {
    const ground = shore()
    // Two sailing ships with one unit: the attacking one is lost, the other still carries the unit.
    const state = game(
      ship(0, 0, FURTHER, 'sailing-ship'),
      ship(1, 0, FURTHER, 'sailing-ship'),
      unit(2, 0, FURTHER),
      ship(3, 1, OFFSHORE, 'frigate'),
    )
    const { report } = fight(ground, state, 0, OFFSHORE, false)
    expect(report.destroyed.map((one) => one.id)).toEqual([0])
  })

  it('reaches the shore: a ship fires on land units beside it, and does not land', () => {
    const ground = shore()
    const frigate = ship(0, 0, OFFSHORE, 'frigate')
    const state = game(frigate, unit(1, 1, MIDDLE), unit(2, 1, MIDDLE))
    expect(canAttack(ground, state, frigate, MIDDLE)).toBe(true)
    const { game: after, report } = fight(ground, state, 0, MIDDLE, true)
    expect(report.destroyed.map((one) => one.id).sort()).toEqual([1, 2])
    expect(after.units[0].hex).toBe(OFFSHORE)
  })

  it('finds a ship in port defended with the city, where only the defender falls', () => {
    const frigate = ship(0, 1, OFFSHORE, 'frigate')
    const { ground, state } = withPort(shore(), frigate, ship(1, 0, MIDDLE), unit(2, 0, MIDDLE, Soldier.Defender, 'pike'))
    const odds = oddsAgainst(ground, state, frigate, MIDDLE)
    expect(odds?.defender.id).toBe(2)
    const { report } = fight(ground, state, 0, MIDDLE, true)
    expect(report.destroyed.map((one) => one.id)).toEqual([2])
  })
})

describe('a destroyer', () => {
  // (The user, 14 December 2026: "I want the destroyer unit to be able to attack where it fires its guns up to 3 squares inland. It
  // will be special in the sense that it is a unit that does not necessarily attack the square next to it. If it attacks and
  // loses, then it does not die." It shells the land only, and never fights ships.)
  it('shells the enemy units its nation sees on land within 3 hexes of it, beside it or not', () => {
    const ground = shore()
    const destroyer = ship(0, 0, OFFSHORE, 'destroyer')
    expect(weaponByKey('destroyer')).toMatchObject({ shells: 3, sight: 3, cost: 360, discovery: 'bombardment' })
    // One beside it on the shore, one 3 hexes off and one 4, with a unit of its own nation that sees them.
    const state = game(destroyer, unit(1, 1, MIDDLE), unit(2, 1, at(2, 4)), unit(3, 1, at(1, 4)), unit(4, 0, at(2, 3)))
    expect(canAttack(ground, state, destroyer, MIDDLE)).toBe(true)
    expect(canAttack(ground, state, destroyer, at(2, 4))).toBe(true)
    expect(canAttack(ground, state, destroyer, at(1, 4))).toBe(false)
    expect(targetsOf(ground, state, destroyer)).toEqual([at(2, 4), MIDDLE])
    expect(oddsAgainst(ground, state, destroyer, at(2, 4))?.attack).toBe(38)
    // (The user, 14 December 2026: "lets up the sight range of the destroyer so that it can see everyting in attack range".)
    // Alone it sees as far as it fires, and no further.
    const alone = game(destroyer, unit(1, 1, MIDDLE), unit(2, 1, at(2, 4)), unit(3, 1, at(1, 4)))
    expect(targetsOf(ground, alone, destroyer)).toEqual([at(2, 4), MIDDLE])
    // What nobody of its nation sees it does not fire on: a unit in forest is seen only from the next hex, by it as by anyone.
    const wooded = shore()
    wooded.map.terrain[at(2, 4)] = Terrain.Forest
    expect(targetsOf(wooded, alone, destroyer)).toEqual([MIDDLE])
    expect(targetsOf(wooded, state, destroyer)).toEqual([at(2, 4), MIDDLE])
    // Each shot costs a point of Movement, as any attack does; with none left it does not fire.
    expect(targetsOf(ground, state, { ...destroyer, movesLeft: 0 })).toEqual([])
  })

  it('attacks no ship, beside it or not, and still defends itself against one', () => {
    const ground = shore()
    const destroyer = ship(0, 0, OFFSHORE, 'destroyer')
    const state = game(destroyer, ship(1, 1, FURTHER, 'frigate'), ship(2, 1, DEEP, 'frigate'))
    expect(canAttack(ground, state, destroyer, FURTHER)).toBe(false)
    expect(canAttack(ground, state, destroyer, DEEP)).toBe(false)
    expect(targetsOf(ground, state, destroyer)).toEqual([])
    // The frigate beside it may attack it, and meets its Defense.
    expect(oddsAgainst(ground, state, state.units[1], OFFSHORE)?.defender.id).toBe(0)
  })

  it('is unharmed when its attack fails, and destroys what it beats', () => {
    const ground = shore()
    const destroyer = ship(0, 0, OFFSHORE, 'destroyer')
    const state = game(destroyer, unit(1, 1, at(2, 4), Soldier.Defender), unit(2, 0, at(2, 3)))
    const lost = fight(ground, state, 0, at(2, 4), false)
    expect(lost.report.destroyed).toEqual([])
    expect(lost.game.units.map((one) => one.id)).toEqual([0, 1, 2])
    // The unit that held gains nothing by it, and the destroyer has spent the Movement of the shot and stayed where it was.
    expect(lost.game.units[1].wins).toBe(0)
    expect(lost.game.units[0]).toMatchObject({ hex: OFFSHORE, movesLeft: destroyer.movesLeft - 1 })
    const won = fight(ground, state, 0, at(2, 4), true)
    expect(won.report.destroyed.map((one) => one.id)).toEqual([1])
    expect(won.game.units.map((one) => one.id)).toEqual([0, 2])
  })

  it('is in a game without the ironclad and the transport, and without the Ironclads discovery', () => {
    // (The user, 14 December 2026: "Delete Ironclad and Transport from the game.")
    expect(weaponByKey('ironclad').discovery).toBe(GONE_WEAPON)
    expect(weaponByKey('transport').discovery).toBe(GONE_WEAPON)
    expect(weaponsNow().filter((weapon) => weapon.travel === 'sea').map((weapon) => weapon.key)).toEqual(['galley', 'sailing-ship', 'frigate', 'destroyer', 'battleship', 'aircraft-carrier'])
    expect(DISCOVERIES.map((one) => one.key)).not.toContain('ironclads')
    expect(discoveryDef('steel-hulls').needs).toEqual(['steel', 'naval-gunnery'])
    // Every discovery but The steam engine still brings something of its own.
    expect(DISCOVERIES.filter((one) => bringsOf(one.key).length === 0).map((one) => one.key)).toEqual(['steam-engine'])
  })

  it('has taken the place of the submarine, which is out of the game', () => {
    expect(weaponByKey('submarine').discovery).toBe(GONE_WEAPON)
    expect(weaponsNow().map((weapon) => weapon.key)).not.toContain('submarine')
    expect(DISCOVERIES.map((one) => one.key)).not.toContain('submarines')
    expect(discoveryDef('bombardment')).toMatchObject({ name: 'Bombardment', needs: ['engine', 'steel-hulls'] })
  })
})

describe('units adrift', () => {
  it('are the land units on water beyond what the ships left there carry, last aboard first', () => {
    const ground = shore()
    const units = [ship(0, 0, OFFSHORE), unit(1, 0, OFFSHORE), unit(2, 0, OFFSHORE), unit(3, 0, MIDDLE)]
    expect(adrift(ground, units, new Set())).toEqual([])
    expect(adrift(ground, units, new Set([0])).map((one) => one.id)).toEqual([1, 2])
    // Another nation's ship is no help.
    expect(adrift(ground, [ship(0, 1, OFFSHORE), units[1]], new Set()).map((one) => one.id)).toEqual([1])
    // One more than the galley carries: the last is lost.
    expect(adrift(ground, [...units, unit(4, 0, OFFSHORE)], new Set()).map((one) => one.id)).toEqual([4])
  })
})

describe('a city on the coast', () => {
  it('is a port from its founding, and an inland city is not', () => {
    const ground = shore()
    expect(besideWater(ground, MIDDLE)).toBe(true)
    expect(besideWater(ground, at(2, 4))).toBe(false)
    expect(newTown(ground, MIDDLE).port).toBe(true)
    expect(newTown(ground, at(2, 4)).port).toBe(false)
  })

  it('gets 1 Food more from every water hex once it has a Harbor', () => {
    const ground = shore()
    const plain = { ...town(MIDDLE), port: true }
    const harbored = { ...plain, buildings: plain.buildings.map((level, id) => (id === Building.Harbor ? 1 : level)) }
    expect(yieldFor(ground, plain, OFFSHORE)).toEqual(yieldOf(ground, OFFSHORE))
    expect(yieldFor(ground, harbored, OFFSHORE).food).toBe(yieldOf(ground, OFFSHORE).food + HARBOR_FOOD)
    expect(yieldFor(ground, harbored, DEEP).food).toBe(yieldOf(ground, DEEP).food + HARBOR_FOOD)
    // The land is as it was.
    expect(yieldFor(ground, harbored, at(3, 4))).toEqual(yieldOf(ground, at(3, 4)))
  })
})
