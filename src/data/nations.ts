/**
 * The nations of the game, how each one's ruler plays, and the names of the
 * difficulty levels (PLAN.md, section 3.11).
 *
 * Every nation is invented. A nation the computer plays has a personality:
 * a handful of numbers that say how readily it goes to war, how it holds
 * its cities and what it likes to buy.
 */

import { Building } from './buildings.ts'
import type { Rates } from './economy.ts'

export const Personality = {
  Aggressor: 0,
  Fortress: 1,
  Trader: 2,
  Technologist: 3,
} as const

/**
 * A unit a nation likes to build, by what it is for:
 * - foot: Attackers with the hand weapon that attacks best.
 * - guard: Defenders with the hand weapon that defends best.
 * - fast: Attackers on the horse, or Operators in the vehicle, that attacks best.
 * - guns: Attackers with the artillery that attacks best.
 * - ranger: Rangers with the hand weapon that attacks best. No list names
 *   them: a nation raises them in every so many of its units for the field,
 *   as its playbook says (`rangersEvery`).
 */
export type Shopping = 'foot' | 'guard' | 'fast' | 'guns' | 'ranger'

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
  /** How it splits its Trade when its treasury can bear it. */
  readonly rates: Rates
  /** The units it builds for the field, in turn. */
  readonly shopping: readonly Shopping[]
  /** The buildings it puts up in its cities, in the order it wants them. */
  readonly builds: readonly number[]
}

const USUAL_SHOPPING: readonly Shopping[] = [
  'foot',
  'fast',
  'guard',
  'guns',
]

export const PERSONALITIES: readonly PersonalityDef[] = [
  {
    id: Personality.Aggressor,
    name: 'Aggressor',
    text: 'Goes to war as soon as it is your equal, and leaves its cities thinly held',
    warAt: 100,
    garrison: 1,
    fairChance: 0.4,
    rates: { tax: 60, science: 40, luxury: 0 },
    shopping: ['fast', 'foot', 'foot', 'guns'],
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
    rates: { tax: 50, science: 50, luxury: 0 },
    shopping: ['guard', 'guard', 'foot', 'guns'],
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

/**
 * One difficulty level. The five levels are five computer players, each
 * better than the one before (see src/engine/ai/playbook.ts). No level
 * gives the computer more income or lower prices: only how it plays changes.
 */
export interface DifficultyDef {
  readonly name: string
  /** What the new-game window says of it. */
  readonly text: string
}

export const DIFFICULTIES: readonly DifficultyDef[] = [
  { name: 'Recruit', text: 'Every rival plays well: it has been through half the training.' },
  { name: 'Sergeant', text: "Two rivals in three play as well as a Recruit's. The third is one of a Captain's." },
  { name: 'Captain', text: 'Every rival is the best that training found: it settles fast, makes for the Republic early and knows which weapons to make for. It founds its first cities where they can make Settlers at once, and they make Settlers first.' },
  { name: 'Colonel', text: "Two rivals in three play as well as a Captain's. The third is one of a Marshal's." },
  { name: 'Marshal', text: "Every rival plans its wars: it scouts a nation, gathers a force and strikes its cities all at once, by land, sea and air. It founds its first cities where they can make Settlers at once, and they make Settlers first. It works out its Luxury for We Love the President's Day, and turns to science when two other nations already know all it could learn next. While one nation is 30 in 100 ahead of every other on the power graphs, it keeps peace with the rest and makes war on that one. It keeps a unit in a city while another nation's army stands by in peace." },
]

/**
 * The three players a rival can be, by their grade. Of the old rivals: one
 * that plays the game of version 1.0, one from the middle of the training,
 * and the best that training found. Of the bots, since 13 December 2026:
 * the one from the middle of the training (it was the medium one), the best
 * that training found (it was the hard one), and the one that plans its
 * invasions and works out its Luxury. The table the bots began training
 * with is in no level now.
 */
export const Grade = { Easy: 0, Medium: 1, Hard: 2 } as const

/**
 * Who the rivals of each level are: most of them one player, and on the
 * second and fourth levels the odd one in three another. With three rivals
 * that is all easy; two easy and a medium; all medium; two medium and a
 * hard; all hard.
 */
export const LEVEL_RIVALS: readonly { readonly most: number; readonly odd: number }[] = [
  { most: Grade.Easy, odd: Grade.Easy },
  { most: Grade.Easy, odd: Grade.Medium },
  { most: Grade.Medium, odd: Grade.Medium },
  { most: Grade.Medium, odd: Grade.Hard },
  { most: Grade.Hard, odd: Grade.Hard },
]

/**
 * Who plays the rivals of a new game: the three bots (src/engine/bots),
 * each by the trained table of its grade, or, when this is false, the old
 * rivals by their playbooks. A game already begun keeps the rivals it has.
 */
export const RIVALS_ARE_BOTS = true

/** The first level: every rival is the easiest of the three players. */
export const FIRST_DIFFICULTY = 0
/** The level a new game is on unless you choose another. */
export const USUAL_DIFFICULTY = 2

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
/** Once one nation breaks a peace, the two cannot make peace again for this many turns, whoever broke it (the user, 17 December 2026). */
export const BROKEN_PEACE_TURNS = 5
/** Two nations trade science, or one refuses the other, once in this many turns (engine/diplomacy/trade.ts). */
export const TRADE_TURNS = 8
/** Sure that it wants war, it goes to war this often a turn, in percent; less sure, less often. */
export const WAR_CHANCE_PERCENT = 10
/** In a nation's strength, each of its cities counts for this much; each unit counts its Attack and Defense. */
export const CITY_POWER = 5
