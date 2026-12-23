/**
 * Aircraft (PLAN.md, decisions 175 and 176).
 *
 * An aircraft flies over the map like any unit, a hex for each point of its
 * Movement, over land and water and over whatever stands there (see
 * movement.ts). Its base is a city or a watchtower of its nation, or an
 * aircraft carrier, three to a carrier. Away from one it is in the air, and it may be there
 * only so many turns (`AIRCRAFT_TURNS`): one that ends the last of them in
 * the air is lost (`restSide` in game.ts).
 *
 * From where it is, at its base or in the air, it does one of two things to
 * a hex beside it, each for one point of Movement, as often as it has
 * Movement and attacks left:
 *
 * - attack what stands there (see battle.ts);
 * - bomb a city of a nation it is at war with: the same fight against
 *   whatever defends the city best, and a win takes one citizen from the
 *   city and leaves the defender alone. A city bombed below one citizen is
 *   gone from the map, and its wonders with it.
 *
 * A ground unit or a ship that beats an aircraft does it no harm: the attack
 * fails and nothing happens. Only another aircraft, or an anti-aircraft gun,
 * shoots one down (PLAN.md, decisions 33 and 175). And only a fighter or an
 * anti-aircraft gun can attack an aircraft that is in the air; nothing else
 * takes any notice of it, and moves and fights under it as if it were not
 * there.
 *
 * An aircraft makes only so many attacks, bombing runs among them, before
 * it must be refuelled (`AIRCRAFT_ATTACKS`). Refuelling costs the money its
 * weapon names (`AIRCRAFT_REFUEL`), and is done by itself when it is at a base with none
 * left: as it lands, or at the start of the first turn its nation can pay.
 *
 * An aircraft at its base in a city is defended like anything else there,
 * and one on a carrier goes down with it.
 */

import { watched } from '../game/watch.ts'
import { nextUint32 } from '../core/rng.ts'
import { gridDistance } from '../hex/grid.ts'
import { atWar, holderOf, razeCity, refuelled, roomToLand, towerBase, townAt, unitById } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { afterWin, ATTACK_COST, defenseOf, raidNoted } from './battle.ts'
import type { Odds } from './battle.ts'
import { withFight } from './luck.ts'
import { withResults } from './results.ts'
import { reachOf, SPENT } from './movement.ts'
import type { Knowledge, Reach } from './movement.ts'
import { airTurns, attacksLeft, fliesAway, hangarOf, isAircraft, numbersOf } from './unit.ts'
import type { Unit } from './unit.ts'

/** Has this aircraft Movement left to fly with this turn? */
export function canFly(unit: Unit): boolean {
  return isAircraft(unit) && unit.movesLeft >= SPENT
}

/** The hexes where a nation's aircraft can land: its cities, its watchtowers, and the water where a carrier of its has room. */
export function basesOf(game: GameState, nation: number): number[] {
  const list: number[] = [...(game.cities[nation] ?? [])]
  for (const tower of game.towers ?? []) if (tower.owner === nation && towerBase(game, nation, tower.hex)) list.push(tower.hex)
  for (const other of game.units) {
    if (other.owner !== nation || hangarOf(other) <= 0 || list.includes(other.hex)) continue
    if (roomToLand(game, nation, other.hex) > 0) list.push(other.hex)
  }
  return list
}

/** How far a hex is from the nearest base of a nation, in hexes: 0 on one, Infinity for a nation with none. `bases` is `basesOf`, if the caller has it at hand. */
export function baseDistance(ground: Ground, game: GameState, nation: number, hex: number, bases?: readonly number[]): number {
  let nearest = Infinity
  for (const base of bases ?? basesOf(game, nation)) nearest = Math.min(nearest, gridDistance(ground.map, hex, base))
  return nearest
}

/**
 * Could this aircraft still be back at a base in time, from a hex where it
 * would have `left` Movement this turn? It has that, and all its Movement in
 * each turn it may yet be in the air after this one. An aircraft flies
 * straight, so the distance is the whole of the question.
 */
export function getsHome(ground: Ground, game: GameState, unit: Unit, hex: number, left: number, bases?: readonly number[]): boolean {
  const turnsAfter = Math.max(0, airTurns(unit) - 1 - (unit.aloft ?? 0))
  return baseDistance(ground, game, unit.owner, hex, bases) <= Math.floor(left) + turnsAfter * numbersOf(unit).movement
}

/** The bases an aircraft could land at this turn, lowest hex first. `reach` is its reach, if the caller has it at hand. */
export function basesFor(ground: Ground, game: GameState, unit: Unit, known?: Knowledge, reach?: Reach): number[] {
  if (!canFly(unit)) return []
  const flight = reach ?? reachOf(ground, game, unit, known)
  return flight.stops.filter((hex) => roomToLand(game, unit.owner, hex) > 0)
}

/** Are two hexes neighbors? */
function beside(ground: Ground, from: number, to: number): boolean {
  for (let d = 0; d < 6; d++) if (ground.neighbors[from * 6 + d] === to) return true
  return false
}

/** May an aircraft bomb this city at all, from wherever it would be? One of a nation its own is at war with, that its nation has seen. */
export function mayBomb(game: GameState, unit: Unit, hex: number): boolean {
  if (game.explored[unit.owner]?.[hex] !== 1) return false
  return game.cities.some((held, nation) => nation !== unit.owner && atWar(game, unit.owner, nation) && held.includes(hex))
}

/** The cities an aircraft could bomb now: those beside it of a nation its own is at war with, that its nation has seen. None with no Movement or no attacks left. */
export function bombTargets(ground: Ground, game: GameState, unit: Unit): number[] {
  if (!canFly(unit) || attacksLeft(unit) <= 0) return []
  const list: number[] = []
  for (let d = 0; d < 6; d++) {
    const hex = ground.neighbors[unit.hex * 6 + d]
    if (hex >= 0 && ground.development.cityAt[hex] >= 0 && !list.includes(hex) && mayBomb(game, unit, hex)) list.push(hex)
  }
  return list
}

/** What happened when an aircraft bombed a city. */
export interface BombReport {
  readonly unit: Unit
  /** The city's hex. */
  readonly city: number
  /** The fight with whatever defended the city best, or null for a city nothing defended. */
  readonly odds: Odds | null
  readonly roll: number
  /** The bombs fell on the city: it lost a citizen. Otherwise nothing happened, unless a fighter or an anti-aircraft gun shot the aircraft down. */
  readonly won: boolean
  /** The city had one citizen, and is gone from the map. */
  readonly razed: boolean
  /** The units lost: the aircraft, if it was shot down, or what stood in a city that is gone and cannot stand on bare land. */
  readonly destroyed: readonly Unit[]
  /** The money the aircraft's nation paid to refuel it: one that bombed from its base and had made its last attack. 0 otherwise. */
  readonly refuel: number
}

export interface Bombing {
  readonly game: GameState
  /** The land as it is after: changed only when the city is gone. */
  readonly ground: Ground
  readonly report: BombReport
}

export { razeCity }

/** Bomb a city beside the aircraft. Null, and nothing changes, if it cannot. */
function bombCityNow(ground: Ground, game: GameState, unitId: number, hex: number): Bombing | null {
  const unit = unitById(game, unitId)
  const town = townAt(game, hex)
  if (!unit || !town || !beside(ground, unit.hex, hex) || !bombTargets(ground, game, unit).includes(hex)) return null
  const odds = defenseOf(ground, game, unit, hex)
  const rng = { ...game.rng }
  const roll = nextUint32(rng) / 4294967296
  const won = odds === null || roll < odds.chance
  // Bombs on a city nobody defends are no fight.
  const fought = odds ? withFight(game, unit.owner, odds.defender.owner, odds.chance, won) : game
  /** The aircraft after the run: it has made one more attack, for a point of Movement. */
  const after = (one: Unit): Unit => {
    const left = one.movesLeft - ATTACK_COST
    return { ...one, movesLeft: left < SPENT ? 0 : left, fortified: false, fired: (one.fired ?? 0) + 1 }
  }
  if (!won) {
    // A fighter that came up, or an anti-aircraft gun, shoots it down. Anything else on the ground only drives it off.
    if (!fliesAway(unit, odds.defender)) {
      const downed: GameState = {
        ...fought,
        rng,
        units: game.units.filter((other) => other.id !== unitId).map((other) => (other.id === odds.defender.id ? afterWin(other) : other)),
      }
      return { game: withResults(downed, unit.owner, odds.defender.owner, [unit]), ground, report: { unit, city: hex, odds, roll, won, razed: false, destroyed: [unit], refuel: 0 } }
    }
    const landing = refuelled({ ...fought, rng, units: game.units.map((other) => (other.id === unitId ? after(other) : other)) }, unitId)
    return { game: landing.game, ground, report: { unit, city: hex, odds, roll, won, razed: false, destroyed: [], refuel: landing.paid } }
  }
  // The bombs fell on the city: a win to the aircraft's name, and no unit destroyed.
  const flown = game.units.map((other) => (other.id === unitId ? after(afterWin(other, 1, 0)) : other))
  let next: GameState = { ...fought, rng, units: flown }
  if (town.citizens > 1) {
    next = { ...next, towns: next.towns.map((other) => (other.hex === hex ? { ...other, citizens: other.citizens - 1 } : other)) }
    const landing = refuelled(next, unitId)
    return { game: landing.game, ground, report: { unit, city: hex, odds, roll, won, razed: false, destroyed: [], refuel: landing.paid } }
  }
  const razed = razeCity(ground, next, hex)
  // What stood in the city and is gone with it was destroyed in battle; what a finished nation had elsewhere was not.
  const counted = withResults(razed.game, unit.owner, holderOf(game, hex), razed.lost.filter((one) => one.hex === hex))
  const landing = refuelled(counted, unitId)
  return { game: landing.game, ground: razed.ground, report: { unit, city: hex, odds, roll, won, razed: true, destroyed: razed.lost, refuel: landing.paid } }
}

/** `bombCity`, told to whoever watches (game/watch.ts). */
export function bombCity(ground: Ground, game: GameState, unitId: number, hex: number): Bombing | null {
  return watched(ground, game, () => raidNoted(game, unitId, hex, bombCityNow(ground, game, unitId, hex)), () => ({ kind: 'bomb', unit: unitId, hex }))
}
