import { describe, expect, it } from 'vitest'
import { Improvement } from '../src/data/improvements.ts'
import { RAIL_PERCENT } from '../src/data/land.ts'
import { RAIL_TURNS, Route } from '../src/data/routes.ts'
import { Soldier } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { ANTI_AIRCRAFT_PERCENT, FIGHTER_PERCENT, FIGHTERS, HANGAR, WEAPONS, weaponByKey } from '../src/data/weapons.ts'
import { aircraftFor, aircraftOrder, airPlan, betterAircraft, wantsAntiAircraft, wantsCarrier } from '../src/engine/ai/air.ts'
import { navyPlan } from '../src/engine/ai/economy.ts'
import { playSide } from '../src/engine/ai/skirmishAi.ts'
import { orderBar, rearmBar } from '../src/engine/city/build.ts'
import { yieldOf } from '../src/engine/city/city.ts'
import { seedFromString } from '../src/engine/core/rng.ts'
import { groundAfter, holderOf, restSide, roomToLand, townAt, unitById, unitsAt } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { canTakeRail, routeAt, wreckableAt } from '../src/engine/map/development.ts'
import { bringsOf, learn } from '../src/engine/science/science.ts'
import { basesFor, bombCity, bombTargets, canFly, flyTo, razeCity } from '../src/engine/units/air.ts'
import type { Bombing } from '../src/engine/units/air.ts'
import { adrift, attackHex, canAttack, oddsAgainst, rangeOf, targetsOf } from '../src/engine/units/battle.ts'
import type { Battle } from '../src/engine/units/battle.ts'
import { setFortified } from '../src/engine/units/fortify.ts'
import { moveUnit, reachOf, stepCost } from '../src/engine/units/movement.ts'
import { orderWork, worksFor } from '../src/engine/units/settlers.ts'
import { hangarOf, isAircraft, isFighter, mobilityOf, standsAs } from '../src/engine/units/unit.ts'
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
  it('are five, flown by Aircrew, and three of them are fighters', () => {
    const aircraft = WEAPONS.filter((weapon) => weapon.kind === 'aircraft')
    expect(aircraft.map((weapon) => weapon.key)).toEqual(['biplane', 'fighter', 'bomber', 'jet-fighter', 'jet-bomber'])
    expect(FIGHTERS).toEqual(['biplane', 'fighter', 'jet-fighter'])
    expect(WEAPONS).toHaveLength(38)
    expect(isAircraft(plane(0, 0, WEST))).toBe(true)
    expect(isFighter(plane(0, 0, WEST, 'fighter'))).toBe(true)
    expect(isFighter(plane(0, 0, WEST))).toBe(false)
    expect(isAircraft(unit(0, 0, WEST))).toBe(false)
    expect(standsAs(plane(0, 0, WEST))).toBe('aircraft')
    expect(mobilityOf(plane(0, 0, WEST))).toBeNull()
    expect(rangeOf(plane(0, 0, WEST, 'biplane'))).toBe(5)
    expect(rangeOf(unit(0, 0, WEST))).toBe(0)
  })

  it('come with Flight, All-metal aircraft and The jet engine, and the carrier with Naval aviation', () => {
    expect(bringsOf('flight')).toEqual(['Biplane'])
    expect(bringsOf('metal-aircraft')).toEqual(['Anti-aircraft gun', 'Fighter', 'Bomber'])
    expect(bringsOf('jet-engine')).toEqual(['Jet fighter', 'Jet bomber'])
    expect(bringsOf('naval-aviation')).toEqual(['Aircraft carrier'])
  })

  it('are flown by Operators only, and Operators carry nothing a soldier holds', () => {
    const { state } = twoCities(field())
    const knowing = learn(learn(learn(state, 0, 'engine'), 0, 'flight'), 0, 'steel')
    const biplane = weaponByKey('biplane').id
    expect(orderBar(state, 0, WEST, { kind: 'unit', soldier: Soldier.Operator, weapon: biplane })).toBe('not yet discovered')
    expect(orderBar(knowing, 0, WEST, { kind: 'unit', soldier: Soldier.Operator, weapon: biplane })).toBe('')
    expect(orderBar(knowing, 0, WEST, { kind: 'unit', soldier: Soldier.Attacker, weapon: biplane })).toBe('only Operators run a machine')
    expect(orderBar(knowing, 0, WEST, { kind: 'unit', soldier: Soldier.Operator, weapon: weaponByKey('musket').id })).toBe('Operators run only vehicles, ships and aircraft')
    const one = { ...knowing, units: [plane(0, 0, WEST, 'biplane'), unit(1, 0, WEST)] }
    expect(rearmBar(one, 1, biplane)).toBe('only Operators run a machine')
    expect(rearmBar(one, 0, weaponByKey('musket').id)).toBe('Operators run only vehicles, ships and aircraft')
    expect(rearmBar(one, 0, weaponByKey('chariot').id)).toBe('an aircraft is re-armed as an aircraft')
  })

  it('stand three to a base, counted apart from the land units there, and get nothing from fortifying', () => {
    const { state } = twoCities(field(), unit(0, 0, WEST), unit(1, 0, WEST), unit(2, 0, WEST), plane(3, 0, WEST))
    expect(roomToLand(state, 0, WEST)).toBe(HANGAR - 1)
    expect(roomToLand(state, 0, EAST)).toBe(0)
    expect(roomToLand(state, 0, MIDDLE)).toBe(0)
    const rested = restSide(setFortified(setFortified(state, 0, true), 3, true), 0)
    expect(unitById(rested, 0)!.dugIn).toBe(true)
    expect(unitById(rested, 3)!.fortified).toBe(true)
    expect(unitById(rested, 3)!.dugIn).toBe(false)
  })
})

describe('an air attack', () => {
  const TARGET = at(5, 4)
  const SPOTTER = at(4, 4)

  it('reaches any hex within its range where its nation sees an enemy, and no other', () => {
    const foe = unit(1, 1, TARGET)
    const { ground, state } = twoCities(field(), plane(0, 0, WEST, 'biplane'), foe, unit(2, 0, SPOTTER))
    // Five hexes off, and seen by the unit beside it.
    expect(canAttack(ground, state, state.units[0], TARGET)).toBe(true)
    expect(targetsOf(ground, state, state.units[0])).toEqual([TARGET])
    // Nobody sees it: no attack.
    const unseen = { ...state, units: state.units.filter((one) => one.id !== 2) }
    expect(canAttack(ground, unseen, unseen.units[0], TARGET)).toBe(false)
    // Six hexes off is out of a biplane's range, and in a bomber's.
    const far = { ...state, units: [plane(0, 0, WEST, 'biplane'), unit(1, 1, at(6, 4)), unit(2, 0, TARGET)] }
    expect(canAttack(ground, far, far.units[0], at(6, 4))).toBe(false)
    expect(canAttack(ground, { ...far, units: [plane(0, 0, WEST), ...far.units.slice(1)] }, plane(0, 0, WEST), at(6, 4))).toBe(true)
    // At peace there is nothing to attack.
    const peace = { ...state, relations: [[2, 2], [2, 2]] }
    expect(targetsOf(ground, peace, peace.units[0])).toEqual([])
  })

  it('is one fight: the aircraft is back at its base whoever wins, unless it is shot down, and has flown for the turn', () => {
    const { ground, state } = twoCities(field(), plane(0, 0, WEST), unit(1, 1, TARGET), unit(2, 1, TARGET), unit(3, 0, SPOTTER))
    const won = fight(ground, state, 0, TARGET, true)
    expect(won.report.hex).toBe(TARGET)
    expect(won.report.intercepted).toBe(false)
    // In the open the whole stack falls with its defender, as in any fight.
    expect(unitsAt(won.game, TARGET)).toEqual([])
    const after = unitById(won.game, 0)!
    expect(after.hex).toBe(WEST)
    expect(after.movesLeft).toBe(0)
    expect(canFly(after)).toBe(false)
    expect(targetsOf(ground, won.game, after)).toEqual([])
    const lost = fight(ground, state, 0, TARGET, false)
    expect(unitById(lost.game, 0)).toBeNull()
    expect(unitsAt(lost.game, TARGET)).toHaveLength(2)
    // With its nation's next turn it flies again.
    expect(canFly(unitById(restSide(won.game, 0), 0)!)).toBe(true)
  })

  it('meets an anti-aircraft gun at three times its Defense, which a land attacker does not', () => {
    const gun = unit(1, 1, TARGET, Soldier.Attacker, 'anti-aircraft-gun')
    const { ground, state } = twoCities(field(), plane(0, 0, WEST), gun, unit(2, 1, TARGET), unit(3, 0, SPOTTER))
    const fromAir = oddsAgainst(ground, state, state.units[0], TARGET)!
    expect(fromAir.defender.id).toBe(1)
    expect(fromAir.bonuses).toContainEqual({ label: 'Anti-aircraft gun against an aircraft', percent: ANTI_AIRCRAFT_PERCENT })
    expect(fromAir.defense).toBe(fromAir.baseDefense * 3)
    const fromLand = oddsAgainst(ground, state, state.units[3], TARGET)!
    expect(fromLand.defender.id).toBe(1)
    expect(fromLand.bonuses.map((bonus) => bonus.label)).not.toContain('Anti-aircraft gun against an aircraft')
  })

  it('is met by a fighter of the defending nation based in range, and then nothing on the hex is touched', () => {
    const fighter = plane(4, 1, EAST, 'fighter')
    const { ground, state } = twoCities(field(), plane(0, 0, WEST), unit(1, 1, TARGET), unit(2, 0, SPOTTER), fighter)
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
    const lost = fight(ground, state, 0, TARGET, false)
    expect(unitById(lost.game, 0)).toBeNull()
    expect(unitById(lost.game, 4)).not.toBeNull()
    // A fighter out of range stays down, and so does one that defends worse than what is on the hex.
    const biplane = { ...state, units: state.units.map((one) => (one.id === 4 ? plane(4, 1, EAST, 'biplane') : one)) }
    const near = { ...biplane, units: biplane.units.map((one) => (one.id === 1 ? unit(1, 1, at(2, 4)) : one.id === 2 ? unit(2, 0, at(1, 4)) : one)) }
    expect(oddsAgainst(ground, near, near.units[0], at(2, 4))!.defender.id).toBe(1)
    const tank = { ...state, units: state.units.map((one) => (one.id === 1 ? unit(1, 1, TARGET, Soldier.Operator, 'modern-tank') : one)) }
    expect(oddsAgainst(ground, tank, tank.units[0], TARGET)!.defender.id).toBe(1)
    // A land unit's attack brings no fighter up.
    expect(oddsAgainst(ground, state, state.units[2], TARGET)!.defender.id).toBe(1)
  })

  it('is a fighter against an aircraft at twice its Attack', () => {
    const { ground, state } = twoCities(field(), plane(0, 0, WEST, 'jet-fighter'), plane(1, 1, EAST), unit(2, 0, at(7, 4)))
    const odds = oddsAgainst(ground, state, state.units[0], EAST)!
    expect(odds.defender.id).toBe(1)
    expect(odds.attackBonuses).toEqual([{ label: 'Fighter against an aircraft', percent: FIGHTER_PERCENT }])
    // The bomber on the ground gets nothing from the city round it.
    expect(odds.bonuses).toEqual([])
  })
})

describe('landing at another base', () => {
  it('takes the aircraft to a city of its nation in range that has room, and uses its flight', () => {
    const NEAR = at(3, 4)
    const base = twoCities(field(), plane(0, 0, WEST, 'biplane'))
    const ground = settle(base.ground, NEAR, at(6, 4))
    const state = { ...base.state, cities: [[WEST, NEAR, at(6, 4)], [EAST]], towns: [...base.state.towns, town(NEAR), town(at(6, 4))] }
    // Three hexes off is in range; six is not; a city of another nation never is.
    expect(basesFor(ground, state, state.units[0])).toEqual([NEAR])
    expect(flyTo(ground, state, 0, at(6, 4))).toBeNull()
    expect(flyTo(ground, state, 0, EAST)).toBeNull()
    const flown = flyTo(ground, state, 0, NEAR)!
    expect(unitById(flown, 0)).toMatchObject({ hex: NEAR, movesLeft: 0 })
    expect(flyTo(ground, flown, 0, WEST)).toBeNull()
    // A base with three aircraft is full.
    const full = { ...state, units: [...state.units, plane(1, 0, NEAR), plane(2, 0, NEAR), plane(3, 0, NEAR)] }
    expect(basesFor(ground, full, full.units[0])).toEqual([])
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

  it('is a base for three aircraft at sea, and takes them where it goes', () => {
    const ground = shore()
    const state = port(ship(0, 0, OFFSHORE), plane(1, 0, MIDDLE), plane(2, 0, MIDDLE))
    expect(hangarOf(state.units[0])).toBe(HANGAR)
    expect(hangarOf(ship(9, 0, OFFSHORE, 'battleship'))).toBe(0)
    expect(roomToLand(state, 0, OFFSHORE)).toBe(3)
    expect(basesFor(ground, state, state.units[1])).toEqual([OFFSHORE])
    const aboard = flyTo(ground, state, 1, OFFSHORE)!
    expect(roomToLand(aboard, 0, OFFSHORE)).toBe(2)
    // It sails, and the aircraft with it; the land units' room aboard is not theirs.
    const sailed = moveUnit(ground, restSide(aboard, 0), 0, FURTHER)!
    expect(unitById(sailed.game, 1)!.hex).toBe(FURTHER)
    expect(unitById(sailed.game, 2)!.hex).toBe(MIDDLE)
    // From out there it strikes what its nation sees.
    const foe = { ...sailed.game, units: [...sailed.game.units, ship(5, 1, at(8, 4), 'frigate')] }
    expect(targetsOf(ground, restSide(foe, 0), unitById(restSide(foe, 0), 1)!)).toEqual([at(8, 4)])
  })

  it('goes down with its aircraft, and an aircraft at sea with no carrier under it is lost', () => {
    const ground = shore()
    const state = port(ship(0, 0, OFFSHORE), plane(1, 0, OFFSHORE), ship(2, 1, at(6, 4), 'battleship'))
    const sunk = fight(ground, state, 2, OFFSHORE, true)
    expect(sunk.report.destroyed.map((one) => one.id).sort()).toEqual([0, 1])
    expect(adrift(ground, [plane(1, 0, OFFSHORE)], new Set())).toHaveLength(1)
    expect(adrift(ground, [ship(0, 0, OFFSHORE), plane(1, 0, OFFSHORE)], new Set())).toEqual([])
    // A ship that carries soldiers is no base for it.
    expect(adrift(ground, [ship(0, 0, OFFSHORE, 'transport'), plane(1, 0, OFFSHORE)], new Set())).toHaveLength(1)
  })

  it('puts in at a city only if the city has room for the aircraft it brings', () => {
    const ground = shore()
    const empty = port(ship(0, 0, OFFSHORE), plane(1, 0, OFFSHORE))
    expect(reachOf(ground, empty, empty.units[0]).canStop[MIDDLE]).toBe(1)
    const full = port(ship(0, 0, OFFSHORE), plane(1, 0, OFFSHORE), plane(2, 0, MIDDLE), plane(3, 0, MIDDLE), plane(4, 0, MIDDLE))
    expect(reachOf(ground, full, full.units[0]).canStop[MIDDLE]).toBe(0)
  })
})

describe('bombing a city', () => {
  const CITY = at(6, 4)
  function atWar(...units: Unit[]): { ground: Ground; state: GameState } {
    const base = twoCities(field(), ...units)
    return {
      ground: settle(base.ground, CITY),
      state: { ...base.state, cities: [[WEST], [EAST, CITY]], towns: [...base.state.towns, town(CITY, 2)] },
    }
  }

  it('is offered for the cities of a nation at war that are in range and known', () => {
    const { ground, state } = atWar(plane(0, 0, WEST))
    expect(bombTargets(ground, state, state.units[0]).sort()).toEqual([CITY, EAST].sort())
    expect(bombTargets(ground, state, plane(0, 0, WEST, 'biplane'))).toEqual([])
    expect(bombTargets(ground, { ...state, relations: [[2, 2], [2, 2]] }, state.units[0])).toEqual([])
    expect(bombTargets(ground, state, { ...state.units[0], movesLeft: 0 })).toEqual([])
  })

  it('always hits a city nothing defends, and takes a citizen from it', () => {
    const { ground, state } = atWar(plane(0, 0, WEST))
    const bombing = bombCity(ground, state, 0, CITY)!
    expect(bombing.report).toMatchObject({ won: true, razed: false, odds: null })
    expect(townAt(bombing.game, CITY)!.citizens).toBe(1)
    expect(unitById(bombing.game, 0)).toMatchObject({ hex: WEST, movesLeft: 0 })
    expect(bombing.ground).toBe(ground)
  })

  it('is a fight with the best defender: a win leaves the defender alone, a loss costs the aircraft', () => {
    const { ground, state } = atWar(plane(0, 0, WEST), unit(1, 1, CITY))
    const hit = bomb(ground, state, 0, CITY, true)
    expect(hit.report.odds!.defender.id).toBe(1)
    expect(townAt(hit.game, CITY)!.citizens).toBe(1)
    expect(unitById(hit.game, 1)).not.toBeNull()
    const miss = bomb(ground, state, 0, CITY, false)
    expect(unitById(miss.game, 0)).toBeNull()
    expect(townAt(miss.game, CITY)!.citizens).toBe(2)
    expect(miss.report.destroyed.map((one) => one.id)).toEqual([0])
  })

  it('wipes a city of one citizen off the map, with its wonders, its trade routes and what was based there', () => {
    const { ground, state } = atWar(plane(0, 0, WEST), unit(1, 1, CITY), plane(2, 1, CITY, 'biplane'))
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
    expect(stepCost(roads, 'foot', MIDDLE, beside, 0)).toBe(0.5)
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
  const AIR = { ...KNOWN, known: [...KNOWN.known, 'engine', 'flight', 'radio', 'electricity', 'metal-aircraft'] }

  it('wants bombers by its cities, more at war, and a fighter or two', () => {
    const six = [0, 1, 2, 3, 4, 5].map((k) => at(k, 0))
    const state = { ...game(), cities: [six, [EAST]], towns: [...six.map((hex) => town(hex)), town(EAST)] }
    expect(airPlan(state, 0)).toEqual({ fighters: 1, bombers: 2 })
    expect(airPlan({ ...state, relations: [[2, 2], [2, 2]] }, 0)).toEqual({ fighters: 1, bombers: 1 })
    expect(airPlan({ ...state, units: [plane(0, 1, EAST)] }, 0)).toEqual({ fighters: 2, bombers: 2 })
    expect(airPlan(state, 1)).toEqual({ fighters: 0, bombers: 0 })
  })

  it('orders a fighter, then bombers, and turns an old aircraft into a newer one of its kind', () => {
    const { state } = twoCities(field())
    const knowing = { ...state, science: [AIR, KNOWN] }
    expect(aircraftFor(knowing, 0, true)!.key).toBe('fighter')
    expect(aircraftFor(knowing, 0, false)!.key).toBe('bomber')
    expect(aircraftFor(state, 0, true)).toBeNull()
    const plan = { fighters: 1, bombers: 1 }
    expect(aircraftOrder(knowing, 0, townAt(knowing, WEST)!, plan)).toEqual({ kind: 'unit', soldier: Soldier.Operator, weapon: weaponByKey('fighter').id })
    const one = { ...knowing, units: [plane(0, 0, WEST, 'biplane')] }
    expect(aircraftOrder(one, 0, townAt(one, WEST)!, plan)).toEqual({ kind: 'unit', soldier: Soldier.Operator, weapon: weaponByKey('bomber').id })
    expect(aircraftOrder({ ...one, units: [...one.units, plane(1, 0, WEST)] }, 0, townAt(one, WEST)!, plan)).toBeNull()
    expect(betterAircraft(one, 0, one.units[0])!.key).toBe('fighter')
    expect(betterAircraft(one, 0, plane(1, 0, WEST))).toBeNull()
  })

  it('wants an anti-aircraft gun in a city an enemy aircraft can reach', () => {
    const { ground, state } = twoCities(field(), plane(0, 0, WEST))
    const knowing = { ...state, science: [KNOWN, AIR] }
    expect(wantsAntiAircraft(ground, knowing, 1, townAt(knowing, EAST)!)).toBe(true)
    expect(wantsAntiAircraft(ground, state, 1, townAt(state, EAST)!)).toBe(false)
    const gunned = { ...knowing, units: [...knowing.units, unit(1, 1, EAST, Soldier.Attacker, 'anti-aircraft-gun')] }
    expect(wantsAntiAircraft(ground, gunned, 1, townAt(gunned, EAST)!)).toBe(false)
    const biplane = { ...knowing, units: [plane(0, 0, WEST, 'biplane')] }
    expect(wantsAntiAircraft(ground, biplane, 1, townAt(biplane, EAST)!)).toBe(false)
  })

  it('attacks from the air what it sees and is likely to beat, and moves up when it sees nothing', () => {
    // Nation 1 has a bomber in its city, and Settlers of nation 0 stand beside one of its units.
    const victim = settlers(0, 0, at(5, 4))
    const { ground, state } = twoCities(field(), victim, unit(1, 1, at(6, 4)), plane(2, 1, EAST), unit(3, 1, EAST), unit(4, 1, EAST))
    const turn = playSide(ground, state, 1)
    const first = turn.steps[0]
    expect(first.kind).toBe('fight')
    if (first.kind === 'fight') {
      expect(first.report.attacker.id).toBe(2)
      expect(first.report.hex).toBe(at(5, 4))
    }
    // With nothing in sight and no city worth a bomb (the enemy's has one citizen), it flies to its city nearest the enemy.
    const FRONT = at(4, 4)
    const quiet = {
      ...state,
      units: state.units.filter((one) => one.id !== 0),
      cities: [[WEST], [EAST, FRONT]],
      towns: [town(WEST, 1), town(EAST), town(FRONT)],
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
        towns: [{ ...town(HOME), port: true }, { ...town(PORT), port: true }, { ...town(FAR), port: true }],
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
    const start = farApart(plane(0, 0, HOME), plane(1, 0, HOME), unit(2, 0, HOME), unit(3, 0, at(0, 2)), ship(4, 0, HOME), unit(5, 1, FAR))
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
