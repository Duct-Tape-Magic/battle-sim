import { describe, expect, it } from 'vitest'
import { DISCOVERIES, discoveryDef } from '../src/data/discoveries.ts'
import { Improvement } from '../src/data/improvements.ts'
import { RAIL_PERCENT } from '../src/data/land.ts'
import { RAIL_TURNS, ROAD_STEP, Route } from '../src/data/routes.ts'
import { Soldier } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { AIRCRAFT_ATTACKS, AIRCRAFT_REFUEL, AIRCRAFT_TURNS, ANTI_AIRCRAFT_PERCENT, attacksOf, FIGHTER_PERCENT, FIGHTERS, GONE_WEAPON, HANGAR, WEAPONS, weaponByKey, weaponsNow } from '../src/data/weapons.ts'
import { aircraftFor, aircraftOrder, airPlan, betterAircraft, wantsAntiAircraft, wantsCarrier } from '../src/engine/ai/air.ts'
import { navyPlan } from '../src/engine/ai/economy.ts'
import { playSide } from '../src/engine/ai/skirmishAi.ts'
import { orderBar, rearmBar } from '../src/engine/city/build.ts'
import { yieldOf } from '../src/engine/city/city.ts'
import { seedFromString } from '../src/engine/core/rng.ts'
import { startSide } from '../src/engine/city/turn.ts'
import { allAt, aloftAt, groundAfter, holderOf, refillPrice, refuelPrice, refuelSide, restSide, roomToLand, runsOut, strandedOf, townAt, turnsFromLoss, unitById, unitsAt } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { sightOf } from '../src/engine/game/sight.ts'
import { canTakeRail, routeAt, wreckableAt } from '../src/engine/map/development.ts'
import { bringsOf, learn } from '../src/engine/science/science.ts'
import { baseDistance, basesFor, basesOf, bombCity, bombTargets, canFly, getsHome, mayBomb, razeCity } from '../src/engine/units/air.ts'
import type { Bombing } from '../src/engine/units/air.ts'
import { adrift, attackHex, canAttack, oddsAgainst, rangeOf, targetsOf } from '../src/engine/units/battle.ts'
import type { Battle } from '../src/engine/units/battle.ts'
import { setFortified } from '../src/engine/units/fortify.ts'
import { moveUnit, reachOf, stepCost } from '../src/engine/units/movement.ts'
import { orderWork, worksFor } from '../src/engine/units/settlers.ts'
import { airTurns, attacksLeft, fliesAway, hangarOf, isAircraft, isAloft, isFighter, mobilityOf, standsAs, strikesAir } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { battleText } from '../src/ui/battleText.ts'
import { at, field, game, KNOWN, MIDDLE, settle, settlers, toward, town, unit } from './field.ts'

const plane = (id: number, owner: number, hex: number, weapon = 'bomber'): Unit => unit(id, owner, hex, Soldier.Operator, weapon)
const ship = (id: number, owner: number, hex: number, weapon = 'aircraft-carrier'): Unit => unit(id, owner, hex, Soldier.Operator, weapon)

/** Nation 0 holds a city in the west, nation 1 one in the east, on the middle row. */
const WEST = at(0, 4)
const EAST = at(8, 4)
function twoCities(ground: Ground, ...units: Unit[]): { ground: Ground; state: GameState } {
  return {
    ground: settle(ground, WEST, EAST),
    state: { ...game(...units), home: [WEST, EAST], cities: [[WEST], [EAST]], towns: [town(WEST), town(EAST)] },
  }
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

function bomb(ground: Ground, state: GameState, unitId: number, hex: number, won: boolean): Bombing {
  for (let k = 0; k < 500; k++) {
    const bombing = bombCity(ground, { ...state, rng: seedFromString(`luck ${k}`) }, unitId, hex)
    if (!bombing) throw new Error('the bombing was refused')
    if (bombing.report.won === won) return bombing
  }
  throw new Error('the bombing never went that way')
}

describe('the aircraft', () => {
  it('are four, flown by Aircrew: two bombers, the support plane and the attack helicopter', () => {
    const aircraft = weaponsNow().filter((weapon) => weapon.kind === 'aircraft')
    expect(aircraft.map((weapon) => weapon.key)).toEqual(['bomber', 'jet-bomber', 'support-plane', 'attack-helicopter'])
    expect(aircraft.map((weapon) => weapon.name)).toEqual(['Bomber', 'Modern bomber', 'Support plane', 'Attack helicopter'])
    expect(aircraft.map((weapon) => [weapon.attack, weapon.defense, weapon.movement, weapon.cost])).toEqual([[33, 24, 8, 250], [69, 41, 10, 800], [0, 30, 8, 300], [24, 24, 4, 600]])
    // The two fighters went on 14 December 2026: the attack helicopter took their place. The rules for a fighter stay, for no weapon made now.
    expect(FIGHTERS).toEqual(['fighter', 'jet-fighter'])
    expect(FIGHTERS.map((key) => weaponByKey(key).discovery)).toEqual([GONE_WEAPON, GONE_WEAPON])
    // The biplane is no longer made (decision 198): it keeps its place in the table, and no list has it.
    expect(WEAPONS).toHaveLength(41)
    // The rocket launcher went the same way on 12 December 2026.
    // (34 since the submarine, the ironclad, the transport and the two fighters went and the attack helicopter came, on 14 December 2026.)
    expect(weaponsNow()).toHaveLength(34)
    expect(weaponByKey('rocket-launcher').discovery).toBe(GONE_WEAPON)
    expect(weaponByKey('biplane').discovery).toBe(GONE_WEAPON)
    expect(isAircraft(plane(0, 0, WEST))).toBe(true)
    expect(isFighter(plane(0, 0, WEST, 'fighter'))).toBe(true)
    expect(isFighter(plane(0, 0, WEST))).toBe(false)
    expect(isAircraft(unit(0, 0, WEST))).toBe(false)
    expect(standsAs(plane(0, 0, WEST))).toBe('aircraft')
    expect(mobilityOf(plane(0, 0, WEST))).toBeNull()
    expect(rangeOf(plane(0, 0, WEST, 'fighter'))).toBe(8)
    expect(rangeOf(unit(0, 0, WEST))).toBe(0)
  })

  it('come with four discoveries, each its own, and the carrier with Naval aviation', () => {
    // (The user, 14 December 2026: "The aircraft discoveries should be flight, which brings the bomber. Then helicopter, which
    // brings the heli. Then heavy aircraft, which brings the support plane. Then jet engine, which brings the modern bomber. Get
    // rid of the filler. No more heavy jets. allow anti-aircraft gun with flight. Allow air defense With Heavy aircraft. Delete rocketry.")
    expect(bringsOf('flight')).toEqual(['Anti-aircraft gun', 'Bomber'])
    expect(bringsOf('helicopter')).toEqual(['Attack helicopter'])
    expect(bringsOf('heavy-aircraft')).toEqual(['Support plane', 'Air defense'])
    expect(bringsOf('jet-engine')).toEqual(['Modern bomber'])
    expect(discoveryDef('helicopter')).toMatchObject({ name: 'The helicopter', needs: ['flight'] })
    expect(discoveryDef('heavy-aircraft')).toMatchObject({ name: 'Heavy aircraft', needs: ['helicopter', 'radio'] })
    expect(discoveryDef('jet-engine').needs).toEqual(['heavy-aircraft', 'combined-arms'])
    for (const gone of ['metal-aircraft', 'rocketry', 'heavy-jets']) expect(DISCOVERIES.map((one) => one.key)).not.toContain(gone)
    expect(bringsOf('naval-aviation')).toEqual(['Aircraft carrier'])
  })

  it('are flown by Operators only, and Operators carry nothing a soldier holds', () => {
    const { state } = twoCities(field())
    const knowing = learn(learn(learn(state, 0, 'engine'), 0, 'flight'), 0, 'steel')
    const fighter = weaponByKey('bomber').id
    expect(orderBar(state, 0, WEST, { kind: 'unit', soldier: Soldier.Operator, weapon: fighter })).toBe('not yet discovered')
    expect(orderBar(knowing, 0, WEST, { kind: 'unit', soldier: Soldier.Operator, weapon: fighter })).toBe('')
    expect(orderBar(knowing, 0, WEST, { kind: 'unit', soldier: Soldier.Attacker, weapon: fighter })).toBe('only Operators run a machine')
    expect(orderBar(knowing, 0, WEST, { kind: 'unit', soldier: Soldier.Operator, weapon: weaponByKey('musket').id })).toBe('Operators run only vehicles, ships and aircraft')
    // A fighter is no longer made: nobody can order one, whatever the nation knows.
    expect(orderBar(knowing, 0, WEST, { kind: 'unit', soldier: Soldier.Operator, weapon: weaponByKey('fighter').id })).not.toBe('')
    const one = { ...knowing, units: [plane(0, 0, WEST), unit(1, 0, WEST)] }
    expect(rearmBar(one, 1, fighter)).toBe('only Operators run a machine')
    expect(rearmBar(one, 0, weaponByKey('musket').id)).toBe('Operators run only vehicles, ships and aircraft')
    expect(rearmBar(one, 0, weaponByKey('chariot').id)).toBe('an aircraft is re-armed as an aircraft')
  })

  it('stand any number to a city and nowhere else on land, and get nothing from fortifying', () => {
    const { state } = twoCities(field(), unit(0, 0, WEST), unit(1, 0, WEST), unit(2, 0, WEST), plane(3, 0, WEST))
    expect(roomToLand(state, 0, WEST)).toBe(Infinity)
    expect(roomToLand(state, 0, EAST)).toBe(0)
    expect(roomToLand(state, 0, MIDDLE)).toBe(0)
    const rested = restSide(setFortified(setFortified(state, 0, true), 3, true), 0)
    expect(unitById(rested, 0)!.dugIn).toBe(true)
    expect(unitById(rested, 3)!.fortified).toBe(true)
    expect(unitById(rested, 3)!.dugIn).toBe(false)
  })
})

describe('an aircraft over the map', () => {
  const OUT = at(3, 4)
  const ids = (units: readonly Unit[]): number[] => units.map((one) => one.id)

  it('flies a hex for each point of Movement over land and sea and over whatever stands there, and may not end over another nation', () => {
    expect(AIRCRAFT_TURNS).toEqual({ fighter: 1, bomber: 2, 'jet-fighter': 2, 'jet-bomber': 3, 'support-plane': 4, 'attack-helicopter': Infinity })
    expect(['fighter', 'bomber', 'jet-fighter', 'jet-bomber'].map((key) => weaponByKey(key).movement)).toEqual([8, 8, 14, 10])
    expect(airTurns(plane(0, 0, WEST))).toBe(2)
    expect(airTurns(unit(0, 0, WEST))).toBe(0)
    const sea = field((map) => {
      for (let row = 0; row < 9; row++) map.terrain[at(2, row)] = Terrain.Ocean
      map.terrain[OUT] = Terrain.Mountain
    })
    const { ground, state } = twoCities(sea, plane(0, 0, WEST, 'fighter'), unit(1, 1, at(1, 4)), unit(2, 0, at(5, 4)))
    const reach = reachOf(ground, state, state.units[0])
    // Eight hexes, whatever the land and whoever stands on the way; the far corner is ten off.
    expect(reach.left[at(7, 4)]).toBe(1)
    expect(reach.left[at(8, 0)]).toBe(-1)
    expect(reach.canStop[at(2, 4)]).toBe(1)
    expect(reach.canStop[OUT]).toBe(1)
    expect(reach.canStop[at(5, 4)]).toBe(1)
    // Not over an enemy unit, and not over another nation's city.
    expect(reach.canStop[at(1, 4)]).toBe(0)
    const jet = plane(0, 0, WEST, 'jet-fighter')
    const far = reachOf(ground, { ...state, units: [jet] }, jet)
    expect(far.left[EAST]).toBe(6)
    expect(far.canStop[EAST]).toBe(0)
    const flown = moveUnit(ground, state, 0, OUT)!
    expect(flown.path).toHaveLength(4)
    expect(unitById(flown.game, 0)).toMatchObject({ hex: OUT, movesLeft: 5, aloft: 0 })
    // In the air it stands on no hex.
    expect(isAloft(unitById(flown.game, 0)!)).toBe(true)
    expect(unitsAt(flown.game, OUT)).toEqual([])
    expect(ids(aloftAt(flown.game, OUT))).toEqual([0])
    expect(ids(allAt(flown.game, OUT))).toEqual([0])
  })

  it('must be back at a base within its turns in the air, and is lost if it ends the last of them away from one', () => {
    const { ground, state } = twoCities(field(), plane(0, 0, WEST, 'jet-fighter'), plane(1, 0, WEST, 'fighter'), plane(2, 0, WEST, 'jet-bomber'))
    let out = state
    for (const id of [0, 1, 2]) out = moveUnit(ground, out, id, OUT)!.game
    // A fighter has one turn: the one it took off in. A modern fighter has two, a modern bomber three.
    expect(runsOut(out, unitById(out, 1)!)).toBe(true)
    expect(runsOut(out, unitById(out, 0)!)).toBe(false)
    expect([0, 1, 2].map((id) => turnsFromLoss(unitById(out, id)!))).toEqual([2, 1, 3])
    expect(ids(strandedOf(out, 0))).toEqual([1])
    const night = restSide(out, 0)
    expect(unitById(night, 1)).toBeNull()
    expect(unitById(night, 0)).toMatchObject({ hex: OUT, aloft: 1, movesLeft: 14 })
    expect(runsOut(night, unitById(night, 0)!)).toBe(true)
    // The fighter flies home and lands, with the Movement it has left; taking off again is a new flight.
    const home = moveUnit(ground, night, 0, WEST)!
    expect(isAloft(unitById(home.game, 0)!)).toBe(false)
    expect(unitById(home.game, 0)!.movesLeft).toBe(11)
    expect(runsOut(home.game, unitById(home.game, 0)!)).toBe(false)
    expect(unitById(moveUnit(ground, home.game, 0, at(1, 4))!.game, 0)!.aloft).toBe(0)
    // Left out a second night the fighter is lost, and the bomber after its third.
    const second = restSide(night, 0)
    expect(unitById(second, 0)).toBeNull()
    expect(unitById(second, 2)).toMatchObject({ aloft: 2 })
    expect(unitById(restSide(second, 0), 2)).toBeNull()
    // The other nation's turn counts nothing.
    expect(unitById(restSide(out, 1), 1)).toMatchObject({ aloft: 0 })
  })

  it('lands at any base it ends its move on, and the bases it can reach are told', () => {
    const NEAR = at(3, 4)
    const base = twoCities(field(), plane(0, 0, WEST, 'fighter'))
    const ground = settle(base.ground, NEAR, at(6, 4))
    const state = { ...base.state, cities: [[WEST, NEAR, at(6, 4)], [EAST]], towns: [...base.state.towns, town(NEAR), town(at(6, 4))] }
    // Three and six hexes off are in a fighter's Movement; a city of another nation is no base, near as it is.
    expect(basesFor(ground, state, state.units[0])).toEqual([NEAR, at(6, 4)])
    expect(basesOf(state, 0)).toEqual([WEST, NEAR, at(6, 4)])
    expect(baseDistance(ground, state, 0, at(5, 4))).toBe(1)
    expect(moveUnit(ground, state, 0, EAST)).toBeNull()
    const flown = moveUnit(ground, state, 0, NEAR)!
    expect(unitById(flown.game, 0)).toMatchObject({ hex: NEAR, movesLeft: 5 })
    expect(isAloft(unitById(flown.game, 0)!)).toBe(false)
    expect(unitsAt(flown.game, NEAR)).toHaveLength(1)
    // A city has room for any number of aircraft.
    const full = { ...state, units: [...state.units, plane(1, 0, NEAR), plane(2, 0, NEAR), plane(3, 0, NEAR)] }
    expect(basesFor(ground, full, full.units[0])).toEqual([NEAR, at(6, 4)])
    // From how far it still gets home: a fighter must land this turn, a bomber has one turn more.
    const fighter = state.units[0]
    expect(getsHome(ground, state, fighter, at(1, 4), 5)).toBe(true)
    expect(getsHome(ground, state, fighter, at(1, 4), 0)).toBe(false)
    expect(getsHome(ground, state, plane(0, 0, WEST), at(1, 4), 0)).toBe(true)
    expect(getsHome(ground, state, { ...plane(0, 0, at(1, 4)), aloft: 1 }, at(1, 4), 0)).toBe(false)
  })

  it('in the air is in nobody\'s way: units move and fight under it, and only a fighter or an anti-aircraft gun attacks it', () => {
    const start = twoCities(field())
    const beside = (d: number): number => start.ground.neighbors[OUT * 6 + d]
    const bomber = { ...plane(0, 0, OUT), aloft: 0 }
    const musket = unit(1, 1, beside(0))
    const gun = unit(2, 1, beside(2), Soldier.Attacker, 'anti-aircraft-gun')
    const fighter = { ...plane(3, 1, beside(4), 'fighter'), aloft: 0 }
    const { ground } = start
    const state = { ...start.state, units: [bomber, musket, gun, fighter] }
    // The soldiers cannot attack it, and walk under it as if it were not there.
    expect(canAttack(ground, state, musket, OUT)).toBe(false)
    expect(targetsOf(ground, state, musket)).toEqual([])
    const under = moveUnit(ground, state, 1, OUT)!
    expect(unitById(under.game, 1)!.hex).toBe(OUT)
    expect(unitById(under.game, 0)).toMatchObject({ hex: OUT, aloft: 0 })
    // The gun and the fighter can, each three times and twice as well.
    expect(strikesAir(gun)).toBe(true)
    expect(strikesAir(fighter)).toBe(true)
    expect(strikesAir(musket)).toBe(false)
    expect(strikesAir(bomber)).toBe(false)
    expect(targetsOf(ground, state, gun)).toEqual([OUT])
    const fromGun = oddsAgainst(ground, state, gun, OUT)!
    expect(fromGun.defender.id).toBe(0)
    expect(fromGun.attackBonuses).toEqual([{ label: 'Anti-aircraft gun against an aircraft', percent: ANTI_AIRCRAFT_PERCENT }])
    expect(fromGun.bonuses).toEqual([])
    const fromFighter = oddsAgainst(ground, state, fighter, OUT)!
    expect(fromFighter.defender.id).toBe(0)
    expect(fromFighter.attackBonuses).toEqual([{ label: 'Fighter against an aircraft', percent: FIGHTER_PERCENT }])
    // A gun aboard a ship cannot.
    const sea = field((map) => {
      map.terrain[beside(2)] = Terrain.Ocean
    })
    expect(canAttack(sea, state, gun, OUT)).toBe(false)
    // Shot down, it falls alone; a gun that loses is lost, as any attacker is.
    const shot = fight(ground, state, 2, OUT, true)
    expect(ids(shot.report.destroyed)).toEqual([0])
    expect(shot.report.intercepted).toBe(true)
    expect(unitById(fight(ground, state, 2, OUT, false).game, 2)).toBeNull()
    // With soldiers of its own side under it, a fighter fights the bomber and anything else the soldiers.
    const guarded = { ...state, units: [...state.units, unit(5, 0, OUT), unit(6, 0, OUT)] }
    expect(oddsAgainst(ground, guarded, fighter, OUT)!.defender.id).toBe(0)
    expect(oddsAgainst(ground, guarded, musket, OUT)!.defender.id).toBe(5)
    const downed = fight(ground, guarded, 3, OUT, true)
    expect(ids(downed.report.destroyed)).toEqual([0])
    expect(unitsAt(downed.game, OUT)).toHaveLength(2)
    // The stack on the ground falls together, and the bomber over it is untouched.
    const routed = fight(ground, guarded, 1, OUT, true)
    expect(ids(routed.report.destroyed).sort()).toEqual([5, 6])
    expect(unitById(routed.game, 0)).not.toBeNull()
    // With the air cleared, the fighter attacks the soldiers, once it has an attack again: it has one to a refuelling.
    expect(oddsAgainst(ground, downed.game, { ...unitById(downed.game, 3)!, fired: 0 }, OUT)!.defender.id).toBe(5)
  })
})

describe('an air attack', () => {
  const TARGET = at(5, 4)
  const SPOTTER = at(4, 4)
  /** A bomber of nation 0 in the air beside the target. */
  const bomber = (fired = 0): Unit => ({ ...plane(0, 0, SPOTTER), aloft: 0, ...(fired > 0 ? { fired } : {}) })

  it('falls on the hex beside the aircraft, on land or at sea, and nowhere further', () => {
    const { ground, state } = twoCities(field(), bomber(), unit(1, 1, TARGET))
    expect(canAttack(ground, state, state.units[0], TARGET)).toBe(true)
    expect(targetsOf(ground, state, state.units[0])).toEqual([TARGET])
    // Two hexes off there is nothing to attack: it must fly up first.
    const far = { ...state, units: [bomber(), unit(1, 1, at(6, 4))] }
    expect(canAttack(ground, far, far.units[0], at(6, 4))).toBe(false)
    expect(targetsOf(ground, far, far.units[0])).toEqual([])
    // From its base it attacks what stands beside the base.
    const based = { ...state, units: [plane(0, 0, WEST), unit(1, 1, at(1, 4))] }
    expect(targetsOf(ground, based, based.units[0])).toEqual([at(1, 4)])
    // A ship at sea is attacked like anything else.
    const sea = field((map) => {
      map.terrain[TARGET] = Terrain.Ocean
    })
    const afloat = twoCities(sea, bomber(), ship(1, 1, TARGET, 'frigate'))
    expect(targetsOf(afloat.ground, afloat.state, afloat.state.units[0])).toEqual([TARGET])
    // At peace there is nothing to attack.
    const peace = { ...state, relations: [[2, 2], [2, 2]] }
    expect(targetsOf(ground, peace, peace.units[0])).toEqual([])
  })

  it('takes a point of Movement and leaves the aircraft where it is, as often as it has attacks; a ground unit that beats it does it no harm', () => {
    const { ground, state } = twoCities(field(), bomber(), unit(1, 1, TARGET), unit(2, 1, TARGET))
    // Lost, nothing happens: the aircraft is unharmed, and the unit it attacked has won nothing.
    const lost = fight(ground, state, 0, TARGET, false)
    expect(lost.report.destroyed).toEqual([])
    expect(unitById(lost.game, 0)).toMatchObject({ hex: SPOTTER, movesLeft: 7, wins: 0, fired: 1, aloft: 0 })
    expect(unitsAt(lost.game, TARGET)).toHaveLength(2)
    expect(unitsAt(lost.game, TARGET).map((one) => one.wins)).toEqual([0, 0])
    expect(lost.report.promoted).toBeNull()
    expect(battleText(lost.report, 0, 'city')).toMatchObject({ title: 'Defeat', playerWon: false })
    expect(battleText(lost.report, 0, 'city').outcome).toContain('was driven off. Nothing was lost on either side.')
    expect(battleText(lost.report, 1, 'city')).toMatchObject({ title: 'Victory', playerWon: true })
    // It attacks again in the same turn. In the open the whole stack falls with its defender, as in any fight.
    const won = fight(ground, lost.game, 0, TARGET, true)
    expect(won.report.hex).toBe(TARGET)
    expect(won.report.intercepted).toBe(false)
    expect(unitsAt(won.game, TARGET)).toEqual([])
    expect(unitById(won.game, 0)).toMatchObject({ hex: SPOTTER, movesLeft: 6, fired: 2 })
    // With no Movement left it attacks nothing.
    expect(targetsOf(ground, state, { ...state.units[0], movesLeft: 0 })).toEqual([])
  })

  it('meets an anti-aircraft gun at three times its Defense, which a land attacker does not', () => {
    const gun = unit(1, 1, TARGET, Soldier.Attacker, 'anti-aircraft-gun')
    // The gun's Defense of 20 is the best on its hex even against a land attacker: the swordsmen beside it have 2.
    const { ground, state } = twoCities(field(), bomber(), gun, unit(2, 1, TARGET, Soldier.Attacker, 'sword'), unit(3, 0, SPOTTER))
    const fromAir = oddsAgainst(ground, state, state.units[0], TARGET)!
    expect(fromAir.defender.id).toBe(1)
    expect(fromAir.bonuses).toContainEqual({ label: 'Anti-aircraft gun against an aircraft', percent: ANTI_AIRCRAFT_PERCENT })
    expect(fromAir.defense).toBe(fromAir.baseDefense * 3)
    const fromLand = oddsAgainst(ground, state, state.units[3], TARGET)!
    expect(fromLand.defender.id).toBe(1)
    expect(fromLand.bonuses.map((bonus) => bonus.label)).not.toContain('Anti-aircraft gun against an aircraft')
  })

  it('is shot down only by an anti-aircraft gun or another aircraft', () => {
    expect(fliesAway(bomber(), unit(1, 1, TARGET, Soldier.Defender, 'musket'))).toBe(true)
    expect(fliesAway(bomber(), ship(1, 1, TARGET, 'battleship'))).toBe(true)
    expect(fliesAway(bomber(), unit(1, 1, TARGET, Soldier.Attacker, 'anti-aircraft-gun'))).toBe(false)
    expect(fliesAway(bomber(), plane(1, 1, TARGET, 'fighter'))).toBe(false)
    // A unit on the ground that loses its attack is lost, as ever.
    expect(fliesAway(unit(0, 0, WEST), unit(1, 1, TARGET))).toBe(false)
    const gun = unit(1, 1, TARGET, Soldier.Attacker, 'anti-aircraft-gun')
    const { ground, state } = twoCities(field(), bomber(), gun)
    const lost = fight(ground, state, 0, TARGET, false)
    expect(lost.report.destroyed.map((one) => one.id)).toEqual([0])
    expect(unitById(lost.game, 0)).toBeNull()
    expect(unitById(lost.game, 1)!.wins).toBe(1)
    expect(battleText(lost.report, 0, 'city').outcome).toContain('was shot down')
  })

  it('is one of only so many, and the aircraft is then refuelled at a base for the money its weapon names', () => {
    expect(AIRCRAFT_ATTACKS).toEqual({ fighter: 1, bomber: 3, 'jet-fighter': 2, 'jet-bomber': 4, 'support-plane': 0, 'attack-helicopter': 7 })
    // The bombers' were doubled and made four times as much on 12 December 2026 (160 and 200).
    expect(AIRCRAFT_REFUEL).toEqual({ fighter: 70, bomber: 320, 'jet-fighter': 160, 'jet-bomber': 800, 'support-plane': 0, 'attack-helicopter': 420 })
    expect(attacksOf(weaponByKey('bomber'))).toBe(3)
    expect(attacksOf(weaponByKey('musket'))).toBe(0)
    expect(attacksLeft(plane(0, 0, WEST))).toBe(3)
    expect(attacksLeft({ ...plane(0, 0, WEST), fired: 2 })).toBe(1)
    expect(attacksLeft(unit(0, 0, WEST))).toBe(0)
    expect(refuelPrice(plane(0, 0, WEST))).toBe(AIRCRAFT_REFUEL.bomber)
    expect(refuelPrice(plane(0, 0, WEST))).toBe(320)
    expect(refuelPrice(unit(0, 0, WEST))).toBe(0)
    const { ground, state } = twoCities(field(), bomber(), unit(1, 1, TARGET), unit(2, 1, TARGET), unit(3, 1, TARGET))
    const rich = { ...state, treasury: [1000, 0] }
    // The first two attacks cost nothing, win or lose.
    const first = fight(ground, rich, 0, TARGET, false)
    expect(first.report.refuel).toBe(0)
    expect(attacksLeft(unitById(first.game, 0)!)).toBe(2)
    const second = fight(ground, first.game, 0, TARGET, false)
    expect(attacksLeft(unitById(second.game, 0)!)).toBe(1)
    expect(battleText(second.report, 0, 'city').outcome).not.toContain('no attacks left')
    // The third is its last. In the air nothing is paid: it must land first, and can attack nothing till then.
    const third = fight(ground, second.game, 0, TARGET, false)
    expect(third.report.refuel).toBe(0)
    expect(third.game.treasury).toEqual([1000, 0])
    const empty = unitById(third.game, 0)!
    expect(attacksLeft(empty)).toBe(0)
    expect(canFly(empty)).toBe(true)
    expect(canAttack(ground, third.game, empty, TARGET)).toBe(false)
    expect(targetsOf(ground, third.game, empty)).toEqual([])
    expect(battleText(third.report, 0, 'city').outcome).toContain('It has no attacks left: it must land at a base, where it is refuelled for 320 money.')
    // The start of a turn refuels nothing in the air.
    expect(refuelSide(third.game, 0)).toMatchObject({ paid: 0, units: 0 })
    // Landing at its base it is refuelled, and its nation pays.
    const home = moveUnit(ground, third.game, 0, WEST)!
    expect(home.refuel).toBe(320)
    expect(home.game.treasury).toEqual([680, 0])
    expect(attacksLeft(unitById(home.game, 0)!)).toBe(3)
    // One that makes its last attack from its base is refuelled there and then.
    const based = { ...rich, units: [{ ...plane(0, 0, WEST), fired: 2 }, unit(1, 1, at(1, 4))] }
    const fromBase = fight(ground, based, 0, at(1, 4), false)
    expect(fromBase.report.refuel).toBe(320)
    expect(attacksLeft(unitById(fromBase.game, 0)!)).toBe(3)
    expect(battleText(fromBase.report, 0, 'city').outcome).toContain('It was refuelled for 320 money.')
  })

  it('is given back at a base for its share of the price, whether or not the aircraft has any left', () => {
    // (The user, 14 December 2026: "I want them to refill even if they're not fully out, but it shouldn't be for the full cost.")
    // All of a unit's attacks together cost what they always did.
    for (const key of ['fighter', 'bomber', 'jet-fighter', 'jet-bomber']) {
      const one = plane(0, 0, WEST, key)
      expect(refillPrice(one, attacksOf(weaponByKey(key)))).toBe(AIRCRAFT_REFUEL[key])
      expect(refillPrice(one, 0)).toBe(0)
    }
    expect([1, 2, 3].map((attacks) => refillPrice(plane(0, 0, WEST), attacks))).toEqual([107, 213, 320])
    expect([1, 2, 3, 4].map((attacks) => refillPrice(plane(0, 0, WEST, 'jet-bomber'), attacks))).toEqual([200, 400, 600, 800])
    const { ground, state } = twoCities(field(), bomber(), unit(1, 1, TARGET), unit(2, 1, TARGET))
    // One attack made, and home: it pays for the one.
    const once = moveUnit(ground, fight(ground, { ...state, treasury: [1000, 0] }, 0, TARGET, false).game, 0, WEST)!
    expect(once.refuel).toBe(107)
    expect(once.game.treasury).toEqual([893, 0])
    expect(attacksLeft(unitById(once.game, 0)!)).toBe(3)
    // One that waits at its base with two made is given them back at the start of the turn.
    const waits = { ...state, units: [{ ...plane(0, 0, WEST), fired: 2 }], treasury: [1000, 0] }
    expect(refuelSide(waits, 0)).toMatchObject({ paid: 213, units: 1 })
    // With too little money for all it has made it gets back what the money pays for, and the rest later.
    const short = refuelSide({ ...state, units: [{ ...plane(0, 0, WEST), fired: 3 }], treasury: [250, 0] }, 0)
    expect(short).toMatchObject({ paid: 213, units: 1 })
    expect(attacksLeft(unitById(short.game, 0)!)).toBe(2)
    expect(refuelSide({ ...short.game, treasury: [107, 0] }, 0)).toMatchObject({ paid: 107, units: 1 })
    // One with all its attacks is never charged.
    expect(refuelSide({ ...state, treasury: [1000, 0] }, 0)).toMatchObject({ paid: 0, units: 0 })
  })

  it('leaves an aircraft waiting at its base when its nation cannot pay, till the start of the first turn it can', () => {
    const { ground, state } = twoCities(field(), bomber(2), unit(1, 1, TARGET), unit(2, 1, TARGET))
    // (Less than one attack costs: 107 for a bomber.)
    const poor = { ...state, treasury: [100, 0] }
    const landed = moveUnit(ground, fight(ground, poor, 0, TARGET, false).game, 0, WEST)!
    expect(landed.refuel).toBe(0)
    expect(landed.game.treasury).toEqual([100, 0])
    // Next turn it can fly, and attack nothing.
    const waiting = restSide(landed.game, 0)
    const empty = unitById(waiting, 0)!
    expect(attacksLeft(empty)).toBe(0)
    expect(canFly(empty)).toBe(true)
    expect(bombTargets(ground, waiting, empty)).toEqual([])
    // Still too little money: nothing is done.
    expect(refuelSide(waiting, 0)).toMatchObject({ paid: 0, units: 0 })
    // With the money, the start of its nation's turn refuels it; the other nation's does not.
    const paid = { ...waiting, treasury: [320, 500] }
    expect(refuelSide(paid, 1)).toMatchObject({ paid: 0, units: 0 })
    const fuelled = refuelSide(paid, 0)
    expect(fuelled).toMatchObject({ paid: 320, units: 1 })
    expect(fuelled.game.treasury).toEqual([0, 500])
    expect(attacksLeft(unitById(fuelled.game, 0)!)).toBe(3)
    // Of two that wait, the money goes to the older one first.
    const two = { ...paid, units: [...paid.units, { ...plane(9, 0, WEST, 'jet-bomber'), fired: 4 }], treasury: [400, 0] }
    const one = refuelSide(two, 0)
    expect(one).toMatchObject({ paid: 320, units: 1 })
    expect(attacksLeft(unitById(one.game, 9)!)).toBe(0)
    // The turn itself does it, and says so.
    const turn = startSide(ground, { ...waiting, treasury: [5000, 0] }, 0)
    expect(turn.events).toContainEqual({ kind: 'refuelled', units: 1, vehicles: 0, paid: 320 })
    expect(attacksLeft(unitById(turn.game, 0)!)).toBe(3)
  })

  it('is met by a fighter of the defending nation at a base within its Movement, or in the air over the hex, and then nothing on the hex is touched', () => {
    const fighter = plane(4, 1, EAST, 'fighter')
    const { ground, state } = twoCities(field(), bomber(), unit(1, 1, TARGET), unit(2, 0, SPOTTER), fighter)
    const odds = oddsAgainst(ground, state, state.units[0], TARGET)!
    expect(odds.defender.id).toBe(4)
    expect(odds.bonuses).toEqual([{ label: 'Fighter against an aircraft', percent: FIGHTER_PERCENT }])
    const won = fight(ground, state, 0, TARGET, true)
    expect(won.report.intercepted).toBe(true)
    expect(won.report.hex).toBe(TARGET)
    expect(won.report.destroyed.map((one) => one.id)).toEqual([4])
    expect(unitsAt(won.game, TARGET)).toHaveLength(1)
    expect(battleText(won.report, 0, 'city').opening).toContain('came up to meet it')
    expect(battleText(won.report, 0, 'city').outcome).toContain('Nothing on the ground was touched')
    // Aircraft against aircraft is a fight like any other: the loser is shot down.
    const lost = fight(ground, state, 0, TARGET, false)
    expect(unitById(lost.game, 0)).toBeNull()
    expect(unitById(lost.game, 4)).not.toBeNull()
    // Coming up to meet an attacker is none of the fighter's own attacks.
    expect(attacksLeft(unitById(lost.game, 4)!)).toBe(1)
    // A fighter with no attacks left stays down.
    const spent = { ...state, units: state.units.map((one) => (one.id === 4 ? { ...one, fired: 1 } : one)) }
    expect(oddsAgainst(ground, spent, spent.units[0], TARGET)!.defender.id).toBe(1)
    // A fighter further off than its Movement stays down: a fighter's is eight, and the hex is ten away.
    const far = { ...state, units: [{ ...plane(0, 0, at(0, 1)), aloft: 0 }, unit(1, 1, at(0, 0)), plane(4, 1, EAST, 'fighter')] }
    expect(oddsAgainst(ground, far, far.units[0], at(0, 0))!.defender.id).toBe(1)
    // One in the air comes to the hex it is over, and to no other.
    const over = { ...state, units: state.units.map((one) => (one.id === 4 ? { ...plane(4, 1, TARGET, 'fighter'), aloft: 0 } : one)) }
    expect(oddsAgainst(ground, over, over.units[0], TARGET)!.defender.id).toBe(4)
    const beyond = { ...state, units: state.units.map((one) => (one.id === 4 ? { ...plane(4, 1, at(6, 4), 'fighter'), aloft: 0 } : one)) }
    expect(oddsAgainst(ground, beyond, beyond.units[0], TARGET)!.defender.id).toBe(1)
    // Guards with an anti-aircraft gun meet the bomber at 90 (20, a half again, and three times that), the fighter only at 80.
    const guns = { ...state, units: state.units.map((one) => (one.id === 1 ? unit(1, 1, TARGET, Soldier.Defender, 'anti-aircraft-gun') : one)) }
    expect(oddsAgainst(ground, guns, guns.units[0], TARGET)!.defender.id).toBe(1)
    // A land unit's attack brings no fighter up.
    expect(oddsAgainst(ground, state, state.units[2], TARGET)!.defender.id).toBe(1)
  })

  it('is a fighter against an aircraft at twice its Attack', () => {
    const jet = { ...plane(0, 0, at(7, 4), 'jet-fighter'), aloft: 0 }
    const { ground, state } = twoCities(field(), jet, plane(1, 1, EAST))
    const odds = oddsAgainst(ground, state, state.units[0], EAST)!
    expect(odds.defender.id).toBe(1)
    expect(odds.attackBonuses).toEqual([{ label: 'Fighter against an aircraft', percent: FIGHTER_PERCENT }])
    // The bomber on the ground gets nothing from the city round it.
    expect(odds.bonuses).toEqual([])
  })
})

describe('an aircraft carrier', () => {
  /** Land to the west, sea to the east: MIDDLE is a port of nation 0. */
  const shore = (): Ground =>
    settle(
      field((map) => {
        for (let row = 0; row < 9; row++) for (let col = 5; col < 9; col++) map.terrain[at(col, row)] = Terrain.Ocean
      }),
      MIDDLE,
    )
  const OFFSHORE = at(5, 4)
  const FURTHER = at(7, 4)
  const port = (...units: Unit[]): GameState => ({ ...game(...units), home: [MIDDLE, -1], cities: [[MIDDLE], []], towns: [{ ...town(MIDDLE), port: true }] })

  it('is a base for eight aircraft at sea, and takes them where it goes', () => {
    const ground = shore()
    const state = port(ship(0, 0, OFFSHORE), plane(1, 0, MIDDLE), plane(2, 0, MIDDLE))
    expect(hangarOf(state.units[0])).toBe(HANGAR)
    expect(hangarOf(ship(9, 0, OFFSHORE, 'battleship'))).toBe(0)
    expect(HANGAR).toBe(8)
    expect(roomToLand(state, 0, OFFSHORE)).toBe(8)
    expect(basesFor(ground, state, state.units[1])).toEqual([OFFSHORE])
    expect(basesOf(state, 0)).toEqual([MIDDLE, OFFSHORE])
    const aboard = moveUnit(ground, state, 1, OFFSHORE)!.game
    expect(isAloft(unitById(aboard, 1)!)).toBe(false)
    expect(roomToLand(aboard, 0, OFFSHORE)).toBe(7)
    // It sails, and the aircraft with it; the land units' room aboard is not theirs.
    const sailed = moveUnit(ground, restSide(aboard, 0), 0, FURTHER)!
    expect(unitById(sailed.game, 1)!.hex).toBe(FURTHER)
    expect(unitById(sailed.game, 2)!.hex).toBe(MIDDLE)
    // From out there it strikes what is beside it.
    const foe = { ...sailed.game, units: [...sailed.game.units, ship(5, 1, at(8, 4), 'frigate')] }
    expect(targetsOf(ground, restSide(foe, 0), unitById(restSide(foe, 0), 1)!)).toEqual([at(8, 4)])
  })

  it('has no room for a ninth: that one is in the air over it, and stays behind when the carrier sails', () => {
    const ground = shore()
    const eight = [1, 2, 3, 4, 5, 6, 7, 8]
    const state = port(ship(0, 0, OFFSHORE), ...eight.map((id) => plane(id, 0, OFFSHORE)), plane(9, 0, MIDDLE))
    expect(roomToLand(state, 0, OFFSHORE)).toBe(0)
    expect(basesOf(state, 0)).toEqual([MIDDLE])
    const over = moveUnit(ground, state, 9, OFFSHORE)!.game
    expect(unitById(over, 9)).toMatchObject({ hex: OFFSHORE, aloft: 0 })
    const sailed = moveUnit(ground, over, 0, FURTHER)!.game
    expect([...eight, 9].map((id) => unitById(sailed, id)!.hex)).toEqual([...eight.map(() => FURTHER), OFFSHORE])
    // When a place comes free under it, it lands there at the end of the turn.
    const freed = { ...over, units: over.units.filter((one) => one.id !== 1) }
    expect(isAloft(unitById(restSide(freed, 0), 9)!)).toBe(false)
  })

  it('shares its eight places between land units and aircraft, takes them all where it goes, and resupplies the vehicles aboard', () => {
    const ground = shore()
    const tank = (id: number, hex: number): Unit => unit(id, 0, hex, Soldier.Operator, 'tank')
    const five = [1, 2, 3, 4, 5].map((id) => unit(id, 0, OFFSHORE))
    const state = port(ship(0, 0, OFFSHORE), ...five, plane(6, 0, OFFSHORE), plane(7, 0, OFFSHORE), unit(8, 0, MIDDLE), plane(9, 0, MIDDLE))
    // Seven aboard: one place left, for a land unit or an aircraft.
    expect(roomToLand(state, 0, OFFSHORE)).toBe(1)
    expect(reachOf(ground, state, state.units[8]).canStop[OFFSHORE]).toBe(1)
    const full = moveUnit(ground, state, 8, OFFSHORE)!.game
    expect(roomToLand(full, 0, OFFSHORE)).toBe(0)
    expect(basesOf(full, 0)).toEqual([MIDDLE])
    const flown = moveUnit(ground, state, 9, OFFSHORE)!.game
    expect(isAloft(unitById(flown, 9)!)).toBe(false)
    expect(reachOf(ground, flown, unitById(flown, 8)!).canStop[OFFSHORE]).toBe(0)
    // It sails with all eight.
    const sailed = moveUnit(ground, full, 0, FURTHER)!.game
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((id) => unitById(sailed, id)!.hex)).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map(() => FURTHER))
    // Beside a ship built to carry soldiers, the land units that ship has room for take no place on the carrier.
    const beside = port(ship(0, 0, OFFSHORE), ship(10, 0, OFFSHORE, 'frigate'), ship(11, 0, OFFSHORE, 'frigate'), ...five)
    expect(roomToLand(beside, 0, OFFSHORE)).toBe(8)
    // A tank aboard with no attacks left is refilled as in a city (decision 203); aboard another ship it is not.
    const onCarrier = { ...port(ship(0, 0, OFFSHORE), { ...tank(1, OFFSHORE), fired: 4 }), treasury: [100, 0] }
    expect(refuelSide(onCarrier, 0)).toMatchObject({ paid: 60, units: 1, vehicles: 1 })
    const onFrigate = { ...port(ship(0, 0, OFFSHORE, 'frigate'), { ...tank(1, OFFSHORE), fired: 4 }), treasury: [100, 0] }
    expect(refuelSide(onFrigate, 0)).toMatchObject({ paid: 0, units: 0 })
    // Thirty turns aboard a frigate and it is still there: no count of turns runs against it.
    let atSea: GameState = onFrigate
    for (let turn = 0; turn < 30; turn++) atSea = restSide(atSea, 0)
    expect(unitById(atSea, 1)).toBeDefined()
    // It carries them over the water, and they are lost with it.
    expect(adrift(ground, [ship(0, 0, OFFSHORE), unit(1, 0, OFFSHORE), plane(2, 0, OFFSHORE)], new Set())).toEqual([])
    expect(adrift(ground, [ship(0, 0, OFFSHORE), unit(1, 0, OFFSHORE), plane(2, 0, OFFSHORE)], new Set([0])).map((one) => one.id)).toEqual([1, 2])
  })

  it('is very hard to sink, costs a great deal, and sees three hexes; a battleship sees two', () => {
    // (Defense 600, and the battleship 180 and 90, until the late weapons were pulled down on 21 December 2026.)
    expect(weaponByKey('aircraft-carrier')).toMatchObject({ attack: 12, defense: 230, cost: 1000, sight: 3 })
    expect(weaponByKey('battleship')).toMatchObject({ attack: 93, defense: 47, cost: 360, sight: 2 })
    const sea = field((map) => map.terrain.fill(Terrain.Ocean))
    const sees = (key: string, col: number): number => sightOf(sea, game(ship(0, 0, at(0, 0), key)), 0).visible[at(col, 0)]
    expect([sees('aircraft-carrier', 3), sees('aircraft-carrier', 4)]).toEqual([1, 0])
    expect([sees('battleship', 2), sees('battleship', 3)]).toEqual([1, 0])
    expect([sees('destroyer', 3), sees('destroyer', 4)]).toEqual([1, 0])
    expect([sees('frigate', 1), sees('frigate', 2)]).toEqual([1, 0])
  })

  it('goes down with its aircraft, and an aircraft based at sea with no carrier under it is lost', () => {
    const ground = shore()
    const state = port(ship(0, 0, OFFSHORE), plane(1, 0, OFFSHORE), ship(2, 1, at(6, 4), 'battleship'))
    const sunk = fight(ground, state, 2, OFFSHORE, true)
    expect(sunk.report.destroyed.map((one) => one.id).sort()).toEqual([0, 1])
    expect(adrift(ground, [plane(1, 0, OFFSHORE)], new Set())).toHaveLength(1)
    expect(adrift(ground, [ship(0, 0, OFFSHORE), plane(1, 0, OFFSHORE)], new Set())).toEqual([])
    // A ship that carries soldiers is no base for it.
    expect(adrift(ground, [ship(0, 0, OFFSHORE, 'frigate'), plane(1, 0, OFFSHORE)], new Set())).toHaveLength(1)
    // One in the air over the water needs nothing under it.
    expect(adrift(ground, [{ ...plane(1, 0, OFFSHORE), aloft: 0 }], new Set())).toEqual([])
  })

  it('puts in at a city however many aircraft are based there', () => {
    const ground = shore()
    const empty = port(ship(0, 0, OFFSHORE), plane(1, 0, OFFSHORE))
    expect(reachOf(ground, empty, empty.units[0]).canStop[MIDDLE]).toBe(1)
    const full = port(ship(0, 0, OFFSHORE), plane(1, 0, OFFSHORE), plane(2, 0, MIDDLE), plane(3, 0, MIDDLE), plane(4, 0, MIDDLE))
    expect(reachOf(ground, full, full.units[0]).canStop[MIDDLE]).toBe(1)
  })
})

describe('bombing a city', () => {
  const CITY = at(6, 4)
  const BESIDE = at(5, 4)
  /** A bomber of nation 0 in the air beside the city. */
  const bomber = (fired = 0): Unit => ({ ...plane(0, 0, BESIDE), aloft: 0, ...(fired > 0 ? { fired } : {}) })
  function atWar(...units: Unit[]): { ground: Ground; state: GameState } {
    const base = twoCities(field(), ...units)
    return {
      ground: settle(base.ground, CITY),
      state: { ...base.state, cities: [[WEST], [EAST, CITY]], towns: [...base.state.towns, town(CITY, 2)] },
    }
  }

  it('is offered for the cities beside the aircraft of a nation at war, if they are known', () => {
    const { ground, state } = atWar(bomber())
    expect(bombTargets(ground, state, state.units[0])).toEqual([CITY])
    expect(mayBomb(state, state.units[0], EAST)).toBe(true)
    expect(mayBomb(state, state.units[0], WEST)).toBe(false)
    // Not from further off, not at peace, and not with no Movement left.
    expect(bombTargets(ground, state, plane(0, 0, WEST))).toEqual([])
    expect(bombCity(ground, { ...state, units: [plane(0, 0, WEST)] }, 0, CITY)).toBeNull()
    expect(bombTargets(ground, { ...state, relations: [[2, 2], [2, 2]] }, state.units[0])).toEqual([])
    expect(bombTargets(ground, state, { ...state.units[0], movesLeft: 0 })).toEqual([])
  })

  it('always hits a city nothing defends, and takes a citizen from it', () => {
    const { ground, state } = atWar(bomber())
    const bombing = bombCity(ground, state, 0, CITY)!
    expect(bombing.report).toMatchObject({ won: true, razed: false, odds: null })
    expect(townAt(bombing.game, CITY)!.citizens).toBe(1)
    expect(unitById(bombing.game, 0)).toMatchObject({ hex: BESIDE, movesLeft: 7, fired: 1, aloft: 0 })
    expect(bombing.ground).toBe(ground)
  })

  it('is a fight with the best defender: a win leaves the defender alone, and a loss to a ground unit does nothing', () => {
    const { ground, state } = atWar(bomber(), unit(1, 1, CITY))
    const hit = bomb(ground, state, 0, CITY, true)
    expect(hit.report.odds!.defender.id).toBe(1)
    expect(townAt(hit.game, CITY)!.citizens).toBe(1)
    expect(unitById(hit.game, 1)).not.toBeNull()
    expect(unitById(hit.game, 0)).toMatchObject({ hex: BESIDE, movesLeft: 7, fired: 1 })
    const miss = bomb(ground, state, 0, CITY, false)
    expect(unitById(miss.game, 0)).toMatchObject({ hex: BESIDE, movesLeft: 7, fired: 1, wins: 0 })
    expect(unitById(miss.game, 1)!.wins).toBe(0)
    expect(townAt(miss.game, CITY)!.citizens).toBe(2)
    expect(miss.report.destroyed).toEqual([])
    expect(miss.report.refuel).toBe(0)
  })

  it('is one of the aircraft\'s attacks, and an anti-aircraft gun or a fighter in the way shoots the bomber down', () => {
    const { ground, state } = atWar(bomber(2), unit(1, 1, CITY))
    // Its last attack, hit or miss: in the air nothing is paid, and it bombs nothing more until it has landed.
    const hit = bomb(ground, { ...state, treasury: [500, 0] }, 0, CITY, true)
    expect(hit.report.refuel).toBe(0)
    expect(hit.game.treasury).toEqual([500, 0])
    expect(attacksLeft(unitById(hit.game, 0)!)).toBe(0)
    expect(bombTargets(ground, hit.game, unitById(hit.game, 0)!)).toEqual([])
    expect(moveUnit(ground, hit.game, 0, WEST)!.refuel).toBe(320)
    // A gun in the city shoots it down, and so does a fighter that comes up.
    const gunned = atWar(bomber(), unit(1, 1, CITY, Soldier.Attacker, 'anti-aircraft-gun'))
    const shot = bomb(gunned.ground, gunned.state, 0, CITY, false)
    expect(shot.report.destroyed.map((one) => one.id)).toEqual([0])
    expect(unitById(shot.game, 0)).toBeNull()
    expect(unitById(shot.game, 1)!.wins).toBe(1)
    const met = atWar(bomber(), unit(1, 1, CITY), plane(2, 1, EAST, 'jet-fighter'))
    const downed = bomb(met.ground, met.state, 0, CITY, false)
    expect(downed.report.odds!.defender.id).toBe(2)
    expect(unitById(downed.game, 0)).toBeNull()
  })

  it('wipes a city of one citizen off the map, with its wonders, its trade routes and what was based there', () => {
    const { ground, state } = atWar(bomber(), unit(1, 1, CITY), plane(2, 1, CITY))
    const one: GameState = {
      ...state,
      towns: state.towns.map((other) => (other.hex === CITY ? { ...other, citizens: 1 } : other.hex === EAST ? { ...other, routes: [CITY] } : other)),
      wonders: state.wonders.map((where, id) => (id === 0 ? CITY : where)),
    }
    const razed = bomb(ground, one, 0, CITY, true)
    expect(razed.report.razed).toBe(true)
    expect(razed.ground.development.cityAt[CITY]).toBe(-1)
    expect(razed.ground.development.cities.map((city) => city.hex)).toEqual([WEST, EAST])
    expect(razed.ground.development.cities.map((city) => city.id)).toEqual([0, 1])
    expect(razed.ground.development.cityAt[EAST]).toBe(1)
    expect(townAt(razed.game, CITY)).toBeNull()
    expect(razed.game.cities).toEqual([[WEST], [EAST]])
    expect(townAt(razed.game, EAST)!.routes).toEqual([])
    expect(holderOf(razed.game, razed.game.wonders[0])).toBe(-1)
    // The soldiers stand on bare land; the aircraft has no base and is lost.
    expect(unitById(razed.game, 1)).not.toBeNull()
    expect(unitById(razed.game, 2)).toBeNull()
    expect(razed.game.changes).toContainEqual({ kind: 'raze', hex: CITY })
    // The land as the game records it is the land that came back.
    expect(groundAfter(ground, { kind: 'raze', hex: CITY }).development.cityAt).toEqual(razed.ground.development.cityAt)
  })

  it('finishes a nation whose last city it was', () => {
    const { ground, state } = twoCities(field(), unit(0, 1, at(6, 2)), unit(1, 0, WEST))
    const razed = razeCity(ground, state, EAST)
    expect(razed.game.cities).toEqual([[WEST], []])
    expect(razed.game.units.map((one) => one.id)).toEqual([1])
    expect(razed.lost.map((one) => one.id)).toEqual([0])
  })
})

describe('a railroad', () => {
  const RAILS = { ...KNOWN, known: [...KNOWN.known, 'railroad'] }

  it('is laid by Settlers over a road, out from a city, once the nation has The railroad', () => {
    const start = settle(field(), MIDDLE)
    const beside = toward(start, MIDDLE, 0)
    const next = toward(start, beside, 0)
    const roads = groundAfter(groundAfter(start, { kind: 'road', hex: beside }), { kind: 'road', hex: next })
    const state = { ...game(settlers(0, 0, beside)), cities: [[MIDDLE], []], towns: [town(MIDDLE)] }
    expect(bringsOf('railroad')).toEqual(['Settlers lay railroads'])
    expect(worksFor(roads, state, state.units[0]).map((work) => work.build)).not.toContain('rail')
    const knowing = { ...state, science: [RAILS, KNOWN] }
    expect(worksFor(roads, knowing, knowing.units[0])).toContainEqual({ build: 'rail', name: 'Railroad', turns: RAIL_TURNS })
    expect(orderWork(roads, knowing, 0, 'rail')!.units[0].job).toEqual({ build: 'rail', left: RAIL_TURNS })
    // It has to start from a city or a railroad next door, and needs the road under it.
    expect(canTakeRail(roads.development, roads.neighbors, beside)).toBe(true)
    expect(canTakeRail(roads.development, roads.neighbors, next)).toBe(false)
    expect(canTakeRail(start.development, start.neighbors, beside)).toBe(false)
    const railed = groundAfter(roads, { kind: 'rail', hex: beside })
    expect(routeAt(railed.development, MIDDLE, 0)).toBe(Route.Railroad)
    expect(routeAt(railed.development, beside, 0)).toBe(Route.Road)
    expect(canTakeRail(railed.development, railed.neighbors, next)).toBe(true)
    expect(canTakeRail(railed.development, railed.neighbors, beside)).toBe(false)
  })

  it('costs a tenth of a point to move along, and makes the Production of its hex half as much again, rounded down', () => {
    const start = settle(field(), MIDDLE)
    const beside = toward(start, MIDDLE, 0)
    const roads = groundAfter(start, { kind: 'road', hex: beside })
    const railed = groundAfter(roads, { kind: 'rail', hex: beside })
    expect(stepCost(roads, 'foot', MIDDLE, beside, 0)).toBe(ROAD_STEP)
    expect(stepCost(railed, 'foot', MIDDLE, beside, 0)).toBe(0.1)
    expect(stepCost(railed, 'wheeled', MIDDLE, beside, 0)).toBe(0.1)
    expect(RAIL_PERCENT).toBe(50)
    // Rich grassland gives 1 Production: one and a half rounds down to 1, so the railroad adds nothing there.
    expect(yieldOf(roads, beside).production).toBe(1)
    expect(yieldOf(railed, beside).production).toBe(1)
    // A forest gives 2, and 3 with a railroad. A mine in the hills gives 3, and 4 with one (4.5 rounded down).
    const through = (terrain: number, mine: boolean): Ground[] => {
      let land = settle(
        field((map) => {
          map.terrain[beside] = terrain
        }),
        MIDDLE,
      )
      if (mine) land = groundAfter(land, { kind: 'improve', hex: beside, improvement: Improvement.Mine })
      const road = groundAfter(land, { kind: 'road', hex: beside })
      return [road, groundAfter(road, { kind: 'rail', hex: beside })]
    }
    const [woodRoad, woodRail] = through(Terrain.Forest, false)
    expect(yieldOf(woodRoad, beside).production).toBe(2)
    expect(yieldOf(woodRail, beside).production).toBe(3)
    const [mineRoad, mineRail] = through(Terrain.Hills, true)
    expect(yieldOf(mineRoad, beside).production).toBe(3)
    expect(yieldOf(mineRail, beside).production).toBe(4)
    // Wrecking takes the railroad first and leaves its road.
    expect(wreckableAt(railed.development, beside)).toBe('railroad')
    const wrecked = groundAfter(railed, { kind: 'wreck', hex: beside })
    expect(routeAt(wrecked.development, MIDDLE, 0)).toBe(Route.Road)
  })
})

describe("the computer's air force", () => {
  const AIR = { ...KNOWN, known: [...KNOWN.known, 'engine', 'flight', 'radio', 'electricity', 'helicopter', 'heavy-aircraft'] }

  it('wants bombers by its cities, more at war, and a fighter or two', () => {
    const six = [0, 1, 2, 3, 4, 5].map((k) => at(k, 0))
    const state = { ...game(), cities: [six, [EAST]], towns: [...six.map((hex) => town(hex)), town(EAST)] }
    expect(airPlan(state, 0)).toEqual({ fighters: 1, bombers: 2 })
    expect(airPlan({ ...state, relations: [[2, 2], [2, 2]] }, 0)).toEqual({ fighters: 1, bombers: 1 })
    expect(airPlan({ ...state, units: [plane(0, 1, EAST)] }, 0)).toEqual({ fighters: 2, bombers: 2 })
    expect(airPlan(state, 1)).toEqual({ fighters: 0, bombers: 0 })
  })

  it('orders bombers, never a fighter or an attack helicopter, and turns an old bomber into a newer one', () => {
    const { state } = twoCities(field())
    const knowing = { ...state, science: [AIR, KNOWN] }
    // No fighter is made any more; and the attack helicopter, which it knows, is neither to it.
    expect(aircraftFor(knowing, 0, true)).toBeNull()
    expect(aircraftFor(knowing, 0, false)!.key).toBe('bomber')
    expect(aircraftFor(state, 0, false)).toBeNull()
    const plan = { fighters: 1, bombers: 1 }
    expect(aircraftOrder(knowing, 0, townAt(knowing, WEST)!, plan)).toEqual({ kind: 'unit', soldier: Soldier.Operator, weapon: weaponByKey('bomber').id })
    const one = { ...knowing, units: [plane(1, 0, WEST)] }
    expect(aircraftOrder(one, 0, townAt(one, WEST)!, plan)).toBeNull()
    expect(betterAircraft(one, 0, one.units[0])).toBeNull()
    const jets = { ...one, science: [{ ...AIR, known: [...AIR.known, 'jet-engine'] }, KNOWN] }
    expect(betterAircraft(jets, 0, plane(1, 0, WEST))!.key).toBe('jet-bomber')
  })

  it('wants an anti-aircraft gun in a city an enemy aircraft can reach', () => {
    const { ground, state } = twoCities(field(), plane(0, 0, WEST))
    const knowing = { ...state, science: [KNOWN, AIR] }
    expect(wantsAntiAircraft(ground, knowing, 1, townAt(knowing, EAST)!)).toBe(true)
    expect(wantsAntiAircraft(ground, state, 1, townAt(state, EAST)!)).toBe(false)
    const gunned = { ...knowing, units: [...knowing.units, unit(1, 1, EAST, Soldier.Attacker, 'anti-aircraft-gun')] }
    expect(wantsAntiAircraft(ground, gunned, 1, townAt(gunned, EAST)!)).toBe(false)
    // A fighter ten hexes off, with a Movement of eight, cannot reach it.
    const far = { ...knowing, units: [plane(0, 0, at(0, 0), 'fighter')] }
    expect(wantsAntiAircraft(ground, far, 1, townAt(far, EAST)!)).toBe(false)
  })

  it('attacks from the air what it sees and is likely to beat, and moves up when it sees nothing', () => {
    // Nation 1 has a bomber in its city, and Settlers of nation 0 stand beside one of its units.
    const victim = settlers(0, 0, at(5, 4))
    const { ground, state } = twoCities(field(), victim, unit(1, 1, at(6, 4)), plane(2, 1, EAST), unit(3, 1, EAST), unit(4, 1, EAST))
    const turn = playSide(ground, state, 1)
    // It flies up beside them first, and attacks from there.
    const first = turn.steps[0]
    expect(first.kind).toBe('move')
    if (first.kind === 'move') expect(first.unit.id).toBe(2)
    const second = turn.steps[1]
    expect(second.kind).toBe('fight')
    if (second.kind === 'fight') {
      expect(second.report.attacker.id).toBe(2)
      expect(second.report.hex).toBe(at(5, 4))
    }
    // And it is back at a base before the turn is out, or lost in the attempt to no gun or fighter: never left in the air.
    const after = unitById(turn.game, 2)
    expect(after === null || !isAloft(after)).toBe(true)
    // With nothing in sight and no city worth a bomb (the enemy's has one citizen), it flies to its city nearest the enemy.
    const FRONT = at(4, 4)
    const quiet = {
      ...state,
      units: state.units.filter((one) => one.id !== 0),
      cities: [[WEST], [EAST, FRONT]],
      // Its own two cities hold 5 citizens of the 6: not yet the 85 in 100 that would end the game.
      towns: [town(WEST, 1), town(EAST), town(FRONT, 2)],
    }
    const moved = playSide(settle(ground, FRONT), quiet, 1)
    expect(unitById(moved.game, 2)!.hex).toBe(FRONT)
  })
})

describe('the computer\'s bombers', () => {
  const bombed = (ground: Ground, state: GameState): number => playSide(ground, state, 0).steps.filter((step) => step.kind === 'bomb').length

  it('bomb a city in their range that their army is not beside, and leave it its last citizen', () => {
    const { ground, state } = twoCities(field(), plane(0, 0, WEST), unit(1, 0, WEST), unit(2, 1, EAST))
    const turn = playSide(ground, state, 0)
    const raids = turn.steps.filter((step) => step.kind === 'bomb')
    expect(raids.length).toBe(1)
    const raid = raids[0]
    if (raid.kind !== 'bomb') throw new Error('no bombing')
    expect(raid.report.city).toBe(EAST)
    expect(townAt(turn.game, EAST)?.citizens).toBe(raid.report.won ? 2 : 3)
    // A city with one citizen is left alone.
    const small: GameState = { ...state, towns: [town(WEST), town(EAST, 1)] }
    expect(bombed(ground, small)).toBe(0)
    // With its army two hexes from the city, the bomber leaves the city to the army.
    const near: GameState = { ...state, units: [...state.units, unit(3, 0, at(6, 4))] }
    expect(bombed(ground, near)).toBe(0)
    // A fighter bombs nothing.
    const fighter: GameState = { ...state, units: [plane(0, 0, WEST, 'jet-fighter'), unit(1, 0, WEST), unit(2, 1, EAST)] }
    expect(bombed(ground, fighter)).toBe(0)
  })

  /** Sea between the two cities, and the enemy's too far for a bomber: twelve hexes from corner to corner. */
  function farApart(...units: Unit[]): { ground: Ground; state: GameState } {
    const HOME = at(0, 0)
    const PORT = at(0, 2)
    const FAR = at(8, 8)
    const sea = field((map) => {
      for (let hex = 0; hex < map.terrain.length; hex++) map.terrain[hex] = Terrain.Coast
      for (const hex of [HOME, PORT, at(0, 1), FAR, at(8, 7)]) map.terrain[hex] = Terrain.Grassland
    })
    return {
      ground: settle(sea, HOME, PORT, FAR),
      state: {
        ...game(...units),
        home: [HOME, FAR],
        cities: [[HOME, PORT], [FAR]],
        // The far city is large: bombs that fall on it do not leave the other nation with 85 in 100 of the citizens, which would end the game.
        towns: [{ ...town(HOME), port: true }, { ...town(PORT), port: true }, { ...town(FAR, 12), port: true }],
        science: [{ ...KNOWN, known: [...KNOWN.known, 'naval-aviation'] }, KNOWN],
      },
    }
  }

  it('want an aircraft carrier when no city of theirs is in range of the enemy', () => {
    const HOME = at(0, 0)
    const { ground, state } = farApart(plane(0, 0, HOME), plane(1, 0, HOME), unit(2, 0, HOME), unit(3, 0, at(0, 2)))
    expect(wantsCarrier(ground, state, 0)).toBe(true)
    expect(navyPlan(ground, state, 0).carriers).toBe(1)
    // Not with one bomber, not at peace, and not when it cannot build one.
    expect(wantsCarrier(ground, { ...state, units: state.units.slice(1) }, 0)).toBe(false)
    expect(wantsCarrier(ground, { ...state, relations: [[2, 2], [2, 2]] }, 0)).toBe(false)
    expect(wantsCarrier(ground, { ...state, science: [KNOWN, KNOWN] }, 0)).toBe(false)
    // Nor when the enemy is in range of one of its cities.
    const close = twoCities(field(), plane(0, 0, WEST), plane(1, 0, WEST))
    expect(wantsCarrier(close.ground, { ...close.state, science: state.science }, 0)).toBe(false)
  })

  it('board the carrier off their port, and it takes them to the enemy coast', () => {
    const HOME = at(0, 0)
    const FAR = at(8, 8)
    // The enemy city is held by one spearman, whom the bombers can break: a musket's Defense of 13 would cost them a bomber.
    const start = farApart(plane(0, 0, HOME), plane(1, 0, HOME), unit(2, 0, HOME), unit(3, 0, at(0, 2)), ship(4, 0, HOME), unit(5, 1, FAR, Soldier.Attacker, 'spear'))
    const { ground } = start
    let now = start.state
    let boarded = false
    let raids = 0
    for (let turn = 0; turn < 6; turn++) {
      const side = playSide(ground, { ...now, turn: now.turn + 1 }, 0)
      now = restSide(side.game, 0)
      raids += side.steps.filter((step) => step.kind === 'bomb').length
      const carrier = unitById(now, 4)
      if (carrier && now.units.some((one) => isAircraft(one) && one.hex === carrier.hex && ground.map.terrain[carrier.hex] === Terrain.Coast)) boarded = true
    }
    expect(boarded).toBe(true)
    // The carrier lies off the enemy city, and the bombers have flown from it.
    const carrier = unitById(now, 4)
    expect(carrier && ground.neighbors.slice(carrier.hex * 6, carrier.hex * 6 + 6).includes(FAR)).toBe(true)
    expect(raids).toBeGreaterThan(0)
  })
})
