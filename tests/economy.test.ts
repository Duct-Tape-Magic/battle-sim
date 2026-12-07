import { describe, expect, it } from 'vitest'
import { Building, BUILDINGS, buildingDef } from '../src/data/buildings.ts'
import { DISCOVERIES, DISCOVERY_COST, discoveryDef, startingDiscoveries } from '../src/data/discoveries.ts'
import { END_TURN, START_RATES, turnName, WATERWORKS_LIMIT } from '../src/data/economy.ts'
import { Government, GOVERNMENTS, governmentDef, RESTLESS_STEP, restlessOf } from '../src/data/governments.ts'
import { Improvement } from '../src/data/improvements.ts'
import { improvementAdds, POOR_RULE_FROM, RAIL_PERCENT } from '../src/data/land.ts'
import { DIFFICULTIES } from '../src/data/nations.ts'
import { Soldier, Training } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { weaponByKey } from '../src/data/weapons.ts'
import {
  buy,
  buyBar,
  buyPrice,
  changeTrade,
  disband,
  orderBar,
  orderCost,
  orderName,
  rearm,
  rearmBar,
  rearmPrice,
  setAuto,
  setBuild,
  setRates,
  toggleWork,
  trainingAt,
  turnsLeft,
  unitCost,
} from '../src/engine/city/build.ts'
import {
  budgetOf,
  canGrow,
  centerYield,
  growthNeed,
  has,
  inDisorder,
  landOf,
  outputOf,
  richGrass,
  ruledYield,
  specialAt,
  upkeepOf,
  workedOf,
  yieldOf,
} from '../src/engine/city/city.ts'
import { startSide } from '../src/engine/city/turn.ts'
import {
  groundAfter,
  inPlay,
  scoreOf,
  scorePartsOf,
  timeUp,
  townAt,
  unitById,
  winnerOf,
  withTown,
  wonAsSuperpower,
  wonOnScore,
} from '../src/engine/game/game.ts'
import type { BuildOrder, GameState, Ground, Town } from '../src/engine/game/game.ts'
import { SPECIAL_RESOURCE, SPECIAL_SHIELD } from '../src/engine/map/types.ts'
import {
  bringsOf,
  discoveryCost,
  buildingsOf,
  hasWeapon,
  knows,
  learn,
  openDiscoveries,
  runScience,
  scienceOf,
  setResearch,
  soldiersOf,
  startScience,
  weaponsOf,
} from '../src/engine/science/science.ts'
import { afterWin, attackHex, oddsBetween } from '../src/engine/units/battle.ts'
import { numbersOf, unitName } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { at, field, game, MIDDLE, settlers, toward, town, unit } from './field.ts'

const HOME = MIDDLE
const MUSKET = weaponByKey('musket').id
const RIFLE = weaponByKey('rifle').id
const INFANTRY: BuildOrder = { kind: 'unit', soldier: Soldier.Attacker, weapon: MUSKET }
const SETTLERS: BuildOrder = { kind: 'unit', soldier: Soldier.Settlers, weapon: null }
const building = (id: number): BuildOrder => ({ kind: 'building', building: id })

/** The field with a city in the middle that works the land around it. */
function country(change?: Parameters<typeof field>[0]): Ground {
  return groundAfter(field(change), { kind: 'city', hex: HOME, name: 'Home' })
}

/** A game in which the first nation holds the city in the middle. */
function realm(home: Town, ...units: Unit[]): GameState {
  return { ...game(...units), home: [HOME, -1], cities: [[HOME], []], towns: [home], treasury: [150, 150] }
}

const built = (home: Town, ...buildings: number[]): Town => ({
  ...home,
  buildings: home.buildings.map((level, id) => (buildings.includes(id) ? 1 : level)),
})

/** The same game with the first nation under another government. */
const ruledBy = (state: GameState, government: number): GameState => ({
  ...state,
  government: state.government.map((had, nation) => (nation === 0 ? government : had)),
})

/** The same game with the first nation holding this many cities, the one in the middle among them. */
function holding(state: GameState, cities: number): GameState {
  const others = [...Array(cities - 1).keys()].map((k) => at(k % 9, k < 9 ? 0 : 8))
  return { ...state, cities: [[HOME, ...others], []], towns: [...state.towns, ...others.map((hex) => town(hex))] }
}

/** A city off auto with its citizens on the first hexes of its land. */
const manual = (ground: Ground, home: Town, working: number): Town => ({
  ...home,
  auto: false,
  worked: landOf(ground, HOME).slice(0, working),
})

describe("a city's land", () => {
  const ground = country()
  const beside = toward(ground, HOME, 0)

  it('is every hex within two of it that it works, nearest first, without its own', () => {
    const land = landOf(ground, HOME)
    expect(land).toHaveLength(18)
    expect(land).not.toContain(HOME)
    const ring = [0, 1, 2, 3, 4, 5].map((d) => toward(ground, HOME, d))
    expect([...land.slice(0, 6)].sort()).toEqual([...ring].sort())
    expect(landOf(ground, at(0, 0))).toEqual([])
  })

  it('takes in the water within reach', () => {
    const coast = country((map) => {
      map.terrain[beside] = Terrain.Coast
    })
    expect(landOf(coast, HOME)).toContain(beside)
    expect(yieldOf(coast, beside)).toEqual({ food: 1, production: 0, trade: 2 })
  })

  it('gives Food, Production and Trade by its land', () => {
    expect(yieldOf(ground, beside)).toEqual({ food: 2, production: 1, trade: 0 })
    const as = (terrain: number) =>
      yieldOf(
        country((map) => {
          map.terrain[beside] = terrain
        }),
        beside,
      )
    // The whole chart, with no special resource and nothing built.
    expect(as(Terrain.Ocean)).toEqual({ food: 1, production: 0, trade: 2 })
    expect(as(Terrain.Coast)).toEqual({ food: 1, production: 0, trade: 2 })
    expect(as(Terrain.Forest)).toEqual({ food: 1, production: 2, trade: 0 })
    expect(as(Terrain.Jungle)).toEqual({ food: 1, production: 0, trade: 0 })
    expect(as(Terrain.Hills)).toEqual({ food: 1, production: 0, trade: 0 })
    expect(as(Terrain.Mountain)).toEqual({ food: 0, production: 1, trade: 0 })
    expect(as(Terrain.Desert)).toEqual({ food: 0, production: 1, trade: 0 })
    expect(as(Terrain.Wetland)).toEqual({ food: 1, production: 0, trade: 0 })
    expect(as(Terrain.Tundra)).toEqual({ food: 1, production: 0, trade: 0 })
    expect(as(Terrain.Snow)).toEqual({ food: 0, production: 0, trade: 0 })
    expect(as(Terrain.Plains)).toEqual({ food: 1, production: 1, trade: 0 })
  })

  it('gives 2 Food on plain grassland, and 1 Production more where the soil is rich', () => {
    const plain = country((map) => {
      map.specials[beside] = 0
    })
    expect(richGrass(plain.map, beside)).toBe(false)
    expect(yieldOf(plain, beside)).toEqual({ food: 2, production: 0, trade: 0 })
    expect(richGrass(ground.map, beside)).toBe(true)
    expect(yieldOf(ground, beside)).toEqual({ food: 2, production: 1, trade: 0 })
    // Rich soil is grassland's alone: the same mark on plains adds nothing to their 1 Food and 1 Production.
    const plains = country((map) => {
      map.terrain[beside] = Terrain.Plains
    })
    expect(plains.map.specials[beside]).toBe(SPECIAL_SHIELD)
    expect(richGrass(plains.map, beside)).toBe(false)
    expect(yieldOf(plains, beside)).toEqual({ food: 1, production: 1, trade: 0 })
  })

  it('gives what its special resource gives, in place of what the bare land gives', () => {
    const holds = (terrain: number, specials = SPECIAL_RESOURCE): Ground =>
      country((map) => {
        map.terrain[beside] = terrain
        map.specials[beside] = specials
      })
    const chart: [number, string, number, number, number][] = [
      [Terrain.Ocean, 'Fish', 3, 0, 2],
      [Terrain.Coast, 'Fish', 3, 0, 2],
      [Terrain.Forest, 'Game', 3, 2, 0],
      [Terrain.Jungle, 'Gems', 1, 0, 4],
      [Terrain.Hills, 'Coal', 1, 2, 0],
      [Terrain.Mountain, 'Gold', 0, 1, 6],
      [Terrain.Desert, 'Oasis', 3, 1, 0],
      [Terrain.Wetland, 'Oil', 1, 4, 0],
      [Terrain.Tundra, 'Herds', 3, 0, 0],
      [Terrain.Snow, 'Seals', 2, 0, 0],
      [Terrain.Plains, 'Horses', 1, 3, 0],
    ]
    for (const [terrain, name, food, production, trade] of chart) {
      const there = holds(terrain)
      expect(specialAt(there.map, beside)?.name).toBe(name)
      expect(yieldOf(there, beside), name).toEqual({ food, production, trade })
      // Without the mark the same land holds nothing special.
      expect(specialAt(holds(terrain, 0).map, beside)).toBeNull()
    }
    // Horses on plains: 1 Food and 3 Production, where bare plains give 1 and 1.
    expect(yieldOf(holds(Terrain.Plains, 0), beside)).toEqual({ food: 1, production: 1, trade: 0 })
    // Fish in the ocean: 3 Food and 2 Trade, where bare ocean gives 1 and 2.
    expect(yieldOf(holds(Terrain.Ocean, 0), beside)).toEqual({ food: 1, production: 0, trade: 2 })
    // Grassland has no special resource: the mark for one changes nothing, with rich soil or without.
    expect(specialAt(holds(Terrain.Grassland).map, beside)).toBeNull()
    expect(yieldOf(holds(Terrain.Grassland), beside)).toEqual({ food: 2, production: 0, trade: 0 })
    expect(specialAt(holds(Terrain.Grassland, SPECIAL_RESOURCE | SPECIAL_SHIELD).map, beside)).toBeNull()
    expect(yieldOf(holds(Terrain.Grassland, SPECIAL_RESOURCE | SPECIAL_SHIELD), beside)).toEqual({ food: 2, production: 1, trade: 0 })
  })

  it('gives 1 Food more with farmland, more Production with a mine, and nothing more with a lumber camp', () => {
    const improved = (terrain: number, improvement: number, specials = 0) =>
      yieldOf(
        groundAfter(
          country((map) => {
            map.terrain[beside] = terrain
            map.specials[beside] = specials
          }),
          { kind: 'improve', hex: beside, improvement },
        ),
        beside,
      )
    // Farmland: 1 Food more on grassland (2, and 1 Production on rich soil), plains (1/1), desert (0/1) and hills (1/0).
    const farmed = groundAfter(ground, { kind: 'improve', hex: beside, improvement: Improvement.Farmland })
    expect(yieldOf(farmed, beside)).toEqual({ food: 3, production: 1, trade: 0 })
    expect(improved(Terrain.Grassland, Improvement.Farmland)).toEqual({ food: 3, production: 0, trade: 0 })
    expect(improved(Terrain.Plains, Improvement.Farmland)).toEqual({ food: 2, production: 1, trade: 0 })
    expect(improved(Terrain.Desert, Improvement.Farmland)).toEqual({ food: 1, production: 1, trade: 0 })
    expect(improved(Terrain.Hills, Improvement.Farmland)).toEqual({ food: 2, production: 0, trade: 0 })
    // A mine: 3 Production more in hills (1/0), and 1 more on a mountain (0/1) and in a desert (0/1).
    expect(improved(Terrain.Hills, Improvement.Mine)).toEqual({ food: 1, production: 3, trade: 0 })
    expect(improved(Terrain.Mountain, Improvement.Mine)).toEqual({ food: 0, production: 2, trade: 0 })
    expect(improved(Terrain.Desert, Improvement.Mine)).toEqual({ food: 0, production: 2, trade: 0 })
    // What is built adds to a special resource as it does to the bare land: coal (1/2) with a mine, an oasis (3/1) with farmland.
    expect(improved(Terrain.Hills, Improvement.Mine, SPECIAL_RESOURCE)).toEqual({ food: 1, production: 5, trade: 0 })
    expect(improved(Terrain.Desert, Improvement.Farmland, SPECIAL_RESOURCE)).toEqual({ food: 4, production: 1, trade: 0 })
    // Land that takes neither gets nothing from them.
    expect(improvementAdds(Improvement.Farmland, Terrain.Forest)).toEqual({ food: 0, production: 0, trade: 0 })
    expect(improvementAdds(Improvement.Mine, Terrain.Grassland)).toEqual({ food: 0, production: 0, trade: 0 })
    // Lumber camps are no longer built: one left standing in a forest adds nothing to its 1 Food and 2 Production.
    expect(improved(Terrain.Forest, Improvement.LumberCamp)).toEqual({ food: 1, production: 2, trade: 0 })
  })

  it('gives 1 Trade more with a river through it, and with a road on open land', () => {
    const river = country((map) => {
      map.rivers[beside] = 1
    })
    expect(yieldOf(river, beside).trade).toBe(1)
    // A river that ends in the sea gives the water nothing: the ocean's own 2 Trade.
    const mouth = country((map) => {
      map.terrain[beside] = Terrain.Ocean
      map.rivers[beside] = 1
    })
    expect(yieldOf(mouth, beside).trade).toBe(2)
    const road = groundAfter(ground, { kind: 'road', hex: beside })
    expect(yieldOf(road, beside)).toEqual({ food: 2, production: 1, trade: 1 })
    const roadOn = (terrain: number) =>
      yieldOf(
        groundAfter(
          country((map) => {
            map.terrain[beside] = terrain
          }),
          { kind: 'road', hex: beside },
        ),
        beside,
      )
    // Open land is grassland, plains and desert.
    expect(roadOn(Terrain.Plains)).toEqual({ food: 1, production: 1, trade: 1 })
    expect(roadOn(Terrain.Desert)).toEqual({ food: 0, production: 1, trade: 1 })
    // A road through forest brings no Trade, nor does one in the hills.
    expect(roadOn(Terrain.Forest).trade).toBe(0)
    expect(roadOn(Terrain.Hills).trade).toBe(0)
  })

  it('gives half as much Production again with a railroad, rounded down', () => {
    expect(RAIL_PERCENT).toBe(50)
    const railed = (terrain: number, specials: number, improvement: number = Improvement.None) => {
      let land = country((map) => {
        map.terrain[beside] = terrain
        map.specials[beside] = specials
      })
      if (improvement !== Improvement.None) land = groundAfter(land, { kind: 'improve', hex: beside, improvement })
      land = groundAfter(groundAfter(land, { kind: 'road', hex: beside }), { kind: 'rail', hex: beside })
      expect(land.development.rails[beside]).not.toBe(0)
      return yieldOf(land, beside)
    }
    // Rich grassland: 1 Production, and one and a half rounds down to 1. The road under the rails brings its 1 Trade.
    expect(railed(Terrain.Grassland, SPECIAL_SHIELD)).toEqual({ food: 2, production: 1, trade: 1 })
    // Plain grassland: none, and none with rails.
    expect(railed(Terrain.Grassland, 0).production).toBe(0)
    // Forest: 2 becomes 3.
    expect(railed(Terrain.Forest, 0)).toEqual({ food: 1, production: 3, trade: 0 })
    // Horses on plains: 3 becomes 4 (4.5 rounded down).
    expect(railed(Terrain.Plains, SPECIAL_RESOURCE).production).toBe(4)
    // Hills with a mine: 3 becomes 4. Oil in a wetland: 4 becomes 6. Coal with a mine: 5 becomes 7.
    expect(railed(Terrain.Hills, 0, Improvement.Mine).production).toBe(4)
    expect(railed(Terrain.Wetland, SPECIAL_RESOURCE).production).toBe(6)
    expect(railed(Terrain.Hills, SPECIAL_RESOURCE, Improvement.Mine).production).toBe(7)
  })

  it('is worked for nothing on the city\'s own hex: farmed where it can be, with a road\'s Trade on open land, and no Trade of its own', () => {
    // Rich grassland: 2 Food and 1 for the farmland, 1 Production, and 1 Trade as a road would bring.
    expect(centerYield(ground, HOME)).toEqual({ food: 3, production: 1, trade: 1 })
    // Hills: 1 Food and 1 for the farmland, never less than 1 Production, and no Trade: a road brings none there.
    const onHills = country((map) => {
      map.terrain[HOME] = Terrain.Hills
    })
    expect(centerYield(onHills, HOME)).toEqual({ food: 2, production: 1, trade: 0 })
    // Forest takes no farmland and its road brings no Trade: only what the forest gives.
    const inWoods = country((map) => {
      map.terrain[HOME] = Terrain.Forest
    })
    expect(centerYield(inWoods, HOME)).toEqual({ food: 1, production: 2, trade: 0 })
    // A river through the city adds its 1 Trade.
    const onRiver = country((map) => {
      map.rivers[HOME] = 1
    })
    expect(centerYield(onRiver, HOME).trade).toBe(2)
    // A special resource under the city counts in place of the land: horses on plains, farmed and with a road.
    const onHorses = country((map) => {
      map.terrain[HOME] = Terrain.Plains
      map.specials[HOME] = SPECIAL_RESOURCE
    })
    expect(centerYield(onHorses, HOME)).toEqual({ food: 2, production: 3, trade: 1 })
  })
})

describe('the land under a government', () => {
  const ground = country()
  const beside = toward(ground, HOME, 0)
  const chiefdom = governmentDef(Government.Chiefdom)
  const kingdom = governmentDef(Government.Kingdom)

  it('gives a chiefdom 1 less of whatever a hex gives 3 or more of, and no other government', () => {
    expect(POOR_RULE_FROM).toBe(3)
    expect(GOVERNMENTS.filter((one) => one.poorLand).map((one) => one.name)).toEqual(['Chiefdom'])
    // Each of Food, Production and Trade is cut by itself, and only from 3 up.
    expect(ruledYield({ food: 3, production: 2, trade: 0 }, chiefdom)).toEqual({ food: 2, production: 2, trade: 0 })
    expect(ruledYield({ food: 1, production: 3, trade: 2 }, chiefdom)).toEqual({ food: 1, production: 2, trade: 2 })
    expect(ruledYield({ food: 4, production: 5, trade: 6 }, chiefdom)).toEqual({ food: 3, production: 4, trade: 5 })
    expect(ruledYield({ food: 2, production: 2, trade: 2 }, chiefdom)).toEqual({ food: 2, production: 2, trade: 2 })
    for (const rule of GOVERNMENTS.filter((one) => !one.poorLand && one.tradeBonus === 0)) {
      expect(ruledYield({ food: 4, production: 5, trade: 6 }, rule), rule.name).toEqual({ food: 4, production: 5, trade: 6 })
    }
    // A republic's 1 Trade more from a hex that gives any is not a cut either.
    expect(ruledYield({ food: 3, production: 3, trade: 2 }, governmentDef(Government.Republic))).toEqual({ food: 3, production: 3, trade: 3 })
    expect(ruledYield({ food: 3, production: 3, trade: 0 }, governmentDef(Government.Republic))).toEqual({ food: 3, production: 3, trade: 0 })
    expect(kingdom.poorLand).toBe(false)
  })

  it("cuts the city's own hex and the hexes its citizens work alike", () => {
    // One citizen, on the hex beside the city.
    const home: Town = { ...town(HOME, 1), auto: false, worked: [beside] }
    const makes = (land: Ground, government: number) => {
      const { food, production, trade } = outputOf(land, ruledBy(realm(home), government), home)
      return { food, production, trade }
    }
    // The city on rich grassland gives 3 Food, 1 Production and 1 Trade, and the rich grassland beside it 2 and 1.
    // A chiefdom gets 2 of the city's 3 Food; a kingdom gets them all.
    expect(makes(ground, Government.Chiefdom)).toEqual({ food: 4, production: 2, trade: 1 })
    expect(makes(ground, Government.Kingdom)).toEqual({ food: 5, production: 2, trade: 1 })
    // Farmland beside it gives 3 Food: 2 to a chiefdom.
    const farmed = groundAfter(ground, { kind: 'improve', hex: beside, improvement: Improvement.Farmland })
    expect(makes(farmed, Government.Chiefdom)).toEqual({ food: 4, production: 2, trade: 1 })
    expect(makes(farmed, Government.Kingdom)).toEqual({ food: 6, production: 2, trade: 1 })
    // A mine in the hills gives 1 Food and 3 Production: 2 to a chiefdom.
    const mined = groundAfter(
      country((map) => {
        map.terrain[beside] = Terrain.Hills
      }),
      { kind: 'improve', hex: beside, improvement: Improvement.Mine },
    )
    expect(makes(mined, Government.Chiefdom)).toEqual({ food: 3, production: 3, trade: 1 })
    expect(makes(mined, Government.Kingdom)).toEqual({ food: 4, production: 4, trade: 1 })
    // Gold in a mountain gives 1 Production and 6 Trade: 5 to a chiefdom.
    const gold = country((map) => {
      map.terrain[beside] = Terrain.Mountain
      map.specials[beside] = SPECIAL_RESOURCE
    })
    expect(makes(gold, Government.Chiefdom)).toEqual({ food: 2, production: 2, trade: 6 })
    expect(makes(gold, Government.Kingdom)).toEqual({ food: 3, production: 2, trade: 7 })
    // The ocean's 1 Food and 2 Trade are under 3: every government gets them whole.
    const coast = country((map) => {
      map.terrain[beside] = Terrain.Ocean
    })
    expect(makes(coast, Government.Chiefdom)).toEqual({ food: 3, production: 1, trade: 3 })
    expect(makes(coast, Government.Kingdom)).toEqual({ food: 4, production: 1, trade: 3 })
  })
})

describe('what a city makes', () => {
  const ground = country()

  it('is the sum of its own hex and the hexes its citizens work', () => {
    const output = outputOf(ground, realm(town(HOME, 3)), town(HOME, 3))
    expect(output.worked).toHaveLength(3)
    // Its own hex gives a chiefdom 2 Food (3, less 1), 1 Production and 1 Trade; each of three grassland hexes 2 Food and 1 Production.
    expect(output).toMatchObject({ food: 8, eaten: 6, surplus: 2, production: 4, trade: 1 })
    // Half the Trade is tax and half science. One Trade cannot be halved: science is rounded up, and tax is what is left.
    expect(output).toMatchObject({ tax: 0, science: 1, luxury: 0 })
    // With a river through the city its own hex gives 2 Trade: 1 tax and 1 science.
    const river = country((map) => {
      map.rivers[HOME] = 1
    })
    expect(outputOf(river, realm(town(HOME, 3)), town(HOME, 3))).toMatchObject({ food: 8, production: 4, trade: 2, tax: 1, science: 1, luxury: 0 })
  })

  it('puts its citizens, on auto, on the land that gives most: Food first', () => {
    const far = landOf(ground, HOME)[17]
    const farmed = groundAfter(ground, { kind: 'improve', hex: far, improvement: Improvement.Farmland })
    const home = town(HOME, 2)
    expect(workedOf(farmed, realm(home), home)[0]).toBe(far)
    const beside = toward(ground, HOME, 0)
    const desert = country((map) => {
      map.terrain[beside] = Terrain.Desert
    })
    expect(workedOf(desert, realm(town(HOME, 17)), town(HOME, 17))).not.toContain(beside)
  })

  it('feeds itself first on auto: a city that can grow stores 2 Food a turn if its land can give it', () => {
    const [a, b] = [0, 1].map((d) => toward(ground, HOME, d))
    // Plain grassland (2 Food) with two hexes of forest (1 Food, 2 Production).
    const woods = country((map) => {
      map.specials.fill(0)
      map.terrain[a] = Terrain.Forest
      map.terrain[b] = Terrain.Forest
    })
    const home = town(HOME, 2)
    // By what the land gives, the forest comes first: but then 2 + 1 + 1 Food feed two citizens and nothing is stored.
    // On grassland it is 2 + 2 + 2: 2 Food over. So the city takes the grassland.
    const worked = workedOf(woods, realm(home), home)
    expect(worked).not.toContain(a)
    expect(worked).not.toContain(b)
    expect(outputOf(woods, realm(home), home)).toMatchObject({ food: 6, surplus: 2, production: 1 })
    // A city that cannot grow has no use for a store: it keeps the forest as long as nobody goes hungry.
    const full = town(HOME, WATERWORKS_LIMIT)
    expect(canGrow(full)).toBe(false)
    expect(workedOf(woods, realm(full), full)).toEqual(expect.arrayContaining([a, b]))
  })

  it('is worked as the player says once the city is off auto', () => {
    const [a, b] = landOf(ground, HOME)
    const home: Town = { ...town(HOME, 3), auto: false, worked: [a, at(0, 0), a, b] }
    // Not its land, and the same hex twice, count for nothing.
    expect(workedOf(ground, realm(home), home)).toEqual([a, b])
    // The citizen with no hex is an entertainer: 2 Luxury, which makes one content citizen happy.
    const output = outputOf(ground, realm(home), home)
    // 2 Food from its own hex under a chiefdom, and 2 from each of the two hexes.
    expect(output.food).toBe(6)
    expect(output.luxury).toBe(2)
    expect(output.mood).toMatchObject({ happy: 1, content: 1, unhappy: 0, entertainers: 1, taxmen: 0, scientists: 0 })
  })

  it('splits its Trade as its nation has set', () => {
    // A city at the mouth of a river, with the sea on three sides.
    const coast = country((map) => {
      for (const hex of [0, 1, 2].map((d) => toward(ground, HOME, d))) map.terrain[hex] = Terrain.Ocean
      map.rivers[HOME] = 1
    })
    const home = manual(coast, town(HOME, 3), 0)
    const working = { ...home, worked: [0, 1, 2].map((d) => toward(ground, HOME, d)) }
    const state = realm(working)
    // 2 Trade from its own hex (1 as a road would bring, 1 for the river) and 2 from each of three hexes of sea.
    expect(outputOf(coast, state, working)).toMatchObject({ trade: 8, tax: 4, science: 4, luxury: 0 })
    const rich = setRates(state, 0, { tax: 60, science: 40, luxury: 0 })
    expect(outputOf(coast, rich, working)).toMatchObject({ tax: 5, science: 3, luxury: 0 })
    // A chiefdom puts no more than 60 percent into one thing.
    expect(setRates(state, 0, { tax: 70, science: 30, luxury: 0 })).toBe(state)
    const merry = setRates(state, 0, { tax: 30, science: 30, luxury: 40 })
    expect(outputOf(coast, merry, working)).toMatchObject({ tax: 3, science: 2, luxury: 3 })
    // Rates that are not steps of ten, or do not add up to a hundred, are refused.
    expect(setRates(state, 0, { tax: 55, science: 45, luxury: 0 })).toBe(state)
    expect(setRates(state, 0, { tax: 50, science: 40, luxury: 0 })).toBe(state)
    expect(START_RATES).toEqual({ tax: 50, science: 50, luxury: 0 })
  })

  it('is raised by a Market hall, a Library and a Workshop', () => {
    // A city at the mouth of a river, with the sea on three sides.
    const coast = country((map) => {
      for (const hex of [0, 1, 2].map((d) => toward(ground, HOME, d))) map.terrain[hex] = Terrain.Ocean
      map.rivers[HOME] = 1
    })
    const home: Town = { ...town(HOME, 3), auto: false, worked: [0, 1, 2].map((d) => toward(ground, HOME, d)) }
    const of = (...buildings: number[]) => outputOf(coast, realm(built(home, ...buildings)), built(home, ...buildings))
    // 8 Trade: 2 from its own hex on the river and 2 from each of three hexes of sea. Half is 4 tax and half 4 science.
    expect(of()).toMatchObject({ trade: 8, tax: 4, science: 4 })
    expect(of(Building.MarketHall)).toMatchObject({ tax: 6, science: 4 })
    expect(of(Building.MarketHall, Building.Exchange)).toMatchObject({ tax: 8, science: 4 })
    expect(of(Building.Library)).toMatchObject({ tax: 4, science: 6 })
    expect(of(Building.Library, Building.University)).toMatchObject({ tax: 4, science: 8 })
    // Production: 4 with nothing built (1 from its own hex and 1 from each of three hexes of rich grassland), a quarter more with a Workshop, and half more again with a Factory.
    const plain = town(HOME, 3)
    const made = (...buildings: number[]) => outputOf(ground, realm(built(plain, ...buildings)), built(plain, ...buildings)).production
    expect(made()).toBe(4)
    expect(made(Building.Workshop)).toBe(5)
    expect(made(Building.Workshop, Building.Factory)).toBe(7)
    // What its buildings cost comes with it.
    expect(of(Building.MarketHall, Building.Library).upkeep).toBe(
      buildingDef(Building.MarketHall).upkeep + buildingDef(Building.Library).upkeep,
    )
  })

  it('is the same for a nation the computer plays as for the player, on every difficulty level', () => {
    const home = town(HOME, 3)
    const state = { ...realm(home), cities: [[], [HOME]] }
    DIFFICULTIES.forEach((_, id) => {
      const hard = { ...state, difficulty: id }
      expect(outputOf(ground, hard, home).production).toBe(4)
      expect(outputOf(ground, { ...realm(home), difficulty: id }, home).production).toBe(4)
      expect(orderCost(hard, 1, INFANTRY)).toBe(35)
      expect(orderCost(hard, 0, INFANTRY)).toBe(35)
    })
  })
})

describe('putting citizens to work', () => {
  const ground = country()

  it('takes the city off auto, and needs a free citizen for a new hex', () => {
    const state = realm(town(HOME, 2))
    const worked = workedOf(ground, state, town(HOME, 2))
    const off = toggleWork(ground, state, 0, HOME, worked[0])
    expect(townAt(off, HOME)).toMatchObject({ auto: false, worked: [worked[1]] })
    const other = landOf(ground, HOME).find((hex) => !worked.includes(hex)) as number
    const on = toggleWork(ground, off, 0, HOME, other)
    expect(townAt(on, HOME)!.worked).toEqual([worked[1], other])
    // Both citizens are at work: a third hex needs one taken off first.
    const third = landOf(ground, HOME).find((hex) => hex !== other && !worked.includes(hex)) as number
    expect(toggleWork(ground, on, 0, HOME, third)).toBe(on)
    // Not its land, and not its city.
    expect(toggleWork(ground, state, 0, HOME, at(0, 0))).toBe(state)
    expect(toggleWork(ground, state, 1, HOME, worked[0])).toBe(state)
  })

  it('goes back to auto when asked', () => {
    const state = realm({ ...town(HOME, 2), auto: false, worked: [], taxmen: 1 })
    const auto = setAuto(ground, state, 0, HOME, true)
    expect(townAt(auto, HOME)).toMatchObject({ auto: true, worked: [], taxmen: 0 })
    const off = setAuto(ground, auto, 0, HOME, false)
    expect(townAt(off, HOME)!.auto).toBe(false)
    expect(townAt(off, HOME)!.worked).toHaveLength(2)
  })

  it('gives a citizen who works no land a trade: entertainer, tax collector or scientist', () => {
    const home: Town = { ...town(HOME, 3), auto: false, worked: [] }
    const state = realm(home)
    // The city's own hex gives 1 Trade, which at half and half goes to science. Each of three entertainers gives 2 Luxury.
    expect(outputOf(ground, state, home)).toMatchObject({ luxury: 6, tax: 0, science: 1 })
    const taxing = changeTrade(ground, state, 0, HOME, 'entertainer')
    expect(townAt(taxing, HOME)).toMatchObject({ taxmen: 1, scientists: 0 })
    // A tax collector gives 2 tax in place of 2 Luxury.
    expect(outputOf(ground, taxing, townAt(taxing, HOME)!)).toMatchObject({ luxury: 4, tax: 2, science: 1 })
    const studying = changeTrade(ground, taxing, 0, HOME, 'taxman')
    expect(townAt(studying, HOME)).toMatchObject({ taxmen: 0, scientists: 1 })
    // A scientist gives 2 science on top of the 1 from Trade.
    expect(outputOf(ground, studying, townAt(studying, HOME)!)).toMatchObject({ luxury: 4, tax: 0, science: 3 })
    const back = changeTrade(ground, studying, 0, HOME, 'scientist')
    expect(townAt(back, HOME)).toMatchObject({ taxmen: 0, scientists: 0 })
    // There is nobody of that trade to change.
    expect(changeTrade(ground, state, 0, HOME, 'taxman')).toBe(state)
  })
})

describe('the mood of a city', () => {
  const ground = country()

  it('has its first four working citizens content and every one after them unhappy', () => {
    const four = manual(ground, town(HOME, 4), 4)
    expect(outputOf(ground, realm(four), four).mood).toMatchObject({ happy: 0, content: 4, unhappy: 0, disorder: false })
    const five = manual(ground, town(HOME, 5), 5)
    expect(outputOf(ground, realm(five), five).mood).toMatchObject({ happy: 0, content: 4, unhappy: 1, disorder: true })
  })

  it('falls into disorder with more unhappy citizens than happy ones, and then makes no Production and no Trade', () => {
    const five = manual(ground, town(HOME, 5), 5)
    const state = realm(five)
    expect(inDisorder(ground, state, five)).toBe(true)
    // The Food still comes in: 2 from its own hex under a chiefdom and 2 from each of five hexes.
    expect(outputOf(ground, state, five)).toMatchObject({ production: 0, trade: 0, tax: 0, science: 0, food: 12 })
  })

  it('is kept in order by a city on auto, which takes citizens off the land as entertainers', () => {
    const six = town(HOME, 6)
    const output = outputOf(ground, realm(six), six)
    // Five work: four content and one unhappy. The entertainer's 2 Luxury makes one of the content happy.
    expect(output.worked).toHaveLength(5)
    expect(output.mood).toMatchObject({ happy: 1, content: 3, unhappy: 1, entertainers: 1, disorder: false })
  })

  it('is raised by Luxury: 2 make a content citizen happy, or an unhappy one content', () => {
    const five = manual(ground, town(HOME, 5), 5)
    // A city on a river: 2 Trade from its own hex and 2 from each of five hexes of sea.
    const coast = country((map) => {
      for (const hex of landOf(ground, HOME).slice(0, 5)) map.terrain[hex] = Terrain.Ocean
      map.rivers[HOME] = 1
    })
    // 12 Trade, all of it Luxury: six steps. Four make the content happy, one makes the unhappy one content, and the last makes that one happy too.
    const merry = { ...realm(five), rates: [{ tax: 0, science: 0, luxury: 100 }, START_RATES] }
    expect(outputOf(coast, merry, five).mood).toMatchObject({ happy: 5, content: 0, unhappy: 0, disorder: false })
  })

  it('is raised by a Temple, a Theater and a Stadium, which make unhappy citizens content', () => {
    const nine = manual(ground, town(HOME, 9), 9)
    const mood = (...buildings: number[]) => outputOf(ground, realm(built(nine, ...buildings)), built(nine, ...buildings)).mood
    expect(mood()).toMatchObject({ content: 4, unhappy: 5 })
    expect(mood(Building.Temple)).toMatchObject({ content: 6, unhappy: 3, disorder: true })
    expect(mood(Building.Temple, Building.Theater)).toMatchObject({ content: 9, unhappy: 0, disorder: false })
    expect(mood(Building.Temple).calmed).toEqual([{ label: 'Temple', citizens: 2 }])
    expect(BUILDINGS.filter((one) => one.content > 0).map((one) => [one.name, one.content])).toEqual([
      ['Temple', 2],
      ['Theater', 3],
      ['Stadium', 4],
    ])
  })

  it('is raised by fighting units stationed in the city, one citizen each, up to three', () => {
    const nine = manual(ground, town(HOME, 9), 9)
    const unhappy = (...units: Unit[]) => outputOf(ground, realm(nine, ...units), nine).mood.unhappy
    expect(unhappy()).toBe(5)
    expect(unhappy(unit(0, 0, HOME))).toBe(4)
    expect(unhappy(unit(0, 0, HOME), unit(1, 0, HOME), unit(2, 0, HOME))).toBe(2)
    // Settlers keep no order, nor does a unit that stands elsewhere or belongs to someone else.
    expect(unhappy(settlers(0, 0, HOME), unit(1, 0, at(0, 0)), unit(2, 1, HOME))).toBe(5)
  })
})

describe('a nation with more cities than its government rules in peace', () => {
  const ground = country()

  it('has 1 more citizen unhappy in every city, and 1 more again for every four cities beyond', () => {
    expect(RESTLESS_STEP).toBe(4)
    expect(GOVERNMENTS.map((one) => [one.name, one.calmCities])).toEqual([
      ['Chiefdom', 4],
      ['Kingdom', 6],
      ['Republic', 8],
      ['Democracy', 10],
      ['Party state', 8],
    ])
    const restless = (government: number, cities: number): number => restlessOf(governmentDef(government), cities)
    // A chiefdom rules 4: none up to there, 1 from the fifth city to the eighth, 2 from the ninth to the twelfth, then 3.
    expect([1, 4, 5, 8, 9, 12, 13].map((cities) => restless(Government.Chiefdom, cities))).toEqual([0, 0, 1, 1, 2, 2, 3])
    // A kingdom rules 6: 1 from the seventh to the tenth, 2 from the eleventh.
    expect([4, 6, 7, 10, 11, 14, 15].map((cities) => restless(Government.Kingdom, cities))).toEqual([0, 0, 1, 1, 2, 2, 3])
    // A republic and a party state rule 8: 1 from the ninth to the twelfth, 2 from the thirteenth.
    for (const government of [Government.Republic, Government.PartyState]) {
      expect([6, 8, 9, 12, 13, 16, 17].map((cities) => restless(government, cities))).toEqual([0, 0, 1, 1, 2, 2, 3])
    }
    // A democracy rules 10: 1 from the eleventh to the fourteenth, 2 from the fifteenth.
    expect([8, 10, 11, 14, 15, 18, 19].map((cities) => restless(Government.Democracy, cities))).toEqual([0, 0, 1, 1, 2, 2, 3])
  })

  it('has fewer content citizens in a city, and more unhappy ones', () => {
    const six = manual(ground, town(HOME, 6), 6)
    const mood = (cities: number, government: number = Government.Chiefdom) =>
      outputOf(ground, holding(ruledBy(realm(six), government), cities), six).mood
    // A chiefdom with the 4 cities it rules in peace: four content, and the other two unhappy as in any city.
    expect(holding(realm(six), 4).cities[0]).toHaveLength(4)
    expect(mood(4)).toMatchObject({ content: 4, unhappy: 2, restless: 0 })
    // With a fifth city one of the four is unhappy instead; with a ninth, two of them.
    expect(mood(5)).toMatchObject({ content: 3, unhappy: 3, restless: 1, disorder: true })
    expect(mood(8)).toMatchObject({ content: 3, unhappy: 3, restless: 1 })
    expect(mood(9)).toMatchObject({ content: 2, unhappy: 4, restless: 2 })
    // A kingdom rules 6 in peace: the same five cities trouble nobody, and seven do.
    expect(mood(5, Government.Kingdom)).toMatchObject({ content: 4, unhappy: 2, restless: 0 })
    expect(mood(6, Government.Kingdom)).toMatchObject({ content: 4, unhappy: 2, restless: 0 })
    expect(mood(7, Government.Kingdom)).toMatchObject({ content: 3, unhappy: 3, restless: 1 })
    // A party state rules 8: nine cities make one more unhappy.
    expect(mood(8, Government.PartyState)).toMatchObject({ content: 4, unhappy: 2, restless: 0 })
    expect(mood(9, Government.PartyState)).toMatchObject({ content: 3, unhappy: 3, restless: 1 })
  })

  it('troubles a small city too: one that four cities would leave all content', () => {
    // Three citizens, all at work. A chiefdom with nine cities has two content citizens to a city, not four.
    const three = manual(ground, town(HOME, 3), 3)
    const mood = (cities: number) => outputOf(ground, holding(realm(three), cities), three).mood
    expect(mood(4)).toMatchObject({ content: 3, unhappy: 0, restless: 0, disorder: false })
    expect(mood(5)).toMatchObject({ content: 3, unhappy: 0, restless: 0, disorder: false })
    expect(mood(9)).toMatchObject({ content: 2, unhappy: 1, restless: 1, disorder: true })
    // A unit stationed in the city makes the restless citizen content, as it does any unhappy one.
    const kept = outputOf(ground, holding(realm(three, unit(0, 0, HOME)), 9), three).mood
    expect(kept).toMatchObject({ content: 3, unhappy: 0, restless: 1, disorder: false })
    // A city on auto keeps order by itself: it takes a citizen off the land as an entertainer.
    const auto = town(HOME, 3)
    const output = outputOf(ground, holding(realm(auto), 9), auto)
    expect(output.worked).toHaveLength(2)
    expect(output.mood).toMatchObject({ happy: 1, content: 1, unhappy: 0, restless: 0, entertainers: 1, disorder: false })
  })
})

describe('growing', () => {
  it('needs a store of 10 Food for every citizen and one more, and a Waterworks past ten', () => {
    expect(growthNeed(town(HOME, 1))).toBe(20)
    expect(growthNeed(town(HOME, 7))).toBe(80)
    expect(canGrow(town(HOME, 9))).toBe(true)
    expect(canGrow(town(HOME, 10))).toBe(false)
    expect(canGrow(built(town(HOME, 10), Building.Waterworks))).toBe(true)
  })
})

describe('money', () => {
  const ground = country()

  it('keeps two units for each city for nothing, and costs 2 a turn for every unit beyond', () => {
    const units = [0, 1, 2, 3, 4].map((id) => unit(id, 0, at(id, 0)))
    expect(upkeepOf(realm(town(HOME)), 0)).toBe(0)
    expect(upkeepOf(realm(town(HOME), ...units.slice(0, 2)), 0)).toBe(0)
    expect(upkeepOf(realm(town(HOME), ...units), 0)).toBe(6)
    // A nation with no city pays for every unit it has.
    expect(upkeepOf(game(settlers(0, 0, HOME)), 0)).toBe(2)
  })

  it('adds up over a nation: tax in; buildings and units out', () => {
    const home = built(town(HOME, 3), Building.Temple, Building.Library)
    const units = [0, 1, 2].map((id) => unit(id, 0, at(id, 0)))
    // A city on a river: 2 Trade from its own hex (1 as a road would bring, 1 for the river), 1 tax and 1 science.
    // The Library's half more of 1 science rounds down to nothing.
    const river = country((map) => {
      map.rivers[HOME] = 1
    })
    const budget = budgetOf(river, realm(home, ...units), 0)
    expect(budget).toEqual({ tax: 1, science: 1, buildings: 2, units: 2, net: -3 })
    // Without the river its 1 Trade all goes to science, and no tax comes in.
    expect(budgetOf(ground, realm(home, ...units), 0)).toEqual({ tax: 0, science: 1, buildings: 2, units: 2, net: -4 })
  })
})

describe('a build order', () => {
  const ground = country()
  const state = realm(town(HOME, 3))

  it('costs a unit its soldiers and its weapon, and a building its own cost', () => {
    expect(unitCost(Soldier.Attacker, MUSKET)).toBe(35)
    // Defenders cost the same, and Rangers 20 more.
    expect(unitCost(Soldier.Defender, MUSKET)).toBe(35)
    expect(unitCost(Soldier.Ranger, MUSKET)).toBe(55)
    expect(unitCost(Soldier.Settlers, null)).toBe(30)
    expect(orderCost(state, 0, INFANTRY)).toBe(35)
    expect(orderCost(state, 0, building(Building.Granary))).toBe(60)
    expect(orderName(INFANTRY)).toBe('Attackers with musket')
    expect(orderName(SETTLERS)).toBe('Settlers')
    expect(orderName(building(Building.MarketHall))).toBe('Market hall')
  })

  it('is refused for what the nation has not discovered, has built already, or lacks the building for', () => {
    expect(orderBar(state, 0, HOME, INFANTRY)).toBe('')
    expect(orderBar(state, 0, HOME, SETTLERS)).toBe('')
    expect(orderBar(state, 0, HOME, { kind: 'unit', soldier: Soldier.Attacker, weapon: RIFLE })).toBe('not yet discovered')
    // Every one of the four types can be raised from the first turn.
    expect(orderBar(state, 0, HOME, { kind: 'unit', soldier: Soldier.Defender, weapon: MUSKET })).toBe('')
    expect(orderBar(state, 0, HOME, { kind: 'unit', soldier: Soldier.Ranger, weapon: MUSKET })).toBe('')
    // Horses and guns go to Defenders, Attackers and Rangers alike.
    for (const soldier of [Soldier.Defender, Soldier.Attacker, Soldier.Ranger]) {
      expect(orderBar(state, 0, HOME, { kind: 'unit', soldier, weapon: weaponByKey('lance').id })).toBe('')
      expect(orderBar(state, 0, HOME, { kind: 'unit', soldier, weapon: weaponByKey('cannon').id })).toBe('')
      expect(orderBar(state, 0, HOME, { kind: 'unit', soldier, weapon: weaponByKey('chariot').id })).toBe('only Operators run a machine')
    }
    expect(orderBar(state, 0, HOME, { kind: 'unit', soldier: Soldier.Operator, weapon: weaponByKey('chariot').id })).toBe('')
    expect(orderBar(state, 0, HOME, { kind: 'unit', soldier: Soldier.Attacker, weapon: null })).toBe('needs a weapon')
    expect(orderBar(state, 0, HOME, { kind: 'unit', soldier: Soldier.Settlers, weapon: MUSKET })).toBe('carries no weapon')
    // Ships: only Operators run them, Operators run nothing a soldier carries, and ships are built only on the coast.
    const galley = weaponByKey('galley').id
    expect(orderBar(state, 0, HOME, { kind: 'unit', soldier: Soldier.Operator, weapon: weaponByKey('frigate').id })).toBe('not yet discovered')
    expect(orderBar(state, 0, HOME, { kind: 'unit', soldier: Soldier.Operator, weapon: galley })).toBe('needs a city on the coast')
    expect(orderBar(state, 0, HOME, { kind: 'unit', soldier: Soldier.Attacker, weapon: galley })).toBe('only Operators run a machine')
    expect(orderBar(state, 0, HOME, { kind: 'unit', soldier: Soldier.Operator, weapon: MUSKET })).toBe('Operators run only vehicles, ships and aircraft')
    expect(orderBar(state, 0, HOME, building(Building.Harbor))).toBe('needs a city on the coast')
    const port = realm({ ...town(HOME), port: true })
    expect(orderBar(port, 0, HOME, { kind: 'unit', soldier: Soldier.Operator, weapon: galley })).toBe('')
    expect(orderBar(port, 0, HOME, building(Building.Harbor))).toBe('')
    expect(orderBar(state, 0, HOME, { kind: 'unit', soldier: Soldier.Operator, weapon: weaponByKey('bomber').id })).toBe('not yet discovered')
    expect(orderBar(state, 0, HOME, building(Building.Granary))).toBe('')
    expect(orderBar(state, 0, HOME, building(Building.Factory))).toBe('not yet discovered')
    expect(orderBar(state, 0, HOME, building(Building.Exchange))).toBe('needs a Market hall')
    expect(orderBar(realm(built(town(HOME), Building.Granary)), 0, HOME, building(Building.Granary))).toBe('already built')
    expect(orderBar(state, 1, HOME, INFANTRY)).toBe('not your city')
    // With the discovery, the weapon can be built.
    const learned = learn(state, 0, 'rifling')
    expect(orderBar(learned, 0, HOME, { kind: 'unit', soldier: Soldier.Attacker, weapon: RIFLE })).toBe('')
  })

  it('can be changed at any time, and what is stored carries over', () => {
    const stored = realm({ ...town(HOME, 3), shields: 20, build: INFANTRY })
    const changed = setBuild(stored, 0, HOME, building(Building.Granary)) as GameState
    expect(townAt(changed, HOME)).toMatchObject({ shields: 20, build: building(Building.Granary) })
    expect(setBuild(stored, 0, HOME, building(Building.Factory))).toBeNull()
  })

  it('says how many turns it will take at what the city makes now', () => {
    const working = realm({ ...town(HOME, 3), shields: 3, build: INFANTRY })
    expect(turnsLeft(ground, working, 0, townAt(working, HOME)!)).toBe(8)
    expect(turnsLeft(ground, state, 0, townAt(state, HOME)!)).toBeNull()
  })

  it('can be bought: 3 money for each point a unit lacks, 2 for a building, and double from nothing', () => {
    const price = (home: Town): number | null => buyPrice(realm(home), 0, home)
    expect(price({ ...town(HOME), build: INFANTRY })).toBe(35 * 3 * 2)
    expect(price({ ...town(HOME), build: INFANTRY, shields: 10 })).toBe(25 * 3)
    expect(price({ ...town(HOME), build: building(Building.Granary), shields: 20 })).toBe(40 * 2)
    expect(price({ ...town(HOME), build: building(Building.Granary) })).toBe(60 * 2 * 2)
    expect(price({ ...town(HOME), build: INFANTRY, shields: 35 })).toBeNull()
    expect(price(town(HOME))).toBeNull()
  })

  it('is ready at the start of the next turn once bought', () => {
    const working = realm({ ...town(HOME, 3), shields: 10, build: INFANTRY })
    const bought = buy(working, 0, HOME) as GameState
    expect(bought.treasury[0]).toBe(150 - 75)
    expect(townAt(bought, HOME)!.shields).toBe(35)
    expect(buyBar(bought, 0, HOME)).toBe('ready next turn')
    expect(buyBar(state, 0, HOME)).toBe('nothing in work')
    expect(buyBar({ ...working, treasury: [74, 0] }, 0, HOME)).toBe('not enough money')
    expect(buy({ ...working, treasury: [74, 0] }, 0, HOME)).toBeNull()
    expect(buyBar(working, 1, HOME)).toBe('not your city')
    const turn = startSide(ground, bought, 0)
    expect(turn.game.units).toHaveLength(1)
  })

  it('turns out Conscripts, Regulars with a Barracks and Veterans with an Academy', () => {
    expect(trainingAt(game(), town(HOME))).toBe(Training.Conscript)
    expect(trainingAt(game(), built(town(HOME), Building.Barracks))).toBe(Training.Regular)
    expect(trainingAt(game(), built(town(HOME), Building.Barracks, Building.Academy))).toBe(Training.Veteran)
  })
})

describe('a new weapon for a unit', () => {
  const armed = learn(realm(town(HOME, 3), unit(0, 0, HOME), unit(1, 0, at(0, 0)), settlers(2, 0, HOME)), 0, 'rifling')

  it('costs 2 money for each point of the weapon, and the old weapon is gone', () => {
    expect(rearmPrice(armed, 0, RIFLE)).toBe(70)
    const next = rearm(armed, 0, RIFLE) as GameState
    expect(unitById(next, 0)!.weapon).toBe(RIFLE)
    expect(next.treasury[0]).toBe(150 - 70)
  })

  it('needs the unit in a city of its own, the discovery and the money', () => {
    expect(rearmBar(armed, 0, RIFLE)).toBe('')
    expect(rearmBar(armed, 1, RIFLE)).toBe('must stand in a city of its own')
    expect(rearmBar(armed, 2, RIFLE)).toBe('carries no weapon')
    expect(rearmBar(armed, 0, MUSKET)).toBe('carries it already')
    expect(rearmBar(armed, 0, weaponByKey('machine-gun').id)).toBe('not yet discovered')
    expect(rearmBar({ ...armed, treasury: [69, 0] }, 0, RIFLE)).toBe('not enough money')
    expect(rearm({ ...armed, treasury: [69, 0] }, 0, RIFLE)).toBeNull()
  })

  it('can be undone only by disbanding: the unit is gone, and only its owner may', () => {
    expect(disband(armed, 0, 0).units.map((one) => one.id)).toEqual([1, 2])
    expect(disband(armed, 1, 0)).toBe(armed)
  })
})

describe('the start of a turn', () => {
  const ground = country()

  it('brings in the tax and pays for buildings and for units beyond the free ones', () => {
    const units = [0, 1, 2].map((id) => unit(id, 0, at(id, 0)))
    // A city on a river: 2 Trade from its own hex (1 as a road would bring, 1 for the river), 1 tax and 1 science.
    const river = country((map) => {
      map.rivers[HOME] = 1
    })
    const turn = startSide(river, realm(built(town(HOME, 3), Building.Temple), ...units), 0)
    // 1 for the Temple and 2 for the third unit.
    expect(turn).toMatchObject({ income: 1, upkeep: 3, science: 1 })
    expect(turn.game.treasury).toEqual([148, 150])
    // Without the river its 1 Trade all goes to science: nothing comes in, and the upkeep is paid all the same.
    const dry = startSide(ground, realm(built(town(HOME, 3), Building.Temple), ...units), 0)
    expect(dry).toMatchObject({ income: 0, upkeep: 3, science: 1 })
    expect(dry.game.treasury).toEqual([147, 150])
  })

  it('empties the treasury of a nation that cannot pay, and its newest unit deserts', () => {
    const units = [0, 1, 2, 3].map((id) => unit(id, 0, at(id, 0)))
    const turn = startSide(ground, { ...realm(town(HOME, 3), ...units), treasury: [0, 0] }, 0)
    expect(turn.game.treasury[0]).toBe(0)
    expect(turn.game.units.map((one) => one.id)).toEqual([0, 1, 2])
    expect(turn.events).toContainEqual({ kind: 'deserted', unit: units[3] })
  })

  it('takes from a nation that cannot pay only what it pays for: a unit, then a general, then a building', () => {
    // Two units are kept for nothing: with a Temple and a Market hall it cannot pay for, the dearer building goes.
    const units = [0, 1].map((id) => unit(id, 0, at(id, 0)))
    const poor = { ...realm(built(town(HOME, 3), Building.Temple, Building.MarketHall), ...units), treasury: [0, 0] }
    const turn = startSide(ground, poor, 0)
    expect(turn.game.units).toHaveLength(2)
    expect(turn.events.filter((event) => event.kind === 'ruined')).toHaveLength(1)
    const left = townAt(turn.game, HOME)!
    expect(has(left, Building.Temple) !== has(left, Building.MarketHall)).toBe(true)
    // A building another one needs stays while that one stands.
    const learned = { ...realm(built(town(HOME, 3), Building.Library, Building.University), ...units), treasury: [0, 0] }
    const after = townAt(startSide(ground, learned, 0).game, HOME)!
    expect(has(after, Building.Library)).toBe(true)
    expect(has(after, Building.University)).toBe(false)
  })

  it("never takes a nation's last Settlers before it has founded a city", () => {
    const wandering = { ...game(settlers(0, 0, HOME)), treasury: [0, 0] }
    expect(startSide(field(), wandering, 0).game.units).toHaveLength(1)
  })

  it('stores what the citizens do not eat, and a full store makes a new citizen', () => {
    const home = town(HOME, 3)
    const fed = startSide(ground, realm(home), 0)
    // 8 Food come in (2 from its own hex under a chiefdom, 2 from each of three hexes) and 6 are eaten.
    expect(townAt(fed.game, HOME)).toMatchObject({ citizens: 3, food: 2 })
    // One short of the 40 a fourth citizen needs, the store only fills.
    const nearly = startSide(ground, realm({ ...home, food: 37 }), 0)
    expect(townAt(nearly.game, HOME)).toMatchObject({ citizens: 3, food: 39 })
    const grown = startSide(ground, realm({ ...home, food: 38 }), 0)
    expect(townAt(grown.game, HOME)).toMatchObject({ citizens: 4, food: 0 })
    expect(grown.events).toContainEqual({ kind: 'grew', hex: HOME, citizens: 4 })
    // A Granary keeps half of what the bigger city needs.
    const kept = startSide(ground, realm({ ...built(home, Building.Granary), food: 38 }), 0)
    expect(townAt(kept.game, HOME)).toMatchObject({ citizens: 4, food: 25 })
    // At ten citizens with no Waterworks the store stays full.
    const capped = startSide(ground, realm({ ...built(town(HOME, 10), Building.Temple, Building.Theater, Building.Stadium), food: 109 }), 0)
    expect(townAt(capped.game, HOME)).toMatchObject({ citizens: 10, food: 110 })
  })

  it('empties the store of a city short of Food, and then takes a citizen', () => {
    const idle: Town = { ...town(HOME, 3), auto: false, worked: [], food: 5 }
    const short = startSide(ground, realm(idle), 0)
    // Nobody works the land: 2 Food from the city's own hex under a chiefdom, and 6 eaten. The store of 5 falls by 4.
    expect(townAt(short.game, HOME)).toMatchObject({ citizens: 3, food: 1 })
    const starved = startSide(ground, short.game, 0)
    expect(townAt(starved.game, HOME)).toMatchObject({ citizens: 2, food: 0 })
    expect(starved.events).toContainEqual({ kind: 'starved', hex: HOME, citizens: 2 })
  })

  it('feeds the Settlers a city built: 2 Food a turn each, and they are lost before a citizen starves', () => {
    const sent = (id: number, owner = 0, home = HOME): Unit => ({ ...settlers(id, owner, at(id, 0)), home })
    const home = town(HOME, 3)
    // 8 Food come in and the three citizens eat 6.
    expect(outputOf(ground, realm(home), home)).toMatchObject({ food: 8, eaten: 6, settlers: 0, surplus: 2 })
    const one = realm(home, sent(0))
    expect(outputOf(ground, one, home)).toMatchObject({ food: 8, eaten: 8, settlers: 2, surplus: 0 })
    expect(outputOf(ground, realm(home, sent(0), sent(1)), home)).toMatchObject({ eaten: 10, settlers: 4, surplus: -2 })
    // The Settlers a nation starts with, another city's and another nation's eat nothing here.
    expect(outputOf(ground, realm(home, settlers(0, 0, at(0, 0)), sent(1, 0, at(9, 9)), sent(2, 1)), home)).toMatchObject({ settlers: 0, surplus: 2 })
    // With Food in the store the city only stops growing.
    const kept = startSide(ground, realm({ ...home, food: 5 }, sent(0)), 0)
    expect(townAt(kept.game, HOME)).toMatchObject({ citizens: 3, food: 5 })
    expect(kept.game.units).toHaveLength(1)
    // Nobody works the land: 2 Food come in, the citizens eat 6 and the Settlers 2. The store of 5 cannot give 6,
    // so the Settlers are lost, and it gives the 4 the citizens are short of.
    const idle: Town = { ...home, auto: false, worked: [], food: 5 }
    const lost = startSide(ground, realm(idle, sent(0)), 0)
    expect(lost.game.units).toHaveLength(0)
    expect(lost.events).toContainEqual({ kind: 'hungry', unit: sent(0), hex: HOME })
    expect(townAt(lost.game, HOME)).toMatchObject({ citizens: 3, food: 1 })
    // An empty store: both units of Settlers go, the newest first, and then a citizen.
    const bare = startSide(ground, realm({ ...idle, food: 0 }, sent(0), sent(1), unit(2, 0, HOME)), 0)
    expect(bare.game.units.map((left) => left.id)).toEqual([2])
    expect(bare.events.filter((event) => event.kind === 'hungry').map((event) => (event.kind === 'hungry' ? event.unit.id : -1))).toEqual([1, 0])
    expect(townAt(bare.game, HOME)).toMatchObject({ citizens: 2, food: 0 })
    expect(bare.events).toContainEqual({ kind: 'starved', hex: HOME, citizens: 2 })
  })

  it('puts the Production of a city into its order, and musters a unit when the order is full', () => {
    const working = realm({ ...town(HOME, 3), shields: 30, build: INFANTRY })
    const first = startSide(ground, working, 0)
    expect(townAt(first.game, HOME)!.shields).toBe(34)
    expect(first.game.units).toHaveLength(0)
    const second = startSide(ground, first.game, 0)
    // 38 stored, 35 spent: the rest goes into the next one, and the order stands.
    expect(townAt(second.game, HOME)).toMatchObject({ shields: 3, build: INFANTRY })
    const made = second.game.units[0]
    expect(made).toMatchObject({ owner: 0, hex: HOME, soldier: Soldier.Attacker, weapon: MUSKET, training: Training.Conscript, movesLeft: 2 })
    expect(second.events).toContainEqual({ kind: 'completed', hex: HOME, order: INFANTRY, unit: made })
    expect(second.game.nextId).toBe(1)
  })

  it('finishes a building, and then the city waits for an order', () => {
    const working = realm({ ...town(HOME, 3), shields: 58, build: building(Building.Granary) })
    const done = startSide(ground, working, 0)
    expect(townAt(done.game, HOME)).toMatchObject({ shields: 2, build: null })
    expect(townAt(done.game, HOME)!.buildings[Building.Granary]).toBe(1)
    expect(done.events).toContainEqual({ kind: 'completed', hex: HOME, order: building(Building.Granary), unit: null })
    const next = startSide(ground, done.game, 0)
    expect(next.events).toContainEqual({ kind: 'waiting', hex: HOME })
    // What it makes while it waits is kept for the next order.
    expect(townAt(next.game, HOME)!.shields).toBe(6)
  })

  it('sends Settlers out with a citizen, from a city that has two', () => {
    const working = realm({ ...town(HOME, 2), shields: 30, build: SETTLERS })
    const sent = startSide(ground, working, 0)
    expect(sent.game.units[0]).toMatchObject({ soldier: Soldier.Settlers, weapon: null, hex: HOME })
    expect(townAt(sent.game, HOME)!.citizens).toBe(1)
    // A city of one keeps them waiting until it has grown.
    const small = startSide(ground, realm({ ...town(HOME, 1), shields: 30, build: SETTLERS }), 0)
    expect(small.game.units).toHaveLength(0)
    expect(townAt(small.game, HOME)).toMatchObject({ citizens: 1, build: SETTLERS })
  })

  it('keeps a unit waiting while its city is full', () => {
    const full = [0, 1, 2].map((id) => unit(id, 0, HOME))
    const waiting = startSide(ground, realm({ ...town(HOME, 3), shields: 35, build: INFANTRY }, ...full), 0)
    expect(waiting.game.units).toHaveLength(3)
    expect(townAt(waiting.game, HOME)!.shields).toBe(39)
    const room = { ...waiting.game, units: waiting.game.units.slice(1) }
    expect(startSide(ground, room, 0).game.units).toHaveLength(3)
  })

  it('tells of a city that falls into disorder', () => {
    // Four working citizens, a store one short of full: the fifth is born unhappy.
    const home: Town = { ...manual(ground, town(HOME, 4), 4), food: 49 }
    const turn = startSide(ground, realm(home), 0)
    expect(townAt(turn.game, HOME)!.citizens).toBe(5)
    // The new citizen works no land yet, and entertains: the city holds.
    expect(turn.events.some((event) => event.kind === 'disorder')).toBe(false)
    const five = manual(ground, town(HOME, 5), 5)
    const calm = realm(five, unit(0, 0, HOME))
    expect(inDisorder(ground, calm, five)).toBe(false)
    // Its garrison marches off: at the start of the next turn the city is in disorder.
    const left = { ...calm, units: [unit(0, 0, at(0, 0))] }
    expect(inDisorder(ground, left, five)).toBe(true)
  })
})

describe('science', () => {
  const ground = country()
  const state = realm(town(HOME, 3))

  /** The same game as it really starts: nothing discovered. */
  const fresh: GameState = { ...state, science: [startScience(), startScience()] }

  it('starts every nation knowing nothing: clubs, the three types that carry them, Settlers, and no building', () => {
    expect(startingDiscoveries()).toEqual([])
    expect(scienceOf(fresh, 0)).toEqual({ known: [], researching: null, beakers: 0 })
    expect(weaponsOf(fresh, 0).map((weapon) => weapon.key)).toEqual(['club'])
    // Operators need no discovery either, but there is no machine for them to run yet.
    expect(soldiersOf(fresh, 0).map((soldier) => soldier.name)).toEqual(['Defenders', 'Attackers', 'Rangers', 'Operators', 'Settlers'])
    expect(buildingsOf(fresh, 0)).toEqual([])
    // With the first three ages and the first firearms, as the nations of these tests have:
    expect(weaponsOf(state, 0).map((weapon) => weapon.key)).toEqual([
      'club',
      'spear',
      'bow',
      'sword',
      'pike',
      'crossbow',
      'musket',
      'chariot',
      'horse-and-javelin',
      'lance',
      'sabre-and-pistol',
      'catapult',
      'trebuchet',
      'cannon',
      'galley',
      'sailing-ship',
    ])
    expect(soldiersOf(state, 0).map((soldier) => soldier.name)).toEqual(['Defenders', 'Attackers', 'Rangers', 'Operators', 'Settlers', 'Caravan', 'Envoy'])
  })

  it('has a tree in which everything a discovery needs comes before it, in the same age or an earlier one', () => {
    expect(DISCOVERIES).toHaveLength(66)
    const seen = new Map<string, number>()
    for (const one of DISCOVERIES) {
      for (const need of one.needs) {
        expect(seen.has(need), `${one.key} needs ${need}`).toBe(true)
        expect(seen.get(need)).toBeLessThanOrEqual(one.age)
      }
      seen.set(one.key, one.age)
    }
    expect(seen.size).toBe(DISCOVERIES.length)
  })

  it('offers what can be worked toward now: everything it needs is known', () => {
    const first = openDiscoveries(fresh, 0).map((one) => one.key)
    expect(first).toEqual(['farming', 'bronze-working', 'bowmaking', 'herding', 'masonry', 'rites', 'writing', 'oars'])
    expect(setResearch(fresh, 0, 'the-wheel')).toBe(fresh)
    expect(scienceOf(setResearch(fresh, 0, 'farming'), 0).researching).toBe('farming')
    expect(openDiscoveries(learn(fresh, 0, 'herding'), 0).map((one) => one.key)).toContain('the-wheel')
    const open = openDiscoveries(state, 0).map((one) => one.key)
    expect(open).toContain('standing-army')
    expect(open).toContain('navigation')
    expect(open).not.toContain('rifling')
    expect(open).not.toContain('gunpowder')
    expect(setResearch(state, 0, 'rifling')).toBe(state)
  })

  it(`costs more with every discovery made, by the square: ${DISCOVERY_COST}, then four times that, then nine times`, () => {
    expect(discoveryCost(fresh, 0)).toBe(DISCOVERY_COST)
    const one = learn(fresh, 0, 'farming')
    expect(discoveryCost(one, 0)).toBe(4 * DISCOVERY_COST)
    expect(discoveryCost(learn(one, 0, 'writing'), 0)).toBe(9 * DISCOVERY_COST)
    // The fiftieth costs 2,500 times the first: the last weapons come late.
    const many = { ...fresh, science: [{ ...scienceOf(fresh, 0), known: DISCOVERIES.slice(0, 49).map((each) => each.key) }, startScience()] }
    expect(discoveryCost(many, 0)).toBe(2500 * DISCOVERY_COST)
    // The same for a nation the computer plays, on every difficulty level.
    DIFFICULTIES.forEach((_, id) => {
      expect(discoveryCost({ ...fresh, difficulty: id }, 1)).toBe(DISCOVERY_COST)
      expect(discoveryCost({ ...fresh, difficulty: id }, 0)).toBe(DISCOVERY_COST)
    })
  })

  it('fills a store turn by turn, and a full store makes the discovery', () => {
    // A nation with two discoveries made: its third costs nine times the first.
    const working = setResearch(learn(learn(fresh, 0, 'writing'), 0, 'masonry'), 0, 'farming')
    const cost = discoveryCost(working, 0)
    const some = runScience(working, 0, cost - 10)
    expect(some.discovered).toBeNull()
    expect(scienceOf(some.game, 0)).toMatchObject({ researching: 'farming', beakers: cost - 10 })
    const done = runScience(some.game, 0, 14)
    expect(done.discovered).toBe('farming')
    // What was over goes toward the next, which the nation has yet to choose.
    expect(scienceOf(done.game, 0)).toMatchObject({ researching: null, beakers: 4 })
    expect(knows(done.game, 0, 'farming')).toBe(true)
    // With nothing chosen the store still fills.
    expect(scienceOf(runScience(fresh, 0, 50).game, 0)).toMatchObject({ researching: null, beakers: 50 })
  })

  it('is made by the cities at the start of the turn, and the nation is asked to choose when it works toward nothing', () => {
    const turn = startSide(ground, fresh, 0)
    expect(scienceOf(turn.game, 0).beakers).toBe(1)
    expect(turn.events).toContainEqual({ kind: 'choose' })
    const working = setResearch(fresh, 0, 'farming')
    expect(startSide(ground, working, 0).events).not.toContainEqual({ kind: 'choose' })
    const nearly = { ...working, science: [{ ...scienceOf(working, 0), beakers: DISCOVERY_COST - 1 }, startScience()] }
    const made = startSide(ground, nearly, 0)
    expect(made.events).toContainEqual({ kind: 'discovered', key: 'farming' })
    expect(made.events).toContainEqual({ kind: 'choose' })
    // With everything discovered there is nothing to choose, and nobody is asked.
    const all = { ...fresh, science: [{ ...scienceOf(fresh, 0), known: DISCOVERIES.map((one) => one.key) }, startScience()] }
    expect(startSide(ground, all, 0).events).not.toContainEqual({ kind: 'choose' })
  })

  it('brings pikes early, and spears and pikes that hold a city', () => {
    // Pikes come with Drill, the second discovery on the way: a nation can have them well before turn 100.
    expect(weaponByKey('pike').discovery).toBe('drill')
    expect(discoveryDef('drill').needs).toEqual(['bronze-working'])
    expect(weaponByKey('spear')).toMatchObject({ attack: 1, defense: 3 })
    expect(weaponByKey('pike')).toMatchObject({ attack: 2, defense: 6 })
    // No hand weapon defends better until the rifle.
    expect(weaponByKey('musket').defense).toBeLessThan(weaponByKey('pike').defense)
    expect(weaponByKey('rifle').defense).toBeGreaterThan(weaponByKey('pike').defense)
  })

  it('brings weapons, buildings and things Settlers can build', () => {
    expect(bringsOf('farming')).toEqual(['Granary', 'Settlers build farmland', 'Settlers clear forest, jungle and wetland'])
    // Lumber camps are no longer built: bronze lets Settlers plant forests instead.
    expect(bringsOf('bronze-working')).toEqual(['Spear', 'Settlers plant forests'])
    expect(bringsOf('mining')).toEqual(['Settlers build mines'])
    expect(bringsOf('masonry')).toEqual(['Fortress', 'The Great Storehouse (a wonder)', 'Settlers build forts'])
    expect(bringsOf('the-wheel')).toEqual(['Chariot'])
    expect(bringsOf('rifling')).toEqual(['Rifle'])
    expect(bringsOf('standing-army')).toEqual(['Academy'])
    expect(bringsOf('factory-system')).toEqual(['Factory', 'The Great Exhibition (a wonder)'])
    expect(bringsOf('republic')).toEqual(['the republic (a government)'])
    expect(hasWeapon(state, 0, RIFLE)).toBe(false)
    expect(hasWeapon(learn(state, 0, 'rifling'), 0, RIFLE)).toBe(true)
    // Ships come with their discoveries, and so does the carrier.
    expect(bringsOf('oars')).toEqual(['Galley', "The Pilots' Tower (a wonder)"])
    expect(bringsOf('compass')).toEqual(['Harbor'])
    expect(bringsOf('naval-gunnery')).toEqual(['Frigate'])
    expect(hasWeapon(learn(state, 0, 'naval-gunnery'), 0, weaponByKey('frigate').id)).toBe(true)
    expect(bringsOf('naval-aviation')).toEqual(['Aircraft carrier'])
    expect(hasWeapon(learn(state, 0, 'naval-aviation'), 0, weaponByKey('aircraft-carrier').id)).toBe(true)
  })
})

describe('a Fortress', () => {
  it('doubles the Defense of a unit in its city', () => {
    const ground = country()
    const attacker = unit(0, 1, toward(ground, HOME, 0))
    const defender = unit(1, 0, HOME)
    const plain = realm(town(HOME), attacker, defender)
    const walled = realm(built(town(HOME), Building.Fortress), attacker, defender)
    const without = oddsBetween(ground, attacker, defender, plain)
    const within = oddsBetween(ground, attacker, defender, walled)
    expect(within.bonuses).toContainEqual({ label: 'Fortress', percent: 100 })
    expect(within.defense).toBeCloseTo(without.defense * 2)
    // A howitzer's shells come down over the walls.
    const howitzer = unit(0, 1, toward(ground, HOME, 0), Soldier.Attacker, 'howitzer')
    expect(oddsBetween(ground, howitzer, defender, walled).bonuses.map((bonus) => bonus.label)).not.toContain('Fortress')
  })
})

describe('training', () => {
  it('multiplies Attack and Defense, and is part of the name', () => {
    const regular = unit(0, 0, HOME)
    expect(numbersOf(regular)).toMatchObject({ attack: 9, defense: 4 })
    expect(numbersOf({ ...regular, training: Training.Conscript })).toMatchObject({ attack: 7.2, defense: 3.2 })
    const elite = numbersOf({ ...regular, training: Training.Elite })
    expect(elite.attack).toBeCloseTo(12.6)
    expect(elite.defense).toBeCloseTo(5.6)
    expect(elite.movement).toBe(numbersOf(regular).movement)
    expect(unitName(regular)).toBe('Attackers with musket')
    expect(unitName({ ...regular, training: Training.Veteran })).toBe('Veteran Attackers with musket')
  })

  it('goes up a level with every second fight won, as far as Elite', () => {
    const fresh = unit(0, 0, HOME)
    const once = afterWin(fresh)
    expect(once).toMatchObject({ training: Training.Regular, wins: 1 })
    expect(afterWin(once)).toMatchObject({ training: Training.Veteran, wins: 0 })
    const elite = { ...fresh, training: Training.Elite }
    expect(afterWin(elite)).toBe(elite)
  })

  it('is earned by whoever wins the fight, attacker or defender', () => {
    const ground = field()
    const state = game({ ...unit(0, 0, MIDDLE), wins: 1 }, { ...unit(1, 1, toward(ground, MIDDLE, 0)), wins: 1 })
    const battle = attackHex(ground, state, 0, toward(ground, MIDDLE, 0))!
    const winner = battle.report.won ? 0 : 1
    expect(unitById(battle.game, winner)).toMatchObject({ training: Training.Veteran, wins: 0 })
    expect(battle.report.promoted?.id).toBe(winner)
    // One win is not enough.
    const first = attackHex(ground, game(unit(0, 0, MIDDLE), unit(1, 1, toward(ground, MIDDLE, 0))), 0, toward(ground, MIDDLE, 0))!
    expect(first.report.promoted).toBeNull()
    expect(first.game.units[0]).toMatchObject({ training: Training.Regular, wins: 1 })
  })
})

describe('winning', () => {
  const five = [at(1, 1), at(7, 1), at(1, 7), at(7, 7), MIDDLE]
  const world = (mine: number[], theirs: number[], ...units: Unit[]): GameState => ({
    ...game(...units),
    home: [mine[0] ?? -1, theirs[0] ?? -1],
    cities: [mine, theirs],
    towns: five.map((hex) => town(hex)),
  })

  it('comes to the nation that holds four cities in five, though the other still stands', () => {
    const most = world(five.slice(0, 3), [five[4]], unit(0, 0, five[0]), unit(1, 1, five[4]))
    expect(winnerOf(most)).toBeNull()
    expect(wonAsSuperpower(most)).toBe(false)
    const super4 = world(five.slice(0, 4), [five[4]], unit(0, 0, five[0]), unit(1, 1, five[4]))
    expect(winnerOf(super4)).toBe(0)
    expect(wonAsSuperpower(super4)).toBe(true)
  })

  it('counts the cities founded since the game began', () => {
    const state = world(five.slice(0, 4), [five[4]], unit(0, 0, five[0]), unit(1, 1, five[4]))
    // A sixth city, the enemy's: four of six is not four in five.
    const more = { ...state, towns: [...state.towns, town(at(4, 0))], cities: [state.cities[0], [five[4], at(4, 0)]] }
    expect(winnerOf(more)).toBeNull()
  })

  it('keeps a nation in play while it holds a city, even with no units left', () => {
    const state = world([five[0]], [five[4]], unit(0, 0, five[0]))
    expect(inPlay(state, 1)).toBe(true)
    expect(winnerOf(state)).toBeNull()
    // With its last city gone and no units, it is out.
    const out = { ...state, cities: [[five[0], five[4]], []] }
    expect(inPlay(out, 1)).toBe(false)
    expect(winnerOf(out)).toBe(0)
    expect(wonAsSuperpower(out)).toBe(false)
    expect(withTown(out, town(five[0], 9)).towns[0].citizens).toBe(9)
  })

  it('scores 10 for each city, 5 for each discovery, and 1 for each citizen and armed unit', () => {
    const plain = world([five[0], five[1]], [five[4]], unit(0, 0, five[0]), unit(1, 0, five[1]), settlers(2, 0, five[0]), unit(3, 1, five[4]))
    const state: GameState = {
      ...plain,
      towns: plain.towns.map((one) => (one.hex === five[0] ? town(five[0], 7) : one)),
      science: [{ ...startScience(), known: [...startScience().known, 'rifling'] }, startScience()],
    }
    const known = startingDiscoveries().length
    // Settlers are not part of the army.
    expect(scorePartsOf(state, 0)).toEqual({ cities: 2, citizens: 10, units: 2, discoveries: known + 1, wonders: 0 })
    expect(scoreOf(state, 0)).toBe(20 + 10 + 2 + 5 * (known + 1))
    expect(scoreOf(state, 1)).toBe(10 + 3 + 1 + 5 * known)
  })

  it('comes to the highest score when turn 600 ends, and not a turn sooner', () => {
    const state = world([five[0], five[1]], [five[4]], unit(0, 0, five[0]), unit(1, 1, five[4]))
    expect(END_TURN).toBe(600)
    expect(turnName(END_TURN - 1)).toBe('Turn 600')
    expect(turnName(0)).toBe('Turn 1')
    const last = { ...state, turn: END_TURN - 1 }
    expect(timeUp(last)).toBe(false)
    expect(winnerOf(last)).toBeNull()
    const ended = { ...state, turn: END_TURN }
    expect(timeUp(ended)).toBe(true)
    expect(winnerOf(ended)).toBe(0)
    expect(wonOnScore(ended)).toBe(true)
    expect(wonAsSuperpower(ended)).toBe(false)
    // The other way round, the other nation wins.
    const theirs = { ...world([five[4]], [five[0], five[1]], unit(0, 0, five[4]), unit(1, 1, five[0])), turn: END_TURN }
    expect(winnerOf(theirs)).toBe(1)
    // Equal scores go to the nation that moves first.
    expect(winnerOf({ ...world([five[0]], [five[4]], unit(0, 0, five[0]), unit(1, 1, five[4])), turn: END_TURN })).toBe(0)
    // A game saved after the end is over as well.
    expect(winnerOf({ ...theirs, turn: END_TURN + 48 })).toBe(1)
  })

  it('names no Dominant Superpower while a nation in play has yet to found its first city', () => {
    // One nation has a city and the other only its Settlers: one city of one is not four in five of the world.
    const early = { ...world([five[0]], [], unit(0, 0, five[0]), unit(1, 1, five[4])), towns: [town(five[0])] }
    expect(winnerOf(early)).toBeNull()
    // The same city would be the whole world's if the other nation were gone.
    expect(winnerOf({ ...early, units: early.units.filter((one) => one.owner === 0) })).toBe(0)
    // Once the other has founded, the share counts: four of five wins.
    expect(winnerOf(world(five.slice(0, 4), [five[4]], unit(0, 0, five[0]), unit(1, 1, five[4])))).toBe(0)
    // A nation that is out of the game does not hold the count up.
    expect(winnerOf(world([five[0]], [], unit(0, 0, five[0])))).toBe(0)
  })

  it('still calls a Dominant Superpower or a last nation left what it is when turn 600 ends', () => {
    const super4 = { ...world(five.slice(0, 4), [five[4]], unit(0, 0, five[0]), unit(1, 1, five[4])), turn: END_TURN }
    expect(winnerOf(super4)).toBe(0)
    expect(wonAsSuperpower(super4)).toBe(true)
    expect(wonOnScore(super4)).toBe(false)
    const alone = { ...world([five[0]], [], unit(0, 0, five[0])), turn: END_TURN }
    expect(winnerOf(alone)).toBe(0)
    expect(wonOnScore(alone)).toBe(false)
  })
})
