/**
 * Food, Production, Trade and money: the figures the cities and the
 * treasury run on (PLAN.md, section 0.3).
 *
 * This is a data table. Values are starting points to be tuned by playtesting.
 */

/** What a nation has in its treasury on the first turn. */
export const START_TREASURY = 50

/**
 * A nation splits the Trade of its cities three ways: tax, science and
 * Luxury, in steps of ten percent that add up to a hundred.
 */
export interface Rates {
  readonly tax: number
  readonly science: number
  readonly luxury: number
}
export const RATE_STEP = 10
export const START_RATES: Rates = { tax: 50, science: 50, luxury: 0 }

/**
 * What a unit costs the city that built it (its home) each turn, in Production, wherever the unit is, as in
 * Civ 1. Units cost no money. A city that cannot pay loses one of them (PLAN.md, decision 168).
 */
export const UNIT_SUPPORT = 1

/** A trade route gives each of its two cities this much Trade, and this much between cities of two nations. */
export const ROUTE_TRADE = 2
export const ROUTE_TRADE_ABROAD = 3
/** A city has no more trade routes than this, and the two cities of one must be at least this many hexes apart. */
export const MOST_ROUTES = 3
export const ROUTE_DISTANCE = 6

/** Food each citizen eats a turn. */
export const FOOD_PER_CITIZEN = 2
/** Food a unit of Settlers eats a turn, from the city that built it. */
export const SETTLERS_FOOD = 2
/** A city gains a citizen when its store reaches this much Food for each citizen it has and one more. */
export const GROWTH_FOOD = 10
/** A city needs a Waterworks to grow past this many citizens. */
export const WATERWORKS_LIMIT = 10
/** What a new city starts with, and the fewest a city can fall to. */
export const FOUNDING_CITIZENS = 1

/** The smallest city that can celebrate We Love the President's Day (PLAN.md, decision 171). */
export const CELEBRATE_FROM = 3
/** The first citizens of a city are content. Every one after them is born unhappy. */
export const CONTENT_CITIZENS = 3
/** This much Luxury makes one content citizen happy, or one unhappy citizen content. */
export const LUXURY_PER_STEP = 2
/** Each unit stationed in a city makes one unhappy citizen content, up to this many units. */
export const MARTIAL_LAW_UNITS = 3
/** What a citizen who works no land gives the city: Luxury as an entertainer, tax as a tax collector. */
export const SPECIALIST_YIELD = 2
/** What a scientist gives: science (PLAN.md, decision 171). */
export const SCIENTIST_YIELD = 3
/** A city on auto that can grow works its land so as to store at least this much Food a turn, if its land can give it. */
export const AUTO_SURPLUS = 2

/** What it costs to finish a build order at once, in money for each point of Production still missing. */
export const BUY_UNIT = 3
export const BUY_BUILDING = 2
export const BUY_WONDER = 4
/** Double when no Production has gone into it yet. */
export const BUY_FROM_NOTHING_TIMES = 2
/** Giving a unit a new weapon costs this much money for each point of the weapon's cost. */
export const REARM_MONEY = 2

/** A city must have this many citizens to send out Settlers, who take one with them. */
export const SETTLERS_MIN_CITIZENS = 2

/** A unit is promoted one training level each time it has won this many fights. */
export const WINS_PER_PROMOTION = 2

/** A city found in disorder this many turns in a row goes over to a nation its own is at war with (src/engine/city/revolt.ts). */
export const REVOLT_TURNS = 3

/** A nation whose cities hold this share of all the citizens in the world has won. (0.95 until 12 December 2026.) */
export const SUPERPOWER_SHARE = 0.85

/**
 * The game is 600 turns long, numbered 1 to 600: there are no years or
 * dates. When turn 600 ends, the nation with the highest score has won
 * (PLAN.md, section 0.3).
 */
export const END_TURN = 600
/** The player is warned this many turns before the end. */
export const END_WARNINGS: readonly number[] = [50, 10]
/** The score: this much for each wonder that stands in a city the nation holds. A city itself scores nothing. */
export const SCORE_PER_WONDER = 20
/** This much for each discovery made. */
export const SCORE_PER_DISCOVERY = 10
/** And this much for each citizen in those cities, and each armed unit. */
export const SCORE_PER_CITIZEN = 1
export const SCORE_PER_UNIT = 1

/** "Turn 37": a turn as the player counts it, from 1. `turn` counts from 0. */
export function turnName(turn: number): string {
  return `Turn ${turn + 1}`
}

/** A point of Production counts for this many on the civil power graph, where a point of money or of science counts for one. */
export const CIVIL_PRODUCTION = 3
