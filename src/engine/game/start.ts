/**
 * Setting up a game: two to eight nations on an empty world, each with one
 * unit of Settlers, a little money and nothing else (PLAN.md, section 0.3).
 *
 * Nothing is built on the world: no cities, no roads, no farmland. The
 * first city a nation's Settlers found is its capital. Everything here
 * follows from the world and the nations alone: the same world and the same
 * setup always give the same start.
 */

import { FOREST_SHARE_START, SPECIALS } from '../../data/land.ts'
import { SPECIAL_RESOURCE } from '../map/types.ts'
import { SITE_NEAR, SITE_ON, SITE_RIVER, SITE_SPECIAL } from '../../data/cities.ts'
import { START_RATES, START_TREASURY } from '../../data/economy.ts'
import { TUNING } from '../../data/tuning.ts'
import { FIRST_DIFFICULTY, MOST_NATIONS, Personality } from '../../data/nations.ts'
import { Soldier, START_DEFENDERS } from '../../data/soldiers.ts'
import { weaponByKey } from '../../data/weapons.ts'
import { terrainDef } from '../../data/terrain.ts'
import { Rng, seedFromString } from '../core/rng.ts'
import { dealPlayers } from '../ai/playbook.ts'
import { TRAINED_BOTS } from '../bots/trained.ts'
import { startScience } from '../science/science.ts'
import { gridDistance } from '../hex/grid.ts'
import { forEachWithin, labelRegions } from '../hex/regions.ts'
import { placeHuts } from '../units/huts.ts'
import { FRESH, numbersOf } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'
import { allRelations, freshRule, Relation } from './game.ts'
import type { GameState, Ground, Nation } from './game.ts'
import { explore } from './sight.ts'

export const SKIRMISH_NATIONS: readonly Nation[] = [
  { name: 'Your nation', color: 0x2e6fd6, leader: '', personality: Personality.Trader },
  { name: 'Rival nation', color: 0xc0392b, leader: '', personality: Personality.Trader },
]

/** Who plays a game, and how hard it is. */
export interface GameSetup {
  /** The nations, in the order they are given their places. */
  readonly nations: readonly Nation[]
  /** The nation the person at the screen plays, or -1 when the computer plays them all. */
  readonly player: number
  /** The difficulty level (see DIFFICULTIES). */
  readonly difficulty: number
  /** Every nation has met every other and is at war with it from the first turn. */
  readonly war?: boolean
  /** The rivals are played by the three bots, each by the trained table of its grade (src/engine/bots/trained.ts), and not by the old rivals. */
  readonly bots?: boolean
}

/** You against one rival, at war from the first turn. */
export const SKIRMISH_SETUP: GameSetup = { nations: SKIRMISH_NATIONS, player: 0, difficulty: FIRST_DIFFICULTY, war: true }

/** No two nations start nearer than this many hexes. */
export const START_GAP = 6
/** A nation starts on a landmass with at least this many hexes of land, room for three or four cities, while there are places on such land. */
export const START_LAND = 120

/**
 * How good a place a hex is for a city: the land it stands on and the land
 * within two hexes of it, with more for each special resource there and
 * for each hex a river runs through.
 */
export function siteWorth(ground: Ground, hex: number): number {
  // The land does not change: what a hex is worth is worked out once.
  let kept = WORTHS.get(ground.map.terrain)
  if (!kept || kept.neighbors !== ground.neighbors) {
    kept = { neighbors: ground.neighbors, worths: new Float64Array(ground.map.terrain.length).fill(NaN) }
    WORTHS.set(ground.map.terrain, kept)
  }
  const known = kept.worths[hex]
  if (known === known) return known
  const { map } = ground
  let worth = SITE_ON[map.terrain[hex]] ?? 0
  forEachWithin(ground.neighbors, hex, 2, (other, distance) => {
    if (distance > 0) worth += SITE_NEAR[map.terrain[other]] ?? 0
    if ((map.specials[other] & SPECIAL_RESOURCE) !== 0 && SPECIALS[map.terrain[other]]) worth += SITE_SPECIAL
    if (map.rivers[other] !== 0) worth += SITE_RIVER
  })
  kept.worths[hex] = worth
  return worth
}

/** What each hex asked about is worth as a site, by the land it was read from: NaN where nobody has asked. */
const WORTHS = new WeakMap<Uint8Array, { readonly neighbors: Int32Array; readonly worths: Float64Array }>()

/**
 * Where the nations of a game start, in order: drawn by lot over all the
 * land of the world (PLAN.md, decision 180). A place is land a city can
 * stand on, on a landmass of at least `START_LAND` hexes, no nearer than
 * `START_GAP` hexes to a place already drawn. Nothing puts two nations on
 * the same landmass, and nothing keeps them off it: a nation, the player's
 * too, may start alone over the sea. The lot is the same every time for the
 * same world. If the big landmasses have too few places the smaller ones
 * are drawn from as well; there may still be fewer places than were asked
 * for: a world has only so much land.
 */
export function startSites(ground: Ground, count: number): number[] {
  const { map, neighbors } = ground
  const n = map.width * map.height
  const { label, sizes } = labelRegions(n, neighbors, (hex) => terrainDef(map.terrain[hex]).moveCost.foot !== null)
  const roomy: number[] = []
  const cramped: number[] = []
  for (let hex = 0; hex < n; hex++) {
    if (label[hex] < 0 || !(SITE_ON[map.terrain[hex]] > 0)) continue
    if (sizes[label[hex]] >= START_LAND) roomy.push(hex)
    else cramped.push(hex)
  }
  const lot = new Rng(`${map.seed}/places`)
  const chosen: number[] = []
  for (const places of [roomy, cramped]) {
    // Every place in an order drawn by lot: the first that are far enough from those before them are taken.
    for (let k = places.length - 1; k > 0; k--) {
      const other = lot.int(k + 1)
      const kept = places[k]
      places[k] = places[other]
      places[other] = kept
    }
    for (const hex of places) {
      if (chosen.length >= count) return chosen
      if (chosen.every((other) => gridDistance(map, hex, other) >= START_GAP)) chosen.push(hex)
    }
  }
  return chosen
}

/** How many nations a world has room for: at least two, at most the roster. */
export function mostNations(ground: Ground): number {
  return Math.max(2, Math.min(MOST_NATIONS, startSites(ground, MOST_NATIONS).length))
}

/** Two nations in place and at war, the player to move. */
export function startSkirmish(ground: Ground): GameState {
  return startGame(ground, SKIRMISH_SETUP)
}

/**
 * A new game: every nation's Settlers and its first Defender in place, the player to move. A
 * nation the world has no room for is left out, the last of the list first.
 */
export function startGame(ground: Ground, setup: GameSetup): GameState {
  const sites = startSites(ground, setup.nations.length)
  // A world with room for one nation or none still gets its two, the second with nothing: there is no game on it.
  const nations = sites.length >= 2 ? setup.nations.slice(0, sites.length) : setup.nations.slice(0, 2)
  const units: Unit[] = []
  sites.slice(0, nations.length).forEach((hex, owner) => {
    const settlers: Unit = { ...FRESH, id: units.length, owner, hex, soldier: Soldier.Settlers, weapon: null, movesLeft: 0, made: 0 }
    units.push({ ...settlers, movesLeft: numbersOf(settlers).movement })
  })
  // Its Defenders come after every nation's Settlers, so that the Settlers keep the numbers they always had.
  const club = weaponByKey('club').id
  sites.slice(0, nations.length).forEach((hex, owner) => {
    for (let count = 0; count < START_DEFENDERS; count++) {
      const defender: Unit = { ...FRESH, id: units.length, owner, hex, soldier: Soldier.Defender, weapon: club, movesLeft: 0, made: 0 }
      units.push({ ...defender, movesLeft: numbersOf(defender).movement })
    }
  })
  const n = ground.map.width * ground.map.height
  // You find the land as you go, and so do the rivals the three bots play: they see what a player in their place sees (the user's
  // rule of 11 December 2026; src/engine/bots/knows.ts). Only the old rivals, which no game of the app has now, know the land from
  // the start, as the computer's nations did in Civilization.
  const explored = nations.map((_, nation) =>
    nation === setup.player || setup.bots
      ? explore(
          ground,
          new Uint8Array(n),
          units.filter((unit) => unit.owner === nation).map((unit) => unit.hex),
        )
      : new Uint8Array(n).fill(1),
  )
  const grades = dealPlayers(setup.difficulty, nations.length, setup.player, ground.map.seed)
  const game: GameState = {
    nations,
    player: setup.player,
    units,
    turn: 0,
    rng: seedFromString(`${ground.map.seed}/skirmish`),
    explored,
    // A nation has no home until it founds its first city.
    home: nations.map(() => -1),
    cities: nations.map(() => []),
    towns: [],
    treasury: nations.map(() => Math.round(START_TREASURY * TUNING.startTreasury)),
    rates: nations.map(() => START_RATES),
    science: nations.map(() => startScience()),
    changes: [],
    huts: placeHuts(ground, sites.slice(0, nations.length)),
    nextId: units.length,
    drills: nations.map(() => Soldier.Defender),
    relations: allRelations(nations.length, setup.war ? Relation.War : Relation.Unmet),
    spoke: allRelations(nations.length, 0),
    talks: [],
    difficulty: setup.difficulty,
    grades,
    // A person's Settlers on auto keep a share of each city's land as forest from the start; the computer's nations have no share.
    ...(setup.player >= 0 ? { forestShare: FOREST_SHARE_START } : {}),
    ...(setup.bots ? { bots: grades.map((grade, nation) => (nation === setup.player ? null : (TRAINED_BOTS[grade] ?? null))) } : {}),
    ...freshRule(nations.length),
  }
  return game
}
