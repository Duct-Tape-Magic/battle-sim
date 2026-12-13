/**
 * The military bot's campaign: one city held against the nation that its
 * whole field army goes for together (see table.ts for the three bots, and
 * military.ts for how the army moves).
 *
 * A table with `campaign` at 1 fights this way; at 0 every field unit
 * chooses for itself what to make for, as before.
 *
 * - **The city.** Of the cities of the nations it is at war with that it
 *   can march to, the one worth most for what it would cost: its citizens,
 *   against the units the nation reckons it needs and the march from its
 *   own nearest city. It keeps to that city until it has it, peace is
 *   made, or forty turns are up.
 * - **What it needs.** A fight is one roll, and in a city the defenders
 *   fall one at a time. So a city of so many defenders, each beaten at a
 *   chance p, takes that many divided by p attacks on average. The bot
 *   counts the defenders it sees and takes p from its own strongest field
 *   units against the city as it stands (ground, Fortress and all); a city
 *   it cannot see into it reckons held as it holds its own, at an even
 *   chance, until it has seen in once: after that it goes by what it saw
 *   last. `force` is the part of that number it sets out with, in
 *   percent.
 * - **The muster.** Until it has that many field units within three hexes
 *   of its own city nearest the target, they gather there. Then they
 *   march. They stand two hexes off until as many are up as it reckoned,
 *   or all it has left, and then storm (`stormAt`). With fewer than half
 *   what it needs left, it is called off and gathers again.
 */

import { Building } from '../../data/buildings.ts'
import { holderOf, ownsCity, townAt } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { seesHex, sightOf } from '../game/sight.ts'
import { gridDistance } from '../hex/grid.ts'
import { defenseOf } from '../units/battle.ts'
import { routeTo } from '../units/movement.ts'
import { isLandUnit, isUnarmed, numbersOf } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'
import { knownCities, knownOf } from './knows.ts'
import type { BotTable } from './table.ts'

export interface Campaign {
  /** The city it goes for. */
  readonly city: number
  /** Its own city the army gathers at. */
  readonly muster: number
  /** The field units it reckons the city takes. */
  readonly need: number
  /** Has it seen into the city since it chose it? What it reckoned then stands until it sees in again. */
  readonly known: boolean
  /** Has it gathered enough and set out? */
  readonly marching: boolean
  /** The turn it chose the city. */
  readonly since: number
}

/** A campaign is given up after this many turns, and chosen again. */
export const CAMPAIGN_TURNS = 40
/** Field units this near the muster have gathered; this near the target they are up. */
export const GATHER_REACH = 3
/** The chance it reckons with against a city it cannot see into. */
const BLIND_CHANCE = 0.5
/** It reckons with no chance worse than this, and no need greater than this. */
const LEAST_CHANCE = 0.05
const MOST_NEED = 60
/** Of its field units, the strongest so many stand for the army when it reckons a chance. */
const SAMPLE = 6
/** The cities it weighs: the nearest so many to its own. */
const WEIGHED = 6
/** A march this long halves what a city is worth, in Movement. */
const MARCH_WEIGHT = 20

export function campaignOf(game: GameState, nation: number): Campaign | null {
  return game.campaigns?.[nation] ?? null
}

export function withCampaign(game: GameState, nation: number, campaign: Campaign | null): GameState {
  if (campaign === null && !game.campaigns?.[nation]) return game
  return { ...game, campaigns: game.nations.map((_, other) => (other === nation ? campaign : (game.campaigns?.[other] ?? null))) }
}

/** The armed land units that hold a city against a nation, as far as it sees: null for a city it cannot see into. */
function holdersSeen(ground: Ground, game: GameState, nation: number, city: number): number | null {
  if (!seesHex(ground, sightOf(ground, game, nation), city)) return null
  return game.units.filter((unit) => unit.hex === city && unit.owner !== nation && isLandUnit(unit) && !isUnarmed(unit)).length
}

/**
 * The field units a nation reckons a city takes: 0 for one it sees to be
 * empty. `army` is its field units.
 */
export function needFor(ground: Ground, game: GameState, nation: number, table: BotTable, city: number, army: readonly Unit[]): number {
  const numbers = table.military
  const seen = holdersSeen(ground, game, nation, city)
  if (seen === 0) return 0
  let chance = BLIND_CHANCE
  if (seen !== null && army.length > 0) {
    const strongest = [...army].sort((a, b) => numbersOf(b).attack - numbersOf(a).attack || a.id - b.id).slice(0, SAMPLE)
    let sum = 0
    for (const unit of strongest) sum += defenseOf(ground, game, unit, city)?.chance ?? BLIND_CHANCE
    chance = sum / strongest.length
  }
  const holders = seen ?? Math.max(1, Math.round(numbers.guards + numbers.guardsNear))
  const need = Math.ceil(((holders / Math.max(LEAST_CHANCE, chance)) * numbers.force) / 100)
  return Math.max(1, Math.min(MOST_NEED, need))
}

/** Has the city a campaign goes for any part of a Fortress? Its wall is there for all to see. */
export function wallsAt(game: GameState, campaign: Campaign | null): boolean {
  return campaign !== null && (townAt(game, campaign.city)?.buildings[Building.Fortress] ?? 0) > 0
}

/**
 * The campaign of a nation as it stands this turn: the one it has, if that
 * still holds, or a new one; null with no city to go for, or for a table
 * that fights without one. `army` is its field units, `foe` says which
 * nations it fights, and `shut` marks the cities closed to it.
 */
export function planCampaign(
  ground: Ground,
  game: GameState,
  nation: number,
  table: BotTable,
  army: readonly Unit[],
  foe: (other: number) => boolean,
  shut?: Uint8Array,
  shutKey?: string,
): Campaign | null {
  if (table.military.campaign < 0.5) return null
  const mine = game.cities[nation] ?? []
  if (mine.length === 0) return null
  const onLand = army.filter((unit) => isLandUnit(unit))
  const gathered = (muster: number): number => onLand.filter((unit) => gridDistance(ground.map, unit.hex, muster) <= GATHER_REACH).length

  const had = campaignOf(game, nation)
  if (had && foe(holderOf(game, had.city)) && ownsCity(game, nation, had.muster) && game.turn - had.since < CAMPAIGN_TURNS) {
    const sees = seesHex(ground, sightOf(ground, game, nation), had.city)
    const need = sees || !had.known ? needFor(ground, game, nation, table, had.city, onLand) : had.need
    if (need > 0) {
      let marching = had.marching
      if (!marching && gathered(had.muster) >= need) marching = true
      // Too few left to go on with: it gathers again.
      if (marching && onLand.length * 2 < need) marching = false
      return { ...had, need, marching, known: had.known || sees }
    }
  }

  // A new one: the city worth most for what it would cost.
  // Of the cities it knows of (knows.ts).
  const prizes = knownCities(ground, knownOf(ground, game, nation))
    .filter((hex) => foe(holderOf(game, hex)))
    .map((hex) => ({ hex, near: Math.min(...mine.map((city) => gridDistance(ground.map, city, hex))) }))
    .sort((a, b) => a.near - b.near || a.hex - b.hex)
    .slice(0, WEIGHED)
  let best: Campaign | null = null
  let most = 0
  for (const { hex } of prizes) {
    const need = needFor(ground, game, nation, table, hex, onLand)
    if (need <= 0) continue
    const walk = routeTo(ground, 'foot', hex, shut, shutKey)
    let muster = -1
    for (const city of mine) if (walk.at(city) < Infinity && (muster < 0 || walk.at(city) < walk.at(muster))) muster = city
    if (muster < 0) continue
    const citizens = townAt(game, hex)?.citizens ?? 1
    const score = (1 + citizens) / (need * (1 + walk.at(muster) / MARCH_WEIGHT))
    if (score > most) {
      most = score
      best = { city: hex, muster, need, known: seesHex(ground, sightOf(ground, game, nation), hex), marching: gathered(muster) >= need, since: game.turn }
    }
  }
  return best
}
