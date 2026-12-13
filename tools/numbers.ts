/**
 * The numbers of the bots' table that a tournament may change, with the
 * bounds each is kept in, and the chance the tournaments draw by. Shared by
 * the trainer (bots.ts), the league (league.ts) and the plans (plans.ts).
 */

import type { BotTable } from '../src/engine/bots/table.ts'

export type Part = 'government' | 'cities' | 'military'

export interface Param {
  readonly part: Part
  readonly name: string
  readonly min: number
  readonly max: number
  /** The step its values go in, or 0 for any number. */
  readonly step: number
}

const p = (part: Part, name: string, min: number, max: number, step = 0): Param => ({ part, name, min, max, step })

/** Every number of the table, with the bounds it is kept in. */
export const PARAMS: readonly Param[] = [
  p('government', 'share', 0, 100, 5),
  p('government', 'share2', 0, 100, 5),
  p('government', 'share3', 0, 100, 5),
  p('government', 'share4', 0, 100, 5),
  p('government', 'share5', 0, 100, 5),
  p('government', 'share6', 0, 100, 5),
  p('government', 'shareLost', 0, 40, 5),
  p('government', 'aloneFrom', 0, 200, 20),
  p('government', 'shareAlone', 0, 100, 5),
  p('government', 'aloneSea', 0, 50, 5),
  p('government', 'seaFrom', 0, 300, 25),
  p('government', 'tax', 0, 70, 10),
  p('government', 'tax2', 0, 70, 10),
  p('government', 'tax3', 0, 70, 10),
  p('government', 'tax4', 0, 70, 10),
  p('government', 'tax5', 0, 70, 10),
  p('government', 'tax6', 0, 70, 10),
  p('government', 'luxury', 0, 40, 10),
  p('government', 'luxury2', 0, 40, 10),
  p('government', 'luxury3', 0, 40, 10),
  p('government', 'luxury4', 0, 40, 10),
  p('government', 'luxury5', 0, 40, 10),
  p('government', 'luxury6', 0, 40, 10),
  p('government', 'celebrate', 0, 80, 10),
  p('government', 'rule', 0, 3, 1),
  p('government', 'warAt', 50, 300, 10),
  p('government', 'warAt2', 50, 300, 10),
  p('government', 'warAt3', 50, 300, 10),
  p('government', 'warAt4', 50, 300, 10),
  p('government', 'warAt5', 50, 300, 10),
  p('government', 'warAt6', 50, 300, 10),
  p('government', 'warAir', 10, 150, 10),
  p('government', 'airWing', 1, 12, 1),
  p('government', 'wars', 1, 3, 1),
  p('government', 'leaderAt', 20, 100, 5),
  p('government', 'learnAttack', 0, 5),
  p('government', 'learnDefense', 0, 5),
  p('government', 'learnRule', 0, 5),
  p('government', 'learnLand', 0, 5),
  p('government', 'learnWorks', 0, 5),
  p('government', 'learnSea', 0, 5),
  p('cities', 'food', 0, 5),
  p('cities', 'production', 0, 5),
  p('cities', 'money', 0, 5),
  p('cities', 'science', 0, 5),
  p('cities', 'content', 0, 5),
  p('cities', 'walls', 0, 5),
  p('cities', 'training', 0, 5),
  p('cities', 'wonder', 0, 5),
  p('cities', 'routes', 0, 5),
  p('cities', 'settle', 0, 5),
  p('cities', 'improve', 0, 5),
  p('cities', 'colonies', 0, 3),
  p('cities', 'colonyReach', 6, 40, 2),
  p('cities', 'settlersEvery', 1, 8, 1),
  p('cities', 'settlersEvery2', 1, 8, 1),
  p('cities', 'settlersEvery3', 1, 8, 1),
  p('cities', 'settlersEvery4', 1, 8, 1),
  p('cities', 'settlersEvery5', 1, 8, 1),
  p('cities', 'settlersEvery6', 1, 8, 1),
  p('cities', 'settlersFood', 0, 6, 1),
  p('cities', 'settlersProduction', 0, 20, 1),
  p('cities', 'settlersSize', 2, 10, 1),
  p('cities', 'landFirst', 0, 6, 1),
  p('cities', 'civicPlan', 0, 60, 10),
  p('government', 'lovePlan', 0, 60, 10),
  p('government', 'loveScience', 0, 5, 0.5),
  p('government', 'loveAll', 0, 1, 1),
  p('cities', 'landPer', 0, 8, 1),
  p('cities', 'landFrom', 0, 24, 2),
  p('cities', 'landSpare', 0, 1, 1),
  p('cities', 'civicSettle', 0, 3, 0.25),
  p('cities', 'workedFirst', 0, 6),
  p('cities', 'colonyEarly', 0, 1, 1),
  p('cities', 'colonyGuards', 0, 2, 1),
  p('cities', 'capitalWalk', 0, 12, 1),
  p('cities', 'guessSites', 0, 1, 1),
  p('cities', 'claims', 0, 1, 1),
  p('cities', 'feedSettlers', 0, 2, 0.5),
  p('cities', 'capitalFood', 0, 3, 1),
  p('cities', 'waterworks', 0, 40, 1),
  p('cities', 'siteReach', 4, 14, 1),
  p('cities', 'siteWorth', 2, 14, 1),
  p('cities', 'cityGap', 1, 6, 1),
  p('military', 'guards', 0, 3, 1),
  p('military', 'guardsNear', 0, 2, 1),
  p('military', 'alarm', 1, 6, 1),
  p('military', 'homeGuards', 0, 1, 1),
  p('military', 'militia', 0, 1, 1),
  p('military', 'rangers', 0, 50, 5),
  p('military', 'guns', 0, 50, 5),
  p('military', 'speed', 0, 2),
  p('military', 'thrift', 0, 1),
  p('military', 'attackAt', 20, 80, 2),
  p('military', 'stormAt', 10, 80, 2),
  p('military', 'mass', 1, 8, 1),
  p('military', 'cover', 0, 3),
  p('military', 'perch', 0, 3),
  p('military', 'spread', 0, 3),
  p('military', 'stackMost', 0, 8, 1),
  p('military', 'defend', 0, 5),
  p('military', 'hunt', 0, 5),
  p('military', 'cities', 0, 5),
  p('military', 'warChest', 0, 300, 10),
  p('military', 'campaign', 0, 1, 1),
  p('military', 'force', 50, 200, 10),
  p('military', 'siege', 0, 60, 5),
  p('military', 'raids', 0, 1, 1),
  p('military', 'aircraft', 0, 50, 5),
  p('military', 'bombers', 0, 100, 10),
  p('military', 'bombAt', 20, 80, 2),
  p('military', 'flak', 0, 2, 1),
  p('military', 'warships', 0, 2, 0.25),
  p('military', 'ferries', 0, 4, 1),
  p('military', 'seaShare', 0, 100, 10),
  p('military', 'landing', 1, 12, 1),
  p('military', 'escorts', 0, 3, 1),
  p('military', 'standing', 0, 12, 1),
  p('military', 'invade', 0, 1, 1),
  p('military', 'invadeAt', 40, 200, 10),
  p('military', 'invadeForce', 30, 200, 10),
  p('military', 'invadeOdds', 10, 70, 5),
  p('military', 'invadeTurns', 10, 60, 5),
  p('military', 'invadeTax', 30, 100, 10),
  p('military', 'wing', 0, 12, 1),
  p('military', 'lift', 0, 12, 1),
  p('military', 'invadeShare', 0, 100, 10),
  p('military', 'invadeUnits', 4, 60, 2),
  p('military', 'invadeCover', 10, 100, 10),
  p('military', 'invadeGrade', 0, 100, 10),
  p('military', 'invadeHold', 0, 100, 10),
  p('military', 'invadeKeep', 0, 1, 1),
  p('military', 'groundOdds', 40, 95, 5),
  p('military', 'invadeFrom', 0, 24, 1),
  p('military', 'makePeace', 0, 1, 1),
  p('military', 'invadeDump', 1, 6, 1),
  p('military', 'invadeScouts', 0, 4, 1),
  p('military', 'invadeStay', 0, 3, 1),
  p('military', 'airClears', 0, 6, 1),
  p('military', 'bomberMin', 10, 90, 5),
  p('military', 'airTax', 30, 100, 10),
  p('military', 'fuelFirst', 0, 3, 1),
  p('military', 'landForward', 0, 1, 1),
  p('military', 'invadeLand', 0, 1, 1),
  p('military', 'scoutsGoIn', 0, 1, 1),
  p('military', 'scoutsThird', 0, 1, 1),
  p('military', 'invadeGuard', 0, 10, 1),
  p('military', 'invadeWait', 5, 40, 5),
  p('military', 'invadeRest', 0, 30, 5),
  p('military', 'peaceWait', 0, 30, 5),
  p('military', 'invadeLeast', 0, 60, 5),
  p('military', 'invadeStall', 1, 8, 1),
  p('military', 'airAhead', 0, 2, 0.5),
  p('military', 'airPlan', 0, 1, 1),
  p('military', 'plainBombers', 0, 1, 1),
  p('military', 'airChest', 0, 6, 1),
  p('military', 'airBuys', 0, 1, 1),
  p('military', 'airForward', 0, 1, 1),
  p('military', 'airFrom', 0, 40, 5),
  p('military', 'airDeadlyAt', 10, 90, 5),
  p('military', 'carrierFirst', 0, 1, 1),
  p('military', 'invadeOpen', 0, 100, 10),
  p('military', 'invadeOpenAlways', 0, 1, 1),
  p('military', 'carrierPlan', 0, 1, 1),
  p('military', 'airliftArmed', 0, 1, 1),
  p('military', 'airColony', 0, 1, 1),
  p('military', 'airOdds', 5, 60, 5),
  p('military', 'planes', 0, 4, 1),
  p('military', 'airlift', 0, 1, 1),
  p('military', 'airWait', 0, 1, 1),
  p('military', 'airNow', 0, 1, 1),
  p('military', 'raidNear', 0, 12, 1),
  p('military', 'carriers', 0, 4, 1),
  p('military', 'carrierWing', 1, 8, 1),
  p('military', 'invadeKnow', 0, 100, 5),
  p('military', 'respond', 0, 1, 1),
  p('military', 'wary', 0, 1, 1),
  p('military', 'flakBombed', 0, 4, 1),
  p('military', 'wallsAt', 1, 10, 1),
  p('military', 'bomberOdds', 5, 60, 5),
  p('military', 'scouts', 0, 3, 1),
  p('military', 'scoutReach', 4, 40, 2),
  p('military', 'hutReach', 0, 12, 1),
  p('military', 'explorers', 0, 3, 1),
  p('military', 'seaScouts', 0, 2, 1),
  p('military', 'aloneScouts', 0, 5, 1),
]

type Loose = Record<Part, Record<string, number>>
export const get = (table: BotTable, param: Param): number => (table as unknown as Loose)[param.part][param.name]

/** The table with one number changed: brought inside its bounds and onto its step. */
export function withNumber(table: BotTable, param: Param, value: number): BotTable {
  const inside = Math.min(param.max, Math.max(param.min, value))
  const fitted = param.step > 0 ? Math.round(inside / param.step) * param.step : Math.round(inside * 1000) / 1000
  return { ...table, [param.part]: { ...table[param.part], [param.name]: fitted } }
}

/** Chance that is the same every time for the same seed. */
export function chance(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A number drawn from the bell curve. */
export function bell(random: () => number): number {
  const u = Math.max(random(), 1e-12)
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random())
}
