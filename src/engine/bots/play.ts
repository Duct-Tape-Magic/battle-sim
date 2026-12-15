/**
 * One turn of a nation its three bots play (see table.ts).
 *
 * 1. The government bot makes its war and peace, changes the government,
 *    sets the rates and chooses what to find out.
 * 2. The cities are shared out. The government bot's one number is the
 *    share of the nation's Production that goes to military units. Each
 *    turn that share of what all the cities make is added to what the
 *    military is owed, and what the cities at work on military units make
 *    is taken off it. A city with something stored goes on with the kind of
 *    order it has. The others are open: while the military is owed
 *    anything it has the first pick of them, the cities short of Defenders
 *    first and then those that make the most; the city bot orders the
 *    rest. A city that one bot wants nothing of goes to the other. New
 *    units and buildings must be paid for: the military has the first call
 *    on that money too.
 * 3. The money put by goes to the units the military bot needs; the city
 *    bot may spend what is above the military's own (`warChest`).
 * 4. The city bot's Settlers and Caravans do their work, and the military
 *    bot moves and fights with every armed unit.
 */

import { BUY_BUILDING, UNIT_SUPPORT } from '../../data/economy.ts'
import { buildingDef } from '../../data/buildings.ts'
import { weaponDef } from '../../data/weapons.ts'
import { seaPorts } from '../ai/navy.ts'
import { settleMeetings } from '../ai/diplomacyAi.ts'
import type { SideTurn, TurnStep } from '../ai/skirmishAi.ts'
import { orderBar, sameOrder, setBuild } from '../city/build.ts'
import { budgetOf, outputOf, townsOf } from '../city/city.ts'
import type { Output } from '../city/city.ts'
import { townAt, winnerOf } from '../game/game.ts'
import type { BuildOrder, GameState, Ground, Town } from '../game/game.ts'
import { keepSettlers, rehomeUnpaid } from '../ai/support.ts'
import { fortifyRested } from '../units/fortify.ts'
import { hangarOf, isSettlers } from '../units/unit.ts'
import { gridDistance } from '../hex/grid.ts'
import { atFirstCities, bestSite, civicBuys, civicOrder, claimsOf, feedsSettlers, firstCityPlan, isCivic, landPlan, landToImprove, landWaiting, runCaravans, runSettlers, spareBuilding } from './cities.ts'
import { runBotDiplomacy } from './diplomacy.ts'
import { carrierFirst, isCarrierOrder } from './fleet.ts'
import { runInvasion } from './invasion.ts'
import { cutOffBySea, flatOutNet, forLand, runRates, runRule, runScience } from './government.ts'
import { countOrder, foesSeen, holdsCities, isMilitaryOrder, militaryDrill, militaryOrder, militarySpends, moveArmy, shortOfGuards, staffOf } from './military.ts'
import type { Staff } from './military.ts'
import { ageOf, shareNow, tableNow } from './share.ts'
import { byAge, owedOf, withOwed } from './table.ts'
import type { BotTable } from './table.ts'
import { Soldier } from '../../data/soldiers.ts'

/** What the military may be owed, or have had beyond its share, at most: so many turns of all the nation makes, and this much besides. */
const OWED_TURNS = 10
const OWED_BESIDES = 60

/** Give a city its order, or take away one it can no longer have. */
function order(game: GameState, nation: number, town: Town, wanted: BuildOrder | null): GameState {
  if (wanted === null) {
    return town.build === null ? game : { ...game, towns: game.towns.map((one) => (one.hex === town.hex ? { ...one, build: null } : one)) }
  }
  return sameOrder(wanted, town.build) ? game : (setBuild(game, nation, town.hex, wanted) ?? game)
}

/** Share the cities out between the military bot and the city bot, and give each its order. */
export function runOrders(ground: Ground, start: GameState, nation: number, table: BotTable, staff: Staff): GameState {
  let game = start
  const towns = townsOf(game, nation)
  if (towns.length === 0) return game
  const outputs = new Map<number, Output>(towns.map((town) => [town.hex, outputOf(ground, game, town)]))
  const made = (town: Town): number => outputs.get(town.hex)?.production ?? 0
  let total = 0
  for (const town of towns) total += made(town)

  // What new buildings can be kept out of: the money left over with tax as high as it goes. A unit is paid for by the city
  // that builds it, in Production: a city keeps one more only if it would still make something once it pays for it.
  let money = flatOutNet(ground, game, nation)
  const canKeepUnit = (town: Town): boolean => made(town) > UNIT_SUPPORT

  let settlers =
    game.units.filter((unit) => unit.owner === nation && isSettlers(unit)).length +
    towns.filter((town) => town.build?.kind === 'unit' && town.build.soldier === Soldier.Settlers && town.shields > 0).length
  // At its first cities (`firstCities`): every city makes Settlers before anything else, each unit for a place of its own, and the military has no city.
  // (Only while it knows of a place for one more city: a nation with nowhere left to settle goes on as any other.)
  const opening = atFirstCities(game, nation, table) && towns.some((town) => bestSite(ground, game, nation, town.hex, table) >= 0)
  const mostSettlers = opening ? towns.length : 1 + Math.floor(towns.length / Math.max(1, byAge(table.cities, 'settlersEvery', ageOf(game, nation))))
  const improve = landToImprove(ground, game, nation)
  // A table that keeps Settlers on the land (`landPer`): it may have as many more as its plan asks, beyond those for new cities.
  const land = landPlan(ground, game, nation, table)
  // Those on their way to the land count: the Settlers at no work, and those in work in its cities, beyond what its cities-to-be take.
  let tillers = Math.max(0, settlers - land.atWork - mostSettlers)
  // The places its Settlers and the cities building Settlers have taken: a city orders more only for a place still free.
  const claimed = claimsOf(ground, game, nation, opening && (table.cities.claims ?? 0) < 0.5 ? { ...table, cities: { ...table.cities, claims: 1 } } : table)
  // Its wonders are built in the city that makes the most.
  const wonderCity = [...towns].sort((a, b) => made(b) - made(a) || a.hex - b.hex)[0].hex

  const waiting = (table.cities.civicPlan ?? 0) > 0 ? ((found) => found.hexes.length / (1 + Math.max(0, settlers - found.atWork)))(landWaiting(ground, game, nation)) : 0
  // For a table that looks ahead: what its money finishes of its cities' orders, shared among them (2 money for a point of Production).
  const bought = (table.cities.civicPlan ?? 0) > 0 ? Math.max(0, budgetOf(ground, game, nation).net) / BUY_BUILDING / towns.length : 0
  const military = (town: Town): BuildOrder | null => militaryOrder(ground, game, nation, town, table, staff, canKeepUnit(town))
  const civic = (town: Town): BuildOrder | null =>
    civicOrder(ground, game, nation, town, table, {
      output: outputs.get(town.hex) as Output,
      spare: money,
      settlers: settlers < mostSettlers + land.atWork + land.more,
      land: land.more > tillers,
      improve,
      wonders: town.hex === wonderCity,
      cities: towns.length,
      share: shareNow(game, nation, table),
      claimed,
      bought,
      waiting,
    })
  const give = (town: Town, wanted: BuildOrder): void => {
    game = order(game, nation, town, wanted)
    if (isMilitaryOrder(wanted)) {
      countOrder(staff, wanted, town.hex)
      // A Defender in work counts as there already: the city does not order a second for the same place.
      if (wanted.kind === 'unit' && holdsCities(wanted.soldier) && wanted.weapon !== null && forLand(weaponDef(wanted.weapon))) staff.defenders.set(town.hex, (staff.defenders.get(town.hex) ?? 0) + 1)
    } else {
      if (wanted.kind === 'building') money -= buildingDef(wanted.building).upkeep
      if (wanted.kind === 'unit' && wanted.soldier === Soldier.Settlers) {
        settlers++
        if (settlers - land.atWork > mostSettlers) tillers++
        if (opening || (table.cities.claims ?? 0) >= 0.5) {
          const site = bestSite(ground, game, nation, town.hex, table, claimed)
          if (site >= 0) claimed.push(site)
        }
      }
    }
  }

  // Could the city feed the Settlers it is building as far as the place they would go to? (Asked only of a table that cares.)
  const fedFrom = (town: Town): boolean => {
    if ((table.cities.feedSettlers ?? 0) < 0.5) return true
    const site = bestSite(ground, game, nation, town.hex, table, claimed)
    return feedsSettlers(ground, game, town, site >= 0 ? gridDistance(ground.map, town.hex, site) : -1, table.cities)
  }
  // (At its first cities the military is owed nothing more.)
  let owed = owedOf(game, nation) + (opening ? 0 : (shareNow(game, nation, table) / 100) * total)
  const open: Town[] = []
  const always = Math.round(table.cities.alwaysBuild ?? 0)
  // The first carrier (`carrierFirst`): started at once in the port that makes most, whatever that city was making, and kept in work.
  const carrierNow = carrierFirst(ground, game, nation, table, towns, made)
  // (Its first only: a city that has launched a carrier goes on to what the military asks next, not to a second one.)
  const keepsCarrier = (table.military.carrierFirst ?? 0) >= 0.5 && !game.units.some((unit) => unit.owner === nation && hangarOf(unit) > 0)
  // A city with something stored goes on with the kind of order it has, while that can still be built.
  for (const town of towns) {
    if (carrierNow && town.hex === carrierNow.hex) {
      give(town, carrierNow.order)
      owed -= made(town)
      continue
    }
    if (keepsCarrier && isCarrierOrder(town.build) && orderBar(game, nation, town.hex, town.build as BuildOrder) === '') {
      countOrder(staff, town.build as BuildOrder, town.hex)
      owed -= made(town)
      continue
    }
    const going = town.build !== null && town.shields > 0 && orderBar(game, nation, town.hex, town.build) === ''
    // (A table whose spare buildings hold no city, `alwaysBuild` 5 and 6: a city at a building is asked afresh every turn.)
    if (!going || (always >= 5 && town.build?.kind === 'building')) {
      open.push(town)
      continue
    }
    if (isMilitaryOrder(town.build)) {
      // The military bot may change what the city makes for it: a Defender where one is wanted now, or the newest unit.
      const wanted = military(town)
      if (!wanted) {
        open.push(town)
        continue
      }
      give(town, wanted)
      owed -= made(town)
    } else if (town.build?.kind === 'unit' && town.build.soldier === Soldier.Settlers && (settlers > mostSettlers + land.atWork + land.more || !fedFrom(town))) {
      // More Settlers in hand than its table allows, or Settlers this city could no longer feed on their way.
      open.push(town)
    } else if (town.build?.kind === 'building') {
      money -= buildingDef(town.build.building).upkeep
    }
  }
  // The open cities: the military has the first pick, the cities short of Defenders first and then those that make most.
  open.sort((a, b) => Number(shortOfGuards(staff, b.hex)) - Number(shortOfGuards(staff, a.hex)) || made(b) - made(a) || a.hex - b.hex)
  for (const town of open) {
    if (opening) {
      const plan = firstCityPlan(ground, game, nation, town, table, { output: outputs.get(town.hex) as Output, settlers: settlers < mostSettlers + land.atWork + land.more, claimed })
      if (plan === 'settlers') {
        give(town, { kind: 'unit', soldier: Soldier.Settlers, weapon: null })
        continue
      }
      if (plan === 'save') {
        game = order(game, nation, town, null)
        continue
      }
    }
    const first = owed > 0 && !opening ? military(town) : null
    if (first) {
      give(town, first)
      owed -= made(town)
      continue
    }
    const second = civic(town)
    if (second) {
      give(town, second)
      continue
    }
    // A table that always builds, and builds before the military has more than its share: an improvement all the same.
    const spare = (): BuildOrder | null => (always > 0 ? spareBuilding(ground, game, nation, town, table, always % 2 === 0 ? Infinity : money) : null)
    const before = always === 3 || always === 4
    const early = before ? spare() : null
    if (early) {
      give(town, early)
      continue
    }
    // The city bot wants nothing here: the military may have it, beyond its share.
    const third = owed > 0 || (table.military.fillIn ?? 1) < 0.5 ? null : military(town)
    if (third) {
      give(town, third)
      owed -= made(town)
      continue
    }
    const last = before ? null : spare()
    if (last) give(town, last)
    else game = order(game, nation, town, null)
  }
  const most = OWED_BESIDES + OWED_TURNS * total
  return withOwed(game, nation, Math.max(-most, Math.min(most, owed)))
}

/** Play one whole turn of a nation its three bots play. */
export function playBots(land: Ground, start: GameState, nation: number, own: BotTable): SideTurn {
  let ground = land
  const steps: TurnStep[] = []
  // The government bot. Whoever has come up to its borders since it last moved, it meets now.
  const met = settleMeetings(ground, start)
  // A table that catches up plays by other numbers while the nations it has met are ahead of it in discoveries.
  const table = tableNow(met, nation, own)
  let game = runInvasion(ground, met, nation, table)
  game = runBotDiplomacy(ground, game, nation, table)
  game = runRule(game, nation, table)
  game = runRates(ground, game, nation, table)
  const bySea = seaPorts(ground, game, nation).length > 0
  game = runScience(game, nation, table, bySea, bySea && cutOffBySea(ground, game, nation, table))

  // The cities, shared out between the military bot and the city bot; and the money.
  const staff = staffOf(ground, game, nation, table)
  game = runOrders(ground, game, nation, table, staff)
  game = militarySpends(game, nation, table, staffOf(ground, game, nation, table))
  game = civicBuys(game, nation, table)
  game = militaryDrill(game, nation, table)

  // The city bot's Settlers and Caravans.
  const settled = runSettlers(ground, game, nation, table, foesSeen(ground, game, nation))
  game = settled.game
  ground = settled.ground
  const traded = runCaravans(ground, game, nation)
  game = traded.game
  ground = traded.ground

  // The military bot's army.
  if (winnerOf(game) === null) {
    const marched = moveArmy(ground, game, nation, table, steps)
    game = marched.game
    ground = marched.ground
  }
  // A unit whose home cannot pay for it is given a home that can.
  game = rehomeUnpaid(ground, game, nation)
  // And a city still short that would lose its Settlers for it lets a soldier go instead (a table that feeds its Settlers).
  if ((table.cities.feedSettlers ?? 0) >= 0.5) game = keepSettlers(ground, game, nation)
  // Last of all, every unit that has stood still this turn fortifies.
  game = fortifyRested(game, nation)
  return { game, ground, steps }
}

/** Is a city of the nation's at work on something of the city bot's? For the tests. */
export function civicAt(game: GameState, hex: number): boolean {
  return isCivic(townAt(game, hex)?.build ?? null)
}
