/**
 * The start of a nation's turn (PLAN.md, section 3.1).
 *
 * 1. Money: every city pays its tax, every unit takes its upkeep and every
 *    official their salary. A nation that cannot pay has an empty treasury
 *    and loses a unit: the newest one deserts. With no unit to lose, the
 *    official hired last resigns.
 * 2. Cities: citizens bring in Food and eat. What is left over is stored,
 *    and a full store makes a new citizen. A city short of Food empties its
 *    store and then loses a citizen. Their Materials make weapons for the
 *    city's market, and every third turn a recruit comes back.
 * 3. Settlers carry on with their work, and what they finish changes the land.
 * 4. Units bought last turn muster in their cities.
 * 5. Settlers on auto go about their business. With nothing left to improve
 *    at their city, or the city lost, they come off auto.
 * 6. The cabinet: generals gain experience, inventors work, the old retire
 *    and new candidates come forward (see cabinet.ts).
 * 7. At the turn of the year, mercenaries may offer themselves for hire in
 *    one of the nation's cities.
 */

import {
  FOUNDING_CITIZENS,
  MERCENARY_CHANCE_PERCENT,
  MERCENARY_TURNS,
  TURNS_PER_YEAR,
} from '../../data/economy.ts'
import { Soldier } from '../../data/soldiers.ts'
import {
  cabinetOf,
  generalOf,
  ledBy,
  ledInPerson,
  leave,
  newestOf,
  quirkFor,
  runCabinet,
  salariesOf,
} from '../cabinet/cabinet.ts'
import type { CabinetEvent } from '../cabinet/cabinet.ts'
import { Rng } from '../core/rng.ts'
import { ownsCity, STACK_LIMIT } from '../game/game.ts'
import type { GameState, Ground, Offer, Order, Town } from '../game/game.ts'
import { autoSettle, landLeft, workOn } from '../units/settlers.ts'
import { FRESH, isSettlers, numbersOf } from '../units/unit.ts'
import type { Build, Unit } from '../units/unit.ts'
import { canGrow, growthNeed, harvestOf, incomeOf, moodOf, townsOf, upkeepOf } from './city.ts'
import type { Mood } from './city.ts'
import { restock } from './market.ts'

/** Something that happened at the start of a turn, for the screen to tell the player. */
export type TurnEvent =
  | { readonly kind: 'deserted'; readonly unit: Unit }
  | { readonly kind: 'starved'; readonly hex: number; readonly citizens: number }
  | { readonly kind: 'grew'; readonly hex: number; readonly citizens: number }
  | { readonly kind: 'mood'; readonly hex: number; readonly mood: Mood }
  | { readonly kind: 'mustered'; readonly unit: Unit }
  | { readonly kind: 'built'; readonly unit: Unit; readonly build: Build }
  /** Settlers on auto have improved all they can at their city, and wait for orders. */
  | { readonly kind: 'idle'; readonly unit: Unit; readonly hex: number }
  /** Mercenaries have offered themselves for hire. */
  | { readonly kind: 'mercenaries'; readonly offer: Offer }
  | CabinetEvent

export interface SideStart {
  readonly game: GameState
  /** The land as it stands now: Settlers may have changed it. */
  readonly ground: Ground
  readonly events: readonly TurnEvent[]
  /** Tax that came in, and what went out: the upkeep of the units and the salaries of the cabinet. */
  readonly income: number
  readonly upkeep: number
}

/** The companies that hire themselves out: their soldiers, and the line of weapons they carry the newest of. */
const MERCENARIES: readonly (readonly [number, string])[] = [
  [Soldier.Infantry, 'musket'],
  [Soldier.Assault, 'musket'],
  [Soldier.Guards, 'musket'],
  [Soldier.Cavalry, 'sabre-and-lance'],
  [Soldier.Gunners, 'field-gun'],
]

/** A city after a turn of eating and storing. */
function fed(ground: Ground, town: Town): { town: Town; event: 'grew' | 'starved' | null } {
  const { surplus } = harvestOf(ground, town)
  const food = town.food + surplus
  if (food < 0) {
    // The store is empty and there is still not enough: a citizen is lost, though never the last.
    if (town.citizens <= FOUNDING_CITIZENS) return { town: { ...town, food: 0 }, event: null }
    return { town: { ...town, food: 0, citizens: town.citizens - 1 }, event: 'starved' }
  }
  const need = growthNeed(town)
  if (food < need) return { town: { ...town, food }, event: null }
  // A full store with no room to grow stays full.
  if (!canGrow(town)) return { town: { ...town, food: need }, event: null }
  return { town: { ...town, food: 0, citizens: town.citizens + 1 }, event: 'grew' }
}

/** Run the start of a nation's turn. */
export function startSide(start: Ground, before: GameState, nation: number): SideStart {
  let ground = start
  let game = before
  const events: TurnEvent[] = []
  const moods = new Map(townsOf(game, nation).map((town) => [town.hex, moodOf(game, town)]))

  // 1. Money.
  const income = incomeOf(game, nation)
  const upkeep = upkeepOf(game, nation) + salariesOf(game, nation)
  let money = (game.treasury[nation] ?? 0) + income - upkeep
  if (money < 0) {
    money = 0
    const mine = game.units.filter((unit) => unit.owner === nation)
    const deserter = mine[mine.length - 1]
    const officials = cabinetOf(game, nation).officials
    const unpaid = officials[officials.length - 1]
    if (deserter) {
      game = { ...game, units: game.units.filter((unit) => unit.id !== deserter.id) }
      events.push({ kind: 'deserted', unit: deserter })
    } else if (unpaid) {
      events.push({ kind: 'resigned', official: unpaid, units: ledBy(game, nation, unpaid.id) })
      game = leave(game, nation, unpaid.id)
    }
  }
  game = { ...game, treasury: game.treasury.map((had, owner) => (owner === nation ? money : had)) }

  // 2. Cities.
  game = {
    ...game,
    towns: game.towns.map((town) => {
      if (!ownsCity(game, nation, town.hex)) return town
      const result = fed(ground, town)
      if (result.event) events.push({ kind: result.event, hex: town.hex, citizens: result.town.citizens })
      return restock(ground, game, result.town)
    }),
  }

  // 3. Settlers at work.
  const worked = workOn(ground, game, nation)
  game = worked.game
  ground = worked.ground
  for (const done of worked.finished) events.push({ kind: 'built', unit: done.unit, build: done.build })

  // 4. Units bought last turn. One with no room in its city waits for the next turn.
  const waiting: Order[] = []
  for (const order of game.orders) {
    if (order.nation !== nation) {
      waiting.push(order)
      continue
    }
    if (game.units.filter((unit) => unit.hex === order.hex).length >= STACK_LIMIT) {
      waiting.push(order)
      continue
    }
    const made: Unit = {
      ...FRESH,
      id: game.nextId,
      owner: nation,
      hex: order.hex,
      soldier: order.soldier as Unit['soldier'],
      weapon: order.weapon,
      training: order.training,
      quirk: order.quirk,
      commander: order.commander,
      // The general may have taken another unit in person since this one was bought.
      inPerson: order.inPerson && ledInPerson(game, nation, order.commander) === null,
      commandSince: game.turn - 1,
      movesLeft: 0,
    }
    // A general who has left since leads nobody.
    const led = generalOf(game, made) ? made : { ...made, commander: -1, inPerson: false }
    const unit = { ...led, movesLeft: numbersOf(led).movement }
    game = { ...game, units: [...game.units, unit], nextId: game.nextId + 1 }
    events.push({ kind: 'mustered', unit })
  }
  game = { ...game, orders: waiting }

  // 5. Settlers on auto.
  for (const unit of game.units) {
    if (unit.owner !== nation || !isSettlers(unit) || unit.tends < 0) continue
    const city = unit.tends
    const done = !ownsCity(game, nation, city) || (!unit.job && !landLeft(ground, city))
    if (!done) {
      game = autoSettle(ground, game, unit.id)
      continue
    }
    game = { ...game, units: game.units.map((other) => (other.id === unit.id ? { ...other, tends: -1 } : other)) }
    if (ownsCity(game, nation, city)) events.push({ kind: 'idle', unit, hex: city })
  }

  // 6. The cabinet.
  const cabinet = runCabinet(game, nation)
  game = cabinet.game
  events.push(...cabinet.events)

  // 7. Mercenaries.
  game = { ...game, offers: game.offers.filter((offer) => game.turn < offer.until && ownsCity(game, offer.nation, offer.hex)) }
  const held = game.cities[nation] ?? []
  if (game.turn > 0 && game.turn % TURNS_PER_YEAR === 0 && held.length > 0 && !game.offers.some((offer) => offer.nation === nation)) {
    // Their coming is luck of its own, so that it does not shift the luck of the fights.
    const rng = new Rng(`${ground.map.seed}/mercenaries/${game.turn}/${nation}`)
    if (rng.int(100) < MERCENARY_CHANCE_PERCENT) {
      const [soldier, line] = rng.pick(MERCENARIES)
      const weapon = newestOf(game, nation, line).id
      const offer: Offer = {
        nation,
        hex: rng.pick(held),
        soldier,
        weapon,
        quirk: quirkFor(game, nation, weapon),
        until: game.turn + MERCENARY_TURNS,
      }
      game = { ...game, offers: [...game.offers, offer] }
      events.push({ kind: 'mercenaries', offer })
    }
  }

  for (const town of townsOf(game, nation)) {
    const mood = moodOf(game, town)
    if (moods.has(town.hex) && moods.get(town.hex) !== mood) events.push({ kind: 'mood', hex: town.hex, mood })
  }
  return { game, ground, events, income, upkeep }
}
