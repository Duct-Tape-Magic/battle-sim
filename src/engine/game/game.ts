/**
 * The state of a game: who is playing, every unit, and whose turn it is.
 *
 * The state is a plain value. Nothing here changes it in place: each action
 * returns a new state, which keeps the rules easy to test and, later, to
 * save, replay and hand to the computer player.
 */

import {
  END_TURN,
  SCORE_PER_CITIZEN,
  SCORE_PER_CITY,
  SCORE_PER_INVENTION,
  SCORE_PER_TACTIC,
  SCORE_PER_UNIT,
  SUPERPOWER_SHARE,
} from '../../data/economy.ts'
import { settlingTurns } from '../cabinet/cabinet.ts'
import type { Cabinet } from '../cabinet/cabinet.ts'
import type { RngState } from '../core/rng.ts'
import { buildNeighborTable } from '../hex/grid.ts'
import { changeLand } from '../map/development.ts'
import type { Development, LandChange } from '../map/development.ts'
import type { GameMap } from '../map/types.ts'
import { homeLimit, numbersOf } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'

/** How many land units may share a hex (PLAN.md, section 3.4). */
export const STACK_LIMIT = 3

export interface Nation {
  readonly name: string
  /** 0xRRGGBB: the color behind its units. */
  readonly color: number
  /** Its ruler, by title and name, or '' for a nation with none. */
  readonly leader: string
  /** How the computer plays it (see src/data/nations.ts). */
  readonly personality: number
}

/** How two nations stand with one another. */
export const Relation = {
  /** They have never met. They are at war, though neither knows where the other is. */
  Unmet: 0,
  War: 1,
  Peace: 2,
} as const

/**
 * What a rival's ruler has said to the player and waits to have answered:
 * an offer of peace, peace for a price (or, between nations at peace, the
 * price of keeping it), or word that it is war.
 */
export interface Talk {
  /** The nation that speaks. */
  readonly from: number
  readonly kind: 'peace' | 'tribute' | 'war'
  /** What it asks, for a tribute. */
  readonly money: number
}

/** Weapons of one design, each enough to arm one unit: the weapon, the quirk of its design, and how many. */
export interface Lot {
  readonly weapon: number
  readonly quirk: number
  readonly count: number
}

/** How many weapons of a design a list of lots holds. */
export function countIn(lots: readonly Lot[], weapon: number, quirk: number): number {
  return lots.find((lot) => lot.weapon === weapon && lot.quirk === quirk)?.count ?? 0
}

/** A list of lots with this many more, or fewer, weapons of a design. A design with none left drops out. */
export function withLots(lots: readonly Lot[], weapon: number, quirk: number, change: number): Lot[] {
  const count = Math.max(0, countIn(lots, weapon, quirk) + change)
  const others = lots.filter((lot) => !(lot.weapon === weapon && lot.quirk === quirk))
  if (count === 0) return others
  const at = lots.findIndex((lot) => lot.weapon === weapon && lot.quirk === quirk)
  if (at < 0) return [...others, { weapon, quirk, count }]
  return lots.map((lot, place) => (place === at ? { weapon, quirk, count } : lot))
}

/**
 * A city as the game knows it: how many people it has and what they have
 * been given. Where it stands and what it is called belong to the land
 * (`Development`); who holds it is in `GameState.cities`.
 */
export interface Town {
  /** The hex the city stands on. */
  readonly hex: number
  /** Its size: each citizen works one hex and pays tax. */
  readonly citizens: number
  /** Food stored toward the next citizen. */
  readonly food: number
  /** The level of each building, by building id: 0 for none. */
  readonly buildings: readonly number[]
  /** The city picks the hexes its citizens work. */
  readonly auto: boolean
  /** The hexes its citizens work when it is not on auto. */
  readonly worked: readonly number[]
  /** The turn it last changed hands, or a turn long ago for a city that never has. */
  readonly taken: number
  /** The turn a building was last bought here: one purchase per city per turn. */
  readonly bought: number
  /** Men who can be raised as soldiers now: every unit bought takes one. */
  readonly recruits: number
  /** Materials stored toward the next weapon its market makes. */
  readonly materials: number
  /** The weapons its market has for sale. */
  readonly stock: readonly Lot[]
  /** The weapons its holder keeps here, bought, captured or handed in, to issue or to sell. */
  readonly depot: readonly Lot[]
}

/** The market of a city with nothing in it. */
export const EMPTY_MARKET = { recruits: 0, materials: 0, stock: [], depot: [] } as const

/** Mercenaries who have offered themselves to a nation in one of its cities, until a turn. */
export interface Offer {
  readonly nation: number
  /** The city they would muster in. */
  readonly hex: number
  readonly soldier: number
  readonly weapon: number
  readonly quirk: number
  /** The first turn on which the offer no longer stands. */
  readonly until: number
}

/** A turn so long ago that nothing still remembers it. */
export const LONG_AGO = -1000

/** A unit that has been paid for and musters in its city at the start of its nation's next turn. */
export interface Order {
  readonly nation: number
  /** The hex of the city it was bought in. */
  readonly hex: number
  readonly soldier: number
  /** The id of its weapon, or null for Settlers. */
  readonly weapon: number | null
  readonly training: number
  /** The quirk of the weapon's design. */
  readonly quirk: number
  /** The commander it was bought with: a general's id, or -1 for nobody. */
  readonly commander: number
  readonly inPerson: boolean
}

export interface GameState {
  readonly nations: readonly Nation[]
  /** The nation the person at the screen plays. */
  readonly player: number
  readonly units: readonly Unit[]
  /** Turns played so far: 0 during the first turn. */
  readonly turn: number
  /** Where the game's luck comes from. Every fight moves it on. */
  readonly rng: RngState
  /** For each nation, the land it has seen: 1 on every hex one of its units has ever seen (see sight.ts). */
  readonly explored: readonly Uint8Array[]
  /** For each nation, the hex of its capital, the first city it founded, or -1 before it has founded one. */
  readonly home: readonly number[]
  /**
   * For each nation, the hexes of the cities it holds, in the order it came
   * by them.
   */
  readonly cities: readonly (readonly number[])[]
  /** Every city in the world, held or free, in the order of the land's own list. Cities founded in play follow. */
  readonly towns: readonly Town[]
  /** For each nation, the money it has. */
  readonly treasury: readonly number[]
  /** For each nation, its tax rate in percent. */
  readonly tax: readonly number[]
  /** Units bought and not yet mustered. */
  readonly orders: readonly Order[]
  /**
   * What the game has done to the land, in order: every wreck, every
   * improvement and road Settlers finished, every city founded. The land as
   * it stands is the world the game started on with these carried out (see
   * `landAfter`).
   */
  readonly changes: readonly LandChange[]
  /** The id the next new unit gets. */
  readonly nextId: number
  /** For each nation, its War Cabinet. */
  readonly cabinets: readonly Cabinet[]
  /** The id the next new candidate gets. */
  readonly nextOfficial: number
  /** Mercenaries for hire: at most one company for each nation. */
  readonly offers: readonly Offer[]
  /** How each nation stands with each other: `relations[a][b]`, the same both ways (see `Relation`). */
  readonly relations: readonly (readonly number[])[]
  /** The turn each pair of nations last made war or peace, or talked of it. */
  readonly spoke: readonly (readonly number[])[]
  /** What rivals have said to the player, not yet answered. */
  readonly talks: readonly Talk[]
  /** The difficulty level (see DIFFICULTIES in src/data/nations.ts). */
  readonly difficulty: number
}

/** Every pair of this many nations standing the same way with one another. */
export function allRelations(count: number, relation: number): number[][] {
  return Array.from({ length: count }, () => Array.from({ length: count }, () => relation))
}

/** How two nations stand. A nation is at peace with itself. */
export function relationOf(game: GameState, a: number, b: number): number {
  if (a === b) return Relation.Peace
  return game.relations[a]?.[b] ?? Relation.War
}

/** Are two nations at war? They are until they have made peace. */
export function atWar(game: GameState, a: number, b: number): boolean {
  return relationOf(game, a, b) !== Relation.Peace
}

/** The hexes of the cities held by the nations a nation is at peace with: it may not walk into them. */
export function peacefulCities(game: GameState, nation: number): number[] {
  const hexes: number[] = []
  game.cities.forEach((held, other) => {
    if (other !== nation && !atWar(game, nation, other)) hexes.push(...held)
  })
  return hexes
}

/** Have two nations met? */
export function hasMet(game: GameState, a: number, b: number): boolean {
  return relationOf(game, a, b) !== Relation.Unmet
}

/** The land a game is played on, and what is built on it. */
export interface Ground {
  readonly map: GameMap
  readonly development: Development
  /** Every hex's six neighbors (see buildNeighborTable). */
  readonly neighbors: Int32Array
}

export function groundOf(map: GameMap, development: Development): Ground {
  return { map, development, neighbors: buildNeighborTable(map) }
}

/** The same ground after the game has changed the land once more. */
export function groundAfter(ground: Ground, change: LandChange): Ground {
  const development = changeLand(ground.map, ground.development, ground.neighbors, change)
  return development === ground.development ? ground : { ...ground, development }
}

/** The city on a hex as the game knows it, or null. */
export function townAt(game: GameState, hex: number): Town | null {
  return game.towns.find((town) => town.hex === hex) ?? null
}

/** The game with one city replaced by a changed copy of itself. */
export function withTown(game: GameState, town: Town): GameState {
  return { ...game, towns: game.towns.map((other) => (other.hex === town.hex ? town : other)) }
}

/** Has the city changed hands so lately that its people are still unsettled? */
export function freshlyTaken(game: GameState, town: Town): boolean {
  return settlingLeft(game, town) > 0
}

/** The turns a city that has changed hands will stay unsettled. A Morale advocate of its holder's shortens them. */
export function settlingLeft(game: GameState, town: Town): number {
  return Math.max(0, settlingTurns(game, holderOf(game, town.hex)) - (game.turn - town.taken))
}

export function unitById(game: GameState, id: number): Unit | null {
  return game.units.find((unit) => unit.id === id) ?? null
}

/** The units on a hex, in the order they arrived. */
export function unitsAt(game: GameState, hex: number): Unit[] {
  return game.units.filter((unit) => unit.hex === hex)
}

/** Is this hex a city the nation holds? */
export function ownsCity(game: GameState, nation: number, hex: number): boolean {
  return game.cities[nation]?.includes(hex) ?? false
}

/** The nation that holds the city on a hex, or -1 for a free city (or no city at all). */
export function holderOf(game: GameState, hex: number): number {
  return game.cities.findIndex((held) => held.includes(hex))
}

/**
 * A nation takes the city on a hex, from another nation or from nobody.
 * A nation that loses its last city is finished: its units disband.
 */
export function takeCity(game: GameState, nation: number, hex: number): GameState {
  const loser = holderOf(game, hex)
  if (loser === nation) return game
  const cities = game.cities.map((held, owner) =>
    owner === nation ? [...held, hex] : owner === loser ? held.filter((other) => other !== hex) : held,
  )
  const finished = loser >= 0 && cities[loser].length === 0
  return {
    ...game,
    cities,
    // Its people remember the day: the city is unsettled for a while (see unrestOf).
    towns: game.towns.map((town) => (town.hex === hex ? { ...town, taken: game.turn } : town)),
    // Units that were to muster there are lost with it.
    orders: game.orders.filter((order) => order.hex !== hex && !(finished && order.nation === loser)),
    // Mercenaries who were waiting there go their way.
    offers: game.offers.filter((offer) => offer.hex !== hex),
    // A nation that is finished has nothing more to say.
    talks: finished ? game.talks.filter((talk) => talk.from !== loser) : game.talks,
    units: finished ? game.units.filter((unit) => unit.owner !== loser) : game.units,
  }
}

/**
 * How many turns a vehicle has left to get home, or null for a unit that
 * needs no supply. At 1 it must stand in a city of its own when this turn
 * ends.
 */
export function turnsFromLoss(unit: Unit): number | null {
  const limit = homeLimit(unit)
  return limit === null ? null : Math.max(1, limit - unit.away)
}

/** Will the unit be lost for want of supply if its side's turn ends now? */
export function runsOut(game: GameState, unit: Unit): boolean {
  const limit = homeLimit(unit)
  return limit !== null && !ownsCity(game, unit.owner, unit.hex) && unit.away + 1 >= limit
}

/** The units a side will lose for want of supply if its turn ends now. */
export function strandedOf(game: GameState, nation: number): Unit[] {
  return game.units.filter((unit) => unit.owner === nation && runsOut(game, unit))
}

/**
 * Rest one side at the end of its turn: a unit that spent no Movement, so
 * neither moved nor attacked, is dug in, and every unit gets its Movement
 * back for the next turn.
 *
 * This is also when a vehicle's turns away from home are counted. Standing
 * in a city of its own, it starts again from nothing; anywhere else it has
 * been away one turn more, and when that reaches its limit it is destroyed.
 */
export function restSide(game: GameState, nation: number): GameState {
  const units: Unit[] = []
  for (const unit of game.units) {
    if (unit.owner !== nation) {
      units.push(unit)
      continue
    }
    if (runsOut(game, unit)) continue
    const movement = numbersOf(unit).movement
    const away = homeLimit(unit) === null || ownsCity(game, nation, unit.hex) ? 0 : unit.away + 1
    units.push({ ...unit, movesLeft: movement, dugIn: unit.movesLeft >= movement, away })
  }
  return { ...game, units }
}

/** End the turn for everyone at once: every side rests, and the count of turns goes up by one. */
export function endTurn(game: GameState): GameState {
  let next = game
  for (let nation = 0; nation < game.nations.length; nation++) next = restSide(next, nation)
  return { ...next, turn: game.turn + 1 }
}

/** Is a nation still in the game? It is while it holds a city or has a unit: Settlers who have yet to found one count. */
export function inPlay(game: GameState, nation: number): boolean {
  return (game.cities[nation]?.length ?? 0) > 0 || game.units.some((unit) => unit.owner === nation)
}

/**
 * Does a nation hold four cities in five of all the cities in the world?
 * Not while a nation still in the game has yet to found its first city:
 * the world's cities are not all there to be counted.
 */
function isSuperpower(game: GameState, nation: number): boolean {
  if (game.towns.length === 0 || (game.cities[nation]?.length ?? 0) < SUPERPOWER_SHARE * game.towns.length) return false
  return game.nations.every((_, other) => (game.cities[other]?.length ?? 0) > 0 || !inPlay(game, other))
}

/** Has turn 600 ended? No turn is played from then on. */
export function timeUp(game: GameState): boolean {
  return game.turn >= END_TURN
}

/** The parts of a nation's score: what it has of each thing that counts. */
export interface ScoreParts {
  readonly cities: number
  readonly citizens: number
  readonly units: number
  readonly inventions: number
  readonly tactics: number
}

export function scorePartsOf(game: GameState, nation: number): ScoreParts {
  const held = game.cities[nation] ?? []
  let citizens = 0
  for (const town of game.towns) if (held.includes(town.hex)) citizens += town.citizens
  let units = 0
  for (const unit of game.units) if (unit.owner === nation && unit.weapon !== null) units++
  const cabinet = game.cabinets?.[nation]
  return { cities: held.length, citizens, units, inventions: cabinet?.invented.length ?? 0, tactics: cabinet?.tactics.length ?? 0 }
}

/**
 * A nation's score: 10 for each city, invention and tactic, and 1 for each
 * citizen and each armed unit. The highest score wins when turn 600 ends
 * (PLAN.md, section 3.13).
 */
export function scoreOf(game: GameState, nation: number): number {
  const parts = scorePartsOf(game, nation)
  return (
    parts.cities * SCORE_PER_CITY +
    parts.citizens * SCORE_PER_CITIZEN +
    parts.units * SCORE_PER_UNIT +
    parts.inventions * SCORE_PER_INVENTION +
    parts.tactics * SCORE_PER_TACTIC
  )
}

/**
 * The winner, or null while the game goes on. A nation wins when it is the
 * only one left in play, or the moment it holds four cities in five of all
 * the cities in the world: the Dominant Superpower. When turn 600 ends
 * with neither, the nation in play with the highest score has won
 * (PLAN.md, section 3.13): between equal scores, the one that moves first.
 * (A game with nobody in it has no winner.)
 */
export function winnerOf(game: GameState): number | null {
  let last = -1
  let several = false
  let best = -1
  let bestScore = -1
  const ended = timeUp(game)
  for (let nation = 0; nation < game.nations.length; nation++) {
    if (!inPlay(game, nation)) continue
    if (last >= 0) several = true
    last = nation
    if (isSuperpower(game, nation)) return nation
    if (ended) {
      const score = scoreOf(game, nation)
      if (score > bestScore) {
        best = nation
        bestScore = score
      }
    }
  }
  if (last < 0) return null
  if (!several) return last
  return ended ? best : null
}

/** Did the winner win as the Dominant Superpower, with another nation still in play? */
export function wonAsSuperpower(game: GameState): boolean {
  const winner = winnerOf(game)
  return winner !== null && isSuperpower(game, winner) && game.nations.some((_, nation) => nation !== winner && inPlay(game, nation))
}

/** Did the winner win on its score when turn 600 ended, with another nation still in play? */
export function wonOnScore(game: GameState): boolean {
  const winner = winnerOf(game)
  return (
    winner !== null &&
    timeUp(game) &&
    !isSuperpower(game, winner) &&
    game.nations.some((_, nation) => nation !== winner && inPlay(game, nation))
  )
}
