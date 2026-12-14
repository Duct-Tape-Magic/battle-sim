/**
 * The city bot's look ahead (PLAN.md, "Civil development", 13 December 2026): what a city would come to over the turns
 * ahead under each thing it could build, worked out by playing the city forward turn by turn as the game would: what it
 * makes goes toward the order, its Food is stored, it grows when the store is full (or every turn while it celebrates We
 * Love the President's Day), and what it makes is worked out afresh whenever its size or its buildings change, with its
 * citizens placed as a city on auto places them.
 *
 * So a Temple counts for the citizen it will keep at work when the city has grown, a Harbor for the growth its Food
 * brings, a Library for nothing in a city that makes no science, and a thing the city would take longer to build than
 * the turns looked at for nothing at all. Everything is for a table that asks for it (`cities.civicPlan`, the turns it
 * looks ahead): the others choose as they did.
 *
 * A rival knows all of this of its own cities, as a player does from the city screen.
 */
import { Building, BUILDINGS, GRANARY_PERCENT } from '../../data/buildings.ts'
import { BUY_BUILDING, BUY_UNIT, CELEBRATE_FROM, FOUNDING_CITIZENS, RATE_STEP, SETTLERS_FOOD, UNIT_SUPPORT } from '../../data/economy.ts'
import { setRates, wonderGranary } from '../city/build.ts'
import { canGrow, growthNeed, has, outputFresh, townsOf } from '../city/city.ts'
import type { Output } from '../city/city.ts'
import type { GameState, Ground, Town } from '../game/game.ts'
import type { BotTable } from './table.ts'

/** What a city makes in a turn is worth to its table: its Food left over, its Production, its tax less the keep of its buildings, its science. */
export function flowOf(output: Output, numbers: BotTable['cities']): number {
  return numbers.food * output.surplus + numbers.production * output.production + numbers.money * (output.tax - output.upkeep) + numbers.science * output.science
}

/** A thing a city could build, as the look ahead plays it. */
export type Prospect =
  /** Nothing: the city as it would be left alone. */
  | { readonly kind: 'none' }
  /** A building: it stands once it is paid for. */
  | { readonly kind: 'building'; readonly building: number; readonly cost: number }
  /** Settlers: a citizen goes with them when they are made, and they eat from the city for `away` turns (for good, with Infinity) and are paid for as long. */
  | { readonly kind: 'settlers'; readonly cost: number; readonly away: number }
  /** Anything else: it only takes the Production. */
  | { readonly kind: 'other'; readonly cost: number }

export interface Played {
  /** What the city comes to over the turns looked at, and as many again as it stands at the end. */
  readonly total: number
  /** The turn the thing is finished, or -1 if it is not within the turns looked at. */
  readonly done: number
  /** Its citizens at the end. */
  readonly citizens: number
}

/** The look ahead for one city in one turn: the outputs it has worked out are kept, for every candidate plays through the same sizes. */
export interface Ahead {
  readonly ground: Ground
  readonly game: GameState
  readonly town: Town
  readonly numbers: BotTable['cities']
  readonly turns: number
  readonly outputs: Map<number, Output>
  /** The units the city pays for are left out of what it makes: for a city asked about as a new one would be. */
  readonly free: boolean
  /** The Production a turn that the nation's money stands for in this city: what it has over each turn finishes its cities' orders. */
  readonly bought: number
}

export function aheadOf(ground: Ground, game: GameState, town: Town, numbers: BotTable['cities'], turns: number, free = false, bought = 0): Ahead {
  return { ground, game, town, numbers, turns, outputs: new Map(), free, bought }
}

/**
 * What a new city would come to over the turns looked at and as many again: this city played forward as it would be new,
 * with one citizen, nothing stored, no buildings and no units to pay for. A place is not a city yet, so nothing can be
 * worked out of it: the city that sends the Settlers stands in for it.
 */
export function newCity(ahead: Ahead): number {
  const { town } = ahead
  const young: Town = { ...town, citizens: FOUNDING_CITIZENS, food: 0, shields: 0, buildings: town.buildings.map(() => 0) }
  return play(aheadOf(ahead.ground, ahead.game, young, ahead.numbers, ahead.turns, true), { kind: 'none' }).total
}

/** What the city would make with so many citizens, and with one more building (-1 for none). */
function madeWith(ahead: Ahead, citizens: number, building: number): Output {
  const key = citizens * 64 + building + 1
  let output = ahead.outputs.get(key)
  if (!output) {
    const { town } = ahead
    const buildings = building < 0 ? town.buildings : town.buildings.map((count, id) => (id === building ? count + 1 : count))
    output = outputFresh(ahead.ground, ahead.game, { ...town, citizens, buildings })
    ahead.outputs.set(key, output)
  }
  return output
}

/** What a building would add to what the city makes each turn, its keep taken off, were the city of so many citizens. */
export function bringsAt(ahead: Ahead, citizens: number, building: number): number {
  return flowOf(madeWith(ahead, citizens, building), ahead.numbers) - flowOf(madeWith(ahead, citizens, -1), ahead.numbers)
}

/**
 * The most useful of some buildings where none pays for itself yet: the one that brings most against its keep in the city
 * as it would be with so many citizens, the cheaper of equals, and of those the first in the list. -1 of none.
 */
export function mostUseful(ahead: Ahead, citizens: number, buildings: readonly number[]): number {
  let best = -1
  let most = 0
  for (const id of buildings) {
    const brings = bringsAt(ahead, citizens, id)
    if (best < 0 || brings > most + 1e-9 || (Math.abs(brings - most) <= 1e-9 && BUILDINGS[id].cost < BUILDINGS[best].cost)) {
      best = id
      most = brings
    }
  }
  return best
}

/** Play the city forward with one thing to build. */
export function play(ahead: Ahead, prospect: Prospect): Played {
  const { town, numbers, turns } = ahead
  let citizens = town.citizens
  let food = town.food
  let shields = town.shields
  let built = -1
  let done = prospect.kind === 'none' ? 0 : -1
  let away = 0
  let total = 0
  let output = madeWith(ahead, citizens, built)
  const stores = has(town, Building.Granary) || wonderGranary(ahead.game, town)
  const granary = (): boolean => stores || built === Building.Granary
  const grows = (): boolean => canGrow({ ...town, citizens }) || built === Building.Waterworks
  const flow = (): number => flowOf(output, numbers) + (ahead.free ? numbers.production * output.units : 0) - (away > 0 ? numbers.food * SETTLERS_FOOD + numbers.production * UNIT_SUPPORT : 0)
  for (let turn = 0; turn < turns; turn++) {
    total += flow()
    let changed = false
    if (done < 0 && prospect.kind !== 'none') {
      // (Money finishes a building at 2 for a point of Production, a unit at 3.)
      shields += Math.max(0, output.production) + (prospect.kind === 'settlers' ? (ahead.bought * BUY_BUILDING) / BUY_UNIT : ahead.bought)
      if (shields >= prospect.cost) {
        done = turn + 1
        if (prospect.kind === 'building') {
          built = prospect.building
          changed = true
        } else if (prospect.kind === 'settlers') {
          if (citizens > FOUNDING_CITIZENS) {
            citizens--
            changed = true
          }
          away = prospect.away
        }
      }
    }
    const surplus = output.surplus - (away > 0 ? SETTLERS_FOOD : 0)
    const stored = food + surplus
    const need = growthNeed({ ...town, citizens })
    if (stored < 0) {
      food = 0
      if (citizens > FOUNDING_CITIZENS) {
        citizens--
        changed = true
      }
    } else if (stored < need) {
      food = stored
      if (output.mood.celebrating && surplus > 0 && grows()) {
        citizens++
        changed = true
      }
    } else if (!grows()) {
      food = need
    } else {
      citizens++
      food = granary() ? Math.floor((growthNeed({ ...town, citizens }) * GRANARY_PERCENT) / 100) : 0
      changed = true
    }
    if (away > 0 && away !== Infinity) away--
    if (changed) output = madeWith(ahead, citizens, built)
  }
  total += turns * flow()
  return { total, done, citizens }
}

/**
 * The Luxury a nation whose cities can celebrate We Love the President's Day should set this turn (`government.lovePlan`),
 * with its tax as given: every rate from none to all that is left is tried, each city worked out at it, and the rate that
 * brings most is taken, the lowest of equals.
 *
 * What a rate brings: what every city makes at it (so the science it takes, and the citizens it puts back to work), and for
 * every city that would celebrate at it with Food to spare and room to grow, a citizen. A citizen is worth what one more
 * would add to what the city makes at the rate that is best with no celebration counted, over `turns` turns: nothing, if
 * the city could not keep one more content at that rate.
 */
export function bestLuxury(ground: Ground, game: GameState, nation: number, table: BotTable, tax: number, turns: number, least = tax): number {
  const towns = townsOf(game, nation)
  if (towns.length === 0) return 0
  // Science is what Luxury is taken from: in this choice it is worth what the table says of it here (`loveScience`), not what it is worth to a city that chooses a building.
  const numbers = { ...table.cities, science: table.government.loveScience ?? table.cities.science }
  // Past what science gives up, Luxury is taken from tax, as far down as `least`: the money is counted as lost with the rest.
  const most = Math.max(0, 100 - Math.min(tax, least))
  const rates: number[] = []
  for (let luxury = 0; luxury <= most; luxury += RATE_STEP) rates.push(luxury)
  const games = rates.map((luxury) => {
    const taxed = Math.min(tax, 100 - luxury)
    return setRates(game, nation, { tax: taxed, luxury, science: 100 - taxed - luxury })
  })
  const outputs = games.map((at) => towns.map((town) => outputFresh(ground, at, town)))
  // The rate that is best as the cities are, with no growth counted.
  let usual = 0
  let best = -Infinity
  const flows = outputs.map((list) => list.reduce((sum, output) => sum + flowOf(output, numbers), 0))
  flows.forEach((flow, k) => {
    if (flow > best) {
      best = flow
      usual = k
    }
  })
  // What a citizen more is worth to each city at that rate. Only those that can grow are asked.
  const worth = towns.map((town, i) => {
    if (town.citizens < CELEBRATE_FROM || !canGrow(town)) return 0
    const bigger = outputFresh(ground, games[usual], { ...town, citizens: town.citizens + 1 })
    return Math.max(0, flowOf(bigger, numbers) - flowOf(outputs[usual][i], numbers)) * turns
  })
  let chosen = usual
  let top = -Infinity
  outputs.forEach((list, k) => {
    let sum = flows[k]
    list.forEach((output, i) => {
      if (worth[i] > 0 && output.mood.celebrating && output.surplus > 0) sum += worth[i]
    })
    if (sum > top) {
      top = sum
      chosen = k
    }
  })
  return rates[chosen]
}
