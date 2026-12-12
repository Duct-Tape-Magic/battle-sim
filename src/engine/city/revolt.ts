/**
 * A city left in disorder goes over to the enemy (PLAN.md, 12 December 2026).
 *
 * - A city counts the turns in a row that its nation's turn finds it in
 *   disorder. On the third (`REVOLT_TURNS`) it leaves its nation and joins
 *   one of the nations that nation is at war with, chosen by chance.
 * - With it go its nation's units that stand in it and the units it built
 *   (those whose home it is), wherever they are. One of those that stands
 *   with units that stay behind, or in another city, comes to the city.
 * - A nation at war with nobody keeps the city, in disorder; it goes over
 *   when a turn finds it in disorder and its nation at war.
 * - A city on auto is never in disorder (it keeps citizens off the land to
 *   entertain), so only a city whose citizens were placed by hand can go.
 */

import { REVOLT_TURNS } from '../../data/economy.ts'
import { nextUint32 } from '../core/rng.ts'
import { atWar, holderOf, inPlay, ownsCity, takeCity, townAt, withTown } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { exploreCities } from '../game/sight.ts'
import { adrift } from '../units/battle.ts'
import { isAloft, isShip } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'
import { inDisorder, townsOf } from './city.ts'

/** What the start of a nation's turn found in a city of its in disorder. */
export type RevoltEvent =
  /** The city has been in disorder so many turns in a row, and is still the nation's. */
  | { readonly kind: 'riots'; readonly hex: number; readonly turns: number }
  /** The city has gone over to another nation, with so many units. */
  | { readonly kind: 'revolt'; readonly hex: number; readonly to: number; readonly units: number }

/** The turns in a row a city has been found in disorder. */
export function riotsOf(game: GameState, hex: number): number {
  return townAt(game, hex)?.riots ?? 0
}

/** The nations a city of this nation could go over to: those in play that it is at war with. */
export function revoltsTo(game: GameState, nation: number): number[] {
  return game.nations.map((_, other) => other).filter((other) => other !== nation && inPlay(game, other) && atWar(game, nation, other))
}

/**
 * A city goes over to another nation, with the units of its old nation that
 * stand in it and the units it built. Its new holder places its citizens
 * (the city is on auto), so it is in order at once.
 */
export function goOver(ground: Ground, game: GameState, hex: number, to: number): { game: GameState; units: number } {
  const from = holderOf(game, hex)
  const town = townAt(game, hex)
  if (!town || from < 0 || from === to) return { game, units: 0 }
  const turned = (unit: Unit): Unit => ({
    ...unit,
    owner: to,
    home: hex,
    tends: -1,
    job: null,
    ...(unit.cargo ? { cargo: unit.cargo.map(turned) } : {}),
  })
  const joined = new Set<number>()
  let units: Unit[] = []
  for (const unit of game.units) {
    if (unit.owner !== from) units.push(unit)
    else if (unit.hex === hex || unit.home === hex) {
      // A plane takes whoever is aboard with it.
      units.push(turned(unit))
      joined.add(unit.id)
    } else if (unit.cargo?.some((one) => one.home === hex)) {
      // Units the city built, aboard a plane that stays: they are set down in the city.
      const stay = unit.cargo.filter((one) => one.home !== hex)
      const { cargo: _, ...empty } = unit
      units.push(stay.length > 0 ? { ...unit, cargo: stay } : empty)
      for (const one of unit.cargo) {
        if (one.home !== hex) continue
        units.push({ ...turned(one), hex, movesLeft: 0, fortified: false, dugIn: false })
        joined.add(one.id)
      }
    } else units.push(unit)
  }
  // One that stands with units that stay behind, or in another city, comes to the city. A ship comes only to a port.
  const stayed = new Set<number>()
  for (const unit of units) if (!joined.has(unit.id) && !isAloft(unit)) stayed.add(unit.hex)
  const cityAt = ground.development.cityAt
  const moved: Unit[] = []
  for (const unit of units) {
    if (!joined.has(unit.id) || unit.hex === hex || isAloft(unit) || (!stayed.has(unit.hex) && cityAt[unit.hex] < 0)) {
      moved.push(unit)
      continue
    }
    joined.delete(unit.id)
    if (isShip(unit) && !town.port) continue
    joined.add(unit.id)
    moved.push({ ...unit, hex, fortified: false, dugIn: false })
  }
  units = moved
  // Soldiers left at sea by a ship that went, or gone to sea on one that stayed, are lost (as when a ship sinks).
  const lost = new Set(adrift(ground, units, new Set()).filter((unit) => unit.owner === from || joined.has(unit.id)).map((unit) => unit.id))
  if (lost.size > 0) {
    units = units.filter((unit) => !lost.has(unit.id))
    for (const id of lost) joined.delete(id)
  }
  let after = takeCity({ ...game, units }, to, hex)
  const { riots: _, ...calm } = townAt(after, hex) ?? town
  after = withTown(after, { ...calm, auto: true, worked: [], taxmen: 0, scientists: 0 })
  return { game: exploreCities(ground, after, to), units: joined.size }
}

/**
 * The start of a nation's turn: each city of its in disorder counts one
 * more turn of it, and one that has counted enough goes over to a nation
 * the nation is at war with. A city in order counts from nothing again.
 */
export function runRevolts(ground: Ground, start: GameState, nation: number): { game: GameState; events: RevoltEvent[] } {
  let game = start
  const events: RevoltEvent[] = []
  for (const { hex } of townsOf(start, nation)) {
    const town = townAt(game, hex)
    if (!town || !ownsCity(game, nation, hex)) continue
    if (!inDisorder(ground, game, town)) {
      if (town.riots !== undefined) {
        const { riots: _, ...calm } = town
        game = withTown(game, calm)
      }
      continue
    }
    const turns = (town.riots ?? 0) + 1
    const enemies = turns >= REVOLT_TURNS ? revoltsTo(game, nation) : []
    if (enemies.length === 0) {
      game = withTown(game, { ...town, riots: turns })
      events.push({ kind: 'riots', hex, turns })
      continue
    }
    const rng = { ...game.rng }
    const to = enemies[nextUint32(rng) % enemies.length]
    const gone = goOver(ground, { ...game, rng }, hex, to)
    game = gone.game
    events.push({ kind: 'revolt', hex, to, units: gone.units })
  }
  return { game, events }
}
