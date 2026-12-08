/**
 * What a city asks its nation to build: the improvement that would answer
 * a need it has now. Only what the nation knows how to build and the city
 * lacks. A city asks; nothing makes anyone build it.
 */

import { Building } from '../../data/buildings.ts'
import type { GameState, Ground, Town } from '../game/game.ts'
import { holderOf } from '../game/game.ts'
import { orderBar } from './build.ts'
import { canGrow, has, outputOf } from './city.ts'

/** Why a city asks: it cannot grow, its citizens are restless, or corruption takes too much. */
export type Need = 'grow' | 'unrest' | 'corruption'

export interface Ask {
  readonly building: number
  readonly why: Need
}

/** The buildings that calm citizens, the cheapest first. */
const CALMING: readonly number[] = [Building.Temple, Building.Theater, Building.Stadium]

/** A city asks for a Courthouse when corruption takes this much of its Production and Trade together: a Courthouse then saves at least 1. */
export const COURTHOUSE_ASK = 2

/**
 * What the city asks for now:
 *
 * - a Waterworks, when it has reached the size it cannot grow past without one;
 * - a Temple, Theater or Stadium (the cheapest it lacks and can build), when
 *   more of its citizens are unhappy than happy, or it keeps citizens off
 *   the land as entertainers;
 * - a Courthouse, when corruption takes `COURTHOUSE_ASK` or more of its
 *   Production and Trade.
 */
export function asksOf(ground: Ground, game: GameState, town: Town): Ask[] {
  const nation = holderOf(game, town.hex)
  if (nation < 0) return []
  const can = (building: number): boolean => orderBar(game, nation, town.hex, { kind: 'building', building }) === ''
  const asks: Ask[] = []
  if (!canGrow(town) && can(Building.Waterworks)) asks.push({ building: Building.Waterworks, why: 'grow' })
  const output = outputOf(ground, game, town)
  const mood = output.mood
  if (mood.unhappy > mood.happy || mood.entertainers > 0) {
    const calming = CALMING.find((building) => !has(town, building) && can(building))
    if (calming !== undefined) asks.push({ building: calming, why: 'unrest' })
  }
  if (output.corruption.production + output.corruption.trade >= COURTHOUSE_ASK && can(Building.Courthouse)) {
    asks.push({ building: Building.Courthouse, why: 'corruption' })
  }
  return asks
}

/**
 * The player's cities ask as a turn begins: each building a city asks for
 * and has not asked for before is told once, and remembered on the city
 * (`asked`) until it stands there.
 */
export function newAsks(ground: Ground, game: GameState, nation: number): { game: GameState; asks: { hex: number; ask: Ask }[] } {
  const told: { hex: number; ask: Ask }[] = []
  const towns = game.towns.map((town) => {
    if (holderOf(game, town.hex) !== nation) return town
    const before = town.asked ?? []
    const asked = before.filter((building) => !has(town, building))
    for (const ask of asksOf(ground, game, town)) {
      if (asked.includes(ask.building)) continue
      asked.push(ask.building)
      told.push({ hex: town.hex, ask })
    }
    return asked.length === before.length ? town : { ...town, asked }
  })
  return told.length === 0 && towns.every((town, at) => town === game.towns[at]) ? { game, asks: told } : { game: { ...game, towns }, asks: told }
}
