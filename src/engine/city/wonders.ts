/**
 * Wonders in play (see src/data/wonders.ts): who has which, and what they
 * add up to for a city.
 */

import { WONDERS } from '../../data/wonders.ts'
import type { WonderDef, WonderEffect } from '../../data/wonders.ts'
import { holderOf } from '../game/game.ts'
import type { GameState } from '../game/game.ts'

/** The hex of the city a wonder stands in, or -1 while nobody has built it. */
export function wonderCity(game: GameState, wonder: number): number {
  return game.wonders?.[wonder] ?? -1
}

/** The nation that holds a wonder, or -1: nobody has built it, or its city is free. */
export function wonderHolder(game: GameState, wonder: number): number {
  const hex = wonderCity(game, wonder)
  return hex < 0 ? -1 : holderOf(game, hex)
}

/** The wonders that stand in a city. */
export function wondersIn(game: GameState, hex: number): WonderDef[] {
  return WONDERS.filter((wonder) => wonderCity(game, wonder.id) === hex)
}

/** The wonders a nation holds. */
export function wondersOf(game: GameState, nation: number): WonderDef[] {
  return nation < 0 ? [] : WONDERS.filter((wonder) => wonderHolder(game, wonder.id) === nation)
}

/** The wonders that work for a city held by a nation: those that stand in it, and those of the nation that work for all its cities. */
export function wondersFor(game: GameState, nation: number, hex: number): WonderDef[] {
  if (nation < 0 || !game.wonders) return []
  const list: WonderDef[] = []
  for (const wonder of WONDERS) {
    const at = game.wonders[wonder.id] ?? -1
    if (at < 0) continue
    if (wonder.scope === 'city' ? at === hex : holderOf(game, at) === nation) list.push(wonder)
  }
  return list
}

/**
 * What the wonders add of one thing to a city held by a nation: those that
 * stand in the city, and those of the nation that work for all its cities.
 * For a nation as a whole, pass -1 for the city.
 */
export function wonderSum(game: GameState, nation: number, hex: number, effect: WonderEffect): number {
  if (nation < 0 || !game.wonders) return 0
  let sum = 0
  for (const wonder of WONDERS) {
    if (wonder.effect !== effect) continue
    const at = wonderCity(game, wonder.id)
    if (at < 0) continue
    if (wonder.scope === 'city' ? at === hex : holderOf(game, at) === nation) sum += wonder.amount
  }
  return sum
}
