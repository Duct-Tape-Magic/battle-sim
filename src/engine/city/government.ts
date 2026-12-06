/**
 * How a nation is ruled (see src/data/governments.ts).
 *
 * A nation changes government by a revolution. While it lasts the nation
 * is ruled as a chiefdom and makes no science; when it is over, the new
 * government begins.
 */

import { Government, governmentDef, GOVERNMENTS, REVOLUTION_TURNS } from '../../data/governments.ts'
import type { GovernmentDef } from '../../data/governments.ts'
import type { Rates } from '../../data/economy.ts'
import { RATE_STEP } from '../../data/economy.ts'
import { inPlay, Relation, relationOf } from '../game/game.ts'
import type { GameState, Revolution } from '../game/game.ts'

/** The revolution a nation is in the middle of, or null. */
export function revolutionOf(game: GameState, nation: number): Revolution | null {
  return game.revolution?.[nation] ?? null
}

/** The government a nation has chosen. During a revolution, the one it is leaving. */
export function chosenGovernment(game: GameState, nation: number): GovernmentDef {
  return governmentDef(game.government?.[nation] ?? Government.Chiefdom)
}

/** The government a nation is ruled by now: a chiefdom while a revolution lasts. */
export function governmentOf(game: GameState, nation: number): GovernmentDef {
  return revolutionOf(game, nation) ? governmentDef(Government.Chiefdom) : chosenGovernment(game, nation)
}

/** The governments a nation knows how to set up. */
export function governmentsOf(game: GameState, nation: number): GovernmentDef[] {
  const known = game.science?.[nation]?.known ?? []
  return GOVERNMENTS.filter((one) => one.discovery === null || known.includes(one.discovery))
}

/** Is the nation at war with a nation still in play? */
export function atWarNow(game: GameState, nation: number): boolean {
  return game.nations.some((_, other) => other !== nation && relationOf(game, nation, other) === Relation.War && inPlay(game, other))
}

/** Why a nation cannot start a revolution toward a government, or '' if it can. */
export function revolutionBar(game: GameState, nation: number, to: number): string {
  if (!GOVERNMENTS[to]) return 'no such government'
  if (revolutionOf(game, nation)) return 'a revolution is under way'
  if (chosenGovernment(game, nation).id === to) return 'your government already'
  if (!governmentsOf(game, nation).some((one) => one.id === to)) return 'not yet discovered'
  return ''
}

/** Rates with nothing above a limit: what is over goes to the others, tax first, then science, then Luxury. */
export function fitRates(rates: Rates, most: number): Rates {
  const parts = [rates.tax, rates.science, rates.luxury]
  let over = 0
  for (let k = 0; k < 3; k++) {
    if (parts[k] > most) {
      over += parts[k] - most
      parts[k] = most
    }
  }
  for (let k = 0; k < 3 && over > 0; k++) {
    const room = Math.max(0, most - parts[k])
    const take = Math.min(room, over)
    parts[k] += take - (take % RATE_STEP)
    over -= take - (take % RATE_STEP)
  }
  return { tax: parts[0], science: parts[1], luxury: parts[2] }
}

function withRates(game: GameState, nation: number): GameState {
  const most = governmentOf(game, nation).mostRate
  const now = game.rates[nation]
  if (!now || (now.tax <= most && now.science <= most && now.luxury <= most)) return game
  return { ...game, rates: game.rates.map((rates, owner) => (owner === nation ? fitRates(rates, most) : rates)) }
}

/** Start a revolution toward a government. Null, changing nothing, if the nation cannot. */
export function startRevolution(game: GameState, nation: number, to: number): GameState | null {
  if (revolutionBar(game, nation, to) !== '') return null
  const revolution = game.nations.map((_, owner) => (owner === nation ? { to, left: REVOLUTION_TURNS } : (game.revolution?.[owner] ?? null)))
  return withRates({ ...game, revolution }, nation)
}

/**
 * A turn of a nation's revolution, at the start of its turn. Returns the
 * game, and the government that has just begun, or null.
 */
export function runRevolution(game: GameState, nation: number): { game: GameState; began: number | null } {
  const now = revolutionOf(game, nation)
  if (!now) return { game, began: null }
  if (now.left > 1) {
    const revolution = game.revolution.map((one, owner) => (owner === nation ? { to: now.to, left: now.left - 1 } : one))
    return { game: { ...game, revolution }, began: null }
  }
  const after: GameState = {
    ...game,
    revolution: game.revolution.map((one, owner) => (owner === nation ? null : one)),
    government: game.nations.map((_, owner) => (owner === nation ? now.to : (game.government?.[owner] ?? Government.Chiefdom))),
  }
  return { game: withRates(after, nation), began: now.to }
}
