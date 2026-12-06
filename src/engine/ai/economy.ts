/**
 * How the computer spends its money and uses its Settlers.
 *
 * It plays by the player's rules, through the same actions:
 * - It never spends itself into a turn it cannot pay for: before anything
 *   that costs upkeep it checks that its tax would still cover its units.
 * - A city that is not calm gets a Courthouse, then a Theater, then a
 *   Stadium, as it can afford them.
 * - Its capital gets a Barracks, so that the units it buys there are Regulars,
 *   and after it the buildings its personality likes, one at a time.
 * - Its first Settlers found its capital where they stand, on the first
 *   turn. After that it keeps one unit of Settlers at work. They found a
 *   city if a good site is near; otherwise they improve the land of its
 *   cities.
 * - Its cabinet: every inventor with nothing to do is put on an invention,
 *   one in their own field if there is one. It hires one candidate a turn,
 *   of the kind it has fewest of (its personality's favorite kind first),
 *   while its salaries stay within a quarter of its tax, or four tenths for
 *   a Technologist. It dismisses nobody.
 * - A unit standing in one of its cities is given the newest weapon of its
 *   line that the city has, when there is money for it. The old weapon goes
 *   into the depot.
 * - It sells from its depots every weapon older than the newest it makes of
 *   that line, and keeps the rest to issue.
 * - It hires the mercenaries who offer themselves, when it can pay for them.
 * - With money to spare it buys one building a turn that makes a city pay,
 *   grow, arm or hold better: a Market hall, a Granary, a Sawmill and forge,
 *   a Barracks, an Arsenal, a Fortress, in its biggest city first.
 * - It keeps no more armed units than seven, and for each of its cities two
 *   and the ones its personality keeps in each, so that its armies do not
 *   choke its own roads.
 * - What is left goes on units, bought in the turn its personality sets
 *   (Infantry, Cavalry, Infantry, Gunners for most), each with the newest
 *   weapon of its line that one of its cities has. It buys first in a city
 *   that has fewer units than its personality keeps in each, and otherwise
 *   in the city where that weapon costs least: a depot's first. A city
 *   with no recruits or no weapons sells none, so it buys where it can.
 *   Every unit gets a subordinate of the general who would add the most to
 *   it; its generals lead nobody in person, and so are never lost in a fight.
 */

import { Building } from '../../data/buildings.ts'
import { UNIT_UPKEEP } from '../../data/economy.ts'
import { GENERAL_TYPES, OFFICIAL_KINDS, OfficialKind, SEATS } from '../../data/cabinet.ts'
import { personalityDef } from '../../data/nations.ts'
import { Soldier } from '../../data/soldiers.ts'
import { weaponByKey, WEAPONS } from '../../data/weapons.ts'
import type { WeaponDef } from '../../data/weapons.ts'
import {
  cabinetOf,
  feeOf,
  generalsOf,
  hire,
  hireBar,
  newestOf,
  openInventions,
  rankOf,
  salariesOf,
  salaryOf,
  setCommander,
  setProject,
} from '../cabinet/cabinet.ts'
import type { Official } from '../cabinet/cabinet.ts'
import { autoBuild, autoSettle, foundBar, foundCity } from '../units/settlers.ts'
import { incomeOf, landOf, levelOf, moodOf, townsOf, upkeepOf } from '../city/city.ts'
import {
  armsPrice,
  buildingBar,
  buildingPrice,
  buyBuilding,
  buyUnit,
  disband,
  hireMercenaries,
  mercenaryBar,
  mercenaryPrice,
  offerTo,
  rearm,
  rearmBar,
  rearmPrice,
  sellArms,
  unitBar,
} from '../city/market.ts'
import { unitById } from '../game/game.ts'
import { siteWorth } from '../game/start.ts'
import type { GameState, Ground, Town } from '../game/game.ts'
import { gridDistance } from '../hex/grid.ts'
import { HexPathfinder } from '../hex/path.ts'
import { forEachWithin } from '../hex/regions.ts'
import { cityBar } from '../map/development.ts'
import { marchToward, SPENT, stepCost } from '../units/movement.ts'
import { isSettlers } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'

/** It buys no more than this many units in one turn. */
const MOST_BOUGHT = 3
/** It keeps no more armed units than this for each of its cities, over those its personality keeps in each, and this many besides. */
const UNITS_PER_CITY = 2
const UNITS_BESIDES = 7
/** What it builds in any city with money to spare, in order: more tax, more food, more weapons, better units, walls. */
const GROWTH: readonly number[] = [
  Building.MarketHall,
  Building.Granary,
  Building.Sawmill,
  Building.Barracks,
  Building.Arsenal,
  Building.Fortress,
]
/** It keeps this much back when it buys a building a city could do without. */
const BUILDING_RESERVE = 150
/** The buildings that calm a city, cheapest first. */
const CALMING: readonly number[] = [Building.Courthouse, Building.Theater, Building.Stadium]
/** Settlers look for a place to found a city no further off than this. */
const SITE_REACH = 8
/** A site must be at least this good: the sum of the land on it and around it. */
const SITE_WORTH = 6

/** It keeps this much back when it hires or re-arms, for the units it means to buy. */
const RESERVE = 60

/** The armed units a nation has in a city, with those it has bought there and that have not mustered yet. */
function heldBy(game: GameState, nation: number, hex: number): number {
  return (
    game.units.filter((unit) => unit.owner === nation && unit.hex === hex && unit.weapon !== null).length +
    game.orders.filter((order) => order.nation === nation && order.hex === hex && order.weapon !== null).length
  )
}

/** What the nation would have left each turn if it kept one more unit. */
function spare(game: GameState, nation: number): number {
  const due = game.orders.filter((order) => order.nation === nation).length * UNIT_UPKEEP
  return incomeOf(game, nation) - upkeepOf(game, nation) - salariesOf(game, nation) - due - UNIT_UPKEEP
}

/** How much a general adds to a unit, for choosing between them: a bonus that counts only sometimes counts half. */
function worthOf(general: Official): number {
  const type = GENERAL_TYPES[general.specialty]
  if (!type || type.leads !== 'land') return 0
  return rankOf(general) * (type.attackPercent + type.defensePercent) * (type.when === 'always' ? 2 : 1)
}

/** The general whose subordinates the nation's units get, or -1 with no general. */
export function bestGeneral(game: GameState, nation: number): number {
  let best: Official | null = null
  for (const general of generalsOf(game, nation)) {
    if (worthOf(general) > 0 && (!best || worthOf(general) > worthOf(best))) best = general
  }
  return best ? best.id : -1
}

/**
 * The nation's cabinet for this turn: inventors put to work, one candidate
 * hired if it can pay for one, and a commander for every unit with none.
 */
export function runCabinetAi(start: GameState, nation: number): GameState {
  let game = start

  // Inventors with nothing to do: an invention in their own field first, and one nobody is on before one somebody is.
  for (const inventor of cabinetOf(game, nation).officials) {
    if (inventor.kind !== OfficialKind.Inventor || inventor.project !== null) continue
    const busy = new Set(cabinetOf(game, nation).officials.map((one) => one.project))
    const open = openInventions(game, nation)
    const choice =
      open.find((one) => one.field === inventor.specialty && !busy.has(one.key)) ??
      open.find((one) => !busy.has(one.key)) ??
      open.find((one) => one.field === inventor.specialty) ??
      open[0]
    if (choice) game = setProject(game, nation, inventor.id, choice.key)
  }

  // One candidate: of the kind it has fewest of, and the ablest of those. It counts one fewer than
  // it has of the kind its personality likes best, so it hires those first and keeps one more of them.
  const personality = personalityDef(game.nations[nation]?.personality ?? -1)
  const cabinet = cabinetOf(game, nation)
  if (cabinet.officials.length < SEATS) {
    const count = (kind: number): number =>
      cabinet.officials.filter((one) => one.kind === kind).length - (kind === personality.hires ? 1 : 0)
    const fewest = Math.min(...OFFICIAL_KINDS.map((kind) => count(kind.id)))
    const wanted = cabinet.candidates
      .filter((one) => count(one.kind) === fewest)
      .filter((one) => (salariesOf(game, nation) + salaryOf(one)) * 100 <= incomeOf(game, nation) * personality.salaryShare)
      .filter((one) => (game.treasury[nation] ?? 0) >= feeOf(one) + RESERVE && hireBar(game, nation, one.id) === '')
      .sort((a, b) => b.ability - a.ability || a.id - b.id)[0]
    if (wanted && spare(game, nation) - salaryOf(wanted) >= 0) game = hire(game, nation, wanted.id) ?? game
  }

  // A commander for every unit that has none.
  const general = bestGeneral(game, nation)
  if (general >= 0) {
    for (const unit of game.units) {
      if (unit.owner === nation && unit.weapon !== null && unit.commander < 0) {
        game = setCommander(game, unit.id, general, false)
      }
    }
  }
  return game
}

/** A line of weapons, oldest first: a weapon and every weapon that follows it, whoever has invented them. */
function lineFrom(key: string): WeaponDef[] {
  const line = [weaponByKey(key)]
  for (;;) {
    const last = line[line.length - 1]
    const next = WEAPONS.find((one) => one.needs === last.key && one.kind === last.kind)
    if (!next) return line
    line.push(next)
  }
}

/** The weapon a line starts with. */
function rootOf(weapon: WeaponDef): WeaponDef {
  let root = weapon
  for (;;) {
    const before = WEAPONS.find((one) => one.key === root.needs && one.kind === root.kind)
    if (!before) return root
    root = before
  }
}

/**
 * Give the nation's units that stand in its cities the newest weapon of
 * their line the city has, while there is money for it.
 */
function rearmGarrisons(start: GameState, nation: number): GameState {
  let game = start
  for (const unit of start.units) {
    if (unit.owner !== nation || unit.weapon === null) continue
    const better = lineFrom(WEAPONS[unit.weapon].key).slice(1).reverse()
    for (const weapon of better) {
      if (rearmBar(game, unit.id, weapon.id) !== '') continue
      if ((game.treasury[nation] ?? 0) < (rearmPrice(game, unit.id, weapon.id) ?? 0) + RESERVE) continue
      game = rearm(game, unit.id, weapon.id) ?? game
      break
    }
  }
  return game
}

/** Sell from the nation's depots every weapon older than the newest it makes of that line. */
function sellOld(start: GameState, nation: number): GameState {
  let game = start
  for (const town of townsOf(start, nation)) {
    for (const lot of town.depot) {
      const root = rootOf(WEAPONS[lot.weapon])
      const line = lineFrom(root.key)
      const newest = line.indexOf(newestOf(game, nation, root.key))
      if (line.findIndex((one) => one.id === lot.weapon) >= newest) continue
      for (let sold = 0; sold < lot.count; sold++) game = sellArms(game, nation, town.hex, lot.weapon, lot.quirk) ?? game
    }
  }
  return game
}

/** Is there land of the nation's cities that Settlers could still improve? */
function landToImprove(ground: Ground, game: GameState, nation: number): boolean {
  return (game.cities[nation] ?? []).some((hex) => landOf(ground, hex).some((land) => autoBuild(ground, land) !== null))
}

/**
 * The best place within reach of a hex to found a city, or -1: land a city
 * can stand on, far enough from every other city, with nobody else's unit
 * on it, that can be walked to. A better site is worth a longer walk.
 */
export function siteNear(ground: Ground, game: GameState, nation: number, from: number): number {
  const closed = new Set(game.units.filter((unit) => unit.owner !== nation).map((unit) => unit.hex))
  const cost = new HexPathfinder(ground.map, ground.neighbors).spread(
    from,
    (a, b, direction) => stepCost(ground, 'foot', a, b, direction),
    SITE_REACH * 2,
  )
  let best = -1
  let bestScore = -Infinity
  forEachWithin(ground.neighbors, from, SITE_REACH, (hex) => {
    if (cost[hex] === Infinity || closed.has(hex) || cityBar(ground.map, ground.development, hex) !== '') return
    const worth = siteWorth(ground, hex)
    if (worth < SITE_WORTH) return
    const score = worth - cost[hex] / 4
    if (score > bestScore) {
      bestScore = score
      best = hex
    }
  })
  return best
}

/** Spend the nation's money for this turn. */
export function runEconomy(ground: Ground, start: GameState, nation: number): GameState {
  let game = start
  const afford = (price: number): boolean => (game.treasury[nation] ?? 0) >= price
  const home = game.home[nation]

  // Calm the cities that are not calm.
  for (const town of townsOf(game, nation)) {
    if (moodOf(game, town) === 'calm') continue
    const building = CALMING.find((one) => buildingBar(game, nation, town.hex, one) === '')
    if (building !== undefined) game = buyBuilding(game, nation, town.hex, building) ?? game
  }

  // Regulars from the capital, once there is money to spare for them.
  const capital = townsOf(game, nation).find((town) => town.hex === home)
  if (
    capital &&
    levelOf(capital, Building.Barracks) === 0 &&
    spare(game, nation) >= 0 &&
    afford(buildingPrice(game, nation, Building.Barracks) + 70)
  ) {
    game = buyBuilding(game, nation, home, Building.Barracks) ?? game
  }

  // One unit of Settlers at a time, from the biggest city that can spare a citizen.
  const hasSettlers =
    game.units.some((unit) => unit.owner === nation && isSettlers(unit)) ||
    game.orders.some((order) => order.nation === nation && order.weapon === null)
  if (!hasSettlers && spare(game, nation) >= 0) {
    const source = townsOf(game, nation)
      .filter((town) => town.citizens >= 3 && unitBar(game, nation, town.hex, Soldier.Settlers, null) === '')
      .sort((a, b) => b.citizens - a.citizens || a.hex - b.hex)[0]
    if (source && (landToImprove(ground, game, nation) || siteNear(ground, game, nation, source.hex) >= 0)) {
      game = buyUnit(game, nation, source.hex, Soldier.Settlers, null) ?? game
    }
  }

  // What its personality builds in the capital after the Barracks, one at a time, once there is money to spare.
  const personality = personalityDef(game.nations[nation]?.personality ?? -1)
  const seat = townsOf(game, nation).find((town) => town.hex === home)
  if (seat && levelOf(seat, Building.Barracks) > 0 && spare(game, nation) >= 0) {
    const wanted = personality.builds.find((building) => levelOf(seat, building) === 0)
    if (wanted !== undefined && afford(buildingPrice(game, nation, wanted) + 150)) {
      game = buyBuilding(game, nation, home, wanted) ?? game
    }
  }

  // With money to spare, one building a turn that makes a city pay, grow or arm more: the biggest city first.
  if (spare(game, nation) >= 0) {
    const grown = townsOf(game, nation)
      .sort((a, b) => b.citizens - a.citizens || a.hex - b.hex)
      .flatMap((town) => GROWTH.filter((building) => buildingBar(game, nation, town.hex, building) === '').map((building) => ({ town, building })))
      .find((one) => afford(buildingPrice(game, nation, one.building) + BUILDING_RESERVE))
    if (grown) game = buyBuilding(game, nation, grown.town.hex, grown.building) ?? game
  }

  // The cabinet, new weapons for the units at home, and old ones sold.
  game = runCabinetAi(game, nation)
  game = rearmGarrisons(game, nation)
  game = sellOld(game, nation)

  // Mercenaries, when it can pay for them and keep them.
  const offer = offerTo(game, nation)
  if (offer && spare(game, nation) >= 0 && mercenaryBar(game, nation) === '' && afford(mercenaryPrice(offer) + RESERVE)) {
    game = hireMercenaries(game, nation) ?? game
  }

  // Units, while they can be paid for and kept, and it has not as many as it keeps.
  const general = bestGeneral(game, nation)
  const most = UNITS_BESIDES + (UNITS_PER_CITY + personality.garrison) * (game.cities[nation]?.length ?? 0)
  for (let bought = 0; bought < MOST_BOUGHT && spare(game, nation) >= 0; bought++) {
    const count =
      game.units.filter((unit) => unit.owner === nation && !isSettlers(unit)).length +
      game.orders.filter((order) => order.nation === nation && order.weapon !== null).length
    if (count >= most) break
    const [soldier, weaponKey] = personality.shopping[count % personality.shopping.length]
    // The newest weapon of the line that a city of its own can arm a unit with: first in a city that
    // has fewer units than its personality keeps in each, then where the weapon costs least;
    // between equals the capital, for its Barracks, then the biggest city.
    const here = game
    const short = (town: Town): number => (town.hex !== home && heldBy(here, nation, town.hex) < personality.garrison ? 1 : 0)
    let next: GameState | null = null
    for (const weapon of lineFrom(weaponKey).reverse()) {
      const where = townsOf(game, nation)
        .filter((town) => unitBar(game, nation, town.hex, soldier, weapon.id) === '')
        .sort(
          (a, b) =>
            short(b) - short(a) ||
            (armsPrice(game, a, weapon.id) ?? 0) - (armsPrice(game, b, weapon.id) ?? 0) ||
            Number(b.hex === home) - Number(a.hex === home) ||
            b.citizens - a.citizens ||
            a.hex - b.hex,
        )[0]
      if (!where) continue
      next = buyUnit(game, nation, where.hex, soldier, weapon.id, general)
      break
    }
    if (!next) break
    game = next
  }
  return game
}

/**
 * A turn for the nation's Settlers that are at no work. They found a city
 * on a good site if one is near; otherwise they improve the land of the
 * nation's cities; and with nothing left to do they are disbanded, to save
 * their upkeep. Founding a city changes the land: the new ground comes back.
 */
export function runSettlers(start: Ground, before: GameState, nation: number): { game: GameState; ground: Ground } {
  let ground = start
  let game = before
  const ids = game.units.filter((unit) => unit.owner === nation && isSettlers(unit)).map((unit) => unit.id)
  for (const id of ids) {
    let unit: Unit | null = unitById(game, id)
    if (!unit || unit.job || unit.movesLeft < SPENT) continue
    // A nation with no city yet founds its capital where its Settlers stand, or on the nearest land that will take one.
    if ((game.cities[nation] ?? []).length === 0) {
      if (foundBar(ground, unit) !== '') {
        const near = nearestSite(ground, game, unit)
        const move = near >= 0 ? marchToward(ground, game, unit, near) : null
        if (move) game = move.game
        unit = unitById(game, id)
      }
      const founded = unit && foundBar(ground, unit) === '' ? foundCity(ground, game, id) : null
      if (founded) {
        game = founded.game
        ground = founded.ground
      }
      continue
    }
    const site = siteNear(ground, game, nation, unit.hex)
    if (site >= 0) {
      if (unit.hex !== site) {
        const move = marchToward(ground, game, unit, site)
        if (move) game = move.game
        unit = unitById(game, id)
      }
      if (unit && unit.hex === site && foundBar(ground, unit) === '') {
        const founded = foundCity(ground, game, id)
        if (founded) {
          game = founded.game
          ground = founded.ground
        }
      }
      continue
    }
    const worked = autoSettle(ground, game, id, game.cities[nation] ?? [])
    if (worked !== game) {
      game = worked
      continue
    }
    // Nowhere to found a city and nothing to improve.
    if (!landToImprove(ground, game, nation) || nearestCity(ground, game, nation, unit.hex) > SITE_REACH * 2) {
      game = disband(game, nation, id)
    }
  }
  return { game, ground }
}

/** The nearest hex a unit can walk to on which a city can be founded, or -1. */
function nearestSite(ground: Ground, game: GameState, unit: Unit): number {
  const closed = new Set(game.units.filter((other) => other.owner !== unit.owner).map((other) => other.hex))
  const cost = new HexPathfinder(ground.map, ground.neighbors).spread(unit.hex, (a, b, direction) =>
    stepCost(ground, 'foot', a, b, direction),
  )
  let best = -1
  for (let hex = 0; hex < cost.length; hex++) {
    if (cost[hex] === Infinity || closed.has(hex) || cityBar(ground.map, ground.development, hex) !== '') continue
    if (best < 0 || cost[hex] < cost[best]) best = hex
  }
  return best
}

/** How far a hex is from the nearest city its nation holds. */
function nearestCity(ground: Ground, game: GameState, nation: number, hex: number): number {
  let nearest = Infinity
  for (const city of game.cities[nation] ?? []) nearest = Math.min(nearest, gridDistance(ground.map, hex, city))
  return nearest
}
