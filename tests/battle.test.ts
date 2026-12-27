import { describe, expect, it } from 'vitest'
import { Improvement } from '../src/data/improvements.ts'
import { Soldier } from '../src/data/soldiers.ts'
import { DUG_IN_PERCENT, Terrain } from '../src/data/terrain.ts'
import { seedFromString } from '../src/engine/core/rng.ts'
import { endTurn, unitById, unitsAt } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { attackHex, canAttack, oddsAgainst, oddsBetween, shelters, targetsOf } from '../src/engine/units/battle.ts'
import type { Battle } from '../src/engine/units/battle.ts'
import { fortifyRested, setFortified } from '../src/engine/units/fortify.ts'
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
    const cavalry = unit(0, 0, at(1, 4), Soldier.Attacker, 'sabre-and-pistol')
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
    const gun = unit(2, 0, MIDDLE, Soldier.Attacker, 'cannon')
    const enemy = unit(1, 1, EAST)
    const even = oddsBetween(ground, infantry, enemy)
    // Attackers with muskets: Attack 5 and a half again. The enemy's Defense is the musket's own, 13.
    expect(even).toMatchObject({ attack: 7.5, baseDefense: 13, defense: 13, bonuses: [] })
    expect(even.chance).toBeCloseTo(7.5 / 20.5)
    // The cannon's 24 and a half again.
    expect(oddsBetween(ground, gun, enemy).chance).toBeCloseTo(36 / 49)
  })

  it('add up what helps the defender: the land, a fort, being fortified, and nothing for a river', () => {
    // A river runs through both hexes, from the attacker's to the defender's.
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
      { label: 'Fortified', percent: DUG_IN_PERCENT },
    ])
    // Defense 13 and three halves more: 32.5. The river is not in it.
    expect(odds.defense).toBe(32.5)
    expect(odds.chance).toBeCloseTo(7.5 / 40)
    // From a hex with no river it is the same fight.
    const fromNorth = unit(2, 0, toward(ground, EAST, 2))
    const north = oddsBetween(ground, fromNorth, enemy)
    expect(north.bonuses).toEqual(odds.bonuses)
    expect(north.defense).toBe(32.5)
  })

  it('add a fort to a mountain, and the rest of a stack in it is not lost', () => {
    const ground = field((map) => {
      map.terrain[EAST] = Terrain.Mountain
    })
    ground.development.improvements[EAST] = Improvement.Fort
    const odds = oddsBetween(ground, unit(0, 0, MIDDLE), unit(1, 1, EAST))
    expect(odds.bonuses).toEqual([
      { label: 'Mountain', percent: 100 },
      { label: 'Fort', percent: 50 },
    ])
    // The musket's 13, and half as much again on top of double.
    expect(odds.defense).toBe(32.5)
    expect(shelters(ground, EAST)).toBe(true)
  })

  it('give the defender nothing for a river, road or no road', () => {
    const ground = field((map) => {
      map.rivers[MIDDLE] |= 1 << 0
      map.rivers[EAST] |= 1 << 3
    })
    const infantry = unit(0, 0, MIDDLE)
    const enemy = unit(1, 1, EAST)
    // On dry land: Attack 7.5 against the musket's own Defense of 13.
    const dry = oddsBetween(field(), infantry, enemy)
    expect(dry).toMatchObject({ attack: 7.5, defense: 13, bonuses: [] })
    expect(dry.chance).toBeCloseTo(7.5 / 20.5)
    // On the river the odds are the same, down to the last number,
    expect(oddsBetween(ground, infantry, enemy)).toEqual(dry)
    // and the same again with a road along it, and whichever of the two attacks.
    ground.development.roads[MIDDLE] |= 1 << 0
    ground.development.roads[EAST] |= 1 << 3
    expect(oddsBetween(ground, infantry, enemy)).toEqual(dry)
    expect(oddsBetween(ground, enemy, infantry)).toEqual(oddsBetween(field(), enemy, infantry))
    // So does the game, which finds the defender itself.
    const state = game(infantry, enemy)
    expect(oddsAgainst(ground, state, infantry, EAST)).toEqual(oddsAgainst(field(), state, infantry, EAST))
  })

  it('are against the unit of the stack with the best Defense', () => {
    const ground = field()
    const infantry = unit(0, 0, MIDDLE)
    const line = unit(1, 1, EAST)
    const guards = unit(2, 1, EAST, Soldier.Defender)
    const gun = unit(3, 1, EAST, Soldier.Attacker, 'cannon')
    expect(oddsAgainst(ground, game(infantry, gun, line, guards), infantry, EAST)?.defender.id).toBe(2)
    // Dug in, the plain infantry is as good as the Guards, and stood there first.
    const dug = { ...line, dugIn: true }
    expect(oddsAgainst(ground, game(infantry, gun, dug, guards), infantry, EAST)?.defender.id).toBe(1)
  })
})

describe('Rangers', () => {
  const MOUNTAIN = toward(field(), MIDDLE, 3)
  const ground = field((map) => {
    map.terrain[MIDDLE] = Terrain.Hills
    map.terrain[MOUNTAIN] = Terrain.Mountain
    map.terrain[EAST] = Terrain.Forest
  })
  const enemy = (hex: number): Unit => unit(9, 1, hex)

  it('double their Attack when they attack from hills, and treble it from a mountain', () => {
    const onHills = unit(0, 0, MIDDLE, Soldier.Ranger)
    const north = toward(ground, MIDDLE, 1)
    const fromHills = oddsBetween(ground, onHills, enemy(north))
    expect(fromHills.attackBonuses).toEqual([{ label: 'Rangers from hills', percent: 100 }])
    expect(fromHills).toMatchObject({ baseAttack: 5, attack: 10 })
    const onMountain = unit(1, 0, MOUNTAIN, Soldier.Ranger)
    const fromMountain = oddsBetween(ground, onMountain, enemy(toward(ground, MOUNTAIN, 3)))
    expect(fromMountain.attackBonuses).toEqual([{ label: 'Rangers from a mountain', percent: 200 }])
    expect(fromMountain).toMatchObject({ baseAttack: 5, attack: 15 })
  })

  it('gain nothing from any other land, and nothing from the land their enemy stands on', () => {
    const inForest = unit(0, 0, EAST, Soldier.Ranger)
    expect(oddsBetween(ground, inForest, enemy(toward(ground, EAST, 0))).attackBonuses).toEqual([])
    const onGrass = unit(1, 0, toward(ground, MIDDLE, 1), Soldier.Ranger)
    // The enemy on the hills is helped by them as any defender is; the Rangers below are not.
    const uphill = oddsBetween(ground, onGrass, enemy(MIDDLE))
    expect(uphill.attackBonuses).toEqual([])
    expect(uphill.bonuses).toEqual([{ label: 'Hills', percent: 50 }])
  })

  it('are the only ones who do, and defend on high ground as anyone does', () => {
    const north = toward(ground, MIDDLE, 1)
    for (const soldier of [Soldier.Defender, Soldier.Attacker]) {
      expect(oddsBetween(ground, unit(0, 0, MIDDLE, soldier), enemy(north)).attackBonuses).toEqual([])
    }
    const held = oddsBetween(ground, enemy(north), unit(0, 0, MIDDLE, Soldier.Ranger))
    expect(held.bonuses).toEqual([{ label: 'Hills', percent: 50 }])
    expect(held).toMatchObject({ baseDefense: 13, defense: 19.5 })
  })

  it('show what the high ground added in the report', () => {
    const state = game(unit(0, 0, MIDDLE, Soldier.Ranger), unit(1, 1, toward(ground, MIDDLE, 1)))
    const battle = attackHex(ground, state, 0, toward(ground, MIDDLE, 1))
    if (!battle) throw new Error('no fight')
    const text = battleText(battle.report, 0, 'city')
    expect(text.attack).toBe('10 (5, rangers from hills +100%)')
    // 10 against the musket's 13.
    expect(text.chance).toBe('43%')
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
    // A third of a point left after a road is enough.
    expect(canAttack(ground, state, { ...infantry, movesLeft: 1 / 3 }, EAST)).toBe(true)
    const settlers: Unit = { ...infantry, soldier: Soldier.Settlers, weapon: null }
    expect(canAttack(ground, state, settlers, EAST)).toBe(false)
    expect(attackHex(ground, state, 0, far.hex)).toBeNull()
    expect(attackHex(ground, state, 9, EAST)).toBeNull()
  })

  it('includes a unit that cannot enter the land it attacks', () => {
    const ground = field((map) => {
      map.terrain[EAST] = Terrain.Mountain
    })
    const gun = unit(0, 0, MIDDLE, Soldier.Attacker, 'cannon')
    expect(targetsOf(ground, game(gun, unit(1, 1, EAST)), gun)).toEqual([EAST])
  })
})

describe('a fight', () => {
  it('won in the open destroys every unit on the hex, and the attacker stays where it is', () => {
    const ground = field()
    const cavalry = unit(0, 0, MIDDLE, Soldier.Attacker, 'sabre-and-pistol')
    const before = game(cavalry, unit(1, 1, EAST), unit(2, 1, EAST, Soldier.Defender), unit(3, 1, at(7, 4)))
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
    const gun = unit(0, 0, MIDDLE, Soldier.Attacker, 'cannon')
    const state = game(
      gun,
      unit(1, 1, EAST),
      unit(2, 1, EAST, Soldier.Defender),
      unit(3, 1, north),
      unit(4, 1, north, Soldier.Attacker, 'sabre-and-pistol'),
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
    const state = game(infantry, beside, unit(1, 1, EAST), unit(2, 1, EAST, Soldier.Defender))
    const { game: after, report } = fight(ground, state, 0, EAST, false)
    expect(report.destroyed.map((one) => one.id)).toEqual([0])
    expect(after.units.map((one) => one.id)).toEqual([4, 1, 2])
    expect(unitById(after, 4)).toBe(beside)
  })

  it('costs one point of Movement, so a fast unit may attack again', () => {
    const ground = field()
    const cavalry = unit(0, 0, MIDDLE, Soldier.Attacker, 'sabre-and-pistol')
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
    const gun = unit(0, 0, MIDDLE, Soldier.Attacker, 'cannon')
    const state = game(gun, { ...unit(1, 1, EAST, Soldier.Defender), dugIn: true })
    // Attack 36 against Defense 19.5 and a half again: 36 in 65.25.
    let wins = 0
    const fights = 4000
    for (let k = 0; k < fights; k++) {
      const battle = attackHex(ground, { ...state, rng: seedFromString(`fight ${k}`) }, 0, EAST)
      if (battle?.report.won) wins++
    }
    expect(wins / fights).toBeGreaterThan(36 / 65.25 - 0.03)
    expect(wins / fights).toBeLessThan(36 / 65.25 + 0.03)
  })

  it('goes the same way every time from the same state', () => {
    const ground = field()
    const state = game(unit(0, 0, MIDDLE), unit(1, 1, EAST))
    expect(attackHex(ground, state, 0, EAST)).toEqual(attackHex(ground, state, 0, EAST))
  })
})

describe('fortifying', () => {
  it('is an order: it counts for a unit that neither moved nor attacked in the turn, and ends with the next order', () => {
    const ground = field()
    const stays = unit(0, 0, at(1, 1))
    const moves = unit(1, 0, at(1, 7))
    const attacks = unit(2, 0, MIDDLE, Soldier.Attacker, 'cannon')
    const idle = unit(4, 1, at(7, 7))
    let state = game(stays, moves, attacks, unit(3, 1, EAST), idle)
    const moved = moveUnit(ground, state, 1, toward(ground, moves.hex, 0))
    if (!moved) throw new Error('the move was refused')
    state = fight(ground, moved.game, 2, EAST, true).game
    // Every unit but the last is told to fortify: the one that stood still, the one that moved, the one that attacked.
    for (const id of [0, 1, 2]) state = setFortified(state, id, true)
    expect(unitById(state, 0)).toMatchObject({ fortified: true, movesLeft: 2 })
    state = endTurn(state)
    expect(state.units.map((one) => [one.id, one.fortified, one.dugIn])).toEqual([
      [0, true, true],
      [1, true, false],
      [2, true, false],
      // A unit that stands still without the order gets nothing.
      [4, false, false],
    ])
    // A turn of rest later all three count; a move brings the first one out, and so does waking it.
    state = endTurn(state)
    expect(state.units.map((one) => one.dugIn)).toEqual([true, true, true, false])
    const out = moveUnit(ground, state, 0, toward(ground, stays.hex, 0))
    expect(out?.game.units[0]).toMatchObject({ fortified: false, dugIn: false })
    expect(unitById(setFortified(state, 1, false), 1)).toMatchObject({ fortified: false, dugIn: false })
  })

  it('is what a rival does with every land unit that stood still in its turn', () => {
    const marched = { ...unit(1, 1, at(7, 7)), movesLeft: 1 }
    const state = fortifyRested(game(unit(0, 1, at(1, 1)), marched, unit(2, 0, MIDDLE)), 1)
    expect(state.units.map((one) => one.fortified)).toEqual([true, false, false])
    expect(endTurn(state).units.map((one) => one.dugIn)).toEqual([true, false, false])
  })

  it('is what a rival does with a unit that ends its turn in a city of its own, though it marched in this turn', () => {
    const marched = { ...unit(1, 1, at(7, 7)), movesLeft: 1 }
    const held = { ...game(unit(0, 1, at(1, 1)), marched), cities: [[], [at(7, 7)]] }
    const state = fortifyRested(held, 1)
    expect(state.units.map((one) => one.fortified)).toEqual([true, true])
    // The +50% still waits until it has stood a whole turn.
    expect(endTurn(state).units.map((one) => one.dugIn)).toEqual([true, false])
  })
})

describe('the battle report', () => {
  it('says who attacked whom, with the numbers, and who was destroyed', () => {
    const ground = field((map) => {
      map.terrain[EAST] = Terrain.Hills
    })
    const cavalry = unit(0, 0, MIDDLE, Soldier.Attacker, 'sabre-and-pistol')
    const state = game(cavalry, unit(1, 1, EAST), { ...unit(2, 1, EAST, Soldier.Defender), dugIn: true })
    const won = battleText(fight(ground, state, 0, EAST, true).report, 0, 'city')
    expect(won).toEqual({
      title: 'Victory',
      playerWon: true,
      opening: 'Your Attackers with sabre and pistol attacked enemy Defenders with musket.',
      attack: '30',
      defense: '39 (19.5, hills +50%, fortified +50%)',
      chance: '43%',
      // Two units beaten are two wins, and two wins are a level.
      outcome: 'Enemy Defenders with musket was destroyed, and the other unit on the hex with it. Your unit is promoted to Veteran.',
    })
    const lost = battleText(fight(ground, state, 0, EAST, false).report, 0, 'city')
    expect(lost.title).toBe('Defeat')
    expect(lost.outcome).toBe('Your Attackers with sabre and pistol was destroyed.')
    // Seen from the other side, the same fights read the other way round.
    const theirs = battleText(fight(ground, state, 0, EAST, false).report, 1, 'city')
    expect(theirs.title).toBe('Victory')
    expect(theirs.opening).toBe('Enemy Attackers with sabre and pistol attacked your Defenders with musket.')
  })

  it('says when a city or fort saved the rest of the stack, and keeps it short for a lone defender', () => {
    const ground = field()
    ground.development.improvements[EAST] = Improvement.Fort
    const gun = unit(0, 0, MIDDLE, Soldier.Attacker, 'cannon')
    const three = game(gun, unit(1, 1, EAST), unit(2, 1, EAST), unit(3, 1, EAST))
    const fort = battleText(fight(ground, three, 0, EAST, true).report, 0, 'fort')
    expect(fort.defense).toBe('19.5 (13, fort +50%)')
    expect(fort.outcome).toBe('Enemy Attackers with musket was destroyed. The fort saved the other 2 units on the hex.')
    const west = toward(ground, MIDDLE, 3)
    const alone = battleText(fight(ground, game(gun, unit(1, 1, west)), 0, west, true).report, 0, 'city')
    expect(alone.defense).toBe('13')
    expect(alone.outcome).toBe('Enemy Attackers with musket was destroyed.')
  })
})
