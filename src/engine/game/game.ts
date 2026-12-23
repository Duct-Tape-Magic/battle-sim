/**
 * The state of a game: who is playing, every unit, and whose turn it is.
 *
 * The state is a plain value. Nothing here changes it in place: each action
 * returns a new state, which keeps the rules easy to test and, later, to
 * save, replay and hand to the computer player.
 */

import { WONDERS } from '../../data/wonders.ts'
import {
  END_TURN,
  SCORE_PER_CITIZEN,
  SCORE_PER_DISCOVERY,
  SCORE_PER_UNIT,
  SCORE_PER_WONDER,
  SUPERPOWER_SHARE,
} from '../../data/economy.ts'
import type { Rates } from '../../data/economy.ts'
import type { RngState } from '../core/rng.ts'
import { buildNeighborTable } from '../hex/grid.ts'
import { changeLand, mapAfter } from '../map/development.ts'
import type { Development, LandChange } from '../map/development.ts'
import type { GameMap } from '../map/types.ts'
import { attacksOf, refuelOf } from '../../data/weapons.ts'
import { airTurns, carriesOf, countsAttacks, hangarOf, isAircraft, isAloft, isLandUnit, isShip, landed, numbersOf, unitWeapon } from '../units/unit.ts'
import type { HutFind } from '../units/huts.ts'
import type { Tower } from '../units/towers.ts'
import type { Fights } from '../units/luck.ts'
import type { BattleLoss } from '../units/results.ts'
import type { Unit } from '../units/unit.ts'
import type { Playbook } from '../ai/playbook.ts'
import type { PowerRecord } from './power.ts'
import type { Campaign } from '../bots/campaign.ts'
import type { Invasion } from '../bots/invasion.ts'
import type { BotTable } from '../bots/table.ts'
import type { Alarm, Objective, Picture } from '../ai/picture.ts'

export interface Nation {
  readonly name: string
  /** 0xRRGGBB: the color behind its units. */
  readonly color: number
  /** Its ruler, by title and name, or '' for a nation with none. */
  readonly leader: string
  /** How the computer plays it (see src/data/nations.ts). */
  readonly personality: number
}

/** The peaceful side of a new game: every nation a chiefdom, no wonder built. */
export function freshRule(count: number): Pick<GameState, 'government' | 'revolution' | 'wonders'> {
  return {
    government: Array.from({ length: count }, () => 0),
    revolution: Array.from({ length: count }, () => null),
    wonders: WONDERS.map(() => -1),
  }
}

/** How two nations stand with one another. */
export const Relation = {
  /** They have never met. They are at war, though neither knows where the other is. */
  Unmet: 0,
  War: 1,
  Peace: 2,
} as const

/**
 * What a rival's ruler has said to the player and waits to have answered:
 * an offer of peace, peace for a price (or, between nations at peace, the
 * price of keeping it), word that it is war, or an offer to trade science.
 */
export interface Talk {
  /** The nation that speaks. */
  readonly from: number
  readonly kind: 'peace' | 'tribute' | 'war' | 'trade'
  /** What it asks, for a tribute. */
  readonly money: number
  /** For a trade of science: the discovery it would take from the player, by its key. */
  readonly takes?: string
}

/**
 * What a city is building: a unit, by its soldiers and their weapon (null
 * for Settlers or a caravan), a building, or a wonder.
 */
export type BuildOrder =
  | { readonly kind: 'unit'; readonly soldier: number; readonly weapon: number | null }
  | { readonly kind: 'building'; readonly building: number }
  | { readonly kind: 'wonder'; readonly wonder: number }

/**
 * A city as the game knows it: how many people it has, what they have
 * stored and what they are building. Where it stands and what it is called
 * belong to the land (`Development`); who holds it is in `GameState.cities`.
 */
export interface Town {
  /** The hex the city stands on. */
  readonly hex: number
  /** Its size: each citizen works one hex, or none as a specialist. */
  readonly citizens: number
  /** Food stored toward the next citizen. */
  readonly food: number
  /** Production stored toward what it is building. */
  readonly shields: number
  /** What it is building, or null for a city that waits for an order. */
  readonly build: BuildOrder | null
  /** 1 for each building it has, by building id, and 0 for the others. */
  readonly buildings: readonly number[]
  /** The city places its own citizens: on the best land, with as many kept off it as keep order. */
  readonly auto: boolean
  /** The hexes its citizens work when it is not on auto. */
  readonly worked: readonly number[]
  /** Of its citizens who work no land when it is not on auto, how many collect tax and how many study. The rest entertain. */
  readonly taxmen: number
  readonly scientists: number
  /** The city stands beside water: it can build ships and a Harbor, and ships can put in. */
  readonly port: boolean
  /** The hexes of the cities it has a trade route with. */
  readonly routes: readonly number[]
  /** The turns in a row its nation's turn has found it in disorder (src/engine/city/revolt.ts). Absent means none. */
  readonly riots?: number
  /** The buildings the city has asked its nation for and still lacks, so that it asks for each once (the player's cities only). */
  readonly asked?: readonly number[]
  /** The city chooses its own city improvements (src/engine/city/governor.ts). Absent means it waits for orders. */
  readonly autoBuilds?: boolean
  /** The share of its open land the player's Settlers on auto keep as forest, in percent, or -1 to leave its forest alone (src/engine/units/forest.ts). Absent means the nation's share. */
  readonly forestShare?: number
  /** The turn a building of it was last sold: one sale a city a turn (`sell` in src/engine/city/build.ts). Absent means never. */
  readonly soldOn?: number
}

/** A nation's revolution: the government it is changing to, and the turns until that begins. */
export interface Revolution {
  readonly to: number
  readonly left: number
}

/** What a nation knows, and what it is finding out. */
export interface Science {
  /** The keys of the discoveries it has made (see DISCOVERIES). */
  readonly known: readonly string[]
  /** The key of the discovery it is working toward, or null with none chosen. */
  readonly researching: string | null
  /** Science stored toward it. */
  readonly beakers: number
}

/** A turn so long ago that nothing still remembers it. */
export const LONG_AGO = -1000

export interface GameState {
  readonly nations: readonly Nation[]
  /** The nation the person at the screen plays. */
  readonly player: number
  readonly units: readonly Unit[]
  /** Turns played so far: 0 during the first turn. */
  readonly turn: number
  /** Where the game's luck comes from. Every fight moves it on. */
  readonly rng: RngState
  /** For each nation, the land it has seen: 1 on every hex one of its units has ever seen (see sight.ts). */
  readonly explored: readonly Uint8Array[]
  /** For each nation, the hex of its capital, the first city it founded, or -1 before it has founded one. */
  readonly home: readonly number[]
  /**
   * For each nation, the hexes of the cities it holds, in the order it came
   * by them.
   */
  readonly cities: readonly (readonly number[])[]
  /** Every city in the world, held or free, in the order of the land's own list. Cities founded in play follow. */
  readonly towns: readonly Town[]
  /** For each nation, the money it has. */
  readonly treasury: readonly number[]
  /** For each nation, how it splits its Trade between tax, science and Luxury. */
  readonly rates: readonly Rates[]
  /** For each nation, what it knows and what it is finding out. */
  readonly science: readonly Science[]
  /**
   * What the game has done to the land, in order: every wreck, every
   * improvement and road Settlers finished, every city founded. The land as
   * it stands is the world the game started on with these carried out (see
   * `landAfter`).
   */
  readonly changes: readonly LandChange[]
  /** The id the next new unit gets. */
  readonly nextId: number
  /** For each nation, the soldier type it is training now: one of the four that fight (see units/training.ts). */
  readonly drills: readonly number[]
  /** How each nation stands with each other: `relations[a][b]`, the same both ways (see `Relation`). */
  readonly relations: readonly (readonly number[])[]
  /** The turn each pair of nations last made war or peace, or talked of it. */
  readonly spoke: readonly (readonly number[])[]
  /**
   * The turn each pair of nations made the peace they have, or paid for it
   * again: `peaceFrom[a][b]`, the same both ways. Each side's government
   * says how many turns from then it must keep it (see `peaceHold`). A pair
   * with no turn noted, as in a game saved before this rule, is free.
   */
  readonly peaceFrom?: readonly (readonly number[])[]
  /**
   * The turn one of each pair of nations last broke their peace: `broken[a][b]`,
   * the same both ways. The two cannot make peace again for a while from then
   * (see `truceWait`). A pair with no turn noted is free to.
   */
  readonly broken?: readonly (readonly number[])[]
  /** The turn each pair of nations last traded science, or one refused the other: `traded[a][b]`, the same both ways (diplomacy/trade.ts). */
  readonly traded?: readonly (readonly number[])[]
  /** What rivals have said to the player, not yet answered. */
  readonly talks: readonly Talk[]
  /**
   * The rivals' units the player knows of, as a saved game keeps them (see `Sightings` in sight.ts). The app
   * keeps this as the game is played and writes it into every save; the rules never read it.
   */
  readonly sightings?: readonly (readonly [number, number])[]
  /** The watchtowers that stand, and who sees from each (units/towers.ts). Absent means none. */
  readonly towers?: readonly Tower[]
  /** What the player has lost in battle and destroyed, kind by kind (units/results.ts). Absent means nothing yet. The rules never read it. */
  readonly battles?: readonly BattleLoss[]
  /** The chances the player had in every fight it was in, and how many it won (units/luck.ts). Absent means no fight yet. The rules never read it. */
  readonly fights?: Fights
  /** The player has won, and plays on: nobody wins any more, and turn 600 ends nothing (`playOn` in ai/skirmishAi.ts). Absent means the game is still to be won. */
  readonly playOn?: boolean
  /** The hexes of the huts nobody has opened yet (units/huts.ts). A game from before there were huts has none. */
  readonly huts?: readonly number[]
  /** What was found in every hut opened so far, in order: a handful in a whole game. */
  readonly opened?: readonly HutFind[]
  /** The difficulty level (see DIFFICULTIES in src/data/nations.ts). */
  readonly difficulty: number
  /** For each nation, which player the computer plays it as (see Grade): dealt by the level when the game starts. */
  readonly grades?: readonly number[]
  /** Every nation's military, tech and civil power at the end of each turn (see power.ts). */
  readonly powers?: PowerRecord
  /** For each nation, all the science it has made so far (see `scienceMade` in power.ts). */
  readonly scienceMade?: readonly number[]
  /** For each nation, the playbook the computer plays it by, where that is not the usual one (see src/engine/ai/playbook.ts). */
  readonly playbooks?: readonly (Playbook | null)[]
  /** For each nation its three bots play, the table they play by (see src/engine/bots/table.ts); null for a nation the old rivals play. */
  readonly bots?: readonly (BotTable | null)[]
  /** The share of a city's open land the player's Settlers on auto keep as forest, in percent (src/engine/units/forest.ts). Absent, as in a game saved before there was one, means they leave forest alone. */
  readonly forestShare?: number
  /** For each nation, the turns on which it lost a city of late, taken or destroyed (see `lossesOf`). */
  readonly losses?: readonly (readonly number[])[]
  /** For each such nation, the city its field army is going for together, or null (see src/engine/bots/campaign.ts). */
  readonly campaigns?: readonly (Campaign | null)[]
  /** For each nation, the attacks from the air on its cities of late (see `raidsOn`). */
  readonly raids?: readonly (readonly Raid[])[]
  /** For each such nation, the nation it means to take whole, or null (see src/engine/bots/invasion.ts). */
  readonly invasions?: readonly (Invasion | null)[]
  /** For each such nation, the Production its military is still owed of its share. */
  readonly owed?: readonly number[]
  /** For each nation the computer plays with a memory, what it knows of the others' units (see src/engine/ai/picture.ts). */
  readonly pictures?: readonly Picture[]
  /** For each such nation, the city it is going for, or null. */
  readonly objectives?: readonly (Objective | null)[]
  /** For each such nation, the cities of its own it has seen threatened. */
  readonly alarms?: readonly (readonly Alarm[])[]
  /** For each nation, its government (see GOVERNMENTS). */
  readonly government: readonly number[]
  /** For each nation, the revolution it is in the middle of, or null. */
  readonly revolution: readonly (Revolution | null)[]
  /** For each wonder, the hex of the city it stands in, or -1 while nobody has built it. */
  readonly wonders: readonly number[]
}

/** Every pair of this many nations standing the same way with one another. */
export function allRelations(count: number, relation: number): number[][] {
  return Array.from({ length: count }, () => Array.from({ length: count }, () => relation))
}

/** How two nations stand. A nation is at peace with itself. */
export function relationOf(game: GameState, a: number, b: number): number {
  if (a === b) return Relation.Peace
  return game.relations[a]?.[b] ?? Relation.War
}

/** Are two nations at war? They are until they have made peace. */
export function atWar(game: GameState, a: number, b: number): boolean {
  return relationOf(game, a, b) !== Relation.Peace
}

/** The hexes of the cities held by the nations a nation is at peace with: it may not walk into them. */
export function peacefulCities(game: GameState, nation: number): number[] {
  const hexes: number[] = []
  game.cities.forEach((held, other) => {
    if (other !== nation && !atWar(game, nation, other)) hexes.push(...held)
  })
  return hexes
}

/** Have two nations met? */
export function hasMet(game: GameState, a: number, b: number): boolean {
  return relationOf(game, a, b) !== Relation.Unmet
}

/** The land a game is played on, and what is built on it. */
export interface Ground {
  readonly map: GameMap
  readonly development: Development
  /** Every hex's six neighbors (see buildNeighborTable). */
  readonly neighbors: Int32Array
}

export function groundOf(map: GameMap, development: Development): Ground {
  return { map, development, neighbors: buildNeighborTable(map) }
}

/** The same ground after the game has changed the land once more. */
export function groundAfter(ground: Ground, change: LandChange): Ground {
  const map = mapAfter(ground.map, change)
  const development = changeLand(map, ground.development, ground.neighbors, change)
  return map === ground.map && development === ground.development ? ground : { ...ground, map, development }
}

/** The ground brought up to date with what the game has done to the land between two of its states. */
export function groundSince(ground: Ground, before: GameState, after: GameState): Ground {
  let now = ground
  for (let k = before.changes.length; k < after.changes.length; k++) now = groundAfter(now, after.changes[k])
  return now
}

/** The city on a hex as the game knows it, or null. */
export function townAt(game: GameState, hex: number): Town | null {
  return game.towns.find((town) => town.hex === hex) ?? null
}

/** The game with one city replaced by a changed copy of itself. */
export function withTown(game: GameState, town: Town): GameState {
  return { ...game, towns: game.towns.map((other) => (other.hex === town.hex ? town : other)) }
}

export function unitById(game: GameState, id: number): Unit | null {
  const units = game.units
  let index = BY_ID.get(units)
  if (!index) {
    // Asked once of a list of units, it looks through them; asked again of the same list, it makes a table of them.
    if (lastAsked !== units) {
      lastAsked = units
      return units.find((unit) => unit.id === id) ?? null
    }
    index = new Map()
    for (const unit of units) if (!index.has(unit.id)) index.set(unit.id, unit)
    BY_ID.set(units, index)
  }
  return index.get(id) ?? null
}
const BY_ID = new WeakMap<readonly Unit[], Map<number, Unit>>()
let lastAsked: readonly Unit[] | null = null

/** The units that stand on a hex, in the order they arrived. Not the aircraft in the air over it (see `aloftAt`). */
export function unitsAt(game: GameState, hex: number): Unit[] {
  const here = unitsByHex(game.units).get(hex)
  return here ? [...here] : []
}

/** Everything at a hex: the units that stand on it, then the aircraft in the air over it. */
export function allAt(game: GameState, hex: number): Unit[] {
  return [...unitsAt(game, hex), ...aloftAt(game, hex)]
}

/** The aircraft in the air over a hex, of every nation, in the order they arrived. */
export function aloftAt(game: GameState, hex: number): Unit[] {
  const here = aloftByHex(game.units).get(hex)
  return here ? [...here] : []
}

/**
 * The units of a list by the hex they stand on, each hex's in the order of
 * the list, worked out once for each list: a game is never changed, only
 * replaced, so a list of units stands for the same units while it lives.
 * Nobody may change what it gives. An aircraft in the air stands on no hex
 * (PLAN.md, decision 176): those are in `aloftByHex`.
 */
export function unitsByHex(units: readonly Unit[]): ReadonlyMap<number, readonly Unit[]> {
  return placesOf(units).standing
}

/** The aircraft of a list that are in the air, by the hex they are over. Nobody may change what it gives. */
export function aloftByHex(units: readonly Unit[]): ReadonlyMap<number, readonly Unit[]> {
  return placesOf(units).aloft
}

interface Places {
  readonly standing: ReadonlyMap<number, readonly Unit[]>
  readonly aloft: ReadonlyMap<number, readonly Unit[]>
}

function placesOf(units: readonly Unit[]): Places {
  let places = BY_HEX.get(units)
  if (!places) {
    const standing = new Map<number, Unit[]>()
    const aloft = new Map<number, Unit[]>()
    for (const unit of units) {
      const made = isAloft(unit) ? aloft : standing
      const here = made.get(unit.hex)
      if (here) here.push(unit)
      else made.set(unit.hex, [unit])
    }
    places = { standing, aloft }
    BY_HEX.set(units, places)
  }
  return places
}
const BY_HEX = new WeakMap<readonly Unit[], Places>()

/** A bit for the owner of every unit in a list, worked out once for each list. */
function ownersOf(units: readonly Unit[]): number {
  let owners = OWNERS.get(units)
  if (owners === undefined) {
    owners = 0
    for (const unit of units) owners |= 1 << unit.owner
    OWNERS.set(units, owners)
  }
  return owners
}
const OWNERS = new WeakMap<readonly Unit[], number>()

/**
 * How many more land units a nation's ships on a hex can take aboard: what
 * they carry between them, less the land units already there. Land units
 * stand on water only aboard a ship.
 */
export function roomAboard(game: GameState, nation: number, hex: number): number {
  let room = 0
  for (const unit of game.units) {
    if (unit.hex !== hex || unit.owner !== nation) continue
    if (isAircraft(unit)) continue
    // An aircraft carrier's places are not counted: this is the room on the ships built to carry soldiers, which is what the rivals' ferries ask.
    room += isShip(unit) ? carriesOf(unit) : -1
  }
  return room
}

/**
 * Is this hex a watchtower the nation can use as a base (22 December 2026,
 * the user's)? One it holds, with no city on the hex and no unit of another
 * nation standing at it. Aircraft land there and vehicles are refilled there
 * as in a city.
 */
export function towerBase(game: GameState, nation: number, hex: number): boolean {
  if (!game.towers || !game.towers.some((tower) => tower.hex === hex && tower.owner === nation)) return false
  return townAt(game, hex) === null && (unitsByHex(game.units).get(hex) ?? []).every((unit) => unit.owner === nation)
}

/**
 * How many more aircraft a nation can base on a hex: any number in a city
 * it holds and at a watchtower of its own (`towerBase`), three for each of its aircraft carriers on water, less the
 * aircraft already aboard them. None anywhere else. An aircraft in the air
 * over the hex takes up no place.
 */
export function roomToLand(game: GameState, nation: number, hex: number): number {
  if (ownsCity(game, nation, hex) || towerBase(game, nation, hex)) return Infinity
  let room = 0
  let carried = 0
  let soldiers = 0
  for (const unit of unitsByHex(game.units).get(hex) ?? []) {
    if (unit.owner !== nation) continue
    if (isAircraft(unit)) room--
    else if (isShip(unit)) {
      room += hangarOf(unit)
      carried += carriesOf(unit)
    } else soldiers++
  }
  // Land units aboard that the other ships there cannot carry are on the carrier, in places an aircraft could have had.
  return room - Math.max(0, soldiers - carried)
}

/** Is this hex a city the nation holds? */
export function ownsCity(game: GameState, nation: number, hex: number): boolean {
  return game.cities[nation]?.includes(hex) ?? false
}

/** The nation that holds the city on a hex, or -1 for a free city (or no city at all). */
export function holderOf(game: GameState, hex: number): number {
  let holders = HOLDERS.get(game.cities)
  if (!holders) {
    holders = new Map()
    game.cities.forEach((held, nation) => {
      for (const city of held) if (!holders?.has(city)) holders?.set(city, nation)
    })
    HOLDERS.set(game.cities, holders)
  }
  return holders.get(hex) ?? -1
}

/** Who holds the city on each hex that has a held one, by the list of cities it was worked out from. */
const HOLDERS = new WeakMap<GameState['cities'], Map<number, number>>()

/**
 * A nation takes the city on a hex, from another nation or from nobody.
 * A nation that loses its last city is finished: its units disband.
 */
/** An attack from the air on a city: the turn, and the hex of the city. Its ruler sees every one. */
export interface Raid {
  readonly turn: number
  readonly hex: number
}

/** An attack from the air is remembered this many turns. */
export const RAID_MEMORY = 20

/** The attacks from the air on a nation's cities in the last `RAID_MEMORY` turns: on what stands in them, and bombing runs. */
export function raidsOn(game: GameState, nation: number): readonly Raid[] {
  return (game.raids?.[nation] ?? []).filter((raid) => game.turn - raid.turn < RAID_MEMORY)
}

/** The game with one more attack from the air on a city of a nation's, this turn; what is too old to count is dropped. */
export function withRaid(game: GameState, nation: number, hex: number): GameState {
  if (nation < 0 || nation >= game.nations.length) return game
  return {
    ...game,
    raids: game.nations.map((_, other) => {
      const kept = (game.raids?.[other] ?? []).filter((raid) => game.turn - raid.turn < RAID_MEMORY)
      return other === nation ? [...kept, { turn: game.turn, hex }] : kept
    }),
  }
}

/** A city lost is remembered this many turns. */
export const LOSS_MEMORY = 20

/** How many cities a nation has lost in the last `LOSS_MEMORY` turns: taken from it, or destroyed. */
export function lossesOf(game: GameState, nation: number): number {
  return (game.losses?.[nation] ?? []).filter((turn) => game.turn - turn < LOSS_MEMORY).length
}

/** The record of cities lost with one more for a nation, this turn; what is too old to count is dropped. */
function lossesWith(game: GameState, loser: number): Pick<GameState, 'losses'> {
  if (loser < 0) return { losses: game.losses }
  return {
    losses: game.nations.map((_, nation) => {
      const kept = (game.losses?.[nation] ?? []).filter((turn) => game.turn - turn < LOSS_MEMORY)
      return nation === loser ? [...kept, game.turn] : kept
    }),
  }
}

export function takeCity(game: GameState, nation: number, hex: number): GameState {
  const loser = holderOf(game, hex)
  if (loser === nation) return game
  const cities = game.cities.map((held, owner) =>
    owner === nation ? [...held, hex] : owner === loser ? held.filter((other) => other !== hex) : held,
  )
  const finished = loser >= 0 && cities[loser].length === 0
  return {
    ...game,
    ...(loser >= 0 ? lossesWith(game, loser) : {}),
    cities,
    // What it was building is lost: its new holder gives it a new order, and it is off auto for what it builds. Its forest goes by its new nation's share.
    towns: game.towns.map((town) => {
      if (town.hex !== hex) return town
      const { autoBuilds: _was, forestShare: _share, ...rest } = town
      return { ...rest, shields: 0, build: null }
    }),
    // A nation that is finished has nothing more to say.
    talks: finished ? game.talks.filter((talk) => talk.from !== loser) : game.talks,
    units: finished ? game.units.filter((unit) => unit.owner !== loser) : game.units,
  }
}

/** A citizen of the city on a hex is killed. Never its last: a city of one citizen is left as it is. */
export function loseCitizen(game: GameState, hex: number): GameState {
  const town = townAt(game, hex)
  if (!town || town.citizens <= 1) return game
  return withTown(game, { ...town, citizens: town.citizens - 1, worked: town.worked.slice(0, town.citizens - 1) })
}

/**
 * The city on a hex is gone from the map. Its nation holds it no more, the
 * trade routes that ran to it end, and the ships and aircraft that stood in
 * it are lost. A nation that loses its last city this way is finished.
 */
export function razeCity(ground: Ground, game: GameState, hex: number): { game: GameState; ground: Ground; lost: Unit[] } {
  const loser = holderOf(game, hex)
  const cities = game.cities.map((held) => held.filter((other) => other !== hex))
  const finished = loser >= 0 && cities[loser].length === 0
  const lost = game.units.filter((unit) => (unit.hex === hex && !isLandUnit(unit)) || (finished && unit.owner === loser))
  const gone = new Set(lost.map((unit) => unit.id))
  const change = { kind: 'raze', hex } as const
  return {
    game: {
      ...game,
      ...(loser >= 0 ? lossesWith(game, loser) : {}),
      cities,
      towns: game.towns
        .filter((town) => town.hex !== hex)
        .map((town) => (town.routes.includes(hex) ? { ...town, routes: town.routes.filter((other) => other !== hex) } : town)),
      units: game.units.filter((unit) => !gone.has(unit.id)),
      talks: finished ? game.talks.filter((talk) => talk.from !== loser) : game.talks,
      changes: [...game.changes, change],
    },
    ground: groundAfter(ground, change),
    lost,
  }
}

/**
 * How many turns an aircraft in the air has left to land, or null for any
 * other unit, and for an aircraft that never has to land. At 1 it must be
 * at a base when this turn ends.
 */
export function turnsFromLoss(unit: Unit): number | null {
  return unit.aloft === undefined || airTurns(unit) === Infinity ? null : Math.max(1, airTurns(unit) - unit.aloft)
}

/**
 * Will the unit be lost if its side's turn ends now? An aircraft that ends
 * the last of its turns in the air away from a base (PLAN.md, decision 176).
 * Nothing else is lost for want of supply: a vehicle with no attacks left
 * only cannot attack (decision 203).
 */
export function runsOut(game: GameState, unit: Unit): boolean {
  return unit.aloft !== undefined && unit.aloft + 1 >= airTurns(unit) && roomToLand(game, unit.owner, unit.hex) <= 0
}

/** The aircraft a side will lose if its turn ends now. */
export function strandedOf(game: GameState, nation: number): Unit[] {
  return game.units.filter((unit) => unit.owner === nation && runsOut(game, unit))
}

/**
 * Rest one side at the end of its turn: a fortified land unit that spent no
 * Movement, so neither moved nor attacked, defends better from now on, and
 * every unit gets its Movement back for the next turn.
 *
 * This is also when an aircraft's turns in the air are counted: one that ends its turn in the air has
 * been there a turn more, and one that ends the last of its turns there is
 * lost. One in the air over a base with room for it, a city founded or a
 * carrier come under it, lands there.
 */
export function restSide(before: GameState, nation: number): GameState {
  let game = before
  // The aircraft over a base land first, one by one: each takes a place.
  for (const unit of before.units) {
    if (unit.owner !== nation || unit.aloft === undefined || roomToLand(game, nation, unit.hex) <= 0) continue
    game = { ...game, units: game.units.map((other) => (other.id === unit.id ? landed(other) : other)) }
  }
  const units: Unit[] = []
  for (const unit of game.units) {
    if (unit.owner !== nation) {
      units.push(unit)
      continue
    }
    if (runsOut(game, unit)) continue
    const movement = numbersOf(unit).movement
    const rested = { ...unit, movesLeft: movement, dugIn: unit.fortified && unit.movesLeft >= movement && isLandUnit(unit) }
    units.push(unit.aloft === undefined ? rested : { ...rested, aloft: unit.aloft + 1 })
  }
  return { ...game, units }
}

/**
 * What it costs to refuel an aircraft, or to refill a vehicle that counts
 * its attacks, in money: the number its weapon has for it (PLAN.md,
 * decisions 175, 198 and 203). 0 for any other unit.
 */
export function refuelPrice(unit: Unit): number {
  return refuelOf(unitWeapon(unit))
}

/**
 * What it costs to give a unit back so many of the attacks it has made: that share of the whole price, to the nearest whole
 * money, so that all of them together cost what they always did (the user, 14 December 2026: "make a per weapon cost, right, a
 * per attack cost, such that the total cost of refilling from 0 to full attacks remains the same").
 */
export function refillPrice(unit: Unit, attacks: number): number {
  const all = attacksOf(unitWeapon(unit))
  return all <= 0 ? 0 : Math.round((refuelPrice(unit) * Math.max(0, Math.min(attacks, all))) / all)
}

/**
 * Is the unit where it can be refuelled? An aircraft at its base, which is
 * anywhere it is not in the air; a vehicle in a city or at a watchtower of its nation, or on a
 * hex where one of its nation's aircraft carriers stands (decision 203).
 */
export function atBase(game: GameState, unit: Unit): boolean {
  if (isAircraft(unit)) return !isAloft(unit)
  if (ownsCity(game, unit.owner, unit.hex) || towerBase(game, unit.owner, unit.hex)) return true
  return (unitsByHex(game.units).get(unit.hex) ?? []).some((other) => other.owner === unit.owner && hangarOf(other) > 0)
}

/**
 * A support plane standing in a city of its nation sets down the units
 * aboard it: they are in the city, and move no more that turn (PLAN.md,
 * decision 199). The same game comes back for anything else.
 */
export function setDown(game: GameState, planeId: number): GameState {
  const plane = game.units.find((other) => other.id === planeId)
  if (!plane || !plane.cargo || plane.cargo.length === 0 || isAloft(plane) || !ownsCity(game, plane.owner, plane.hex)) return game
  const { cargo, ...empty } = plane
  const down = cargo.map((unit): Unit => ({ ...unit, hex: plane.hex, movesLeft: 0, fortified: false, dugIn: false }))
  return { ...game, units: [...game.units.map((other) => (other.id === planeId ? empty : other)), ...down] }
}

/**
 * A unit that counts its attacks is at its base and has made some of them: it is given them back there and then, each for
 * its share of the whole price (`refillPrice`), whether or not it has any left. With too little money for all of them it
 * gets back as many as the money pays for, and waits for the rest (see `refuelSide`). `paid` is what it cost: 0 if nothing
 * was done. Nothing is done for an aircraft in the air, or for a vehicle away from its nation's cities, watchtowers and carriers.
 */
export function refuelled(game: GameState, unitId: number): { game: GameState; paid: number } {
  const unit = game.units.find((other) => other.id === unitId)
  if (!unit || !countsAttacks(unit) || !atBase(game, unit)) return { game, paid: 0 }
  const made = Math.min(unit.fired ?? 0, attacksOf(unitWeapon(unit)))
  const money = game.treasury[unit.owner] ?? 0
  let back = made
  while (back > 0 && refillPrice(unit, back) > money) back--
  if (back <= 0) return { game, paid: 0 }
  const price = refillPrice(unit, back)
  return {
    game: {
      ...game,
      treasury: game.treasury.map((had, owner) => (owner === unit.owner ? had - price : had)),
      units: game.units.map((other) => (other.id === unitId ? { ...other, fired: made - back } : other)),
    },
    paid: price,
  }
}

/**
 * At the start of a nation's turn its aircraft and vehicles that wait at a
 * base with attacks made are given them back, the oldest first, each as its
 * nation's money allows.
 */
export function refuelSide(before: GameState, nation: number): { game: GameState; paid: number; units: number; vehicles: number } {
  let game = before
  let paid = 0
  let units = 0
  // How many of them are vehicles, and not aircraft.
  let vehicles = 0
  for (const unit of before.units) {
    if (unit.owner !== nation || !countsAttacks(unit) || (unit.fired ?? 0) <= 0 || !atBase(game, unit)) continue
    const done = refuelled(game, unit.id)
    if (done.paid <= 0 && refuelPrice(unit) > 0) continue
    game = done.game
    paid += done.paid
    units += 1
    if (!isAircraft(unit)) vehicles += 1
  }
  return { game, paid, units, vehicles }
}

/** End the turn for everyone at once: every side rests, and the count of turns goes up by one. */
export function endTurn(game: GameState): GameState {
  let next = game
  for (let nation = 0; nation < game.nations.length; nation++) next = restSide(next, nation)
  return { ...next, turn: game.turn + 1 }
}

/** Is a nation still in the game? It is while it holds a city or has a unit: Settlers who have yet to found one count. */
export function inPlay(game: GameState, nation: number): boolean {
  return (game.cities[nation]?.length ?? 0) > 0 || (nation >= 0 && nation < 31 ? (ownersOf(game.units) & (1 << nation)) !== 0 : game.units.some((unit) => unit.owner === nation))
}

/** How many citizens live in the cities a nation holds, and how many in all the cities of the world. */
export function citizensOf(game: GameState, nation: number): { readonly own: number; readonly all: number } {
  let own = 0
  let all = 0
  for (const town of game.towns) {
    all += town.citizens
    if (holderOf(game, town.hex) === nation) own += town.citizens
  }
  return { own, all }
}

/**
 * Do a nation's cities hold 85 in 100 of all the citizens in the world?
 * The citizens of free cities are counted in the world's. Not while a
 * nation still in the game has yet to found its first city: the world's
 * cities are not all there to be counted.
 */
function isSuperpower(game: GameState, nation: number): boolean {
  if ((game.cities[nation]?.length ?? 0) === 0) return false
  const { own, all } = citizensOf(game, nation)
  if (all === 0 || own * 100 < Math.round(SUPERPOWER_SHARE * 100) * all) return false
  return game.nations.every((_, other) => (game.cities[other]?.length ?? 0) > 0 || !inPlay(game, other))
}

/** Has turn 600 ended? No turn is played from then on, unless the player has won and plays on. */
export function timeUp(game: GameState): boolean {
  return game.turn >= END_TURN && game.playOn !== true
}

/** The parts of a nation's score: what it has of each thing that counts. */
export interface ScoreParts {
  readonly citizens: number
  readonly units: number
  readonly discoveries: number
  readonly wonders: number
}

export function scorePartsOf(game: GameState, nation: number): ScoreParts {
  const held = game.cities[nation] ?? []
  let citizens = 0
  for (const town of game.towns) if (held.includes(town.hex)) citizens += town.citizens
  let units = 0
  for (const unit of game.units) if (unit.owner === nation && unit.weapon !== null) units++
  const discoveries = game.science?.[nation]?.known.length ?? 0
  const wonders = (game.wonders ?? []).filter((hex) => hex >= 0 && held.includes(hex)).length
  return { citizens, units, discoveries, wonders }
}

/**
 * A nation's score: 20 for each wonder, 10 for each discovery, and 1 for
 * each citizen and each armed unit. A city scores nothing but its citizens. The highest score wins when turn 600 ends
 * (PLAN.md, section 3.13).
 */
export function scoreOf(game: GameState, nation: number): number {
  const parts = scorePartsOf(game, nation)
  return (
    parts.citizens * SCORE_PER_CITIZEN +
    parts.units * SCORE_PER_UNIT +
    parts.discoveries * SCORE_PER_DISCOVERY +
    parts.wonders * SCORE_PER_WONDER
  )
}

/**
 * The winner, or null while the game goes on. A nation wins when it is the
 * only one left in play, or the moment its cities hold 85 in 100 of all
 * the citizens in the world: the Dominant Superpower. When turn 600 ends
 * with neither, the nation in play with the highest score has won
 * (PLAN.md, section 3.13): between equal scores, the one that moves first.
 * (A game with nobody in it has no winner.) A game the player has won
 * and plays on has no winner any more: it goes on as long as they like.
 */
export function winnerOf(game: GameState): number | null {
  // Asked again and again of the same game as units weigh their moves: the answer is kept for it.
  if (WINNERS.has(game)) return WINNERS.get(game) as number | null
  const winner = winnerNow(game)
  WINNERS.set(game, winner)
  return winner
}
const WINNERS = new WeakMap<GameState, number | null>()

function winnerNow(game: GameState): number | null {
  if (game.playOn === true) return null
  let last = -1
  let several = false
  let best = -1
  let bestScore = -1
  const ended = timeUp(game)
  for (let nation = 0; nation < game.nations.length; nation++) {
    if (!inPlay(game, nation)) continue
    if (last >= 0) several = true
    last = nation
    if (isSuperpower(game, nation)) return nation
    if (ended) {
      const score = scoreOf(game, nation)
      if (score > bestScore) {
        best = nation
        bestScore = score
      }
    }
  }
  if (last < 0) return null
  if (!several) return last
  return ended ? best : null
}

/** Did the winner win as the Dominant Superpower, with another nation still in play? */
export function wonAsSuperpower(game: GameState): boolean {
  const winner = winnerOf(game)
  return winner !== null && isSuperpower(game, winner) && game.nations.some((_, nation) => nation !== winner && inPlay(game, nation))
}

/** Did the winner win on its score when turn 600 ended, with another nation still in play? */
export function wonOnScore(game: GameState): boolean {
  const winner = winnerOf(game)
  return (
    winner !== null &&
    timeUp(game) &&
    !isSuperpower(game, winner) &&
    game.nations.some((_, nation) => nation !== winner && inPlay(game, nation))
  )
}
