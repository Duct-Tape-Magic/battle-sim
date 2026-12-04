/**
 * The nations of the game, how each one's ruler plays, and the difficulty
 * levels (PLAN.md, section 3.11).
 *
 * Every nation is invented. A nation the computer plays has a personality:
 * a handful of numbers that say how readily it goes to war, how it holds
 * its cities and what it likes to buy.
 */

import { Building } from './buildings.ts'
import { OfficialKind } from './cabinet.ts'
import { Soldier } from './soldiers.ts'

export const Personality = {
  Aggressor: 0,
  Fortress: 1,
  Trader: 2,
  Technologist: 3,
} as const

export interface PersonalityDef {
  readonly id: number
  readonly name: string
  /** What it is like, in a few words. */
  readonly text: string
  /**
   * How strong it must be, in percent of the other nation's strength, to be
   * sure it wants war. Fifty points below that it does not think of it.
   */
  readonly warAt: number
  /** The units it keeps in each of its cities, the capital apart. */
  readonly garrison: number
  /** It always attacks at this chance to win or better (see `attackWill`). */
  readonly fairChance: number
  /** The kind of official it hires before the others. */
  readonly hires: number
  /** Its salaries may take up this share of its tax, in percent. */
  readonly salaryShare: number
  /** The units it buys, in turn: soldiers and the line of weapons they carry. */
  readonly shopping: readonly (readonly [number, string])[]
  /** What it builds in its capital after the Barracks, in order, as it can afford them. */
  readonly builds: readonly number[]
}

const USUAL_SHOPPING: readonly (readonly [number, string])[] = [
  [Soldier.Infantry, 'musket'],
  [Soldier.Cavalry, 'sabre-and-lance'],
  [Soldier.Infantry, 'musket'],
  [Soldier.Gunners, 'field-gun'],
]

export const PERSONALITIES: readonly PersonalityDef[] = [
  {
    id: Personality.Aggressor,
    name: 'Aggressor',
    text: 'Goes to war as soon as it is your equal, and leaves its cities thinly held',
    warAt: 100,
    garrison: 0,
    fairChance: 0.4,
    hires: OfficialKind.General,
    salaryShare: 25,
    shopping: [
      [Soldier.Cavalry, 'sabre-and-lance'],
      [Soldier.Infantry, 'musket'],
      [Soldier.Assault, 'musket'],
      [Soldier.Gunners, 'field-gun'],
    ],
    builds: [Building.Arsenal, Building.Academy],
  },
  {
    id: Personality.Fortress,
    name: 'Fortress-builder',
    text: 'Slow to make war, and holds every city with two units behind walls',
    warAt: 160,
    garrison: 2,
    fairChance: 0.6,
    hires: OfficialKind.General,
    salaryShare: 25,
    shopping: [
      [Soldier.Infantry, 'musket'],
      [Soldier.Guards, 'musket'],
      [Soldier.Infantry, 'musket'],
      [Soldier.Gunners, 'field-gun'],
    ],
    builds: [Building.Fortress, Building.Arsenal],
  },
  {
    id: Personality.Trader,
    name: 'Trader',
    text: 'Builds up its money first, and makes war when it is well ahead',
    warAt: 130,
    garrison: 1,
    fairChance: 0.5,
    hires: OfficialKind.Advocate,
    salaryShare: 25,
    shopping: USUAL_SHOPPING,
    builds: [Building.MarketHall, Building.Arsenal, Building.Exchange],
  },
  {
    id: Personality.Technologist,
    name: 'Technologist',
    text: 'Spends on inventors and new weapons, and makes war when it is well ahead',
    warAt: 130,
    garrison: 1,
    fairChance: 0.5,
    hires: OfficialKind.Inventor,
    salaryShare: 40,
    shopping: USUAL_SHOPPING,
    builds: [Building.Arsenal, Building.MarketHall],
  },
]

export function personalityDef(id: number): PersonalityDef {
  return PERSONALITIES[id] ?? PERSONALITIES[Personality.Trader]
}

/** A nation on the roster. */
export interface NationDef {
  readonly key: string
  readonly name: string
  /** Its ruler, by title and name. */
  readonly leader: string
  /** 0xRRGGBB: the color behind its units. */
  readonly color: number
  readonly personality: number
}

/** The eight nations a game draws on. All invented. */
export const NATIONS: readonly NationDef[] = [
  { key: 'valdmark', name: 'Valdmark', leader: 'King Stellan Holvar', color: 0x2e6fd6, personality: Personality.Fortress },
  { key: 'tarrenza', name: 'Tarrenza', leader: 'Consul Vesna Corvane', color: 0xc0392b, personality: Personality.Aggressor },
  { key: 'aldermere', name: 'Aldermere', leader: 'Chancellor Odo Selwick', color: 0xd9a514, personality: Personality.Trader },
  { key: 'koravia', name: 'Koravia', leader: 'Premier Marek Dorvik', color: 0x8e44ad, personality: Personality.Technologist },
  { key: 'zarhan', name: 'Zarhan', leader: 'Khan Zarek Ulvang', color: 0xd9622b, personality: Personality.Aggressor },
  { key: 'isleholt', name: 'Isleholt', leader: 'Regent Ysolde Farrow', color: 0x1a9c8a, personality: Personality.Trader },
  { key: 'brennland', name: 'Brennland', leader: 'Marshal Ulrik Grenmark', color: 0xd6478f, personality: Personality.Fortress },
  { key: 'eskara', name: 'Eskara', leader: 'President Dagny Elstrom', color: 0x6b7c93, personality: Personality.Technologist },
]

/** The most nations one game can hold. */
export const MOST_NATIONS = NATIONS.length

/** One difficulty level: what it does to the nations the computer plays, and to nothing else. */
export interface DifficultyDef {
  readonly name: string
  /** What the computer's cities pay in tax, in percent of what yours would. */
  readonly incomePercent: number
  /** What the computer pays for units, weapons and buildings, in percent of what you would. */
  readonly pricePercent: number
}

/** Five levels, the middle one even. */
export const DIFFICULTIES: readonly DifficultyDef[] = [
  { name: 'Recruit', incomePercent: 70, pricePercent: 125 },
  { name: 'Sergeant', incomePercent: 85, pricePercent: 110 },
  { name: 'Captain', incomePercent: 100, pricePercent: 100 },
  { name: 'Colonel', incomePercent: 115, pricePercent: 90 },
  { name: 'Marshal', incomePercent: 130, pricePercent: 80 },
]

/** The level at which the computer has no help and no handicap. */
export const EVEN_DIFFICULTY = 2

export function difficultyDef(level: number): DifficultyDef {
  return DIFFICULTIES[level] ?? DIFFICULTIES[EVEN_DIFFICULTY]
}

// ---------------------------------------------------------------------------
// War and peace
// ---------------------------------------------------------------------------

/** A nation this strong beside another, in percent, will have peace with it only for a price. */
export const TRIBUTE_AT = 110
/** It asks this share of the other's money, in percent. */
export const TRIBUTE_PERCENT = 25
/** It never asks less than this. */
export const LEAST_TRIBUTE = 50
/** A nation the computer plays does not talk to the same nation again sooner than this many turns. */
export const TALK_TURNS = 8
/** It keeps a peace at least this many turns. */
export const PEACE_TURNS = 16
/** Sure that it wants war, it goes to war this often a turn, in percent; less sure, less often. */
export const WAR_CHANCE_PERCENT = 10
/** In a nation's strength, each of its cities counts for this much; each unit counts its Attack and Defense. */
export const CITY_POWER = 5
