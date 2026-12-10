import { describe, expect, it } from 'vitest'
import { FIRST_YEAR } from '../src/data/cities.ts'
import { Soldier } from '../src/data/soldiers.ts'
import { Terrain, terrainDef } from '../src/data/terrain.ts'
import { weaponByKey } from '../src/data/weapons.ts'
import { endTurn, groundOf, unitsAt } from '../src/engine/game/game.ts'
import { SKIRMISH_ARMY, skirmishBases, startSkirmish } from './oldStart.ts'
import { gridDistance } from '../src/engine/hex/grid.ts'
import { developmentAt, planDevelopment } from '../src/engine/map/developmentPlan.ts'
import { generateMap, mapSettings } from '../src/engine/map/generator.ts'
import { destinations, moveUnit, pathTo, reachOf, stepCost } from '../src/engine/units/movement.ts'
import { FRESH, landMobilityOf, mobilityOf, numbersOf, unitName } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { inHex } from '../src/render/pixelHex.ts'
import { paintUnit, UNIT_H, UNIT_W } from '../src/render/unitArt.ts'
import { stackPixels } from '../src/render/unitSprites.ts'
import { at, field, game, MIDDLE, settle, SIZE, toward, unit } from './field.ts'

describe('what a step costs', () => {
  it('is the cost of the land entered', () => {
    const ground = field((map) => {
      map.terrain[at(5, 4)] = Terrain.Forest
      map.terrain[at(3, 4)] = Terrain.Coast
    })
    expect(stepCost(ground, 'foot', MIDDLE, at(5, 4), 0)).toBe(terrainDef(Terrain.Forest).moveCost.foot)
    expect(stepCost(ground, 'foot', at(5, 4), MIDDLE, 3)).toBe(1)
    expect(stepCost(ground, 'foot', MIDDLE, at(3, 4), 3)).toBe(Infinity)
  })

  it('is no more across a river, and less along a road, on a river as anywhere', () => {
    const ground = field((map) => {
      map.rivers[MIDDLE] |= 1 << 0
      map.rivers[at(5, 4)] |= 1 << 3
    })
    // Grassland costs 1 to enter. The river through both hexes adds nothing.
    expect(stepCost(ground, 'foot', MIDDLE, at(5, 4), 0)).toBe(1)
    expect(stepCost(ground, 'foot', at(5, 4), MIDDLE, 3)).toBe(1)
    ground.development.roads[MIDDLE] |= 1 << 0
    ground.development.roads[at(5, 4)] |= 1 << 3
    // Along a road a step costs a third of a point.
    expect(stepCost(ground, 'foot', MIDDLE, at(5, 4), 0)).toBeCloseTo(1 / 3)
    expect(stepCost(ground, 'foot', at(5, 4), MIDDLE, 3)).toBeCloseTo(1 / 3)
  })

  it('is the same with a river as without one, for every kind of land unit', () => {
    // A river down the middle row, from hills in the west through grassland into a forest.
    const row = [at(3, 4), MIDDLE, at(5, 4)]
    const shape = (river: boolean) =>
      field((map) => {
        map.terrain[at(3, 4)] = Terrain.Hills
        map.terrain[at(5, 4)] = Terrain.Forest
        if (!river) return
        map.rivers[at(3, 4)] |= 1 << 0
        map.rivers[MIDDLE] |= (1 << 3) | (1 << 0)
        map.rivers[at(5, 4)] |= 1 << 3
      })
    const wet = shape(true)
    const dry = shape(false)
    for (const mobility of ['foot', 'mounted', 'wheeled', 'tracked'] as const) {
      // Along the river, hex to hex, both ways; and onto it and off it from the dry land to the north.
      for (const hex of row) {
        for (let d = 0; d < 6; d++) {
          const to = toward(wet, hex, d)
          expect(stepCost(wet, mobility, hex, to, d)).toBe(stepCost(dry, mobility, hex, to, d))
          expect(stepCost(wet, mobility, to, hex, (d + 3) % 6)).toBe(stepCost(dry, mobility, to, hex, (d + 3) % 6))
        }
      }
    }
    // By the land alone: 1 into grassland, 2 on foot into hills or forest, 3 on wheels into forest.
    expect(stepCost(wet, 'foot', at(3, 4), MIDDLE, 0)).toBe(1)
    expect(stepCost(wet, 'foot', MIDDLE, at(3, 4), 3)).toBe(2)
    expect(stepCost(wet, 'foot', MIDDLE, at(5, 4), 0)).toBe(2)
    expect(stepCost(wet, 'wheeled', MIDDLE, at(5, 4), 0)).toBe(3)
    // So a unit gets as far on the one as on the other.
    const infantry = unit(0, 0, MIDDLE)
    expect(reachOf(wet, game(infantry), infantry).left).toEqual(reachOf(dry, game(infantry), infantry).left)
  })

  it('lets a road carry wheels where the land would not', () => {
    const ground = field((map) => {
      map.terrain[at(5, 4)] = Terrain.Jungle
    })
    expect(stepCost(ground, 'wheeled', MIDDLE, at(5, 4), 0)).toBe(Infinity)
    ground.development.roads[MIDDLE] |= 1 << 0
    ground.development.roads[at(5, 4)] |= 1 << 3
    expect(stepCost(ground, 'wheeled', MIDDLE, at(5, 4), 0)).toBeLessThan(1)
  })

  it('lets every land unit into a city, whatever land the city stands on', () => {
    for (const land of [Terrain.Wetland, Terrain.Jungle]) {
      const open = field((map) => {
        map.terrain[at(5, 4)] = land
      })
      expect(stepCost(open, 'wheeled', MIDDLE, at(5, 4), 0)).toBe(Infinity)
      // A city has streets: wheels go in at the price of going in on foot.
      const ground = settle(open, at(5, 4))
      expect(stepCost(ground, 'wheeled', MIDDLE, at(5, 4), 0)).toBe(terrainDef(land).moveCost.foot)
      expect(stepCost(ground, 'foot', MIDDLE, at(5, 4), 0)).toBe(terrainDef(land).moveCost.foot)
      // An empty city of a nation at war can be driven into, and is taken.
      const chariot = unit(0, 0, MIDDLE, Soldier.Operator, 'chariot')
      const state = { ...game(chariot), cities: [[], [at(5, 4)]] }
      expect(destinations(reachOf(ground, state, chariot))).toContain(at(5, 4))
      const move = moveUnit(ground, state, 0, at(5, 4))
      expect(move?.captured).toEqual([at(5, 4)])
    }
    // Ships still put in only from the water.
    const ground = settle(field(), at(5, 4))
    expect(stepCost(ground, 'sea', MIDDLE, at(5, 4), 0)).toBe(Infinity)
  })
})

describe('where a unit can go', () => {
  it('is everywhere within its Movement on open land', () => {
    const ground = field()
    const infantry = unit(0, 0, MIDDLE)
    const reach = reachOf(ground, game(infantry), infantry)
    const hexes = destinations(reach)
    // Two rings round the unit: 6 + 12 hexes.
    expect(hexes).toHaveLength(18)
    for (const hex of hexes) expect(gridDistance(ground.map, MIDDLE, hex)).toBeLessThanOrEqual(2)
    expect(reach.canStop[MIDDLE]).toBe(0)
  })

  it('goes further for a faster unit', () => {
    const ground = field()
    const cavalry = unit(0, 0, MIDDLE, Soldier.Attacker, 'sabre-and-pistol')
    expect(numbersOf(cavalry).movement).toBe(4)
    expect(destinations(reachOf(ground, game(cavalry), cavalry))).toHaveLength(SIZE * SIZE - 1 - 20)
  })

  it('always allows one more step while any Movement is left, and that step uses the rest', () => {
    const ground = field((map) => {
      map.terrain.fill(Terrain.Mountain)
      map.terrain[MIDDLE] = Terrain.Grassland
    })
    const infantry = unit(0, 0, MIDDLE)
    const reach = reachOf(ground, game(infantry), infantry)
    // A mountain costs 3 and the unit has 2: it may still climb one, and no further.
    expect(destinations(reach)).toHaveLength(6)
    expect(reach.left[toward(ground, MIDDLE, 0)]).toBe(0)
    const spent = { ...infantry, movesLeft: 0 }
    expect(destinations(reachOf(ground, game(spent), spent))).toHaveLength(0)
  })

  it('stops at water, and at land its kind of unit cannot cross', () => {
    const ground = field((map) => {
      map.terrain.fill(Terrain.Ocean)
      map.terrain[MIDDLE] = Terrain.Grassland
      map.terrain[at(5, 4)] = Terrain.Mountain
    })
    const infantry = unit(0, 0, MIDDLE)
    expect(destinations(reachOf(ground, game(infantry), infantry))).toEqual([at(5, 4)])
    const cavalry = unit(1, 0, MIDDLE, Soldier.Attacker, 'sabre-and-pistol')
    expect(destinations(reachOf(ground, game(cavalry), cavalry))).toEqual([])
  })

  it('does not enter a hex held by the other side, or march through it', () => {
    const ground = field((map) => {
      // A corridor one hex wide, running east.
      map.terrain.fill(Terrain.Ocean)
      for (let col = 0; col < SIZE; col++) map.terrain[at(col, 4)] = Terrain.Grassland
    })
    const cavalry = unit(0, 0, at(2, 4), Soldier.Attacker, 'sabre-and-pistol')
    const enemy = unit(1, 1, at(4, 4))
    const hexes = destinations(reachOf(ground, game(cavalry, enemy), cavalry))
    expect(hexes.sort((a, b) => a - b)).toEqual([at(0, 4), at(1, 4), at(3, 4)])
  })

  it('lets any number of units of a side share a hex', () => {
    const ground = field((map) => {
      map.terrain.fill(Terrain.Ocean)
      for (let col = 0; col < SIZE; col++) map.terrain[at(col, 4)] = Terrain.Grassland
    })
    const cavalry = unit(0, 0, at(2, 4), Soldier.Attacker, 'sabre-and-pistol')
    const two = [unit(1, 0, at(3, 4)), unit(2, 0, at(3, 4))]
    const third = unit(3, 0, at(3, 4))
    expect(reachOf(ground, game(cavalry, ...two), cavalry).canStop[at(3, 4)]).toBe(1)
    // No number of units fills a hex.
    const more = reachOf(ground, game(cavalry, ...two, third), cavalry)
    expect(more.canStop[at(3, 4)]).toBe(1)
    expect(more.canStop[at(4, 4)]).toBe(1)
    // On foot, one step ends on the hex of three and makes it four.
    const walker = { ...unit(4, 0, at(2, 4)), movesLeft: 1 }
    const walk = reachOf(ground, game(walker, ...two, third), walker)
    expect(walk.canStop[at(3, 4)]).toBe(1)
    expect(walk.canStop[at(4, 4)]).toBe(0)
    const joined = moveUnit(ground, game(walker, ...two, third), 4, at(3, 4))
    expect(joined?.game.units.filter((one) => one.hex === at(3, 4))).toHaveLength(4)
  })
})

describe('moving a unit', () => {
  it('puts it on the hex, spends its Movement and gives the way it went', () => {
    const ground = field()
    const infantry = unit(0, 0, MIDDLE)
    const before = game(infantry, unit(1, 0, at(0, 0)))
    const goal = toward(ground, toward(ground, MIDDLE, 0), 0)
    const move = moveUnit(ground, before, 0, goal)
    expect(move).not.toBeNull()
    if (!move) return
    expect(move.path).toEqual([MIDDLE, toward(ground, MIDDLE, 0), goal])
    expect(move.game.units[0]).toMatchObject({ id: 0, hex: goal, movesLeft: 0 })
    // Nothing else changes, and the state before is left as it was.
    expect(move.game.units[1]).toBe(before.units[1])
    expect(before.units[0].hex).toBe(MIDDLE)
    expect(moveUnit(ground, move.game, 0, MIDDLE)).toBeNull()
  })

  it('refuses a hex the unit cannot reach, and one that is not there', () => {
    const ground = field()
    const start = game(unit(0, 0, MIDDLE))
    expect(moveUnit(ground, start, 0, at(0, 0))).toBeNull()
    expect(moveUnit(ground, start, 0, MIDDLE)).toBeNull()
    expect(moveUnit(ground, start, 0, -1)).toBeNull()
    expect(moveUnit(ground, start, 9, at(4, 5))).toBeNull()
  })

  it('takes the cheapest way: round by road when that leaves more Movement', () => {
    const ground = field()
    const east = toward(ground, MIDDLE, 0)
    ground.development.roads[MIDDLE] |= 1 << 0
    ground.development.roads[east] |= 1 << 3
    const infantry = unit(0, 0, MIDDLE)
    const reach = reachOf(ground, game(infantry), infantry)
    expect(reach.left[east]).toBeCloseTo(2 - 1 / 3)
    expect(pathTo(reach, toward(ground, east, 0))).toEqual([MIDDLE, east, toward(ground, east, 0)])
    // One hex further than open land would allow, thanks to the two thirds of a step saved.
    expect(reach.canStop[toward(ground, toward(ground, east, 0), 0)]).toBe(1)
  })

  it('goes three hexes along a road for each point of Movement, and no further', () => {
    const ground = field()
    // A road east from the first column, the length of the row.
    const row = [0, 1, 2, 3, 4, 5, 6].map((col) => at(col, 4))
    for (let i = 0; i + 1 < row.length; i++) {
      ground.development.roads[row[i]] |= 1 << 0
      ground.development.roads[row[i + 1]] |= 1 << 3
    }
    const walker = { ...unit(0, 0, row[0]), movesLeft: 1 }
    const reach = reachOf(ground, game(walker), walker)
    expect(reach.canStop[row[3]]).toBe(1)
    expect(reach.left[row[4]]).toBe(-1)
    // Having gone the three it has nothing left: a third of a point three times is the whole point.
    const move = moveUnit(ground, game(walker), 0, row[3])!
    expect(move.game.units[0].movesLeft).toBe(0)
  })

  it('gives every unit its Movement back at the end of the turn', () => {
    const ground = field()
    const start = game(unit(0, 0, MIDDLE), unit(1, 1, at(0, 0), Soldier.Attacker, 'sabre-and-pistol'))
    const moved = moveUnit(ground, start, 0, toward(ground, MIDDLE, 0))
    if (!moved) throw new Error('the move was refused')
    expect(moved.game.units[0].movesLeft).toBe(1)
    const next = endTurn(moved.game)
    expect(next.turn).toBe(1)
    expect(next.units.map((one) => one.movesLeft)).toEqual([2, 4])
    expect(next.units[0].hex).toBe(toward(ground, MIDDLE, 0))
  })
})

describe('a unit', () => {
  it('is named for its soldiers and weapon, and crosses land as its weapon does', () => {
    expect(unitName(unit(0, 0, 0))).toBe('Attackers with musket')
    expect(mobilityOf(unit(0, 0, 0))).toBe('foot')
    expect(mobilityOf(unit(0, 0, 0, Soldier.Attacker, 'sabre-and-pistol'))).toBe('mounted')
    expect(mobilityOf(unit(0, 0, 0, Soldier.Attacker, 'cannon'))).toBe('wheeled')
    // A ship that can cross the ocean, one that keeps to the coast, and an aircraft, which flies from base to base and crosses nothing.
    expect(mobilityOf(unit(0, 0, 0, Soldier.Operator, 'frigate'))).toBe('sea')
    expect(mobilityOf(unit(0, 0, 0, Soldier.Operator, 'galley'))).toBe('coast')
    expect(mobilityOf(unit(0, 0, 0, Soldier.Operator, 'bomber'))).toBeNull()
    const settlers: Unit = { ...FRESH, id: 0, owner: 0, hex: 0, soldier: Soldier.Settlers, weapon: null, movesLeft: 2 }
    expect(unitName(settlers)).toBe('Settlers')
    expect(mobilityOf(settlers)).toBe('foot')
  })

  it('shows the size of its stack as pips in the top point of its hexagon', () => {
    const alone = stackPixels(Soldier.Attacker, weaponByKey('musket').id, 0x2e6fd6, 1)
    expect(alone).toEqual(paintUnit(Soldier.Attacker, weaponByKey('musket'), 0x2e6fd6).pixels)
    for (const count of [2, 3]) {
      const stack = stackPixels(Soldier.Attacker, weaponByKey('musket').id, 0x2e6fd6, count)
      let changed = 0
      for (let y = 0; y < UNIT_H; y++) {
        for (let x = 0; x < UNIT_W; x++) {
          const i = y * UNIT_W + x
          if (stack[i] === alone[i]) continue
          changed++
          expect(inHex(x, y)).toBe(true)
          expect(y).toBeLessThan(7)
        }
      }
      // Each pip is 2 x 2 with a dark line round it.
      expect(changed).toBeGreaterThanOrEqual(count * 4)
    }
  })

  it('shows four pips for four and one bar for any bigger stack, all inside the hexagon', () => {
    const musket = weaponByKey('musket').id
    const white = (pixels: Uint32Array): number => pixels.filter((pixel) => pixel === 0xffffffff).length
    const alone = white(stackPixels(Soldier.Attacker, musket, 0x2e6fd6, 1))
    expect(white(stackPixels(Soldier.Attacker, musket, 0x2e6fd6, 4)) - alone).toBe(4 * 4)
    // A bar as long as four pips and the gaps between them: 14 by 2.
    const five = stackPixels(Soldier.Attacker, musket, 0x2e6fd6, 5)
    expect(white(five) - alone).toBe(14 * 2)
    expect(stackPixels(Soldier.Attacker, musket, 0x2e6fd6, 40)).toEqual(five)
  })
})

describe('a skirmish', () => {
  const map = generateMap(mapSettings('lost-garrison-63', 'small'))
  const ground = groundOf(map, developmentAt(planDevelopment(map), FIRST_YEAR))
  const start = startSkirmish(ground)

  it('starts two equal armies at two capitals that share a landmass', () => {
    const bases = skirmishBases(ground)
    expect(bases).not.toBeNull()
    if (!bases) return
    expect(bases[0]).not.toBe(bases[1])
    for (const base of bases) expect(ground.development.cities[ground.development.cityAt[base]].capital).toBe(true)
    expect(start.nations).toHaveLength(2)
    expect(start.turn).toBe(0)
    for (const owner of [0, 1]) {
      const army = start.units.filter((one) => one.owner === owner)
      expect(army).toHaveLength(SKIRMISH_ARMY.length)
      expect(unitsAt(start, bases[owner])).toHaveLength(3)
      for (const one of army) expect(gridDistance(map, one.hex, bases[owner])).toBeLessThanOrEqual(2)
    }
    expect(new Set(start.units.map((one) => one.id)).size).toBe(start.units.length)
  })

  it('stands every unit on land it can cross, never more than three to a hex, with a move to make', () => {
    const perHex = new Map<number, number>()
    for (const one of start.units) {
      const mobility = landMobilityOf(one)
      expect(mobility).not.toBeNull()
      if (mobility) expect(terrainDef(map.terrain[one.hex]).moveCost[mobility]).not.toBeNull()
      perHex.set(one.hex, (perHex.get(one.hex) ?? 0) + 1)
      expect(one.movesLeft).toBe(numbersOf(one).movement)
      expect(destinations(reachOf(ground, start, one)).length).toBeGreaterThan(0)
    }
    for (const count of perHex.values()) expect(count).toBeLessThanOrEqual(3)
  })

  it('is the same every time for the same world', () => {
    expect(startSkirmish(ground)).toEqual(start)
  })
})
