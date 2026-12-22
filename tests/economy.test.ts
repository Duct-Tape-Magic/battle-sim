import { describe, expect, it } from 'vitest'
import { Building, BUILDINGS, buildingDef, FORTRESS_PARTS, FORTRESS_PERCENT, partsOf } from '../src/data/buildings.ts'
import { AGE_PRICES, DISCOVERIES, discoveryDef, OWN_PRICES, priceOfDiscovery, SHARED_BY, SHARED_PRICE_PARTS, startingDiscoveries } from '../src/data/discoveries.ts'
import { CONTENT_CITIZENS, END_TURN, START_RATES, SUPERPOWER_SHARE, turnName, UNIT_SUPPORT, WATERWORKS_LIMIT } from '../src/data/economy.ts'
import { CORRUPTION_MOST, corruptionOf, Government, GOVERNMENTS, governmentDef, UNREST_STEP, unrestOf } from '../src/data/governments.ts'
import { Improvement } from '../src/data/improvements.ts'
import { CITY_FOOD, improvementAdds, POOR_RULE_FROM, RAIL_PERCENT, RICH_TRADE_FROM } from '../src/data/land.ts'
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
  rehome,
  rehomeBar,
  sell,
  sellBar,
  sellPrice,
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
  complete,
  partsBuilt,
  growthNeed,
  has,
  inDisorder,
  landOf,
  afieldOf,
  militaryOf,
  outputOf,
  richGrass,
  ruledYield,
  specialAt,
  supportedBy,
  workedOf,
  yieldOf,
} from '../src/engine/city/city.ts'
import { asksOf, COURTHOUSE_ASK } from '../src/engine/city/asks.ts'
import { startSide } from '../src/engine/city/turn.ts'
import { rehomeUnpaid } from '../src/engine/ai/support.ts'
import {
  groundAfter,
  inPlay,
  scoreOf,
  scorePartsOf,
  timeUp,
  townAt,
  unitById,
  winnerOf,
  citizensOf,
  withTown,
  wonAsSuperpower,
  wonOnScore,
} from '../src/engine/game/game.ts'
import type { BuildOrder, GameState, Ground, Town } from '../src/engine/game/game.ts'
import { improvementBar } from '../src/engine/map/development.ts'
import { SPECIAL_GOLD, SPECIAL_RESOURCE, SPECIAL_SHIELD } from '../src/engine/map/types.ts'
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
import { afterWin, attackHex, breaksWalls, oddsBetween } from '../src/engine/units/battle.ts'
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

  it('holds gold in some hills, worked as gold in mountains: a mine adds 1 Production, no farmland, and a railroad half again', () => {
    for (const terrain of [Terrain.Hills, Terrain.Mountain]) {
      const gold = country((map) => {
        map.terrain[beside] = terrain
        map.specials[beside] = terrain === Terrain.Hills ? SPECIAL_RESOURCE | SPECIAL_GOLD : SPECIAL_RESOURCE
      })
      expect(specialAt(gold.map, beside)?.name).toBe('Gold')
      expect(yieldOf(gold, beside)).toEqual({ food: 0, production: 1, trade: 6 })
      expect(improvementBar(gold.map, gold.development, gold.neighbors, beside, Improvement.Farmland)).toBe('wrong kind of land')
      expect(improvementBar(gold.map, gold.development, gold.neighbors, beside, Improvement.Mine)).toBe('')
      const mined = groundAfter(gold, { kind: 'improve', hex: beside, improvement: Improvement.Mine })
      expect(yieldOf(mined, beside)).toEqual({ food: 0, production: 2, trade: 6 })
      // With a railroad: 3 Production and 9 Trade. No road Trade in hills or mountains.
      const railed = groundAfter(groundAfter(mined, { kind: 'road', hex: beside }), { kind: 'rail', hex: beside })
      expect(railed.development.rails[beside]).not.toBe(0)
      expect(yieldOf(railed, beside)).toEqual({ food: 0, production: 3, trade: 9 })
    }
    // A fort still goes on gold in hills, as on any hill.
    const hill = country((map) => {
      map.terrain[beside] = Terrain.Hills
      map.specials[beside] = SPECIAL_RESOURCE | SPECIAL_GOLD
    })
    expect(improvementBar(hill.map, hill.development, hill.neighbors, beside, Improvement.Fort)).toBe('')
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

  it('gives half as much Food, Production and Trade again with a railroad, each rounded down, as in Civ 1', () => {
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
    // Rich grassland: 2 Food become 3; 1 Production, and one and a half rounds down to 1; and the 1 Trade the road under
    // the rails brings stays 1.
    expect(railed(Terrain.Grassland, SPECIAL_SHIELD)).toEqual({ food: 3, production: 1, trade: 1 })
    // Farmland on grassland: 3 Food become 4 (4.5 rounded down). With a river beside the road, 2 Trade become 3.
    expect(railed(Terrain.Grassland, 0, Improvement.Farmland).food).toBe(4)
    const river = country((map) => {
      map.terrain[beside] = Terrain.Grassland
      map.specials[beside] = 0
      map.rivers[beside] = 1
    })
    const bridged = groundAfter(groundAfter(river, { kind: 'road', hex: beside }), { kind: 'rail', hex: beside })
    expect(yieldOf(river, beside).trade).toBe(1)
    expect(yieldOf(bridged, beside).trade).toBe(3)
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
    // Rich grassland: 2 Food, 1 for the farmland and the 1 a city's own hex adds (decision 192), 1 Production, and 1 Trade as a road would bring.
    expect(CITY_FOOD).toBe(1)
    expect(centerYield(ground, HOME)).toEqual({ food: 4, production: 1, trade: 1 })
    // Hills: 1 Food, 1 for the farmland and the city's 1, never less than 1 Production, and no Trade: a road brings none there.
    const onHills = country((map) => {
      map.terrain[HOME] = Terrain.Hills
    })
    expect(centerYield(onHills, HOME)).toEqual({ food: 3, production: 1, trade: 0 })
    // Forest takes no farmland and its road brings no Trade: what the forest gives, and the city's 1 Food.
    const inWoods = country((map) => {
      map.terrain[HOME] = Terrain.Forest
    })
    expect(centerYield(inWoods, HOME)).toEqual({ food: 2, production: 2, trade: 0 })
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
    expect(centerYield(onHorses, HOME)).toEqual({ food: 3, production: 3, trade: 1 })
  })
})

describe('the land under a government', () => {
  const ground = country()
  const beside = toward(ground, HOME, 0)
  const chiefdom = governmentDef(Government.Chiefdom)
  const kingdom = governmentDef(Government.Kingdom)

  it('gives a chiefdom and a kingdom 1 less of whatever a hex gives 3 or more of, and a republic or democracy all of it', () => {
    expect(POOR_RULE_FROM).toBe(3)
    expect(GOVERNMENTS.filter((one) => one.poorLand).map((one) => one.name)).toEqual(['Chiefdom', 'Kingdom'])
    // Each of Food, Production and Trade is cut by itself, and only from 3 up.
    for (const rule of [chiefdom, kingdom]) {
      expect(ruledYield({ food: 3, production: 2, trade: 0 }, rule), rule.name).toEqual({ food: 2, production: 2, trade: 0 })
      expect(ruledYield({ food: 1, production: 3, trade: 2 }, rule), rule.name).toEqual({ food: 1, production: 2, trade: 2 })
      expect(ruledYield({ food: 4, production: 5, trade: 6 }, rule), rule.name).toEqual({ food: 3, production: 4, trade: 5 })
      expect(ruledYield({ food: 2, production: 2, trade: 2 }, rule), rule.name).toEqual({ food: 2, production: 2, trade: 2 })
    }
    // A republic gets the Food and the Production whole, and 1 Trade more from a hex that gives any.
    const republic = governmentDef(Government.Republic)
    expect(ruledYield({ food: 3, production: 3, trade: 2 }, republic)).toEqual({ food: 3, production: 3, trade: 3 })
    expect(ruledYield({ food: 4, production: 5, trade: 6 }, republic)).toEqual({ food: 4, production: 5, trade: 7 })
    expect(ruledYield({ food: 3, production: 3, trade: 0 }, republic)).toEqual({ food: 3, production: 3, trade: 0 })
  })

  it('gives a democracy 1 Trade more again from a hex that gives 3 or more with its first', () => {
    const democracy = governmentDef(Government.Democracy)
    expect(RICH_TRADE_FROM).toBe(3)
    expect(GOVERNMENTS.filter((one) => one.richTrade > 0).map((one) => [one.name, one.richTrade])).toEqual([['Democracy', 1]])
    // 1 Trade becomes 2, which is not rich; 2 becomes 3 and then 4; none stays none.
    expect(ruledYield({ food: 3, production: 3, trade: 1 }, democracy)).toEqual({ food: 3, production: 3, trade: 2 })
    expect(ruledYield({ food: 3, production: 3, trade: 2 }, democracy)).toEqual({ food: 3, production: 3, trade: 4 })
    expect(ruledYield({ food: 4, production: 5, trade: 6 }, democracy)).toEqual({ food: 4, production: 5, trade: 8 })
    expect(ruledYield({ food: 3, production: 3, trade: 0 }, democracy)).toEqual({ food: 3, production: 3, trade: 0 })
  })

  it("cuts the city's own hex and the hexes its citizens work alike", () => {
    // One citizen, on the hex beside the city.
    const home: Town = { ...town(HOME, 1), auto: false, worked: [beside] }
    const makes = (land: Ground, government: number) => {
      const { food, production, trade } = outputOf(land, ruledBy(realm(home), government), home)
      return { food, production, trade }
    }
    // The city on rich grassland gives 4 Food, 1 Production and 1 Trade, and the rich grassland beside it 2 and 1.
    // A chiefdom and a kingdom get 3 of the city's 4 Food; a republic gets them all, and 1 Trade more from the city's hex.
    expect(makes(ground, Government.Chiefdom)).toEqual({ food: 5, production: 2, trade: 1 })
    expect(makes(ground, Government.Kingdom)).toEqual({ food: 5, production: 2, trade: 1 })
    expect(makes(ground, Government.Republic)).toEqual({ food: 6, production: 2, trade: 2 })
    // Farmland beside it gives 3 Food: 2 to a chiefdom or a kingdom, which is what the bare grassland gave them.
    const farmed = groundAfter(ground, { kind: 'improve', hex: beside, improvement: Improvement.Farmland })
    expect(makes(farmed, Government.Chiefdom)).toEqual({ food: 5, production: 2, trade: 1 })
    expect(makes(farmed, Government.Kingdom)).toEqual({ food: 5, production: 2, trade: 1 })
    expect(makes(farmed, Government.Republic)).toEqual({ food: 7, production: 2, trade: 2 })
    // A mine in the hills gives 1 Food and 3 Production: 2 to a chiefdom or a kingdom.
    const mined = groundAfter(
      country((map) => {
        map.terrain[beside] = Terrain.Hills
      }),
      { kind: 'improve', hex: beside, improvement: Improvement.Mine },
    )
    expect(makes(mined, Government.Chiefdom)).toEqual({ food: 4, production: 3, trade: 1 })
    expect(makes(mined, Government.Kingdom)).toEqual({ food: 4, production: 3, trade: 1 })
    expect(makes(mined, Government.Republic)).toEqual({ food: 5, production: 4, trade: 2 })
    // Gold in a mountain gives 1 Production and 6 Trade: 5 to a chiefdom or a kingdom, 7 to a republic and 8 to a democracy.
    const gold = country((map) => {
      map.terrain[beside] = Terrain.Mountain
      map.specials[beside] = SPECIAL_RESOURCE
    })
    expect(makes(gold, Government.Chiefdom)).toEqual({ food: 3, production: 2, trade: 6 })
    expect(makes(gold, Government.Kingdom)).toEqual({ food: 3, production: 2, trade: 6 })
    expect(makes(gold, Government.Republic)).toEqual({ food: 4, production: 2, trade: 9 })
    expect(makes(gold, Government.Democracy)).toEqual({ food: 4, production: 2, trade: 10 })
    // The ocean's 1 Food and 2 Trade are under 3: a chiefdom and a kingdom get them whole too.
    const coast = country((map) => {
      map.terrain[beside] = Terrain.Ocean
    })
    expect(makes(coast, Government.Chiefdom)).toEqual({ food: 4, production: 1, trade: 3 })
    expect(makes(coast, Government.Kingdom)).toEqual({ food: 4, production: 1, trade: 3 })
    expect(makes(coast, Government.Republic)).toEqual({ food: 5, production: 1, trade: 5 })
  })
})

describe('what a city makes', () => {
  const ground = country()

  it('is the sum of its own hex and the hexes its citizens work', () => {
    const output = outputOf(ground, realm(town(HOME, 3)), town(HOME, 3))
    expect(output.worked).toHaveLength(3)
    // Its own hex gives a chiefdom 3 Food (4, less 1), 1 Production and 1 Trade; each of three grassland hexes 2 Food and 1 Production.
    expect(output).toMatchObject({ food: 9, eaten: 6, surplus: 3, production: 4, trade: 1 })
    // Half the Trade is tax and half science. One Trade cannot be halved: science is rounded up, and tax is what is left.
    expect(output).toMatchObject({ tax: 0, science: 1, luxury: 0 })
    // With a river through the city its own hex gives 2 Trade: 1 tax and 1 science.
    const river = country((map) => {
      map.rivers[HOME] = 1
    })
    expect(outputOf(river, realm(town(HOME, 3)), town(HOME, 3))).toMatchObject({ food: 9, production: 4, trade: 2, tax: 1, science: 1, luxury: 0 })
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
    const [a, b, c] = [0, 1, 2].map((d) => toward(ground, HOME, d))
    // Plain grassland (2 Food) with three hexes of forest (1 Food, 2 Production).
    const woods = country((map) => {
      map.specials.fill(0)
      map.terrain[a] = Terrain.Forest
      map.terrain[b] = Terrain.Forest
      map.terrain[c] = Terrain.Forest
    })
    const home = town(HOME, 3)
    // By what the land gives, the forest comes first: but then 3 + 1 + 1 + 1 Food feed three citizens and none is stored.
    // On grassland it is 3 + 2 + 2 + 2: 3 Food over. So the city takes the grassland.
    const worked = workedOf(woods, realm(home), home)
    for (const hex of [a, b, c]) expect(worked).not.toContain(hex)
    expect(outputOf(woods, realm(home), home)).toMatchObject({ food: 9, surplus: 3, production: 1 })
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
    // 3 Food from its own hex under a chiefdom, and 2 from each of the two hexes.
    expect(output.food).toBe(7)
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
    // Any government may put all of it into one thing.
    expect(setRates(state, 0, { tax: 100, science: 0, luxury: 0 }).rates[0].tax).toBe(100)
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
    // An Exchange adds 100% more, a University too: 4 and a half and a whole again makes 10.
    expect(of(Building.MarketHall, Building.Exchange)).toMatchObject({ tax: 10, science: 4 })
    expect(of(Building.Library)).toMatchObject({ tax: 4, science: 6 })
    expect(of(Building.Library, Building.University)).toMatchObject({ tax: 4, science: 10 })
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
      expect(orderCost(hard, 1, INFANTRY)).toBe(70)
      expect(orderCost(hard, 0, INFANTRY)).toBe(70)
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
    // A scientist gives 3 science on top of the 1 from Trade.
    expect(outputOf(ground, studying, townAt(studying, HOME)!)).toMatchObject({ luxury: 4, tax: 0, science: 4 })
    const back = changeTrade(ground, studying, 0, HOME, 'scientist')
    expect(townAt(back, HOME)).toMatchObject({ taxmen: 0, scientists: 0 })
    // There is nobody of that trade to change.
    expect(changeTrade(ground, state, 0, HOME, 'taxman')).toBe(state)
  })
})

describe('the mood of a city', () => {
  const ground = country()

  it('has its first three working citizens content and every one after them unhappy', () => {
    expect(CONTENT_CITIZENS).toBe(3)
    const three = manual(ground, town(HOME, 3), 3)
    expect(outputOf(ground, realm(three), three).mood).toMatchObject({ happy: 0, content: 3, unhappy: 0, disorder: false })
    const four = manual(ground, town(HOME, 4), 4)
    expect(outputOf(ground, realm(four), four).mood).toMatchObject({ happy: 0, content: 3, unhappy: 1, disorder: true })
  })

  it('falls into disorder with more unhappy citizens than happy ones, and then makes no Production and no Trade', () => {
    const five = manual(ground, town(HOME, 5), 5)
    const state = realm(five)
    expect(inDisorder(ground, state, five)).toBe(true)
    // The Food still comes in: 3 from its own hex under a chiefdom and 2 from each of five hexes.
    expect(outputOf(ground, state, five)).toMatchObject({ production: 0, trade: 0, tax: 0, science: 0, food: 13 })
  })

  it('is kept in order by a city on auto, which takes citizens off the land as entertainers', () => {
    const six = town(HOME, 6)
    const output = outputOf(ground, realm(six), six)
    // Four work: three content and one unhappy. The two entertainers' 4 Luxury make two of the content happy.
    expect(output.worked).toHaveLength(4)
    expect(output.mood).toMatchObject({ happy: 2, content: 1, unhappy: 1, entertainers: 2, disorder: false })
  })

  it('is raised by Luxury: 2 make a content citizen happy, or an unhappy one content', () => {
    const five = manual(ground, town(HOME, 5), 5)
    // A city on a river: 2 Trade from its own hex and 2 from each of five hexes of sea.
    const coast = country((map) => {
      for (const hex of landOf(ground, HOME).slice(0, 5)) map.terrain[hex] = Terrain.Ocean
      map.rivers[HOME] = 1
    })
    // 12 Trade, all of it Luxury: six steps. Three make the content happy, two make the unhappy two content, and the last makes one of those happy too.
    const merry = { ...realm(five), rates: [{ tax: 0, science: 0, luxury: 100 }, START_RATES] }
    expect(outputOf(coast, merry, five).mood).toMatchObject({ happy: 4, content: 1, unhappy: 0, disorder: false })
  })

  it('is raised by a Temple, a Theater and a Stadium, which make unhappy citizens content', () => {
    const nine = manual(ground, town(HOME, 9), 9)
    const mood = (...buildings: number[]) => outputOf(ground, realm(built(nine, ...buildings)), built(nine, ...buildings)).mood
    expect(mood()).toMatchObject({ content: 3, unhappy: 6 })
    expect(mood(Building.Temple)).toMatchObject({ content: 5, unhappy: 4, disorder: true })
    expect(mood(Building.Temple, Building.Theater)).toMatchObject({ content: 8, unhappy: 1, disorder: true })
    expect(mood(Building.Temple, Building.Theater, Building.Stadium)).toMatchObject({ content: 9, unhappy: 0, disorder: false })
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
    expect(unhappy()).toBe(6)
    expect(unhappy(unit(0, 0, HOME))).toBe(5)
    expect(unhappy(unit(0, 0, HOME), unit(1, 0, HOME), unit(2, 0, HOME))).toBe(3)
    // Settlers keep no order, nor does a unit that stands elsewhere or belongs to someone else.
    expect(unhappy(settlers(0, 0, HOME), unit(1, 0, at(0, 0)), unit(2, 1, HOME))).toBe(6)
  })
})

describe('a nation with more military units than its government holds in peace', () => {
  const ground = country()
  /** This many military units, all far from the city in the middle. */
  const far = (count: number): Unit[] => Array.from({ length: count }, (_, id) => unit(id, 0, at(id % 9, id < 9 ? 0 : 8)))

  it('has 1 more citizen unhappy in every city for every four units beyond, or part of four', () => {
    expect(UNREST_STEP).toBe(4)
    expect(GOVERNMENTS.map((one) => [one.name, one.peaceUnits])).toEqual([
      ['Chiefdom', 6],
      ['Kingdom', 8],
      ['Republic', 6],
      ['Democracy', 0],
    ])
    const unrest = (government: number, units: number): number => unrestOf(governmentDef(government), units)
    // A chiefdom holds 6: none up to there, 1 from the seventh unit to the tenth, 2 from the eleventh, 3 from the fifteenth.
    expect([0, 6, 7, 10, 11, 14, 15].map((units) => unrest(Government.Chiefdom, units))).toEqual([0, 0, 1, 1, 2, 2, 3])
    expect([8, 9, 12, 13].map((units) => unrest(Government.Kingdom, units))).toEqual([0, 1, 1, 2])
    expect([6, 7, 10, 11].map((units) => unrest(Government.Republic, units))).toEqual([0, 1, 1, 2])
    // A democracy holds none: its first unit brings unrest.
    expect([0, 1, 4, 5, 8, 9].map((units) => unrest(Government.Democracy, units))).toEqual([0, 1, 1, 2, 2, 3])
  })

  it('has fewer content citizens in a city, wherever outside its cities the units stand and whichever city raised them', () => {
    const six = manual(ground, town(HOME, 6), 6)
    const armed = (count: number, government: number = Government.Chiefdom): GameState => ruledBy(realm(six, ...far(count)), government)
    const mood = (count: number, government?: number) => outputOf(ground, armed(count, government), six).mood
    // A chiefdom with the 6 units it holds in peace: three content, and the other three unhappy as in any city.
    expect(mood(6)).toMatchObject({ content: 3, unhappy: 3, unrest: 0 })
    // With a seventh unit one of the three is unhappy instead; with an eleventh, two; with a fifteenth, all three.
    expect(mood(7)).toMatchObject({ content: 2, unhappy: 4, unrest: 1, disorder: true })
    expect(mood(10)).toMatchObject({ content: 2, unhappy: 4, unrest: 1 })
    expect(mood(11)).toMatchObject({ content: 1, unhappy: 5, unrest: 2 })
    expect(mood(15)).toMatchObject({ content: 0, unhappy: 6, unrest: 3 })
    expect(mood(18)).toMatchObject({ content: 0, unhappy: 6, unrest: 3 })
    // A kingdom holds 8, a republic 6, a democracy none.
    expect(mood(8, Government.Kingdom)).toMatchObject({ content: 3, unhappy: 3, unrest: 0 })
    expect(mood(9, Government.Kingdom)).toMatchObject({ content: 2, unhappy: 4, unrest: 1 })
    expect(mood(6, Government.Republic)).toMatchObject({ content: 3, unhappy: 3, unrest: 0 })
    expect(mood(7, Government.Republic)).toMatchObject({ content: 2, unhappy: 4, unrest: 1 })
    expect(mood(0, Government.Democracy)).toMatchObject({ content: 3, unhappy: 3, unrest: 0 })
    expect(mood(1, Government.Democracy)).toMatchObject({ content: 2, unhappy: 4, unrest: 1 })
    // The number of its cities troubles nobody: twelve cities, and three citizens content as before.
    expect(outputOf(ground, holding(armed(6), 12), six).mood).toMatchObject({ content: 3, unhappy: 3, unrest: 0 })
    // Settlers, caravans and the units of another nation are not counted.
    const others: Unit[] = [settlers(20, 0, at(0, 8)), { ...settlers(21, 0, at(1, 8)), soldier: Soldier.Caravan }, unit(22, 1, at(2, 8))]
    const state = armed(6)
    expect(outputOf(ground, { ...state, units: [...state.units, ...others] }, six).mood).toMatchObject({ content: 3, unrest: 0 })
  })

  it('troubles a small city too: one that six units would leave all content', () => {
    // Three citizens, all at work. A chiefdom with seven units has two content citizens to a city, not three; with eleven, one.
    const three = manual(ground, town(HOME, 3), 3)
    const mood = (count: number) => outputOf(ground, realm(three, ...far(count)), three).mood
    expect(mood(6)).toMatchObject({ content: 3, unhappy: 0, unrest: 0, disorder: false })
    expect(mood(7)).toMatchObject({ content: 2, unhappy: 1, unrest: 1, disorder: true })
    expect(mood(11)).toMatchObject({ content: 1, unhappy: 2, unrest: 2, disorder: true })
    // A unit stationed in the city makes the unhappy citizen content, as it does any unhappy one, in a chiefdom.
    const kept = outputOf(ground, realm(three, ...far(7), unit(7, 0, HOME)), three).mood
    expect(kept).toMatchObject({ content: 3, unhappy: 0, unrest: 1, disorder: false })
    // In a kingdom units calm nobody: with nine outside, one citizen is unhappy, and the unit in the city does not help.
    const kingdom = (...units: Unit[]) => outputOf(ground, ruledBy(realm(three, ...units), Government.Kingdom), three).mood
    expect(kingdom(...far(9))).toMatchObject({ content: 2, unhappy: 1, unrest: 1, disorder: true })
    expect(kingdom(...far(9), unit(9, 0, HOME))).toMatchObject({ content: 2, unhappy: 1, unrest: 1, disorder: true, calmed: [] })
    // A city on auto keeps order by itself: it takes a citizen off the land as an entertainer.
    const auto = town(HOME, 3)
    const output = outputOf(ground, realm(auto, ...far(7)), auto)
    expect(output.worked).toHaveLength(2)
    expect(output.mood).toMatchObject({ happy: 1, content: 1, unhappy: 0, unrest: 0, entertainers: 1, disorder: false })
  })
})

describe('a military unit standing in a city of its nation', () => {
  const ground = country()
  const far = (count: number): Unit[] => Array.from({ length: count }, (_, id) => unit(id, 0, at(id % 9, id < 9 ? 0 : 8)))
  const within = (count: number): Unit[] => Array.from({ length: count }, (_, id) => unit(100 + id, 0, HOME))

  it('is at peace: it is not one of the units its government holds only so many of', () => {
    const three = manual(ground, town(HOME, 3), 3)
    const state = realm(three, ...far(6), ...within(5))
    expect(militaryOf(state, 0)).toBe(11)
    expect(afieldOf(state, 0)).toBe(6)
    expect(outputOf(ground, state, three).mood).toMatchObject({ content: 3, unhappy: 0, unrest: 0 })
    // The same eleven all outside its cities: two citizens unhappy for them in every city.
    expect(outputOf(ground, realm(three, ...far(11)), three).mood).toMatchObject({ unrest: 2 })
    // A democracy holds none outside its cities, and any number within them.
    const free = ruledBy(realm(three, ...within(5)), Government.Democracy)
    expect(outputOf(ground, free, three).mood).toMatchObject({ unrest: 0 })
    expect(outputOf(ground, ruledBy(realm(three, ...within(5), ...far(1)), Government.Democracy), three).mood).toMatchObject({ unrest: 1 })
  })

  it('is paid for by the city that built it, in Production, wherever it is, and never in money', () => {
    // Units no city built (the ones a nation starts with) cost nothing.
    const three = manual(ground, town(HOME, 3), 3)
    const plain = outputOf(ground, realm(three), three)
    expect(plain.units).toBe(0)
    expect(outputOf(ground, realm(three, ...far(6), ...within(5)), three)).toMatchObject({ units: 0, production: plain.production })
    // Built here: 1 Production each, in the city or out of it.
    const homed = (units: Unit[]): Unit[] => units.map((one) => ({ ...one, home: HOME }))
    expect(UNIT_SUPPORT).toBe(1)
    const kept = outputOf(ground, realm(three, ...homed(far(1)), ...homed(within(1))), three)
    expect(kept).toMatchObject({ units: 2, unpaid: 0, production: plain.production - 2 })
    // Settlers too, besides the Food they eat; and a unit of another nation's never.
    const sent = { ...settlers(50, 0, at(5, 0)), home: HOME }
    const theirs = { ...unit(51, 1, at(6, 0)), home: HOME }
    expect(outputOf(ground, realm(three, sent, theirs), three)).toMatchObject({ units: 1, settlers: 2 })
    expect(supportedBy(realm(three, ...homed(far(2)), sent, theirs), HOME, 0).map((one) => one.id)).toEqual([0, 1, 50])
    // Money goes only to buildings.
    expect(budgetOf(ground, realm(three, ...homed(far(6))), 0)).toEqual({ tax: plain.tax, science: plain.science, buildings: 0, net: plain.tax })
  })

  it('counts again the turn it marches out', () => {
    const three = manual(ground, town(HOME, 3), 3)
    const state = realm(three, ...far(6), ...within(1))
    expect(outputOf(ground, state, three).mood.unrest).toBe(0)
    const out = { ...state, units: state.units.map((one) => (one.id === 100 ? { ...one, hex: at(4, 8) } : one)) }
    expect(outputOf(ground, out, three).mood.unrest).toBe(1)
  })

  it('costs its city 1 Production a turn: a city that cannot pay builds nothing and loses the newest', () => {
    // Three citizens, two of them at work: 3 Production. It builds Attackers with muskets.
    const city: Town = { ...manual(ground, town(HOME, 3), 2), build: INFANTRY }
    const homed = (units: Unit[]): Unit[] => units.map((one) => ({ ...one, home: HOME }))
    expect(outputOf(ground, realm(city), city).production).toBe(3)
    // Two units it built, one in it and one far off: it pays 2, and builds with the 1 left over.
    const two = startSide(ground, realm(city, ...homed([...within(1), ...far(1)])), 0)
    expect(townAt(two.game, HOME)!.shields).toBe(1)
    expect(two.game.units).toHaveLength(2)
    expect(two.events.some((event) => event.kind === 'unpaid')).toBe(false)
    // Four: it cannot pay for the fourth. It builds nothing, and the newest of them is disbanded, wherever it is.
    const four = realm(city, ...homed([...within(2), ...far(2)]))
    expect(outputOf(ground, four, city)).toMatchObject({ production: 0, units: 4, unpaid: 1 })
    const next = startSide(ground, four, 0)
    expect(townAt(next.game, HOME)!.shields).toBe(0)
    expect(next.game.units.map((one) => one.id)).toEqual([100, 101, 0])
    expect(next.events).toContainEqual({ kind: 'unpaid', unit: homed(far(2))[1], hex: HOME })
    // A city in disorder makes nothing, and cannot pay for even one: five citizens in a republic, where units calm nobody.
    const five = manual(ground, town(HOME, 5), 5)
    const restless = outputOf(ground, ruledBy(realm(five, ...homed(within(1))), Government.Republic), five)
    expect(restless.mood.disorder).toBe(true)
    expect(restless).toMatchObject({ production: 0, units: 1, unpaid: 1 })
  })

  it('is lost with its home, at the start of its turn: taken or razed', () => {
    const three = manual(ground, town(HOME, 3), 3)
    const homed = { ...unit(0, 0, at(5, 0)), home: HOME }
    const first = unit(1, 0, at(6, 0))
    const taken: GameState = { ...realm(three, homed, first), cities: [[], [HOME]] }
    const turn = startSide(ground, taken, 0)
    expect(turn.game.units.map((one) => one.id)).toEqual([1])
    expect(turn.events).toContainEqual({ kind: 'homeless', unit: homed, hex: HOME })
    expect(startSide(ground, { ...realm(three, homed, first), cities: [[], []], towns: [] }, 0).game.units.map((one) => one.id)).toEqual([1])
    // Not at the start of another nation's turn.
    expect(startSide(ground, taken, 1).game.units).toHaveLength(2)
  })

  it('can make the city it stands in its home, and that city pays for it from then on', () => {
    // A second city at the corner; the unit, built at home, stands in it.
    const other = at(5, 0)
    const away = { ...unit(0, 0, at(0, 0)), home: HOME }
    const there = holding(realm(town(HOME, 3), away), 2)
    expect(there.cities[0]).toEqual([HOME, at(0, 0)])
    expect(rehomeBar(there, 0)).toBe('')
    const moved = rehome(there, 0)!
    expect(unitById(moved, 0)!.home).toBe(at(0, 0))
    expect(supportedBy(moved, HOME, 0)).toEqual([])
    expect(supportedBy(moved, at(0, 0), 0).map((one) => one.id)).toEqual([0])
    // Not where it is already at home, not outside its own cities, and not another nation's unit.
    expect(rehomeBar(moved, 0)).toBe('this is its home already')
    expect(rehome(moved, 0)).toBeNull()
    expect(rehomeBar({ ...there, units: [{ ...away, hex: other }] }, 0)).toBe('must stand in a city of its own')
    expect(rehomeBar({ ...there, units: [{ ...away, owner: 1 }] }, 0)).toBe('must stand in a city of its own')
  })

  it("is given a home that can pay for it by the computer, when its own cannot", () => {
    // A city in the corner makes 1 Production (its own hex) and built two units; the city in the middle makes 3, and one
    // of the two stands in it.
    const rich = manual(ground, town(HOME, 3), 3)
    const state = holding(realm(rich), 2)
    const poor = state.cities[0][1]
    const inRich = { ...unit(0, 0, HOME), home: poor }
    const inPoor = { ...unit(1, 0, poor), home: poor }
    const short = { ...state, units: [inRich, inPoor] }
    expect(outputOf(ground, short, townAt(short, poor)!)).toMatchObject({ production: 0, units: 2, unpaid: 1 })
    const eased = rehomeUnpaid(ground, short, 0)
    expect(unitById(eased, 0)!.home).toBe(HOME)
    expect(unitById(eased, 1)!.home).toBe(poor)
    expect(outputOf(ground, eased, townAt(eased, poor)!)).toMatchObject({ units: 1, unpaid: 0 })
    // A city that can pay for its units keeps them.
    const paid = { ...state, units: [inRich] }
    expect(rehomeUnpaid(ground, paid, 0)).toBe(paid)
  })

})

describe('a nation with more cities than its government rules well', () => {
  it('says how many cities each government rules well', () => {
    expect(GOVERNMENTS.map((one) => [one.name, one.ruledCities, one.corruption])).toEqual([
      ['Chiefdom', 4, 4],
      ['Kingdom', 6, 3],
      ['Republic', 8, 3],
      ['Democracy', 20, 1],
    ])
  })

  it('loses some of the Production and Trade of every city for each city beyond, by its government, up to 75%', () => {
    expect(CORRUPTION_MOST).toBe(75)
    const corrupt = (government: number, cities: number): number => corruptionOf(governmentDef(government), cities)
    expect([1, 4, 5, 8, 20, 22, 23].map((cities) => corrupt(Government.Chiefdom, cities))).toEqual([0, 0, 4, 16, 64, 72, 75])
    expect([6, 7, 10, 20].map((cities) => corrupt(Government.Kingdom, cities))).toEqual([0, 3, 12, 42])
    expect([8, 9, 20].map((cities) => corrupt(Government.Republic, cities))).toEqual([0, 3, 36])
    expect([10, 20, 21, 28].map((cities) => corrupt(Government.Democracy, cities))).toEqual([0, 0, 1, 8])
    // In a city among forests and rivers, with a Temple to keep it in order: a republic with its 8 cities loses
    // nothing, and with 16 every city loses 24%, to the nearest whole.
    const rich = country((map) => {
      map.terrain.fill(Terrain.Forest)
      map.rivers.fill(1)
    })
    const four = manual(rich, built(town(HOME, 4), Building.Temple), 4)
    const out = (cities: number, home = four) => outputOf(rich, holding(ruledBy(realm(home), Government.Republic), cities), home)
    const clean = out(8)
    expect(clean.corruption).toEqual({ percent: 0, production: 0, trade: 0 })
    expect(clean.production).toBeGreaterThan(4)
    expect(clean.trade).toBeGreaterThan(4)
    const big = out(16)
    expect(big.mood.disorder).toBe(false)
    expect(big.corruption).toEqual({ percent: 24, production: Math.round(clean.production * 0.24), trade: Math.round(clean.trade * 0.24) })
    expect(big.corruption.production).toBeGreaterThan(0)
    expect(big.corruption.trade).toBeGreaterThan(0)
    expect(big.production).toBe(clean.production - big.corruption.production)
    expect(big.trade).toBe(clean.trade - big.corruption.trade)
    // What is left of the Trade is what gets split.
    expect(big.tax + big.science + big.luxury).toBe(big.trade)
    expect(big.food).toBe(clean.food)
    // A Courthouse halves it in its city: 12% of the same.
    const court = out(16, manual(rich, built(town(HOME, 4), Building.Temple, Building.Courthouse), 4))
    expect(court.corruption).toEqual({ percent: 12, production: Math.round(clean.production * 0.12), trade: Math.round(clean.trade * 0.12) })
    expect(buildingDef(Building.Courthouse)).toMatchObject({ cost: 40, upkeep: 1, discovery: 'laws' })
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

  it('adds up over a nation: tax in, buildings out; units cost no money', () => {
    const home = built(town(HOME, 3), Building.Temple, Building.Library)
    const units = [0, 1, 2, 3, 4, 5, 6].map((id) => ({ ...unit(id, 0, at(id, 0)), home: HOME }))
    // A city on a river: 2 Trade from its own hex (1 as a road would bring, 1 for the river), 1 tax and 1 science.
    // The Library's half more of 1 science rounds down to nothing.
    const river = country((map) => {
      map.rivers[HOME] = 1
    })
    expect(budgetOf(river, realm(home, ...units), 0)).toEqual({ tax: 1, science: 1, buildings: 2, net: -1 })
    // Without the river its 1 Trade all goes to science, and no tax comes in.
    expect(budgetOf(ground, realm(home, ...units), 0)).toEqual({ tax: 0, science: 1, buildings: 2, net: -2 })
  })
})

describe('a build order', () => {
  const ground = country()
  const state = realm(town(HOME, 3))

  it('costs a unit its soldiers and its weapon, and a building its own cost', () => {
    expect(unitCost(Soldier.Attacker, MUSKET)).toBe(70)
    // Defenders cost the same, and Rangers 40 more. Settlers have kept their price.
    expect(unitCost(Soldier.Defender, MUSKET)).toBe(70)
    expect(unitCost(Soldier.Ranger, MUSKET)).toBe(110)
    expect(unitCost(Soldier.Settlers, null)).toBe(30)
    expect(orderCost(state, 0, INFANTRY)).toBe(70)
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
    expect(turnsLeft(ground, working, 0, townAt(working, HOME)!)).toBe(17)
    expect(turnsLeft(ground, state, 0, townAt(state, HOME)!)).toBeNull()
  })

  it('can be bought: 3 money for each point a unit lacks, 2 for a building, and double from nothing', () => {
    const price = (home: Town): number | null => buyPrice(realm(home), 0, home)
    expect(price({ ...town(HOME), build: INFANTRY })).toBe(70 * 3 * 2)
    expect(price({ ...town(HOME), build: INFANTRY, shields: 10 })).toBe(60 * 3)
    expect(price({ ...town(HOME), build: building(Building.Granary), shields: 20 })).toBe(40 * 2)
    expect(price({ ...town(HOME), build: building(Building.Granary) })).toBe(60 * 2 * 2)
    expect(price({ ...town(HOME), build: INFANTRY, shields: 70 })).toBeNull()
    expect(price(town(HOME))).toBeNull()
  })

  it('is ready at the start of the next turn once bought', () => {
    const working = realm({ ...town(HOME, 3), shields: 30, build: INFANTRY })
    const bought = buy(working, 0, HOME) as GameState
    expect(bought.treasury[0]).toBe(150 - 120)
    expect(townAt(bought, HOME)!.shields).toBe(70)
    expect(buyBar(bought, 0, HOME)).toBe('ready next turn')
    expect(buyBar(state, 0, HOME)).toBe('nothing in work')
    expect(buyBar({ ...working, treasury: [119, 0] }, 0, HOME)).toBe('not enough money')
    expect(buy({ ...working, treasury: [119, 0] }, 0, HOME)).toBeNull()
    expect(buyBar(working, 1, HOME)).toBe('not your city')
    const turn = startSide(ground, bought, 0)
    expect(turn.game.units).toHaveLength(1)
  })

  it('sells a building for the Production it cost, one a city a turn', () => {
    for (const one of BUILDINGS) expect(sellPrice(one.id)).toBe(one.cost)
    const start = realm(built(town(HOME), Building.Temple, Building.Granary))
    const sold = sell(start, 0, HOME, Building.Temple) as GameState
    expect(sold.treasury[0]).toBe(150 + 40)
    expect(has(townAt(sold, HOME)!, Building.Temple)).toBe(false)
    expect(has(townAt(sold, HOME)!, Building.Granary)).toBe(true)
    expect(sellBar(sold, 0, HOME, Building.Granary)).toBe('one sale a turn')
    expect(sell(sold, 0, HOME, Building.Granary)).toBeNull()
    // The next turn it sells another.
    expect(sellBar({ ...sold, turn: sold.turn + 1 }, 0, HOME, Building.Granary)).toBe('')
    expect(sellBar(start, 1, HOME, Building.Temple)).toBe('not your city')
    expect(sellBar(start, 0, HOME, Building.Factory)).toBe('the city has none')
    expect(sell(start, 0, HOME, Building.Factory)).toBeNull()
  })

  it('sells a building another one needs after it, and a Fortress a part at a time', () => {
    const learned = realm(built(town(HOME), Building.Library, Building.University))
    expect(sellBar(learned, 0, HOME, Building.Library)).toBe('its University needs it')
    expect(sellBar(learned, 0, HOME, Building.University)).toBe('')
    // Nor one that what the city is building needs.
    const working = realm({ ...built(town(HOME), Building.Workshop), build: building(Building.Factory) })
    expect(sellBar(working, 0, HOME, Building.Workshop)).toBe('the Factory in work needs it')
    const walled = realm({ ...town(HOME), buildings: town(HOME).buildings.map((had, id) => (id === Building.Fortress ? 3 : had)) })
    const sold = sell(walled, 0, HOME, Building.Fortress) as GameState
    expect(partsBuilt(townAt(sold, HOME)!, Building.Fortress)).toBe(2)
    expect(sold.treasury[0]).toBe(150 + 60)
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
    expect(rearmPrice(armed, 0, RIFLE)).toBe(140)
    const next = rearm(armed, 0, RIFLE) as GameState
    expect(unitById(next, 0)!.weapon).toBe(RIFLE)
    expect(next.treasury[0]).toBe(150 - 140)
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

  it('brings in the tax and pays for buildings, and nothing for units', () => {
    const units = [0, 1, 2, 3, 4, 5, 6].map((id) => unit(id, 0, at(id, 0)))
    // A city on a river: 2 Trade from its own hex (1 as a road would bring, 1 for the river), 1 tax and 1 science.
    const river = country((map) => {
      map.rivers[HOME] = 1
    })
    const turn = startSide(river, realm(built(town(HOME, 3), Building.Temple), ...units), 0)
    // 1 for the Temple.
    expect(turn).toMatchObject({ income: 1, upkeep: 1, science: 1 })
    expect(turn.game.treasury).toEqual([150, 150])
    // Without the river its 1 Trade all goes to science: nothing comes in, and the upkeep is paid all the same.
    const dry = startSide(ground, realm(built(town(HOME, 3), Building.Temple), ...units), 0)
    expect(dry).toMatchObject({ income: 0, upkeep: 1, science: 1 })
    expect(dry.game.treasury).toEqual([149, 150])
  })

  it('takes a building from a nation that cannot pay, and never a unit', () => {
    // With a Temple and a Market hall it cannot pay for, one of the buildings goes and the units stay.
    const units = [0, 1].map((id) => unit(id, 0, HOME))
    const outside = [2, 3, 4, 5, 6, 7, 8].map((id) => unit(id, 0, at(id, 0)))
    const poor = { ...realm(built(town(HOME, 3), Building.Temple, Building.MarketHall), ...units, ...outside), treasury: [0, 0] }
    const turn = startSide(ground, poor, 0)
    expect(turn.game.treasury[0]).toBe(0)
    expect(turn.game.units).toHaveLength(9)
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
    // 9 Food come in (3 from its own hex under a chiefdom, 2 from each of three hexes) and 6 are eaten.
    expect(townAt(fed.game, HOME)).toMatchObject({ citizens: 3, food: 3 })
    // One short of the 40 a fourth citizen needs, the store only fills.
    const nearly = startSide(ground, realm({ ...home, food: 36 }), 0)
    expect(townAt(nearly.game, HOME)).toMatchObject({ citizens: 3, food: 39 })
    const grown = startSide(ground, realm({ ...home, food: 37 }), 0)
    expect(townAt(grown.game, HOME)).toMatchObject({ citizens: 4, food: 0 })
    expect(grown.events).toContainEqual({ kind: 'grew', hex: HOME, citizens: 4 })
    // A Granary keeps half of what the bigger city needs.
    const kept = startSide(ground, realm({ ...built(home, Building.Granary), food: 37 }), 0)
    expect(townAt(kept.game, HOME)).toMatchObject({ citizens: 4, food: 25 })
    // At ten citizens with no Waterworks the store stays full.
    const capped = startSide(ground, realm({ ...built(town(HOME, 10), Building.Temple, Building.Theater, Building.Stadium), food: 108 }), 0)
    expect(townAt(capped.game, HOME)).toMatchObject({ citizens: 10, food: 110 })
  })

  it('empties the store of a city short of Food, and then takes a citizen', () => {
    const idle: Town = { ...town(HOME, 3), auto: false, worked: [], food: 3 }
    const short = startSide(ground, realm(idle), 0)
    // Nobody works the land: 3 Food from the city's own hex under a chiefdom, and 6 eaten. The store of 3 falls by 3.
    expect(townAt(short.game, HOME)).toMatchObject({ citizens: 3, food: 0 })
    const starved = startSide(ground, short.game, 0)
    expect(townAt(starved.game, HOME)).toMatchObject({ citizens: 2, food: 0 })
    expect(starved.events).toContainEqual({ kind: 'starved', hex: HOME, citizens: 2 })
  })

  it('feeds the Settlers a city built: 2 Food a turn each, and they are lost before a citizen starves', () => {
    const sent = (id: number, owner = 0, home = HOME): Unit => ({ ...settlers(id, owner, at(id, 0)), home })
    const home = town(HOME, 3)
    // 9 Food come in and the three citizens eat 6.
    expect(outputOf(ground, realm(home), home)).toMatchObject({ food: 9, eaten: 6, settlers: 0, surplus: 3 })
    const one = realm(home, sent(0))
    expect(outputOf(ground, one, home)).toMatchObject({ food: 9, eaten: 8, settlers: 2, surplus: 1 })
    expect(outputOf(ground, realm(home, sent(0), sent(1)), home)).toMatchObject({ eaten: 10, settlers: 4, surplus: -1 })
    // The Settlers a nation starts with, another city's and another nation's eat nothing here.
    expect(outputOf(ground, realm(home, settlers(0, 0, at(0, 0)), sent(1, 0, at(9, 9)), sent(2, 1)), home)).toMatchObject({ settlers: 0, surplus: 3 })
    // With Food in the store the Settlers eat from it, and nobody is lost: three eat 6, 3 more than is over.
    const kept = startSide(ground, realm({ ...home, food: 5 }, sent(0), sent(1), sent(2)), 0)
    expect(townAt(kept.game, HOME)).toMatchObject({ citizens: 3, food: 2 })
    expect(kept.game.units).toHaveLength(3)
    // Nobody works the land: 3 Food come in, the citizens eat 6 and the Settlers 2. The store of 3 cannot give 5,
    // so the Settlers are lost, and it gives the 3 the citizens are short of.
    const idle: Town = { ...home, auto: false, worked: [], food: 3 }
    const lost = startSide(ground, realm(idle, sent(0)), 0)
    expect(lost.game.units).toHaveLength(0)
    expect(lost.events).toContainEqual({ kind: 'hungry', unit: sent(0), hex: HOME })
    expect(townAt(lost.game, HOME)).toMatchObject({ citizens: 3, food: 0 })
    // An empty store: both units of Settlers go, the newest first, and then a citizen.
    const bare = startSide(ground, realm({ ...idle, food: 0 }, sent(0), sent(1), unit(2, 0, HOME)), 0)
    expect(bare.game.units.map((left) => left.id)).toEqual([2])
    expect(bare.events.filter((event) => event.kind === 'hungry').map((event) => (event.kind === 'hungry' ? event.unit.id : -1))).toEqual([1, 0])
    expect(townAt(bare.game, HOME)).toMatchObject({ citizens: 2, food: 0 })
    expect(bare.events).toContainEqual({ kind: 'starved', hex: HOME, citizens: 2 })
    // The city that built them taken by the other nation, or razed: nothing feeds them, and at the start of the turn they
    // are lost. The Settlers the nation started with, whom no city feeds, stay.
    const first = settlers(5, 0, at(5, 0))
    const taken: GameState = { ...realm(home, sent(0), first), cities: [[], [HOME]] }
    const orphaned = startSide(ground, taken, 0)
    expect(orphaned.game.units.map((left) => left.id)).toEqual([5])
    expect(orphaned.events).toContainEqual({ kind: 'homeless', unit: sent(0), hex: HOME })
    const razed: GameState = { ...realm(home, sent(0), first), cities: [[], []], towns: [] }
    expect(startSide(ground, razed, 0).game.units.map((left) => left.id)).toEqual([5])
    // While the nation holds the city, they live.
    expect(startSide(ground, realm({ ...home, food: 5 }, sent(0)), 0).game.units).toHaveLength(1)
  })

  it('puts the Production of a city into its order, and musters a unit when the order is full', () => {
    const working = realm({ ...town(HOME, 3), shields: 65, build: INFANTRY })
    const first = startSide(ground, working, 0)
    expect(townAt(first.game, HOME)!.shields).toBe(69)
    expect(first.game.units).toHaveLength(0)
    const second = startSide(ground, first.game, 0)
    // 73 stored, and the unit costs 70: the store is emptied, and the order stands.
    expect(townAt(second.game, HOME)).toMatchObject({ shields: 0, build: INFANTRY })
    const made = second.game.units[0]
    expect(made).toMatchObject({ owner: 0, hex: HOME, soldier: Soldier.Attacker, weapon: MUSKET, training: Training.Conscript, movesLeft: 2 })
    // It keeps the turn it was made.
    expect(made.made).toBe(first.game.turn)
    expect(second.events).toContainEqual({ kind: 'completed', hex: HOME, order: INFANTRY, unit: made })
    expect(second.game.nextId).toBe(1)
  })

  it('empties the store of a city when it makes something, however much was in it', () => {
    // A store that would pay for five units makes one, and the next takes its turns like any other.
    const rich = realm({ ...town(HOME, 3), shields: 200, build: INFANTRY })
    const first = startSide(ground, rich, 0)
    expect(first.game.units).toHaveLength(1)
    expect(townAt(first.game, HOME)).toMatchObject({ shields: 0, build: INFANTRY })
    const second = startSide(ground, first.game, 0)
    expect(second.game.units).toHaveLength(1)
    // The unit it made stands in it, and takes 1 of its 4 Production.
    expect(townAt(second.game, HOME)!.shields).toBe(3)
    // A city that cannot finish keeps what it has stored: Settlers wait for a second citizen.
    const small = realm({ ...town(HOME, 1), shields: 200, build: SETTLERS })
    const waiting = startSide(ground, small, 0)
    expect(waiting.game.units).toHaveLength(0)
    expect(townAt(waiting.game, HOME)!.shields).toBeGreaterThan(200)
  })

  it('finishes a building, and then the city waits for an order', () => {
    const working = realm({ ...town(HOME, 3), shields: 58, build: building(Building.Granary) })
    const done = startSide(ground, working, 0)
    expect(townAt(done.game, HOME)).toMatchObject({ shields: 0, build: null })
    expect(townAt(done.game, HOME)!.buildings[Building.Granary]).toBe(1)
    expect(done.events).toContainEqual({ kind: 'completed', hex: HOME, order: building(Building.Granary), unit: null })
    const next = startSide(ground, done.game, 0)
    expect(next.events).toContainEqual({ kind: 'waiting', hex: HOME })
    // What it makes while it waits is kept for the next order: the 4 of this turn, on an empty store.
    expect(townAt(next.game, HOME)!.shields).toBe(4)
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

  it('raises a unit in a city however many stand there', () => {
    const three = [0, 1, 2].map((id) => unit(id, 0, HOME))
    const raised = startSide(ground, realm({ ...town(HOME, 3), shields: 70, build: INFANTRY }, ...three), 0)
    expect(raised.game.units).toHaveLength(4)
    expect(raised.game.units.every((one) => one.hex === HOME)).toBe(true)
  })

  it('tells of a city that falls into disorder', () => {
    // Three working citizens, a store one short of full: the fourth is born unhappy.
    const home: Town = { ...manual(ground, town(HOME, 3), 3), food: 39 }
    const turn = startSide(ground, realm(home), 0)
    expect(townAt(turn.game, HOME)!.citizens).toBe(4)
    // The new citizen works no land yet, and entertains: the city holds.
    expect(turn.events.some((event) => event.kind === 'disorder')).toBe(false)
    const four = manual(ground, town(HOME, 4), 4)
    const calm = realm(four, unit(0, 0, HOME))
    expect(inDisorder(ground, calm, four)).toBe(false)
    // Its garrison marches off: at the start of the next turn the city is in disorder.
    const left = { ...calm, units: [unit(0, 0, at(0, 0))] }
    expect(inDisorder(ground, left, four)).toBe(true)
  })
})

describe('science', () => {
  const ground = country()
  const state = realm(town(HOME, 3))

  /** The same game as it really starts: nothing discovered. */
  const fresh: GameState = { ...state, science: [startScience(), startScience()] }

  it('starts every nation knowing nothing: clubs, the four types that carry them, Settlers, and no building', () => {
    expect(startingDiscoveries()).toEqual([])
    expect(scienceOf(fresh, 0)).toEqual({ known: [], researching: null, beakers: 0 })
    expect(weaponsOf(fresh, 0).map((weapon) => weapon.key)).toEqual(['club'])
    // Operators need no discovery either, but there is no machine for them to run yet.
    expect(soldiersOf(fresh, 0).map((soldier) => soldier.name)).toEqual(['Defenders', 'Attackers', 'Rangers', 'Operators', 'Militia', 'Settlers'])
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
    expect(soldiersOf(state, 0).map((soldier) => soldier.name)).toEqual(['Defenders', 'Attackers', 'Rangers', 'Operators', 'Militia', 'Settlers'])
  })

  it('has a tree in which everything a discovery needs comes before it, in the same age or an earlier one', () => {
    // (61 since 14 December 2026: Ironclads, Rocketry and Heavy jets went, and The helicopter came.)
    expect(DISCOVERIES).toHaveLength(61)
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
    expect(first).toEqual(['farming', 'bronze-working', 'bowmaking', 'masonry', 'rites', 'writing', 'oars', 'riding'])
    expect(setResearch(fresh, 0, 'the-wheel')).toBe(fresh)
    expect(scienceOf(setResearch(fresh, 0, 'farming'), 0).researching).toBe('farming')
    expect(openDiscoveries(learn(fresh, 0, 'riding'), 0).map((one) => one.key)).toContain('the-wheel')
    const open = openDiscoveries(state, 0).map((one) => one.key)
    expect(open).toContain('standing-army')
    expect(open).toContain('naval-gunnery')
    expect(open).not.toContain('rifling')
    expect(open).not.toContain('gunpowder')
    expect(setResearch(state, 0, 'rifling')).toBe(state)
  })

  it('has a fixed price by its age, whatever the nation knows and whatever it learns first', () => {
    expect(AGE_PRICES).toEqual([40, 150, 400, 900, 1600, 2600])
    for (const one of DISCOVERIES) expect(priceOfDiscovery(one.key)).toBe(OWN_PRICES[one.key] ?? AGE_PRICES[one.age - 1])
    // Two cost more than their age (12 December 2026). Rocketry (8,000) and Heavy jets (24,000) did too, until they went on 14 December 2026.
    expect(OWN_PRICES).toEqual({ entrenchment: 6000, 'jet-engine': 20000 })
    // The jet engine still comes after the Modern tank: 20 turns at 1,000 science a turn from Combined arms and Heavy aircraft.
    expect(discoveryDef('jet-engine').needs).toContain('combined-arms')
    // Dearer age by age, and each step smaller than the last: 3.75, 2.67, 2.25, 1.78 and 1.63 times.
    const steps = AGE_PRICES.slice(1).map((price, k) => price / AGE_PRICES[k])
    steps.forEach((step, k) => {
      expect(step).toBeGreaterThan(1.5)
      if (k > 0) expect(step).toBeLessThan(steps[k - 1])
    })
    // All but those four cost about what the whole tree did when the price went by how many a nation had made (62,025).
    const whole = DISCOVERIES.reduce((sum, one) => sum + priceOfDiscovery(one.key), 0)
    // (83,250 since 14 December 2026: Ironclads, Rocketry and Heavy jets went and The helicopter came.)
    expect(whole).toBe(83250)
    // Choosing one changes the price of no other: Writing costs the same before Farming and after it, and after forty more.
    const toward = (state: GameState, key: string): number => discoveryCost(setResearch(state, 0, key), 0)
    expect(toward(fresh, 'writing')).toBe(40)
    const one = learn(fresh, 0, 'farming')
    expect(toward(one, 'writing')).toBe(40)
    expect(discoveryCost(one, 0, 'bronze-working')).toBe(40)
    const many = { ...fresh, science: [{ ...scienceOf(fresh, 0), known: DISCOVERIES.filter((each) => each.key !== 'writing' && each.age < 5).map((each) => each.key) }, startScience()] }
    expect(discoveryCost(many, 0, 'writing')).toBe(40)
    expect(discoveryCost(many, 0, 'steam-engine')).toBe(1600)
    expect(discoveryCost(fresh, 0, 'naval-aviation')).toBe(2600)
    expect(discoveryCost(fresh, 0, 'jet-engine')).toBe(20000)
    // A nation that works toward nothing has nothing to pay.
    expect(discoveryCost(fresh, 0)).toBe(0)
    // The straight line to gunpowder, with the twelve it rests on, is no cheaper than they are: 3,010 (it was 655).
    const line = ['rites', 'writing', 'bronze-working', 'mining', 'masonry', 'laws', 'kingship', 'iron-working', 'philosophy', 'mathematics', 'feudal-levy', 'scholarship', 'gunpowder']
    expect(line.reduce((sum, key) => sum + priceOfDiscovery(key), 0)).toBe(5 * 40 + 5 * 150 + 2 * 400 + 900)
    // The same for a nation the computer plays, on every difficulty level.
    DIFFICULTIES.forEach((_, id) => {
      expect(discoveryCost({ ...fresh, difficulty: id }, 1, 'farming')).toBe(40)
      expect(discoveryCost({ ...fresh, difficulty: id }, 0, 'farming')).toBe(40)
    })
  })

  it('costs a third for a discovery two other nations know, met or not', () => {
    // The user, 15 December 2026: "Once two civilizations have a science then all the others can discover it at one third the cost."
    expect([SHARED_BY, SHARED_PRICE_PARTS]).toEqual([2, 3])
    // Four nations. The first works toward Coinage, which costs 150; it has met the second and the third,
    // one at war and one at peace, and never the fourth.
    const nine = ['farming', 'bronze-working', 'bowmaking', 'masonry', 'rites', 'writing', 'oars', 'riding', 'mining']
    const knowing = (...nations: number[]) => [0, 1, 2, 3].map((nation) =>
      nation === 0
        ? { known: nine, researching: 'coinage', beakers: 0 }
        : { known: nations.includes(nation) ? ['bronze-working', 'coinage'] : [], researching: null, beakers: 0 },
    )
    const world = (...nations: number[]): GameState => ({
      ...fresh,
      nations: [...fresh.nations, ...fresh.nations],
      science: knowing(...nations),
      relations: [
        [0, 1, 2, 0],
        [1, 0, 0, 0],
        [2, 0, 0, 0],
        [0, 0, 0, 0],
      ],
    })
    expect(priceOfDiscovery('coinage')).toBe(150)
    // Nobody knows Coinage: full price, whether it asks of Coinage or of what it works toward.
    expect(discoveryCost(world(), 0)).toBe(150)
    expect(discoveryCost(world(), 0, 'coinage')).toBe(150)
    // One other nation knows it: still full price. The second to learn it pays what the first paid.
    expect(discoveryCost(world(1), 0)).toBe(150)
    expect(discoveryCost(world(3), 0, 'coinage')).toBe(150)
    // Two know it: a third, whether it has met them or not.
    expect(discoveryCost(world(1, 2), 0)).toBe(50)
    expect(discoveryCost(world(2, 3), 0)).toBe(50)
    expect(discoveryCost(world(1, 2, 3), 0)).toBe(50)
    // To a nation that knows it, the others are those who count: the third nation pays a third, the second of two the full price.
    expect(discoveryCost(world(1, 2), 3, 'coinage')).toBe(50)
    expect(discoveryCost(world(1), 2, 'coinage')).toBe(150)
    // Another discovery nobody knows is full price, and a third is to the nearest whole number.
    expect(discoveryCost(world(1, 2), 0, 'drill')).toBe(150)
    expect([40, 400, 2600, 20000].map((price) => Math.round(price / SHARED_PRICE_PARTS))).toEqual([13, 133, 867, 6667])
  })

  it('fills a store turn by turn, and a full store makes the discovery', () => {
    // Farming costs 40, whatever the nation has made.
    const working = setResearch(learn(learn(fresh, 0, 'writing'), 0, 'masonry'), 0, 'farming')
    const cost = discoveryCost(working, 0)
    expect(cost).toBe(40)
    const some = runScience(working, 0, cost - 4)
    expect(some.discovered).toBeNull()
    expect(scienceOf(some.game, 0)).toMatchObject({ researching: 'farming', beakers: cost - 4 })
    const done = runScience(some.game, 0, 8)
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
    // A discovery of the first age costs 40 science: many turns' worth for one small city.
    const working = setResearch(learn(fresh, 0, 'farming'), 0, 'writing')
    expect(scienceOf(working, 0).researching).toBe('writing')
    expect(startSide(ground, working, 0).events).not.toContainEqual({ kind: 'choose' })
    const nearly = { ...working, science: [{ ...scienceOf(working, 0), beakers: discoveryCost(working, 0) - 1 }, startScience()] }
    const made = startSide(ground, nearly, 0)
    expect(made.events).toContainEqual({ kind: 'discovered', key: 'writing' })
    expect(made.events).toContainEqual({ kind: 'choose' })
    // With everything discovered there is nothing to choose, and nobody is asked.
    const all = { ...fresh, science: [{ ...scienceOf(fresh, 0), known: DISCOVERIES.map((one) => one.key) }, startScience()] }
    expect(startSide(ground, all, 0).events).not.toContainEqual({ kind: 'choose' })
  })

  it('brings pikes early, and pikes that hold a city', () => {
    // Pikes come with Drill, the second discovery on the way: a nation can have them well before turn 100.
    expect(weaponByKey('pike').discovery).toBe('drill')
    expect(discoveryDef('drill').needs).toEqual(['bronze-working'])
    // Spears defend at 3: it is the pike, at 6, twice as much, that holds a city against swords.
    expect(weaponByKey('spear')).toMatchObject({ attack: 1, defense: 3 })
    expect(weaponByKey('pike').defense).toBe(2 * weaponByKey('spear').defense)
    expect(weaponByKey('pike')).toMatchObject({ attack: 1, defense: 6 })
    // No hand weapon defends better until the musket: the bow and the crossbow are for attacking.
    for (const key of ['club', 'spear', 'bow', 'sword', 'crossbow']) expect(weaponByKey(key).defense).toBeLessThan(weaponByKey('pike').defense)
    expect(weaponByKey('musket').defense).toBeGreaterThan(weaponByKey('pike').defense)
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
  const ground = country()
  /** A city with so many parts of a Fortress. */
  const walls = (parts: number, home = town(HOME)): Town => ({
    ...home,
    buildings: home.buildings.map((had, id) => (id === Building.Fortress ? parts : had)),
  })

  it('adds half again to the Defense of a unit in its city for each of its four parts', () => {
    expect(FORTRESS_PARTS).toBe(4)
    expect(FORTRESS_PERCENT).toBe(50)
    expect(buildingDef(Building.Fortress)).toMatchObject({ cost: 60, upkeep: 2, discovery: 'masonry' })
    const attacker = unit(0, 1, toward(ground, HOME, 0))
    const defender = unit(1, 0, HOME)
    const without = oddsBetween(ground, attacker, defender, realm(town(HOME), attacker, defender))
    for (let parts = 1; parts <= FORTRESS_PARTS; parts++) {
      const within = oddsBetween(ground, attacker, defender, realm(walls(parts), attacker, defender))
      expect(within.bonuses).toContainEqual({ label: 'Fortress', percent: 50 * parts })
      expect(within.defense).toBeCloseTo(without.defense * (1 + parts / 2))
    }
    // More than four parts there cannot be.
    expect(oddsBetween(ground, attacker, defender, realm(walls(9), attacker, defender)).bonuses).toContainEqual({ label: 'Fortress', percent: 200 })
  })

  it('is no help against a trebuchet, a cannon or a howitzer', () => {
    const defender = unit(1, 0, HOME)
    const full = realm(walls(4), defender)
    for (const key of ['trebuchet', 'cannon', 'howitzer']) {
      const gun = unit(0, 1, toward(ground, HOME, 0), Soldier.Operator, key)
      expect(breaksWalls(gun), key).toBe(true)
      expect(oddsBetween(ground, gun, defender, full).bonuses.map((bonus) => bonus.label), key).not.toContain('Fortress')
    }
    const musket = unit(0, 1, toward(ground, HOME, 0), Soldier.Attacker, 'musket')
    expect(breaksWalls(musket)).toBe(false)
    expect(oddsBetween(ground, musket, defender, full).bonuses.map((bonus) => bonus.label)).toContain('Fortress')
  })

  it('is no help against a fighter, which comes over it, where a bomber or a tank beside the city meets all of it', () => {
    const defender = unit(1, 0, HOME)
    const full = realm(walls(4), defender)
    const bare = realm(town(HOME), defender)
    for (const key of ['fighter', 'jet-fighter']) {
      const plane = unit(0, 1, toward(ground, HOME, 0), Soldier.Operator, key)
      expect(breaksWalls(plane), key).toBe(true)
      const odds = oddsBetween(ground, plane, defender, full)
      expect(odds.bonuses.map((bonus) => bonus.label), key).not.toContain('Fortress')
      // Four parts or none, it is the same fight.
      expect(odds.defense, key).toBe(oddsBetween(ground, plane, defender, bare).defense)
    }
    // The walls stop a Bomber and a Modern bomber as they stop a tank (12 December 2026).
    for (const key of ['tank', 'bomber', 'jet-bomber']) {
      const tank = unit(0, 1, toward(ground, HOME, 0), Soldier.Operator, key)
      expect(breaksWalls(tank), key).toBe(false)
      const walled = oddsBetween(ground, tank, defender, full)
      expect(walled.bonuses, key).toContainEqual({ label: 'Fortress', percent: 200 })
      expect(walled.defense, key).toBeCloseTo(oddsBetween(ground, tank, defender, bare).defense * 3)
    }
  })

  it('is built a part at a time, each at the full cost, and each part is paid for every turn', () => {
    const order = building(Building.Fortress)
    // Each part costs 2 a turn to keep.
    for (let parts = 0; parts <= 4; parts++) expect(outputOf(ground, realm(walls(parts)), walls(parts)).upkeep).toBe(2 * parts)
    expect(partsBuilt(walls(3), Building.Fortress)).toBe(3)
    expect(complete(walls(3), Building.Fortress)).toBe(false)
    expect(complete(walls(4), Building.Fortress)).toBe(true)
    // A city with three parts may build the fourth, and with four no more.
    expect(orderBar(realm(walls(3)), 0, HOME, order)).toBe('')
    expect(orderBar(realm(walls(4)), 0, HOME, order)).toBe('already built')
    // Finishing the order adds one part and leaves the city waiting for its next order.
    const ready = { ...walls(1), build: order, shields: 60 }
    const turn = startSide(ground, realm(ready), 0)
    expect(townAt(turn.game, HOME)).toMatchObject({ build: null, shields: 0 })
    expect(partsBuilt(townAt(turn.game, HOME)!, Building.Fortress)).toBe(2)
    expect(orderCost(realm(ready), 0, order)).toBe(60)
    // Every other building still has one part.
    expect(partsOf(Building.Temple)).toBe(1)
    expect(complete(built(town(HOME), Building.Temple), Building.Temple)).toBe(true)
  })

  it('falls a part at a time when the nation cannot pay', () => {
    const broke = { ...realm(walls(3)), treasury: [0, 0], rates: [{ tax: 0, science: 100, luxury: 0 }, START_RATES] }
    const turn = startSide(ground, broke, 0)
    expect(turn.events).toContainEqual({ kind: 'ruined', hex: HOME, building: Building.Fortress })
    expect(partsBuilt(townAt(turn.game, HOME)!, Building.Fortress)).toBe(2)
  })
})

describe('training', () => {
  it('multiplies Attack and Defense, and is part of the name', () => {
    const regular = unit(0, 0, HOME)
    // Attackers with musket: Attack 5 and half again, Defense 13.
    expect(numbersOf(regular)).toMatchObject({ attack: 7.5, defense: 13 })
    const conscript = numbersOf({ ...regular, training: Training.Conscript })
    expect(conscript.attack).toBeCloseTo(6)
    expect(conscript.defense).toBeCloseTo(10.4)
    const elite = numbersOf({ ...regular, training: Training.Elite })
    expect(elite.attack).toBeCloseTo(10.5)
    expect(elite.defense).toBeCloseTo(18.2)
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
    // An Elite unit rises no further: the win adds only to its kills.
    expect(afterWin(elite)).toEqual({ ...elite, kills: 1 })
    // Beating a stack is a win for each unit of it.
    expect(afterWin(fresh, 2)).toMatchObject({ training: Training.Veteran, wins: 0 })
    expect(afterWin(fresh, 3)).toMatchObject({ training: Training.Veteran, wins: 1 })
    expect(afterWin(fresh, 9)).toMatchObject({ training: Training.Elite, wins: 0 })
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

  /** The same world with each of the five cities at a size of its own. */
  const sized = (state: GameState, ...sizes: number[]): GameState => ({ ...state, towns: five.map((hex, k) => town(hex, sizes[k])) })
  /** Nation 0 holds four cities with 19 citizens and nation 1 one city with 1: well over 85 in 100. */
  const super19 = (): GameState => sized(world(five.slice(0, 4), [five[4]], unit(0, 0, five[0]), unit(1, 1, five[4])), 5, 5, 5, 4, 1)

  it('comes to the nation whose cities hold 85 in 100 of the citizens in the world, though the other still stands', () => {
    expect(SUPERPOWER_SHARE).toBe(0.85)
    // Four cities in five are not enough: they hold 12 citizens of 15.
    const four = world(five.slice(0, 4), [five[4]], unit(0, 0, five[0]), unit(1, 1, five[4]))
    expect(citizensOf(four, 0)).toEqual({ own: 12, all: 15 })
    expect(winnerOf(four)).toBeNull()
    expect(wonAsSuperpower(four)).toBe(false)
    // Nor are 16 citizens of 20.
    expect(winnerOf(sized(four, 4, 4, 4, 4, 4))).toBeNull()
    // 17 of 20 are: 85 in 100 exactly.
    expect(citizensOf(sized(four, 5, 4, 4, 4, 3), 0)).toEqual({ own: 17, all: 20 })
    expect(winnerOf(sized(four, 5, 4, 4, 4, 3))).toBe(0)
    // And 19 of 20.
    expect(citizensOf(super19(), 0)).toEqual({ own: 19, all: 20 })
    expect(citizensOf(super19(), 1)).toEqual({ own: 1, all: 20 })
    expect(winnerOf(super19())).toBe(0)
    expect(wonAsSuperpower(super19())).toBe(true)
    // It is the citizens that count, not the cities: one city of 23 against four of 1.
    const one = world([five[0]], five.slice(1), unit(0, 0, five[0]), unit(1, 1, five[4]))
    expect(winnerOf(sized(one, 23, 1, 1, 1, 1))).toBe(0)
    expect(winnerOf(sized(one, 22, 1, 1, 1, 1))).toBeNull()
    expect(winnerOf(sized(one, 1, 19, 19, 19, 19))).toBe(1)
  })

  it('counts the citizens of free cities and of cities founded since the game began', () => {
    // Two cities with 18 citizens, the enemy's one with 1, and two free cities with 2 and 1: 18 of 22. (Without the free cities it would be 18 of 19.)
    const free = sized(world(five.slice(0, 2), [five[4]], unit(0, 0, five[0]), unit(1, 1, five[4])), 10, 8, 2, 1, 1)
    expect(citizensOf(free, 0)).toEqual({ own: 18, all: 22 })
    expect(winnerOf(free)).toBeNull()
    // A sixth city, the enemy's, with 3 citizens: 19 of 23.
    const state = super19()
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

  it('scores 10 for each discovery and 1 for each citizen and armed unit, and nothing for a city', () => {
    const plain = world([five[0], five[1]], [five[4]], unit(0, 0, five[0]), unit(1, 0, five[1]), settlers(2, 0, five[0]), unit(3, 1, five[4]))
    const state: GameState = {
      ...plain,
      towns: plain.towns.map((one) => (one.hex === five[0] ? town(five[0], 7) : one)),
      science: [{ ...startScience(), known: [...startScience().known, 'rifling'] }, startScience()],
    }
    const known = startingDiscoveries().length
    // Settlers are not part of the army.
    expect(scorePartsOf(state, 0)).toEqual({ citizens: 10, units: 2, discoveries: known + 1, wonders: 0 })
    expect(scoreOf(state, 0)).toBe(10 + 2 + 10 * (known + 1))
    expect(scoreOf(state, 1)).toBe(3 + 1 + 10 * known)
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
    // One nation has a city and the other only its Settlers: the world's citizens are not all there to be counted.
    const early = { ...world([five[0]], [], unit(0, 0, five[0]), unit(1, 1, five[4])), towns: [town(five[0])] }
    expect(winnerOf(early)).toBeNull()
    // The same city would be the whole world's if the other nation were gone.
    expect(winnerOf({ ...early, units: early.units.filter((one) => one.owner === 0) })).toBe(0)
    // Once the other has founded, the share counts: 19 citizens of 20 win.
    expect(winnerOf(super19())).toBe(0)
    // A nation that is out of the game does not hold the count up.
    expect(winnerOf(world([five[0]], [], unit(0, 0, five[0])))).toBe(0)
  })

  it('still calls a Dominant Superpower or a last nation left what it is when turn 600 ends', () => {
    const super4 = { ...super19(), turn: END_TURN }
    expect(winnerOf(super4)).toBe(0)
    expect(wonAsSuperpower(super4)).toBe(true)
    expect(wonOnScore(super4)).toBe(false)
    const alone = { ...world([five[0]], [], unit(0, 0, five[0])), turn: END_TURN }
    expect(winnerOf(alone)).toBe(0)
    expect(wonOnScore(alone)).toBe(false)
  })
})

describe('what a city asks for', () => {
  const ground = country()
  /** The same game with the first nation knowing these discoveries and no others. */
  const knowing = (state: GameState, ...keys: string[]): GameState => ({
    ...state,
    science: [{ ...scienceOf(state, 0), known: keys }, startScience()],
  })
  const calm = [Building.Temple, Building.Theater, Building.Stadium]

  it('is a Waterworks at ten citizens, once its nation knows how to build one', () => {
    const ten = built(town(HOME, WATERWORKS_LIMIT), ...calm)
    // Not before Engineering: a city asks only for what can be built.
    expect(asksOf(ground, knowing(realm(ten)), ten)).toEqual([])
    expect(asksOf(ground, knowing(realm(ten), 'engineering'), ten)).toEqual([{ building: Building.Waterworks, why: 'grow' }])
    const nine = built(town(HOME, WATERWORKS_LIMIT - 1), ...calm)
    expect(asksOf(ground, knowing(realm(nine), 'engineering'), nine)).toEqual([])
    const watered = built(ten, Building.Waterworks)
    expect(asksOf(ground, knowing(realm(watered), 'engineering'), watered)).toEqual([])
  })

  it('is the cheapest calming building it lacks and can build, when citizens are unhappy or kept off the land', () => {
    const all = (home: Town): GameState => knowing(realm(home), 'rites', 'philosophy', 'engineering')
    // Three citizens are content: nothing to ask.
    expect(asksOf(ground, all(town(HOME, 3)), town(HOME, 3))).toEqual([])
    // Six on auto: two are kept off the land as entertainers.
    const six = town(HOME, 6)
    expect(asksOf(ground, all(six), six)).toEqual([{ building: Building.Temple, why: 'unrest' }])
    // In disorder, with its citizens placed by hand.
    const five = manual(ground, town(HOME, 5), 5)
    expect(inDisorder(ground, all(five), five)).toBe(true)
    expect(asksOf(ground, all(five), five)).toEqual([{ building: Building.Temple, why: 'unrest' }])
    // With a Temple it is still short: the Theater is next, if the nation knows of it.
    const nine = manual(ground, built(town(HOME, 9), Building.Temple), 9)
    expect(asksOf(ground, all(nine), nine)).toEqual([{ building: Building.Theater, why: 'unrest' }])
    expect(asksOf(ground, knowing(realm(nine), 'rites'), nine)).toEqual([])
    // With all three there is no more to ask for, however it feels.
    const twelve = manual(ground, built(town(HOME, 14), ...calm, Building.Waterworks), 14)
    expect(outputOf(ground, all(twelve), twelve).mood.unhappy).toBeGreaterThan(0)
    expect(asksOf(ground, all(twelve), twelve)).toEqual([])
  })

  it('is a Courthouse when corruption takes 2 or more of its Production and Trade', () => {
    expect(COURTHOUSE_ASK).toBe(2)
    const rich = country((map) => {
      map.terrain.fill(Terrain.Forest)
      map.rivers.fill(1)
    })
    const four = manual(rich, built(town(HOME, 4), Building.Temple), 4)
    const republic = (cities: number, home = four): GameState => knowing(holding(ruledBy(realm(home), Government.Republic), cities), 'laws')
    // Eight cities: no corruption, and nothing asked.
    expect(asksOf(rich, republic(8), four)).toEqual([])
    const lost = outputOf(rich, republic(16), four).corruption
    expect(lost.production + lost.trade).toBeGreaterThanOrEqual(2)
    expect(asksOf(rich, republic(16), four)).toEqual([{ building: Building.Courthouse, why: 'corruption' }])
    // Not before Laws, and not with one built.
    expect(asksOf(rich, knowing(republic(16)), four)).toEqual([])
    const court = built(four, Building.Courthouse)
    expect(asksOf(rich, republic(16, court), court)).toEqual([])
  })

  it("is told once as the player's turn begins, and remembered on the city until it is built", () => {
    const six = town(HOME, 6)
    const state = knowing(realm(six), 'rites')
    const turn = startSide(ground, state, 0)
    const asks = turn.events.filter((event) => event.kind === 'asks')
    expect(asks).toEqual([{ kind: 'asks', hex: HOME, building: Building.Temple, why: 'unrest' }])
    expect(townAt(turn.game, HOME)!.asked).toEqual([Building.Temple])
    // The next turn it still wants one, and says nothing more.
    const next = startSide(ground, turn.game, 0)
    expect(next.events.filter((event) => event.kind === 'asks')).toEqual([])
    expect(townAt(next.game, HOME)!.asked).toEqual([Building.Temple])
    // Once it stands, it is forgotten; a rival's city asks nobody.
    const temple = withTown(next.game, built(townAt(next.game, HOME)!, Building.Temple))
    expect(townAt(startSide(ground, temple, 0).game, HOME)!.asked).toEqual([])
    const theirs = { ...state, player: 1 }
    expect(startSide(ground, theirs, 0).events.filter((event) => event.kind === 'asks')).toEqual([])
    expect(townAt(startSide(ground, theirs, 0).game, HOME)!.asked).toBeUndefined()
  })
})

describe('the arms of the Castles age and of gunpowder', () => {
  /** Everything a discovery rests on, itself with it. */
  const restsOn = (key: string, seen = new Set<string>()): Set<string> => {
    if (seen.has(key)) return seen
    seen.add(key)
    for (const need of discoveryDef(key).needs) restsOn(need, seen)
    return seen
  }

  it('wait for the feudal levy: the lance and the crossbow are ten discoveries off, and no longer five', () => {
    expect(discoveryDef('stirrup').needs).toEqual(['riding', 'feudal-levy'])
    expect(discoveryDef('crossbow').needs).toEqual(['bowmaking', 'feudal-levy'])
    expect(restsOn('stirrup').size).toBe(10)
    expect(restsOn('crossbow').size).toBe(10)
    // Every weapon of an age rests on more than every weapon of the age before it.
    expect(restsOn('iron-working').size).toBeLessThan(restsOn('stirrup').size)
    expect(restsOn('drill').size).toBeLessThan(restsOn('crossbow').size)
  })

  it('bring the musket three discoveries after the lance, by the feudal levy and scholarship', () => {
    expect(discoveryDef('gunpowder').needs).toEqual(['feudal-levy', 'scholarship'])
    expect(restsOn('gunpowder').size).toBe(13)
    expect(restsOn('gunpowder').has('stirrup')).toBe(false)
  })

  it('leave the first age weak in attack: a club holds a city against it, and a spear holds it better', () => {
    for (const key of ['club', 'spear', 'bow', 'chariot', 'horse-and-javelin']) expect(weaponByKey(key).attack).toBeLessThanOrEqual(2)
    expect(weaponByKey('club')).toMatchObject({ attack: 1, defense: 2 })
    expect(weaponByKey('bow')).toMatchObject({ attack: 2, defense: 2 })
    expect(weaponByKey('chariot')).toMatchObject({ attack: 2, defense: 2 })
    expect(weaponByKey('horse-and-javelin')).toMatchObject({ attack: 1, defense: 2 })
    expect(weaponByKey('sword')).toMatchObject({ attack: 4, defense: 3 })
    expect(weaponByKey('catapult')).toMatchObject({ attack: 5, defense: 2 })
  })
})
