/**
 * How a city lives: the land its citizens work, the Food that grows it, its
 * mood, and the tax it pays (PLAN.md, section 3.6).
 *
 * Everything here is worked out from the game as it stands. Nothing is
 * stored but the city's citizens, its Food and its buildings (`Town`).
 */

import { Building, BUILDINGS, GRANARY_PERCENT, MARKET_HALL_PERCENT, SAWMILL_PERCENT } from '../../data/buildings.ts'
import { Portfolio } from '../../data/cabinet.ts'
import { CITY_WORK_RADIUS } from '../../data/cities.ts'
import {
  BARE_YIELD,
  CAPTURE_UNREST,
  CITIZENS_PER_UNREST,
  CITY_FOOD,
  CITY_MATERIALS,
  FOOD_PER_CITIZEN,
  GARRISON_CALM,
  GROWTH_FOOD,
  MATERIALS_LAND,
  RESTLESS_AT,
  REVOLT_AT,
  START_TAX,
  TAX_PER_STEP,
  UNIT_UPKEEP,
  WATERWORKS_LIMIT,
} from '../../data/economy.ts'
import { improvementDef } from '../../data/improvements.ts'
import { difficultyDef } from '../../data/nations.ts'
import { advocateBonus, salariesOf } from '../cabinet/cabinet.ts'
import { freshlyTaken, holderOf, settlingLeft } from '../game/game.ts'
import type { GameState, Ground, Town } from '../game/game.ts'
import { forEachWithin } from '../hex/regions.ts'
import { numbersOf } from '../units/unit.ts'

/** The level of a building in a city: 0 for none. */
export function levelOf(town: Town, building: number): number {
  return town.buildings[building] ?? 0
}

/** The hexes a city's citizens may work: its land, nearest first, without its own hex. */
export function landOf(ground: Ground, hex: number): number[] {
  const { development, neighbors } = ground
  const id = development.cityAt[hex]
  const land: number[] = []
  if (id < 0) return land
  forEachWithin(neighbors, hex, CITY_WORK_RADIUS, (other) => {
    if (other !== hex && development.workedBy[other] === id) land.push(other)
  })
  return land
}

export interface Yield {
  readonly food: number
  readonly materials: number
}

/** What a citizen gets from working a hex: 3 of what its improvement gives, or 1 by its land if it is bare. */
export function yieldOf(ground: Ground, hex: number): Yield {
  const built = improvementDef(ground.development.improvements[hex])
  if (built.food > 0) return { food: built.food, materials: 0 }
  if (built.materials > 0) return { food: 0, materials: built.materials }
  return MATERIALS_LAND.includes(ground.map.terrain[hex])
    ? { food: 0, materials: BARE_YIELD }
    : { food: BARE_YIELD, materials: 0 }
}

/** The hexes a city on auto puts its citizens on: the most Food first, then the most Materials. */
export function autoWork(ground: Ground, town: Town): number[] {
  const land = landOf(ground, town.hex).map((hex, order) => ({ hex, order, ...yieldOf(ground, hex) }))
  land.sort((a, b) => b.food - a.food || b.materials - a.materials || a.order - b.order)
  return land.slice(0, town.citizens).map((one) => one.hex)
}

/** The hexes a city's citizens work now. A citizen with no hex works nothing. */
export function workedOf(ground: Ground, town: Town): number[] {
  if (town.auto) return autoWork(ground, town)
  const land = landOf(ground, town.hex)
  const kept: number[] = []
  for (const hex of town.worked) {
    if (kept.length < town.citizens && land.includes(hex) && !kept.includes(hex)) kept.push(hex)
  }
  return kept
}

export interface Harvest {
  /** Food brought in this turn, the city's own hex and the Granary included. */
  readonly food: number
  /** Materials brought in this turn, the city's own workshops and the Sawmill and forge included. */
  readonly materials: number
  /** Food the citizens eat this turn. */
  readonly eaten: number
  /** Food left over to store, or the shortfall if it is below 0. */
  readonly surplus: number
}

/** What a city brings in each turn. */
export function harvestOf(ground: Ground, town: Town): Harvest {
  let food = CITY_FOOD
  let materials = CITY_MATERIALS
  for (const hex of workedOf(ground, town)) {
    const gives = yieldOf(ground, hex)
    food += gives.food
    materials += gives.materials
  }
  if (levelOf(town, Building.Granary) > 0) food = Math.floor((food * (100 + GRANARY_PERCENT)) / 100)
  if (levelOf(town, Building.Sawmill) > 0) materials = Math.floor((materials * (100 + SAWMILL_PERCENT)) / 100)
  const eaten = town.citizens * FOOD_PER_CITIZEN
  return { food, materials, eaten, surplus: food - eaten }
}

/** The Food a city must have stored to gain a citizen. */
export function growthNeed(town: Town): number {
  return GROWTH_FOOD * town.citizens
}

/** May the city gain another citizen? Past ten it needs a Waterworks. */
export function canGrow(town: Town): boolean {
  return town.citizens < WATERWORKS_LIMIT || levelOf(town, Building.Waterworks) > 0
}

export type Mood = 'calm' | 'restless' | 'revolt'

export const MOOD_NAMES: Readonly<Record<Mood, string>> = { calm: 'Calm', restless: 'Restless', revolt: 'In revolt' }

/** One thing that adds to a city's unrest or takes from it: "5 citizens", 1. */
export interface UnrestPart {
  readonly label: string
  readonly points: number
}

export interface Unrest {
  readonly parts: readonly UnrestPart[]
  /** The sum of the parts, never below 0. */
  readonly points: number
  readonly mood: Mood
}

/**
 * A city's unrest. Its size, a tax above 30% and a late change of hands add
 * to it; units stationed in it and certain buildings take from it. At 2 the
 * city is Restless and pays half its tax; at 3 it is in Revolt and pays none.
 * A free city is always calm.
 */
export function unrestOf(game: GameState, town: Town): Unrest {
  const holder = holderOf(game, town.hex)
  const parts: UnrestPart[] = []
  if (holder < 0) return { parts, points: 0, mood: 'calm' }
  const size = Math.floor(town.citizens / CITIZENS_PER_UNREST)
  if (size > 0) parts.push({ label: `${town.citizens} citizens`, points: size })
  const tax = game.tax[holder] ?? START_TAX
  if (tax > START_TAX) parts.push({ label: `Tax at ${tax}%`, points: (tax - START_TAX) / 10 })
  if (freshlyTaken(game, town)) {
    const left = settlingLeft(game, town)
    parts.push({ label: `Taken lately (${left} more ${left === 1 ? 'turn' : 'turns'})`, points: CAPTURE_UNREST })
  }
  let garrison = 0
  for (const unit of game.units) {
    if (unit.hex === town.hex && unit.owner === holder && numbersOf(unit).attack > 0) garrison++
  }
  garrison = Math.min(GARRISON_CALM, garrison)
  if (garrison > 0) parts.push({ label: garrison === 1 ? '1 unit stationed' : `${garrison} units stationed`, points: -garrison })
  for (const building of BUILDINGS) {
    if (building.calm > 0 && levelOf(town, building.id) > 0) parts.push({ label: building.name, points: -building.calm })
  }
  const points = Math.max(
    0,
    parts.reduce((sum, part) => sum + part.points, 0),
  )
  return { parts, points, mood: points >= REVOLT_AT ? 'revolt' : points >= RESTLESS_AT ? 'restless' : 'calm' }
}

export function moodOf(game: GameState, town: Town): Mood {
  return unrestOf(game, town).mood
}

/** The tax a city pays its holder each turn. A Restless city pays half, a city in Revolt nothing. */
export function taxOf(game: GameState, town: Town): number {
  const holder = holderOf(game, town.hex)
  if (holder < 0) return 0
  const mood = moodOf(game, town)
  if (mood === 'revolt') return 0
  let tax = (town.citizens * TAX_PER_STEP * (game.tax[holder] ?? START_TAX)) / 10
  if (levelOf(town, Building.MarketHall) > 0) tax = (tax * (100 + MARKET_HALL_PERCENT)) / 100
  tax = (tax * (100 + advocateBonus(game, holder, Portfolio.Treasury))) / 100
  if (mood === 'restless') tax /= 2
  // The difficulty level: a nation the computer plays gets more or less out of its cities than the player would.
  if (holder !== game.player) tax = (tax * difficultyDef(game.difficulty).incomePercent) / 100
  return Math.floor(tax)
}

/** The cities a nation holds, as the game knows them. */
export function townsOf(game: GameState, nation: number): Town[] {
  const held = game.cities[nation] ?? []
  return game.towns.filter((town) => held.includes(town.hex))
}

/** The tax a nation's cities pay it each turn. */
export function incomeOf(game: GameState, nation: number): number {
  return townsOf(game, nation).reduce((sum, town) => sum + taxOf(game, town), 0)
}

/** What a nation's units cost it each turn. A Supply advocate brings it down. */
export function upkeepOf(game: GameState, nation: number): number {
  const full = game.units.filter((unit) => unit.owner === nation).length * UNIT_UPKEEP
  return Math.round((full * (100 - advocateBonus(game, nation, Portfolio.Supply))) / 100)
}

/** What a nation pays out each turn: the upkeep of its units and the salaries of its cabinet. */
export function costsOf(game: GameState, nation: number): number {
  return upkeepOf(game, nation) + salariesOf(game, nation)
}
