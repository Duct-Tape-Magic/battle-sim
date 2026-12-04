/**
 * Money, food and unrest: the figures the cities and the treasury run on
 * (PLAN.md, section 3.6).
 *
 * This is a data table. Values are starting points to be tuned by playtesting.
 */

import { Terrain } from './terrain.ts'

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

/** "Spring 1803": the date of a turn, counting from 0. */
export function dateOf(turn: number, firstYear = 1800): string {
  const season = ((turn % TURNS_PER_YEAR) + TURNS_PER_YEAR) % TURNS_PER_YEAR
  return `${SEASONS[season]} ${firstYear + Math.floor(turn / TURNS_PER_YEAR)}`
}
