/**
 * Eight plans for a whole game, each a table for the three bots
 * (src/engine/bots): the same trained table with the numbers that make the
 * plan set by hand. A plan is where a tournament starts, not where it
 * ends: `node tools/league.ts plans` finds which of them win, and the
 * league trains the best three against each other.
 *
 *   node tools/plans.ts <trained table> <folder>
 *
 * The share of Production for the military is given for the six ages of
 * the tree of discoveries, first to last.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { wholeTable } from '../src/engine/bots/table.ts'
import type { BotTable, CityNumbers, GovernmentNumbers, MilitaryNumbers } from '../src/engine/bots/table.ts'
import { PARAMS, withNumber } from './numbers.ts'

declare const process: { readonly argv: readonly string[]; exit(code: number): never }

interface Plan {
  readonly name: string
  readonly what: string
  readonly shares: readonly [number, number, number, number, number, number]
  readonly government?: Partial<GovernmentNumbers>
  readonly cities?: Partial<CityNumbers>
  readonly military?: Partial<MilitaryNumbers>
}

export const PLANS: readonly Plan[] = [
  {
    name: 'raiders',
    what: 'War from the first age: most of its Production to the army early, a kingdom that can break a peace soon, one city at a time with less than it reckons it needs, and few new cities of its own.',
    shares: [75, 70, 55, 50, 50, 50],
    government: { rule: 1, warAt: 110, wars: 2, learnAttack: 2, learnWorks: 0.6, shareLost: 0 },
    cities: { settle: 0.7, wonder: 0.3, training: 1.5 },
    military: { campaign: 1, force: 80, siege: 20, hunt: 1.5, cities: 1.5, speed: 1, guards: 1 },
  },
  {
    name: 'builders',
    what: 'Peace and growth: a small army behind Fortresses, science and wonders, a democracy, and far more to the army for a while whenever a city falls.',
    shares: [20, 20, 25, 30, 35, 40],
    government: { rule: 3, warAt: 260, wars: 1, learnWorks: 2, learnDefense: 1.8, learnAttack: 0.6, shareLost: 20 },
    cities: { science: 2, wonder: 1.5, walls: 2.5, content: 1.5, improve: 1.5 },
    military: { guards: 2, guardsNear: 2, defend: 3, campaign: 0 },
  },
  {
    name: 'settlers',
    what: 'Land first: Settlers from every city, poorer sites taken too, ships early for the free land over the sea, and an army only once the land is full.',
    shares: [25, 30, 45, 50, 50, 50],
    government: { learnSea: 2, learnLand: 1.5, warAt: 200, shareLost: 15 },
    cities: { settle: 2, settlersEvery: 1, siteWorth: 4, siteReach: 12, colonies: 1.5, colonyReach: 30, food: 1.3 },
    military: { ferries: 2, campaign: 1, force: 110 },
  },
  {
    name: 'mariners',
    what: 'The sea: colonies as soon as it has a ship, warships at every port, ferries for its army, and in the last ages a fleet and aircraft.',
    shares: [30, 35, 45, 50, 55, 55],
    government: { learnSea: 2.5, warAt: 160, shareLost: 10 },
    cities: { colonies: 2, colonyReach: 36, settle: 1.3 },
    military: { warships: 1, ferries: 3, campaign: 1, force: 100, aircraft: 20 },
  },
  {
    name: 'besiegers',
    what: 'The campaign: one city at a time with more than it reckons the city takes, guns for the Fortresses, and a steady half and more of its Production.',
    shares: [45, 55, 60, 60, 55, 55],
    government: { warAt: 140, learnAttack: 1.5, shareLost: 10 },
    cities: { training: 1.5 },
    military: { campaign: 1, force: 120, siege: 40, guns: 20, mass: 4, stormAt: 36, cities: 1.5 },
  },
  {
    name: 'late-strikers',
    what: 'Hold, then strike: walls and guards while it grows and learns, and from the fifth age nearly everything to tanks, guns and aircraft.',
    shares: [25, 25, 30, 40, 65, 70],
    government: { learnDefense: 1.8, learnWorks: 1.5, warAt: 170, shareLost: 20 },
    cities: { walls: 2, science: 1.6, production: 1.4 },
    military: { guards: 2, campaign: 1, force: 130, siege: 40, aircraft: 25, bombers: 50 },
  },
  {
    name: 'airmen',
    what: 'Science to the aeroplane, then the air: four field units in ten are aircraft, most of them bombers, with anti-aircraft guns at home.',
    shares: [30, 30, 35, 45, 60, 65],
    government: { rule: 2, learnWorks: 1.5, learnAttack: 1.3, warAt: 180, shareLost: 15 },
    cities: { science: 1.8 },
    military: { aircraft: 40, bombers: 60, bombAt: 44, flak: 2, campaign: 1, force: 90 },
  },
  {
    name: 'horde',
    what: 'Numbers: the cheapest attackers, many of them, every unit for itself, hunting and wrecking land from start to end.',
    shares: [60, 60, 60, 60, 60, 60],
    government: { warAt: 120, wars: 2, shareLost: 0 },
    cities: { settle: 1.2, wonder: 0.3 },
    military: { thrift: 1, mass: 5, hunt: 2, raids: 1, campaign: 0, speed: 0.8, rangers: 20 },
  },
]

/** A plan's table: the trained table with the plan's numbers, each kept inside the bounds the tournaments keep it in. */
export function planTable(base: BotTable, plan: Plan): BotTable {
  const [share, share2, share3, share4, share5, share6] = plan.shares
  const set: Record<string, Record<string, number | undefined>> = {
    government: { ...plan.government, share, share2, share3, share4, share5, share6 },
    cities: { ...plan.cities },
    military: { ...plan.military },
  }
  let table = base
  for (const param of PARAMS) {
    const value = set[param.part][param.name]
    if (value !== undefined) table = withNumber(table, param, value)
  }
  return table
}

const baseFile = process.argv[2] ?? ''
const folder = process.argv[3] ?? ''
if (!baseFile || !folder) {
  console.error('Use: node tools/plans.ts <trained table> <folder>')
  process.exit(1)
}
const base = wholeTable(JSON.parse(readFileSync(baseFile, 'utf8')) as BotTable)
const dir = new URL(`../${folder}/`, import.meta.url)
mkdirSync(dir, { recursive: true })
for (const plan of PLANS) {
  writeFileSync(new URL(`${plan.name}.json`, dir), `${JSON.stringify(planTable(base, plan), null, 2)}\n`)
  console.log(`${plan.name}: ${plan.what}`)
}
