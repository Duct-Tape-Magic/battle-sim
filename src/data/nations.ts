/**
 * The nations of the game, how each one's ruler plays, and the difficulty
 * levels (PLAN.md, section 3.11).
 *
 * Every nation is invented. A nation the computer plays has a personality:
 * a handful of numbers that say how readily it goes to war, how it holds
 * its cities and what it likes to buy.
 */

import { Building } from './buildings.ts'
import type { Rates } from './economy.ts'
import { Soldier } from './soldiers.ts'

export const Personality = {
  Aggressor: 0,
  Fortress: 1,
  Trader: 2,
  Technologist: 3,
} as const

/** A unit a nation likes to build: its soldiers, and whether it picks the weapon that attacks best or the one that defends best. */
export type Shopping = readonly [soldier: number, want: 'attack' | 'defense']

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
  /** The units it keeps in each of its cities. */
  readonly garrison: number
  /** It always attacks at this chance to win or better (see `attackWill`). */
  readonly fairChance: number
  /** Its generals' salaries may take up this share of its tax, in percent. */
  readonly salaryShare: number
  /** How it splits its Trade when its treasury can bear it. */
  readonly rates: Rates
  /** The units it builds for the field, in turn. */
  readonly shopping: readonly Shopping[]
  /** The buildings it puts up in its cities, in the order it wants them. */
  readonly builds: readonly number[]
}

const USUAL_SHOPPING: readonly Shopping[] = [
  [Soldier.Infantry, 'attack'],
  [Soldier.Cavalry, 'attack'],
  [Soldier.Infantry, 'defense'],
  [Soldier.Gunners, 'attack'],
]

export const PERSONALITIES: readonly PersonalityDef[] = [
  {
    id: Personality.Aggressor,
    name: 'Aggressor',
    text: 'Goes to war as soon as it is your equal, and leaves its cities thinly held',
    warAt: 100,
    garrison: 1,
    fairChance: 0.4,
    salaryShare: 30,
    rates: { tax: 60, science: 40, luxury: 0 },
    shopping: [
      [Soldier.Cavalry, 'attack'],
      [Soldier.Infantry, 'attack'],
      [Soldier.Assault, 'attack'],
      [Soldier.Gunners, 'attack'],
    ],
    builds: [
      Building.Barracks,
      Building.Temple,
      Building.Workshop,
      Building.MarketHall,
      Building.Granary,
      Building.Harbor,
      Building.Library,
      Building.Academy,
      Building.Factory,
      Building.Waterworks,
      Building.Theater,
    ],
  },
  {
    id: Personality.Fortress,
    name: 'Fortress-builder',
    text: 'Slow to make war, and holds every city with two units behind walls',
    warAt: 160,
    garrison: 2,
    fairChance: 0.6,
    salaryShare: 25,
    rates: { tax: 50, science: 50, luxury: 0 },
    shopping: [
      [Soldier.Infantry, 'defense'],
      [Soldier.Guards, 'defense'],
      [Soldier.Infantry, 'attack'],
      [Soldier.Gunners, 'attack'],
    ],
    builds: [
      Building.Fortress,
      Building.Temple,
      Building.Granary,
      Building.Harbor,
      Building.Library,
      Building.MarketHall,
      Building.Workshop,
      Building.Barracks,
      Building.Waterworks,
      Building.Theater,
      Building.University,
      Building.Factory,
    ],
  },
  {
    id: Personality.Trader,
    name: 'Trader',
    text: 'Builds up its money first, and makes war when it is well ahead',
    warAt: 130,
    garrison: 1,
    fairChance: 0.5,
    salaryShare: 20,
    rates: { tax: 60, science: 40, luxury: 0 },
    shopping: USUAL_SHOPPING,
    builds: [
      Building.MarketHall,
      Building.Temple,
      Building.Granary,
      Building.Harbor,
      Building.Library,
      Building.Workshop,
      Building.Exchange,
      Building.Waterworks,
      Building.Barracks,
      Building.Theater,
      Building.University,
      Building.Factory,
    ],
  },
  {
    id: Personality.Technologist,
    name: 'Technologist',
    text: 'Puts its Trade into science and new weapons, and makes war when it is well ahead',
    warAt: 130,
    garrison: 1,
    fairChance: 0.5,
    salaryShare: 20,
    rates: { tax: 40, science: 60, luxury: 0 },
    shopping: USUAL_SHOPPING,
    builds: [
      Building.Library,
      Building.Temple,
      Building.Granary,
      Building.Harbor,
      Building.MarketHall,
      Building.University,
      Building.Workshop,
      Building.Waterworks,
      Building.Barracks,
      Building.Theater,
      Building.Exchange,
      Building.Factory,
    ],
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
  /** The Production and Trade the computer's cities make, in percent of what yours would. */
  readonly incomePercent: number
  /** What the computer pays for units, buildings, weapons and discoveries, in percent of what you would. */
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
