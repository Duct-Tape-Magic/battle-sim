/**
 * How much forest the player's Settlers on auto keep on a city's land.
 *
 * The player sets a share for the nation, and may set one for a city: of
 * the city's open land (its forest, grassland, plains, jungle and wetland
 * that hold no special resource), so much is to be forest. Settlers on auto
 * clear forest above the share and plant forest below it. A hex with a
 * special resource is never changed and is not counted.
 *
 * Only the player's Settlers follow it: the rivals leave forest alone, as
 * every nation did before there was a share.
 */

import { Improvement } from '../../data/improvements.ts'
import { CLEAR_DISCOVERY, PLANT_DISCOVERY } from '../../data/land.ts'
import { Terrain } from '../../data/terrain.ts'
import { landOf } from '../city/city.ts'
import { ownsCity, townAt, withTown } from '../game/game.ts'
import type { GameState, Ground, Town } from '../game/game.ts'
import { hasWaterNextDoor } from '../map/development.ts'
import { SPECIAL_RESOURCE } from '../map/types.ts'
import { knows } from '../science/science.ts'

/** The shares a player can choose, in percent. */
export const FOREST_SHARES: readonly number[] = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]
/** A city's own setting that leaves its forest alone, whatever the nation's says. */
export const FOREST_ALONE = -1

/** What a setting says: a share in percent, or null to leave forest alone. */
export type ForestShare = number | null

/** The nation's setting. A game saved before there was one leaves forest alone. */
export function nationForest(game: GameState): ForestShare {
  return game.forestShare ?? null
}

/** A city's own setting, or 'nation' where it follows the nation's. */
export function cityForest(town: Town): ForestShare | 'nation' {
  if (town.forestShare === undefined) return 'nation'
  return town.forestShare < 0 ? null : town.forestShare
}

/** The share a city's land is kept to: its own, or the nation's. Null for a city that is not the player's. */
export function forestFor(game: GameState, nation: number, city: number): ForestShare {
  if (nation !== game.player || !ownsCity(game, nation, city)) return null
  const town = townAt(game, city)
  const own = town ? cityForest(town) : 'nation'
  return own === 'nation' ? nationForest(game) : own
}

/** Set the nation's share, or null to leave forest alone. */
export function setNationForest(game: GameState, share: ForestShare): GameState {
  if (nationForest(game) === share) return game
  if (share !== null) return { ...game, forestShare: share }
  const { forestShare: _was, ...rest } = game
  return rest
}

/** Set a city's own share: null to leave its forest alone, 'nation' to follow the nation's again. */
export function setCityForest(game: GameState, nation: number, hex: number, share: ForestShare | 'nation'): GameState {
  const town = townAt(game, hex)
  if (!town || !ownsCity(game, nation, hex) || cityForest(town) === share) return game
  if (share !== 'nation') return withTown(game, { ...town, forestShare: share ?? FOREST_ALONE })
  const { forestShare: _was, ...rest } = town
  return withTown(game, rest)
}

/** A city's open land and what its Settlers on auto are to do about its forest. */
export interface ForestPlan {
  /** The hexes that count: forest, grassland, plains, jungle and wetland of its land with no special resource. */
  readonly open: number
  /** How many of them are forest now. */
  readonly forest: number
  /** How many are to be forest. */
  readonly aim: number
  /** The forest hexes to clear, where there is too much and the nation can clear land. */
  readonly clear: readonly number[]
  /** The hexes to plant, where there is too little and the nation can plant. */
  readonly plant: readonly number[]
}

const OPEN: readonly number[] = [Terrain.Forest, Terrain.Grassland, Terrain.Plains, Terrain.Jungle, Terrain.Wetland]

/**
 * What a city's land holds and what is to change on it, or null for a city
 * whose forest is left alone.
 *
 * Of the forest, the hexes that could be farmed once cleared go first: a
 * forest with no water near is worth most as forest. To plant, jungle and
 * wetland come first, which give next to nothing as they are; then plains
 * and then grassland that cannot be farmed; and only then farmed land,
 * plains before grassland. Among equals the hex nearest the city is taken.
 * A hex Settlers are already clearing or planting counts as done.
 */
export function forestPlan(ground: Ground, game: GameState, nation: number, city: number): ForestPlan | null {
  const share = forestFor(game, nation, city)
  if (share === null) return null
  const known = game.science[nation]?.known
  if (!plans || plans.map !== ground.map || plans.development !== ground.development || plans.units !== game.units || plans.towns !== game.towns || plans.share !== game.forestShare || plans.known !== known) {
    const jobs = new Map<number, string>()
    for (const unit of game.units) {
      if (unit.owner === nation && unit.job && (unit.job.build === 'clear' || unit.job.build === 'plant')) jobs.set(unit.hex, unit.job.build)
    }
    plans = { map: ground.map, development: ground.development, units: game.units, towns: game.towns, share: game.forestShare, known, jobs, of: new Map() }
  }
  const kept = plans.of.get(city)
  if (kept) return kept
  const { map, development, neighbors } = ground
  const { jobs } = plans
  const farmable = (hex: number): boolean => development.improvements[hex] === Improvement.Farmland || hasWaterNextDoor(map, development, neighbors, hex)
  let open = 0
  let forest = 0
  // The forest there will be when the work in hand is done.
  let coming = 0
  const forests: number[] = []
  const others: number[] = []
  for (const hex of landOf(ground, city)) {
    const terrain = map.terrain[hex]
    if (!OPEN.includes(terrain) || (map.specials[hex] & SPECIAL_RESOURCE) !== 0) continue
    open++
    const job = jobs.get(hex)
    if (terrain === Terrain.Forest) {
      forest++
      if (job === 'clear') continue
      coming++
      forests.push(hex)
    } else if (job === 'plant') coming++
    else if (job === undefined) others.push(hex)
  }
  const aim = Math.round((share * open) / 100)
  // The order of the city's land is nearest first, and a sort keeps it among equals.
  const clearRank = (hex: number): number => (farmable(hex) ? 0 : 1)
  const plantRank = (hex: number): number => {
    const terrain = map.terrain[hex]
    if (terrain === Terrain.Jungle || terrain === Terrain.Wetland) return 0
    return (farmable(hex) ? 2 : 0) + (terrain === Terrain.Plains ? 1 : 2)
  }
  const clear = coming > aim && knows(game, nation, CLEAR_DISCOVERY) ? [...forests].sort((a, b) => clearRank(a) - clearRank(b)).slice(0, coming - aim) : []
  const plant = coming < aim && knows(game, nation, PLANT_DISCOVERY) ? [...others].sort((a, b) => plantRank(a) - plantRank(b)).slice(0, aim - coming) : []
  const plan: ForestPlan = { open, forest, aim, clear, plant }
  plans.of.set(city, plan)
  return plan
}
let plans: {
  readonly map: Ground['map']
  readonly development: Ground['development']
  readonly units: GameState['units']
  readonly towns: GameState['towns']
  readonly share: number | undefined
  readonly known: readonly string[] | undefined
  readonly jobs: Map<number, string>
  readonly of: Map<number, ForestPlan>
} | null = null

/** What the player's Settlers on auto would do on a hex for its city's forest: clear it, plant it, or nothing. */
export function forestWork(ground: Ground, game: GameState, nation: number, hex: number): 'clear' | 'plant' | null {
  if (nation !== game.player) return null
  const { development } = ground
  if (development.cityAt[hex] >= 0) return null
  const city = development.cities[development.workedBy[hex]]
  if (!city) return null
  const plan = forestPlan(ground, game, nation, city.hex)
  if (!plan) return null
  if (plan.clear.includes(hex)) return 'clear'
  return plan.plant.includes(hex) ? 'plant' : null
}
