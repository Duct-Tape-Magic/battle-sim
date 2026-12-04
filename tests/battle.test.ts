import { describe, expect, it } from 'vitest'
import { Improvement } from '../src/data/improvements.ts'
import { Soldier } from '../src/data/soldiers.ts'
import { DUG_IN_PERCENT, RIVER_DEFENSE_PERCENT, Terrain } from '../src/data/terrain.ts'
import { seedFromString } from '../src/engine/core/rng.ts'
import { endTurn, unitById, unitsAt } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { attackHex, canAttack, oddsAgainst, oddsBetween, shelters, targetsOf } from '../src/engine/units/battle.ts'
import type { Battle } from '../src/engine/units/battle.ts'
import { moveUnit, reachOf } from '../src/engine/units/movement.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { battleText } from '../src/ui/battleText.ts'
import { at, field, game, MIDDLE, toward, unit } from './field.ts'

const EAST = at(5, 4)

/** The same fight with other luck, until it goes the way the test needs. */
function fight(ground: Ground, state: GameState, unitId: number, hex: number, won: boolean): Battle {
  for (let k = 0; k < 500; k++) {
    const battle = attackHex(ground, { ...state, rng: seedFromString(`luck ${k}`) }, unitId, hex)
    if (!battle) throw new Error('the attack was refused')
    if (battle.report.won === won) return battle
  }
  throw new Error('the fight never went that way')
}

describe('zones of control', () => {
  it('stop a unit stepping from beside an enemy to another hex beside an enemy', () => {
    const ground = field()
    const infantry = unit(0, 0, MIDDLE)
    const enemy = unit(1, 1, EAST)
    const reach = reachOf(ground, game(infantry, enemy), infantry)
    const northEast = toward(ground, MIDDLE, 1)
    const northWest = toward(ground, MIDDLE, 2)
    // Away from the enemy it steps freely.
    expect(reach.left[northWest]).toBe(1)
    expect(reach.left[toward(ground, MIDDLE, 3)]).toBe(1)
    // The hex beside both is reached only the long way round, by a hex out of the zone.
    expect(reach.from[northEast]).toBe(northWest)
    expect(reach.left[northEast]).toBe(0)
    expect(reach.from[toward(ground, MIDDLE, 5)]).toBe(toward(ground, MIDDLE, 4))
  })

  it('shut the way round altogether for a unit with one step to make', () => {
    const ground = field()
    const tired = { ...unit(0, 0, MIDDLE), movesLeft: 1 }
    const reach = reachOf(ground, game(tired, unit(1, 1, EAST)), tired)
    expect(reach.canStop[toward(ground, MIDDLE, 1)]).toBe(0)
    expect(reach.canStop[toward(ground, MIDDLE, 5)]).toBe(0)
    expect(reach.canStop[toward(ground, MIDDLE, 2)]).toBe(1)
  })

  it('let a unit come up beside an enemy from open country, and stop it going on round', () => {
    const ground = field()
    const cavalry = unit(0, 0, at(1, 4), Soldier.Cavalry, 'sabre-and-lance')
    const reach = reachOf(ground, game(cavalry, unit(1, 1, EAST)), cavalry)
    // Two steps to the hex beside the enemy, with Movement to spare.
    expect(reach.left[MIDDLE]).toBe(1)
    // But the hexes on round the enemy are entered from outside its zone, never from that hex.
    for (let d = 0; d < 6; d++) {
      const beside = toward(ground, EAST, d)
      if (reach.left[beside] < 0) continue
      const from = reach.from[beside]
      const fromBeside = [0, 1, 2, 3, 4, 5].some((k) => toward(ground, EAST, k) === from)
      expect(fromBeside).toBe(false)
    }
  })

  it('do not stop a unit joining its own side', () => {
    const ground = field()
    const infantry = unit(0, 0, MIDDLE)
    const northEast = toward(ground, MIDDLE, 1)
    const friend = unit(2, 0, northEast)
    const reach = reachOf(ground, game(infantry, unit(1, 1, EAST), friend), infantry)
    expect(reach.from[northEast]).toBe(MIDDLE)
    expect(reach.left[northEast]).toBe(1)
  })
})

describe('the odds of a fight', () => {
  it('are Attack against Defense', () => {
    const ground = field()
    const infantry = unit(0, 0, MIDDLE)
    const gun = unit(2, 0, MIDDLE, Soldier.Gunners, 'field-gun')
    const enemy = unit(1, 1, EAST)
    const even = oddsBetween(ground, infantry, enemy)
    expect(even).toMatchObject({ attack: 6, baseDefense: 4, defense: 4, chance: 0.6, bonuses: [] })
    expect(oddsBetween(ground, gun, enemy).chance).toBeCloseTo(3 / 4)
  })

  it('add up what helps the defender: the land, a fort, being dug in, a river', () => {
    const ground = field((map) => {
      map.terrain[EAST] = Terrain.Hills
      map.rivers[MIDDLE] |= 1 << 0
      map.rivers[EAST] |= 1 << 3
    })
    ground.development.improvements[EAST] = Improvement.Fort
    const infantry = unit(0, 0, MIDDLE)
    const enemy = { ...unit(1, 1, EAST), dugIn: true }
    const odds = oddsBetween(ground, infantry, enemy)
    expect(odds.bonuses).toEqual([
      { label: 'Hills', percent: 50 },
      { label: 'Fort', percent: 50 },
      { label: 'Dug in', percent: DUG_IN_PERCENT },
      { label: 'Across a river', percent: RIVER_DEFENSE_PERCENT },
    ])
    expect(odds.defense).toBe(12)
    expect(odds.chance).toBeCloseTo(1 / 3)
    // From a side the river does not run along, there is no river in it.
    const fromNorth = unit(2, 0, toward(ground, EAST, 2))
    expect(oddsBetween(ground, fromNorth, enemy).defense).toBe(10)
  })

  it('leave the river out where a road bridges it', () => {
    const ground = field((map) => {
      map.rivers[MIDDLE] |= 1 << 0
      map.rivers[EAST] |= 1 << 3
    })
    const infantry = unit(0, 0, MIDDLE)
    const enemy = unit(1, 1, EAST)
    expect(oddsBetween(ground, infantry, enemy).defense).toBe(6)
    ground.development.roads[MIDDLE] |= 1 << 0
    ground.development.roads[EAST] |= 1 << 3
    expect(oddsBetween(ground, infantry, enemy).defense).toBe(4)
  })

  it('are against the unit of the stack with the best Defense', () => {
    const ground = field()
    const infantry = unit(0, 0, MIDDLE)
    const line = unit(1, 1, EAST)
    const guards = unit(2, 1, EAST, Soldier.Guards)
    const gun = unit(3, 1, EAST, Soldier.Gunners, 'field-gun')
    expect(oddsAgainst(ground, game(infantry, gun, line, guards), infantry, EAST)?.defender.id).toBe(2)
    // Dug in, the plain infantry is as good as the Guards, and stood there first.
    const dug = { ...line, dugIn: true }
    expect(oddsAgainst(ground, game(infantry, gun, dug, guards), infantry, EAST)?.defender.id).toBe(1)
  })
})

describe('who may attack', () => {
  it('is a unit with Movement left and an Attack, beside a hex the other side holds', () => {
    const ground = field()
    const infantry = unit(0, 0, MIDDLE)
    const friend = unit(2, 0, toward(ground, MIDDLE, 3))
    const enemy = unit(1, 1, EAST)
    const far = unit(3, 1, at(7, 4))
    const state = game(infantry, enemy, friend, far)
    expect(targetsOf(ground, state, infantry)).toEqual([EAST])
    expect(canAttack(ground, state, infantry, friend.hex)).toBe(false)
    expect(canAttack(ground, state, infantry, far.hex)).toBe(false)
    expect(canAttack(ground, state, infantry, toward(ground, MIDDLE, 1))).toBe(false)
    expect(canAttack(ground, state, { ...infantry, movesLeft: 0 }, EAST)).toBe(false)
    // Half a point left after a road is enough.
    expect(canAttack(ground, state, { ...infantry, movesLeft: 0.5 }, EAST)).toBe(true)
    const settlers: Unit = { ...infantry, soldier: Soldier.Settlers, weapon: null }
    expect(canAttack(ground, state, settlers, EAST)).toBe(false)
    expect(attackHex(ground, state, 0, far.hex)).toBeNull()
    expect(attackHex(ground, state, 9, EAST)).toBeNull()
  })

  it('includes a unit that cannot enter the land it attacks', () => {
    const ground = field((map) => {
      map.terrain[EAST] = Terrain.Mountain
    })
    const gun = unit(0, 0, MIDDLE, Soldier.Gunners, 'field-gun')
    expect(targetsOf(ground, game(gun, unit(1, 1, EAST)), gun)).toEqual([EAST])
  })
})

describe('a fight', () => {
  it('won in the open destroys every unit on the hex, and the attacker stays where it is', () => {
    const ground = field()
    const cavalry = unit(0, 0, MIDDLE, Soldier.Cavalry, 'sabre-and-lance')
    const before = game(cavalry, unit(1, 1, EAST), unit(2, 1, EAST, Soldier.Guards), unit(3, 1, at(7, 4)))
    const { game: after, report } = fight(ground, before, 0, EAST, true)
    expect(report.defender.id).toBe(2)
    expect(report.sheltered).toBe(false)
    expect(report.destroyed.map((one) => one.id)).toEqual([2, 1])
    expect(report.stack.map((one) => one.id)).toEqual([1, 2])
    expect(after.units.map((one) => one.id)).toEqual([0, 3])
    expect(after.units[0]).toMatchObject({ hex: MIDDLE, movesLeft: 3, dugIn: false })
    // The luck has moved on, and the state before is as it was.
    expect(after.rng).not.toEqual(seedFromString('test'))
    expect(before.units).toHaveLength(4)
    expect(before.units[0].movesLeft).toBe(4)
  })

  it('won against a city or a fort destroys only the defender', () => {
    const ground = field()
    ground.development.improvements[EAST] = Improvement.Fort
    const north = toward(ground, MIDDLE, 2)
    ground.development.cityAt[north] = 0
    expect(shelters(ground, EAST)).toBe(true)
    expect(shelters(ground, north)).toBe(true)
    expect(shelters(ground, MIDDLE)).toBe(false)
    const gun = unit(0, 0, MIDDLE, Soldier.Gunners, 'field-gun')
    const state = game(
      gun,
      unit(1, 1, EAST),
      unit(2, 1, EAST, Soldier.Guards),
      unit(3, 1, north),
      unit(4, 1, north, Soldier.Cavalry, 'sabre-and-lance'),
    )
    const fort = fight(ground, state, 0, EAST, true)
    expect(fort.report.sheltered).toBe(true)
    expect(fort.report.destroyed.map((one) => one.id)).toEqual([2])
    expect(unitsAt(fort.game, EAST).map((one) => one.id)).toEqual([1])
    const city = fight(ground, state, 0, north, true)
    expect(city.report.destroyed.map((one) => one.id)).toEqual([3])
    expect(unitsAt(city.game, north).map((one) => one.id)).toEqual([4])
  })

  it('lost destroys the attacker and nobody else', () => {
    const ground = field()
    const infantry = unit(0, 0, MIDDLE)
    const beside = unit(4, 0, MIDDLE)
    const state = game(infantry, beside, unit(1, 1, EAST), unit(2, 1, EAST, Soldier.Guards))
    const { game: after, report } = fight(ground, state, 0, EAST, false)
    expect(report.destroyed.map((one) => one.id)).toEqual([0])
    expect(after.units.map((one) => one.id)).toEqual([4, 1, 2])
    expect(unitById(after, 4)).toBe(beside)
  })

  it('costs one point of Movement, so a fast unit may attack again', () => {
    const ground = field()
    const cavalry = unit(0, 0, MIDDLE, Soldier.Cavalry, 'sabre-and-lance')
    const west = toward(ground, MIDDLE, 3)
    let state = game(cavalry, unit(1, 1, EAST), unit(2, 1, west))
    state = fight(ground, state, 0, EAST, true).game
    expect(unitById(state, 0)?.movesLeft).toBe(3)
    state = fight(ground, state, 0, west, true).game
    expect(unitById(state, 0)?.movesLeft).toBe(2)
    expect(state.units).toHaveLength(1)
    // A unit with less than a point left attacks all the same, and is then spent.
    const tired = { ...unit(0, 0, MIDDLE), movesLeft: 0.5 }
    const last = fight(ground, game(tired, unit(1, 1, EAST)), 0, EAST, true).game
    expect(unitById(last, 0)?.movesLeft).toBe(0)
    expect(attackHex(ground, last, 0, EAST)).toBeNull()
  })

  it('is won as often as the odds say', () => {
    const ground = field()
    const gun = unit(0, 0, MIDDLE, Soldier.Gunners, 'field-gun')
    const state = game(gun, { ...unit(1, 1, EAST, Soldier.Guards), dugIn: true })
    // Attack 12 against Defense 6 and a half again: 12 in 21.
    let wins = 0
    const fights = 4000
    for (let k = 0; k < fights; k++) {
      const battle = attackHex(ground, { ...state, rng: seedFromString(`fight ${k}`) }, 0, EAST)
      if (battle?.report.won) wins++
    }
    expect(wins / fights).toBeGreaterThan(12 / 21 - 0.03)
    expect(wins / fights).toBeLessThan(12 / 21 + 0.03)
  })

  it('goes the same way every time from the same state', () => {
    const ground = field()
    const state = game(unit(0, 0, MIDDLE), unit(1, 1, EAST))
    expect(attackHex(ground, state, 0, EAST)).toEqual(attackHex(ground, state, 0, EAST))
  })
})

describe('digging in', () => {
  it('happens to a unit that neither moved nor attacked in a turn, and ends when it does', () => {
    const ground = field()
    const stays = unit(0, 0, at(1, 1))
    const moves = unit(1, 0, at(1, 7))
    const attacks = unit(2, 0, MIDDLE, Soldier.Gunners, 'field-gun')
    let state = game(stays, moves, attacks, unit(3, 1, EAST), unit(4, 1, at(7, 7)))
    const moved = moveUnit(ground, state, 1, toward(ground, moves.hex, 0))
    if (!moved) throw new Error('the move was refused')
    state = endTurn(fight(ground, moved.game, 2, EAST, true).game)
    expect(state.units.map((one) => [one.id, one.dugIn])).toEqual([
      [0, true],
      [1, false],
      [2, false],
      [4, true],
    ])
    // A turn of rest digs the others in; a move brings the first one out.
    state = endTurn(state)
    expect(state.units.every((one) => one.dugIn)).toBe(true)
    const out = moveUnit(ground, state, 0, toward(ground, stays.hex, 0))
    expect(out?.game.units[0].dugIn).toBe(false)
  })
})

describe('the battle report', () => {
  it('says who attacked whom, with the numbers, and who was destroyed', () => {
    const ground = field((map) => {
      map.terrain[EAST] = Terrain.Hills
    })
    const cavalry = unit(0, 0, MIDDLE, Soldier.Cavalry, 'sabre-and-lance')
    const state = game(cavalry, unit(1, 1, EAST), { ...unit(2, 1, EAST, Soldier.Guards), dugIn: true })
    const won = battleText(fight(ground, state, 0, EAST, true).report, 0, 'city')
    expect(won).toEqual({
      title: 'Victory',
      playerWon: true,
      opening: 'Your Cavalry with sabre and lance attacked enemy Guards with musket.',
      attack: '9',
      defense: '12 (6, hills +50%, dug in +50%)',
      chance: '43%',
      outcome: 'Enemy Guards with musket was destroyed, and the other unit on the hex with it.',
    })
    const lost = battleText(fight(ground, state, 0, EAST, false).report, 0, 'city')
    expect(lost.title).toBe('Defeat')
    expect(lost.outcome).toBe('Your Cavalry with sabre and lance was destroyed.')
    // Seen from the other side, the same fights read the other way round.
    const theirs = battleText(fight(ground, state, 0, EAST, false).report, 1, 'city')
    expect(theirs.title).toBe('Victory')
    expect(theirs.opening).toBe('Enemy Cavalry with sabre and lance attacked your Guards with musket.')
  })

  it('says when a city or fort saved the rest of the stack, and keeps it short for a lone defender', () => {
    const ground = field()
    ground.development.improvements[EAST] = Improvement.Fort
    const gun = unit(0, 0, MIDDLE, Soldier.Gunners, 'field-gun')
    const three = game(gun, unit(1, 1, EAST), unit(2, 1, EAST), unit(3, 1, EAST))
    const fort = battleText(fight(ground, three, 0, EAST, true).report, 0, 'fort')
    expect(fort.defense).toBe('6 (4, fort +50%)')
    expect(fort.outcome).toBe('Enemy Infantry with musket was destroyed. The fort saved the other 2 units on the hex.')
    const west = toward(ground, MIDDLE, 3)
    const alone = battleText(fight(ground, game(gun, unit(1, 1, west)), 0, west, true).report, 0, 'city')
    expect(alone.defense).toBe('4')
    expect(alone.outcome).toBe('Enemy Infantry with musket was destroyed.')
  })
})
