/**
 * Money, food and unrest: the figures the cities and the treasury run on
 * (PLAN.md, section 3.6).
 *
 * This is a data table. Values are starting points to be tuned by playtesting.
 */

import { Industry } from './cities.ts'
import { Terrain } from './terrain.ts'
import type { WeaponKind } from './weapons.ts'

/**
 * What a nation has in its treasury on the first turn: enough to keep its
 * first army for a while and to hire one or two officials besides.
 */
export const START_TREASURY = 300

/** The tax rates a nation can set, in percent. */
export const TAX_RATES: readonly number[] = [10, 20, 30, 40, 50]
export const START_TAX = 30
/** What one citizen pays a turn for each 10% of tax: 6 at the starting 30%. */
export const TAX_PER_STEP = 2

/** What every unit costs its nation each turn. */
export const UNIT_UPKEEP = 6

/** A turn is three months. */
export const TURNS_PER_YEAR = 4
export const SEASONS: readonly string[] = ['Winter', 'Spring', 'Summer', 'Autumn']

/** Food from the city's own hex, which is worked for free. */
export const CITY_FOOD = 2
/** What a worked hex with no improvement gives, of Food or of Materials by its land. */
export const BARE_YIELD = 1
/** What a worked hex with farmland, a mine or a lumber camp gives. */
export const IMPROVED_YIELD = 3
/** Bare land that gives Materials. All other land gives Food. */
export const MATERIALS_LAND: readonly number[] = [Terrain.Forest, Terrain.Hills, Terrain.Mountain]
/** Materials from the city's own hex: its workshops. */
export const CITY_MATERIALS = 2
/** Food each citizen eats a turn. */
export const FOOD_PER_CITIZEN = 1
/** A city gains a citizen when its store reaches this much Food for each citizen it has. */
export const GROWTH_FOOD = 20
/** A city needs a Waterworks to grow past this many citizens. */
export const WATERWORKS_LIMIT = 10
/** What a new city starts with, and the fewest a city can fall to. */
export const FOUNDING_CITIZENS = 1

/** One point of unrest for every this many citizens. */
export const CITIZENS_PER_UNREST = 4
/** Unrest in a city that has just changed hands, and for how many turns. */
export const CAPTURE_UNREST = 2
export const CAPTURE_UNREST_TURNS = 20
/** Each unit stationed in a city takes a point of unrest away, up to this many units. */
export const GARRISON_CALM = 2
/** Unrest at which a city is Restless, and at which it is in Revolt. */
export const RESTLESS_AT = 2
export const REVOLT_AT = 3

/** A city must have this many citizens to send out Settlers, who take one with them. */
export const SETTLERS_MIN_CITIZENS = 2

/** A unit is promoted one training level each time it has won this many fights. */
export const WINS_PER_PROMOTION = 2

/** A nation that holds this share of all the cities in the world has won. */
export const SUPERPOWER_SHARE = 0.8

/**
 * The game ends when the calendar reaches the year 2000: 200 years of four
 * turns. The last turn played is Autumn 1999, and the nation with the
 * highest score then has won (PLAN.md, section 3.13).
 */
export const END_TURN = 800
/** The score: this much for each city held, each invention made and each tactic developed. */
export const SCORE_PER_CITY = 10
export const SCORE_PER_INVENTION = 10
export const SCORE_PER_TACTIC = 10
/** And this much for each citizen in those cities, and each armed unit. */
export const SCORE_PER_CITIZEN = 1
export const SCORE_PER_UNIT = 1

// ---------------------------------------------------------------------------
// The market (PLAN.md, section 3.7)
// ---------------------------------------------------------------------------

/**
 * What a weapon costs by how many of it the city has left, in percent of
 * its price: the last one costs double, and with four or more in stock it
 * costs its price. The place in the list is the number left.
 */
export const PRICE_LADDER: readonly number[] = [200, 200, 150, 120]
export const PLENTY_PERCENT = 100

/** How many of each weapon a city's market keeps: more of what its industry makes. */
export const NORMAL_STOCK = 4
export const INDUSTRY_STOCK = 8
/** What an Arsenal adds to the stock of every weapon. */
export const ARSENAL_STOCK = 4
/** The Materials one more weapon in stock takes: fewer for what the city's industry makes. */
export const REFILL_MATERIALS = 6
export const INDUSTRY_REFILL_MATERIALS = 3

/** The kinds of weapon each industry makes. */
export const INDUSTRY_MAKES: Readonly<Record<number, readonly WeaponKind[]>> = {
  [Industry.Farming]: ['horse'],
  [Industry.Gunsmiths]: ['hand'],
  [Industry.Foundry]: ['artillery'],
  [Industry.Shipyard]: ['ship'],
}
/** The second industry a Factory gives a city, by its first. */
export const SECOND_INDUSTRY: Readonly<Record<number, number>> = {
  [Industry.Farming]: Industry.Gunsmiths,
  [Industry.Gunsmiths]: Industry.Foundry,
  [Industry.Foundry]: Industry.Gunsmiths,
  [Industry.Shipyard]: Industry.Gunsmiths,
}

/** What a city pays for a weapon sold to it, in percent of what it would then sell it for. */
export const SELL_PERCENT = 70
export const EXCHANGE_SELL_PERCENT = 85

/** A city has one recruit for each citizen at most, and a Farming city this many times as many. */
export const FARMING_RECRUITS_TIMES = 2
/** A recruit comes back to a city every this many turns. */
export const RECRUIT_TURNS = 3

/** How often the winner of a fight takes the loser's weapons, in percent. */
export const LOOT_PERCENT = 50
/** The work an invention takes, in percent, for a nation that holds a sample of the weapon. */
export const SAMPLE_WORK_PERCENT = 50

/** At the turn of each year, the chance in percent that mercenaries offer themselves to a nation. */
export const MERCENARY_CHANCE_PERCENT = 25
/** What mercenaries cost, in percent of the price of the same unit raised at home. */
export const MERCENARY_PRICE_PERCENT = 150
/** How many turns an offer stands. */
export const MERCENARY_TURNS = 4

/** "Spring 1803": the date of a turn, counting from 0. */
export function dateOf(turn: number, firstYear = 1800): string {
  const season = ((turn % TURNS_PER_YEAR) + TURNS_PER_YEAR) % TURNS_PER_YEAR
  return `${SEASONS[season]} ${firstYear + Math.floor(turn / TURNS_PER_YEAR)}`
}
