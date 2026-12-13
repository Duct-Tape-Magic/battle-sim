/**
 * Science: what a nation knows, what it is finding out, and what each
 * discovery lets it build (PLAN.md, section 0.3).
 *
 * The science of a nation's cities fills one store. When the store holds
 * the cost of the discovery the nation is working toward, the discovery is
 * made, and the nation chooses the next. A discovery has a fixed price by
 * its age.
 */

import { GOVERNMENTS } from '../../data/governments.ts'
import { WONDERS } from '../../data/wonders.ts'
import { BUILDINGS } from '../../data/buildings.ts'
import type { BuildingDef } from '../../data/buildings.ts'
import { IMPROVEMENTS, improvementDef } from '../../data/improvements.ts'
import { CATCH_UP_PERCENT, DISCOVERIES, discoveryDef, priceOfDiscovery, startingDiscoveries } from '../../data/discoveries.ts'
import type { DiscoveryDef } from '../../data/discoveries.ts'
import { CLEAR_DISCOVERY, PLANT_DISCOVERY } from '../../data/land.ts'
import { RAILROAD_DISCOVERY } from '../../data/routes.ts'
import { SOLDIERS_NOW } from '../../data/soldiers.ts'
import type { SoldierDef } from '../../data/soldiers.ts'
import { DUG_IN_PERCENT, ENTRENCHED_PERCENT } from '../../data/terrain.ts'
import { FLAK, weaponByKey, WEAPONS } from '../../data/weapons.ts'
import type { WeaponDef } from '../../data/weapons.ts'
import type { GameState, Science } from '../game/game.ts'

const NOTHING: Science = { known: [], researching: null, beakers: 0 }

/** What a nation knows on the first turn. */
export function startScience(): Science {
  return { known: startingDiscoveries(), researching: null, beakers: 0 }
}

export function scienceOf(game: GameState, nation: number): Science {
  return game.science?.[nation] ?? NOTHING
}

function withScience(game: GameState, nation: number, science: Science): GameState {
  return { ...game, science: game.nations.map((_, owner) => (owner === nation ? science : scienceOf(game, owner))) }
}

/** Has a nation made this discovery? What needs none is known to all. */
export function knows(game: GameState, nation: number, key: string | null): boolean {
  return key === null || scienceOf(game, nation).known.includes(key)
}

/**
 * Has any other nation made this discovery? A wonder waits for it
 * (`orderBar`), so that the nation ahead in science does not take every
 * wonder and pull further ahead. A nation out of the game still counts:
 * what was open stays open.
 */
export function rivalKnows(game: GameState, nation: number, key: string | null): boolean {
  return game.nations.some((_, other) => other !== nation && knows(game, other, key))
}

/** The discoveries a nation could work toward now: not yet made, with everything they need known. */
export function openDiscoveries(game: GameState, nation: number): DiscoveryDef[] {
  const known = new Set(scienceOf(game, nation).known)
  return DISCOVERIES.filter((one) => !known.has(one.key) && one.needs.every((need) => known.has(need)))
}

/**
 * The science a discovery costs a nation (by default the one it works
 * toward): the fixed price of its age (`AGE_PRICES`), less for one that the
 * nations it has met already know (`CATCH_UP_PERCENT`). Nothing, for a
 * nation that works toward nothing.
 */
export function discoveryCost(game: GameState, nation: number, key: string | null = scienceOf(game, nation).researching): number {
  if (key === null) return 0
  const full = priceOfDiscovery(key)
  let met = 0
  let knowing = 0
  for (let other = 0; other < game.nations.length; other++) {
    // 0 is Relation.Unmet.
    if (other === nation || (game.relations?.[nation]?.[other] ?? 0) === 0) continue
    met++
    if (scienceOf(game, other).known.includes(key)) knowing++
  }
  if (knowing === 0) return full
  return Math.max(1, Math.round(full * (1 - (CATCH_UP_PERCENT * knowing) / (100 * met))))
}

/** Set what a nation works toward. Nothing changes if it cannot. What is stored carries over. */
export function setResearch(game: GameState, nation: number, key: string): GameState {
  if (!openDiscoveries(game, nation).some((one) => one.key === key)) return game
  return withScience(game, nation, { ...scienceOf(game, nation), researching: key })
}

/** A nation makes a discovery, whatever it was working toward. */
export function learn(game: GameState, nation: number, key: string): GameState {
  const science = scienceOf(game, nation)
  if (science.known.includes(key)) return game
  discoveryDef(key)
  return withScience(game, nation, {
    ...science,
    known: [...science.known, key],
    researching: science.researching === key ? null : science.researching,
  })
}

/**
 * A turn of a nation's science: what its cities made goes into the store,
 * and a full store makes the discovery it was working toward. Returns the
 * key of the discovery made, or null.
 */
export function runScience(game: GameState, nation: number, made: number): { game: GameState; discovered: string | null } {
  const science = scienceOf(game, nation)
  const beakers = science.beakers + Math.max(0, made)
  const cost = discoveryCost(game, nation)
  if (science.researching === null || beakers < cost) {
    return { game: withScience(game, nation, { ...science, beakers }), discovered: null }
  }
  const key = science.researching
  return { game: learn(withScience(game, nation, { ...science, beakers: beakers - cost }), nation, key), discovered: key }
}

/** The weapons a nation can arm a unit with. */
export function weaponsOf(game: GameState, nation: number): WeaponDef[] {
  // The list of what a nation knows is replaced when it learns something, never changed: the weapons are worked out once for each.
  const list = scienceOf(game, nation).known
  let kept = WEAPONS_KNOWN.get(list)
  if (!kept) {
    const known = new Set(list)
    kept = WEAPONS.filter((weapon) => weapon.discovery === null || known.has(weapon.discovery))
    WEAPONS_KNOWN.set(list, kept)
  }
  return [...kept]
}
const WEAPONS_KNOWN = new WeakMap<readonly string[], WeaponDef[]>()

/** Does a nation know how to make a weapon? */
export function hasWeapon(game: GameState, nation: number, weapon: number): boolean {
  const def = WEAPONS[weapon]
  return def !== undefined && knows(game, nation, def.discovery)
}

/** The best weapon for shooting aircraft down that a nation can make (the Air defense before the gun), or null with none. */
export function bestFlak(game: GameState, nation: number): WeaponDef | null {
  for (let k = FLAK.length - 1; k >= 0; k--) {
    const weapon = weaponByKey(FLAK[k])
    if (hasWeapon(game, nation, weapon.id)) return weapon
  }
  return null
}

/** The soldier types a nation's science lets it raise. */
export function soldiersOf(game: GameState, nation: number): SoldierDef[] {
  return SOLDIERS_NOW.filter((soldier) => knows(game, nation, soldier.discovery))
}

/** The buildings a nation's science lets it build. */
export function buildingsOf(game: GameState, nation: number): BuildingDef[] {
  return BUILDINGS.filter((building) => knows(game, nation, building.discovery))
}

/** Can a nation's Settlers build an improvement? Each waits for a discovery: farmland for farming, a mine for mining. */
export function canImprove(game: GameState, nation: number, improvement: number): boolean {
  return knows(game, nation, improvementDef(improvement).discovery)
}

/** What a discovery brings, in words: "Rifle", "Library", "Infantry", "Settlers build farmland". */
export function bringsOf(key: string): string[] {
  const brings: string[] = []
  for (const soldier of SOLDIERS_NOW) {
    if (soldier.discovery === key) brings.push(soldier.name)
  }
  for (const weapon of WEAPONS) if (weapon.discovery === key) brings.push(weapon.name)
  for (const building of BUILDINGS) if (building.discovery === key) brings.push(building.name)
  for (const wonder of WONDERS) if (wonder.discovery === key) brings.push(`${wonder.name} (a wonder)`)
  for (const government of GOVERNMENTS) if (government.discovery === key) brings.push(`the ${government.name.toLowerCase()} (a government)`)
  for (const improvement of IMPROVEMENTS) {
    if (improvement.discovery === key) brings.push(`Settlers build ${improvement.name.toLowerCase()}s`.replace('farmlands', 'farmland'))
  }
  if (key === 'entrenchment') brings.push(`Units fortified outside a city are entrenched: Defense +${ENTRENCHED_PERCENT}%, not +${DUG_IN_PERCENT}%`)
  if (key === CLEAR_DISCOVERY) brings.push('Settlers clear forest, jungle and wetland')
  if (key === PLANT_DISCOVERY) brings.push('Settlers plant forests')
  if (key === RAILROAD_DISCOVERY) brings.push('Settlers lay railroads')
  return brings
}

/** Can a nation's Settlers lay a railroad? */
export function canLayRail(game: GameState, nation: number): boolean {
  return knows(game, nation, RAILROAD_DISCOVERY)
}

/** The discoveries that need this one. */
export function leadsTo(key: string): DiscoveryDef[] {
  return DISCOVERIES.filter((one) => one.needs.includes(key))
}
