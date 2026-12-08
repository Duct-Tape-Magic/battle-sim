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

import { UNIT_UPKEEP } from '../../data/economy.ts'
import { buildingDef } from '../../data/buildings.ts'
import { weaponDef } from '../../data/weapons.ts'
import { seaPorts } from '../ai/navy.ts'
import { settleMeetings } from '../ai/diplomacyAi.ts'
import type { SideTurn, TurnStep } from '../ai/skirmishAi.ts'
import { orderBar, sameOrder, setBuild } from '../city/build.ts'
import { freeUnitsOf, militaryOf, outputOf, townsOf } from '../city/city.ts'
import type { Output } from '../city/city.ts'
import { townAt, winnerOf } from '../game/game.ts'
import type { BuildOrder, GameState, Ground, Town } from '../game/game.ts'
import { fortifyRested } from '../units/fortify.ts'
import { isSettlers } from '../units/unit.ts'
import { civicBuys, civicOrder, isCivic, landToImprove, runCaravans, runSettlers } from './cities.ts'
import { runBotDiplomacy } from './diplomacy.ts'
import { flatOutNet, forLand, runRates, runRule, runScience } from './government.ts'
import { countOrder, foesSeen, isMilitaryOrder, militaryDrill, militaryOrder, militarySpends, militaryThrift, moveArmy, shortOfGuards, staffOf } from './military.ts'
import type { Staff } from './military.ts'
import { owedOf, withOwed } from './table.ts'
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

  // What new units and buildings can be kept out of: the units the government keeps for nothing, and the money left
  // over with tax as high as it goes. The military is asked first.
  let free = Math.max(0, freeUnitsOf(game, nation) - militaryOf(game, nation))
  let money = flatOutNet(ground, game, nation)
  const keepUnit = (): boolean => {
    if (free > 0) free--
    else if (money >= UNIT_UPKEEP) money -= UNIT_UPKEEP
    else return false
    return true
  }
  const canKeepUnit = (): boolean => free > 0 || money >= UNIT_UPKEEP

  let settlers =
    game.units.filter((unit) => unit.owner === nation && isSettlers(unit)).length +
    towns.filter((town) => town.build?.kind === 'unit' && town.build.soldier === Soldier.Settlers && town.shields > 0).length
  const mostSettlers = 1 + Math.floor(towns.length / Math.max(1, table.cities.settlersEvery))
  const improve = landToImprove(ground, game, nation)
  // Its wonders are built in the city that makes the most.
  const wonderCity = [...towns].sort((a, b) => made(b) - made(a) || a.hex - b.hex)[0].hex

  const military = (town: Town): BuildOrder | null => militaryOrder(ground, game, nation, town, table, staff, canKeepUnit())
  const civic = (town: Town): BuildOrder | null =>
    civicOrder(ground, game, nation, town, table, {
      output: outputs.get(town.hex) as Output,
      spare: money,
      settlers: settlers < mostSettlers,
      improve,
      wonders: town.hex === wonderCity,
      cities: towns.length,
    })
  const give = (town: Town, wanted: BuildOrder): void => {
    game = order(game, nation, town, wanted)
    if (isMilitaryOrder(wanted)) {
      keepUnit()
      countOrder(staff, wanted, town.hex)
      // A Defender in work counts as there already: the city does not order a second for the same place.
      if (wanted.kind === 'unit' && wanted.soldier === Soldier.Defender && wanted.weapon !== null && forLand(weaponDef(wanted.weapon))) staff.defenders.set(town.hex, (staff.defenders.get(town.hex) ?? 0) + 1)
    } else {
      if (wanted.kind === 'building') money -= buildingDef(wanted.building).upkeep
      if (wanted.kind === 'unit' && wanted.soldier === Soldier.Settlers) settlers++
    }
  }

  let owed = owedOf(game, nation) + (table.government.share / 100) * total
  const open: Town[] = []
  // A city with something stored goes on with the kind of order it has, while that can still be built.
  for (const town of towns) {
    const going = town.build !== null && town.shields > 0 && orderBar(game, nation, town.hex, town.build) === ''
    if (!going) {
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
    } else if (town.build?.kind === 'unit' && town.build.soldier === Soldier.Settlers && settlers > mostSettlers) {
      open.push(town)
    } else if (town.build?.kind === 'building') {
      money -= buildingDef(town.build.building).upkeep
    }
  }
  // The open cities: the military has the first pick, the cities short of Defenders first and then those that make most.
  open.sort((a, b) => Number(shortOfGuards(staff, b.hex)) - Number(shortOfGuards(staff, a.hex)) || made(b) - made(a) || a.hex - b.hex)
  for (const town of open) {
    const first = owed > 0 ? military(town) : null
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
    // The city bot wants nothing here: the military may have it, beyond its share.
    const third = owed > 0 ? null : military(town)
    if (third) {
      give(town, third)
      owed -= made(town)
    } else {
      game = order(game, nation, town, null)
    }
  }
  const most = OWED_BESIDES + OWED_TURNS * total
  return withOwed(game, nation, Math.max(-most, Math.min(most, owed)))
}

/** Play one whole turn of a nation its three bots play. */
export function playBots(land: Ground, start: GameState, nation: number, table: BotTable): SideTurn {
  let ground = land
  const steps: TurnStep[] = []
  // The government bot. Whoever has come up to its borders since it last moved, it meets now.
  let game = runBotDiplomacy(ground, settleMeetings(ground, start), nation, table)
  game = runRule(game, nation, table)
  game = runRates(ground, game, nation, table)
  // A nation that still cannot pay for the turn lets a unit go.
  const net = flatOutNet(ground, game, nation)
  if ((game.treasury[nation] ?? 0) + net < 0) {
    game = militaryThrift(game, nation, table, -net)
    game = runRates(ground, game, nation, table)
  }
  game = runScience(game, nation, table, seaPorts(ground, game, nation).length > 0)

  // The cities, shared out between the military bot and the city bot; and the money.
  const staff = staffOf(ground, game, nation, table)
  game = runOrders(ground, game, nation, table, staff)
  game = militarySpends(game, nation, table, staffOf(ground, game, nation, table))
  game = civicBuys(game, nation, table)
  game = militaryDrill(game, nation)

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
  // Last of all, every unit that has stood still this turn fortifies.
  game = fortifyRested(game, nation)
  return { game, ground, steps }
}

/** Is a city of the nation's at work on something of the city bot's? For the tests. */
export function civicAt(game: GameState, hex: number): boolean {
  return isCivic(townAt(game, hex)?.build ?? null)
}
