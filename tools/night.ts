/**
 * The night trainer: a tournament for the rivals as the game stands now,
 * run in rounds with a check between them (PLAN.md, section 0.6).
 *
 *   node tools/night.ts <minutes> <workers> <folder> <starting table>
 *
 * It keeps one table of numbers, the champion, which starts as the table in
 * the file named last. What is not a tuned number (the weapons it makes
 * for, its Rangers) stays as the starting table has it. Each generation:
 *
 * - it makes 24 candidates, each the champion with one, two or three of its
 *   numbers changed by chance;
 * - every candidate plays the same 40 games: 20 small worlds of four
 *   nations, two seats the candidate's and two an opponent's, and each
 *   world twice with the seats changed over. The opponent is the champion
 *   in half the worlds and in the other half another player of the
 *   tournament: one of the last 24 candidates that held their own against
 *   a champion. The players meet each other, not a table from outside. A
 *   game is played to the end, turn 600;
 * - a game is scored by points (`sideScore` in match.ts): 2 to the side of a
 *   nation that wins before turn 600 ends, 1 to the side the game goes to
 *   when turn 600 ends;
 * - the two candidates that scored best then play the champion itself on
 *   150 new worlds, 300 games each. One that scores 0.530 or more plays it
 *   on 150 worlds more, and if it has 0.530 or more over all 600 games it
 *   takes the champion's place; if both do, the changes of both are taken.
 *   (Until the second round of 7 December 2026 the first 300 games were
 *   enough. A candidate no better than the champion passes those by luck
 *   about once in nine, and in a round with nothing to find the champion
 *   walked off downhill that way: nine changes, and 0.455 against the
 *   table it started from.)
 *
 * (The first round of the night changed every number of every candidate and
 * made the new champion the average of the best six. Its candidates were far
 * worse than the champion, 0.38 on average, and the champion wandered: see
 * the record in PLAN.md.)
 *
 * After a change of champion, at most every fourth generation, the champion
 * plays the starting table on 100 worlds kept for that, for the record.
 * Everything is saved after each generation in the folder, so a run that is
 * stopped carries on.
 *
 * When the time is nearly up it tries two tables against the starting table
 * on worlds never used before, the last champion and the one that did best
 * on the kept worlds, and writes the better as `final.json`, with
 * `report.txt`.
 */

import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { isMainThread, parentPort, Worker } from 'node:worker_threads'
import { Personality } from '../src/data/nations.ts'
import { COURTHOUSE_AT } from '../src/engine/ai/economy.ts'
import { RIVAL_STACK } from '../src/engine/ai/guard.ts'
import type { Mind, Playbook } from '../src/engine/ai/playbook.ts'
import { playMatch, sideScore } from './match.ts'
import type { MatchJob, MatchResult } from './match.ts'

declare const process: { readonly argv: readonly string[]; readonly env: Readonly<Record<string, string | undefined>>; exit(code: number): never }
declare function setTimeout(run: () => void, after: number): { unref(): void }

// ---------------------------------------------------------------------------
// The tables
// ---------------------------------------------------------------------------

/** The folder the run is kept in, and the file of the table it starts from, if one is named. */
const FOLDER = process.argv[4] ?? 'night'
const START_FILE = process.argv[5] ?? ''

/** The table the tournament starts from, and the one its champions are measured against. */
if (!START_FILE) {
  console.error('Use: node tools/night.ts <minutes> <workers> <folder> <starting table>')
  process.exit(1)
}
const START: Playbook = JSON.parse(readFileSync(START_FILE, 'utf8')) as Playbook

// ---------------------------------------------------------------------------
// The numbers that are tuned
// ---------------------------------------------------------------------------

interface Param {
  readonly name: string
  readonly min: number
  readonly max: number
  /** The step its values go in: 1 for whole numbers, 0 for any number. */
  readonly step: number
  /** A number of the new behaviours: nudged by more. */
  readonly fresh: boolean
  readonly get: (book: Playbook) => number
  readonly set: (book: Draft, value: number) => void
}

/** The numbers of the light tactics: Defenders in the field, guards by what a city sees, stacks, and Settlers near a fight. */
type Fresh = 'taxRate' | 'luxuryRate' | 'fieldGuards' | 'guardNear' | 'guardQuiet' | 'stackShy' | 'stackMost' | 'settlersShy' | 'boldAtStack' | 'unitsOver' | 'farmingAfter' | 'miningAfter' | 'kingdomAfter' | 'republicAfter' | 'democracyAfter' | 'courthouseAt'
/** The numbers the Marshal was trained on. */
type Plain = Exclude<
  keyof Playbook,
  | 'minds' | 'mixed' | 'byValue' | 'unitAim' | 'rangersEvery' | 'rush' | 'rushSoldier' | 'goals' | 'stages' | 'learnAfter'
  | 'boldAtStack' | 'boldAtCity' | 'memoryTurns' | 'objectiveTurns' | 'massRatio' | 'massWait' | 'assaultBold' | 'reactRatio' | 'alarmTurns'
  | Fresh
>
type Draft = { -readonly [K in Plain]: Playbook[K] } & { -readonly [K in Fresh]?: number } & { learnAfter?: Record<string, number> } & { minds: { -readonly [K in keyof Mind]: Mind[K] }[] }

const plain = (name: Plain, min: number, max: number): Param => ({
  name,
  min,
  max,
  step: 1,
  fresh: false,
  get: (book) => book[name],
  set: (book, value) => {
    book[name] = value
  },
})

const fresh = (name: Fresh, min: number, max: number, step = 1): Param => ({
  name,
  min,
  max,
  step,
  fresh: true,
  get: (book) => book[name] ?? 0,
  set: (book, value) => {
    book[name] = value
  },
})

/** So many military units beyond what its government holds in peace that the limit never binds. */
const UNITS_FREE = 40
/** After this many weapon goals a discovery is as good as never made for: all the table's goals, of which the last is the tank. */
const LAWS_LAST = START.goals?.length ?? 4

/**
 * The discoveries a table may make for besides its weapons, by `learnAfter`: those that bring a building, Caravans
 * or the railroad. (Farming, Mining and the three governments have numbers of their own.)
 */
const TECHS: readonly string[] = [
  'rites', 'writing', 'laws', 'coinage', 'masonry', 'philosophy', 'engineering', 'guilds', 'trade',
  'scholarship', 'banking', 'compass', 'standing-army', 'factory-system', 'railroad',
]
const learn = (key: string): Param => ({
  name: `learn.${key}`,
  min: 0,
  max: LAWS_LAST,
  step: 1,
  fresh: true,
  get: (book) => book.learnAfter?.[key] ?? LAWS_LAST,
  set: (book, value) => {
    // At the last number it is left out: the table learns it when a weapon leads there, or after them all.
    const rest = { ...(book.learnAfter ?? {}) }
    delete rest[key]
    book.learnAfter = value >= LAWS_LAST ? rest : { ...rest, [key]: value }
  },
})
/** With `NIGHT_ONLY=tech` the tournament tunes only when discoveries are made for, and the few numbers that go with what they bring. */
const TECH_ONLY = process.env.NIGHT_ONLY === 'tech'
const WITH_TECH = new Set(['taxRate', 'luxuryRate', 'courthouseAt', 'inHand', 'savingsPerUpkeep', 'mostCaravans', 'citiesPerCaravan', 'settlersEvery'])
const TECH_NAMES = new Set(['farmingAfter', 'miningAfter', 'kingdomAfter', 'republicAfter', 'democracyAfter'])

const PERSONALITY_NAMES = Object.keys(Personality)
const mind = (id: number, name: keyof Mind, min: number, max: number, step = 1, scale = 1): Param => ({
  name: `${PERSONALITY_NAMES[id]}.${name}`,
  min,
  max,
  step,
  fresh: false,
  get: (book) => book.minds[id][name] / scale,
  set: (book, value) => {
    book.minds[id][name] = value * scale
  },
})

/** A rate in tens of percent: 3 is 30% of Trade. Left out of a table it is 0. */
const rate = (name: 'taxRate' | 'luxuryRate', max: number): Param => ({
  name,
  min: 0,
  max,
  step: 1,
  fresh: true,
  get: (book) => (book[name] ?? 0) / 10,
  set: (book, value) => {
    book[name] = value * 10
  },
})

const ALL_PARAMS: readonly Param[] = [
  // The share of its Trade it puts into tax and into Luxury, in tens of points; science gets the rest.
  rate('taxRate', 7),
  rate('luxuryRate', 5),
  // The light tactics. Any of them can fall to nothing, which switches it off.
  fresh('fieldGuards', 0, 25),
  fresh('guardNear', 0, 5),
  fresh('guardQuiet', 0, 1),
  fresh('stackShy', 0, 4, 0),
  // The most units of a kind it puts on one hex, and so the most Defenders a city of its can want. The game sets no limit.
  { ...fresh('stackMost', 2, 8), get: (book) => book.stackMost ?? RIVAL_STACK },
  fresh('settlersShy', 0, 4),
  // The military units it has beyond those its government holds in peace before it raises no more. `UNITS_FREE` is as good as no limit.
  { ...fresh('unitsOver', 0, UNITS_FREE), get: (book) => book.unitsOver ?? UNITS_FREE },
  // How many of its weapon goals it reaches before it makes for Farming and Mining, and for Kingship, the republic and Parliament.
  // `LAWS_LAST` is as good as never.
  { ...fresh('farmingAfter', 0, LAWS_LAST), get: (book) => book.farmingAfter ?? LAWS_LAST },
  { ...fresh('miningAfter', 0, LAWS_LAST), get: (book) => book.miningAfter ?? LAWS_LAST },
  { ...fresh('kingdomAfter', 0, LAWS_LAST), get: (book) => book.kingdomAfter ?? LAWS_LAST },
  { ...fresh('republicAfter', 0, LAWS_LAST), get: (book) => book.republicAfter ?? LAWS_LAST },
  { ...fresh('democracyAfter', 0, LAWS_LAST), get: (book) => book.democracyAfter ?? LAWS_LAST },
  // What corruption takes from a city in a turn, Production and Trade together, before the city orders a Courthouse.
  { ...fresh('courthouseAt', 1, 20), get: (book) => book.courthouseAt ?? COURTHOUSE_AT },
  // How much readier its units are to attack a stack, in percent for each unit more that would fall.
  fresh('boldAtStack', 0, 50),
  // The numbers the Marshal was trained on, within the same bounds as then.
  plain('fieldPerCity', 0, 3),
  plain('fieldBesides', 0, 6),
  plain('fieldAtWar', 0, 3),
  plain('siteReach', 5, 15),
  plain('siteWorth', 4, 9),
  plain('settlersEvery', 2, 8),
  plain('settlersFrom', 2, 5),
  plain('reserve', 0, 150),
  plain('savingsPerUnit', 10, 100),
  plain('savingsPerUpkeep', 15, 150),
  plain('inHand', 0, 400),
  plain('mostBought', 1, 8),
  plain('homeGuards', 1, 4),
  plain('mostCaravans', 0, 5),
  plain('citiesPerCaravan', 1, 8),
  plain('revolutionGain', 0, 40),
  plain('tributeAt', 105, 170),
  plain('talkTurns', 3, 20),
  plain('peaceTurns', 6, 40),
  plain('warChance', 2, 40),
  ...START.minds.flatMap((_, id) => [
    mind(id, 'warAt', 70, 250),
    mind(id, 'garrison', 1, 3),
    mind(id, 'fairChance', 0.3, 0.7, 0),
    // Science goes in steps of ten points.
    mind(id, 'science', 2, 8, 1, 10),
  ]),
]

const PARAMS: readonly Param[] = TECH_ONLY
  ? [...ALL_PARAMS.filter((param) => TECH_NAMES.has(param.name) || WITH_TECH.has(param.name)), ...TECHS.map(learn)]
  : [...ALL_PARAMS, ...TECHS.map(learn)]

const toVector = (book: Playbook): number[] => PARAMS.map((param) => param.get(book))

/** The playbook a vector stands for: every number brought inside its bounds and onto its step. */
function toBook(vector: readonly number[]): Playbook {
  const draft: Draft = { ...START, minds: START.minds.map((one) => ({ ...one })) }
  PARAMS.forEach((param, k) => {
    const inside = Math.min(param.max, Math.max(param.min, vector[k]))
    param.set(draft, param.step > 0 ? Math.round(inside / param.step) * param.step : Math.round(inside * 1000) / 1000)
  })
  return draft
}

// ---------------------------------------------------------------------------
// The run
// ---------------------------------------------------------------------------

/** A trial of the tournament itself: a few short games, to see that it runs. */
const TRIAL = process.env.NIGHT_TRIAL === '1'
const CANDIDATES = TRIAL ? 4 : 24
const WORLDS = TRIAL ? 2 : 20
const MAX_TURNS = TRIAL ? 60 : 600
const SEATS = 4
/** The most numbers a candidate has changed. */
const CHANGES = 3
/** How far a number is changed, as a share of its range (a whole number by a step at least). */
const NUDGE = Number(process.env.NIGHT_NUDGE ?? 0.12)
/** The numbers the Marshal was trained on are changed by this share of that. */
const OLD_SHARE = 0.6
/** How many of the best candidates play the champion itself, on how many worlds, and what they must score to take its place. */
const CONFIRMED = 2
const CONFIRM_WORLDS = TRIAL ? 2 : 150
const ACCEPT = Number(process.env.NIGHT_ACCEPT ?? 0.53)
/** A candidate that scores this against the champion joins the players the candidates meet, and how many of them are kept. */
const PEER = 0.5
const HALL = 24
const BENCH_EVERY = TRIAL ? 1 : 4
const BENCH_WORLDS = TRIAL ? 2 : 100
const FINAL_WORLDS = TRIAL ? 2 : 200
/** Kept back at the end for the last games and the report, in minutes. */
const RESERVE_MINUTES = TRIAL ? 0.3 : 4

interface State {
  generation: number
  /** When the run must be over, as a time in milliseconds. */
  deadline: number
  started: number
  champion: number[]
  /** Earlier champions the candidates are tried against. */
  hall: number[][]
  /** `bench` is what the champion scored against the starting table, when it was tried. */
  history: { generation: number; best: number; mean: number; bench: number | null; games: number }[]
  /** The changes of champion: what changed, and what the candidate scored against the champion before it. */
  steps: { generation: number; changes: string; score: number }[]
  games: number
  failed: number
  /** The champion that did best against the starting table, and what it scored: null until one is tried. */
  best: { champion: number[]; bench: number; generation: number } | null
  /** Whether the champion has changed since it was last tried against the starting table. */
  changed: boolean
}

const DIR = new URL(TRIAL ? '../experiments/night-trial/' : `../${FOLDER}/`, import.meta.url)
const STATE_FILE = new URL('state.json', DIR)
const PROGRESS_FILE = new URL('progress.txt', DIR)

/** Chance that is the same every time for the same seed. */
function chance(seed: number): () => number {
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
function bell(random: () => number): number {
  const u = Math.max(random(), 1e-12)
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random())
}

// -- The workers --------------------------------------------------------------

if (!isMainThread) {
  parentPort?.on('message', (job: MatchJob & { id: number }) => {
    let result: MatchResult | null = null
    try {
      result = playMatch(job)
    } catch {
      result = null
    }
    parentPort?.postMessage({ id: job.id, result })
  })
} else {
  await main()
}

interface Pool {
  run(jobs: readonly MatchJob[]): Promise<(MatchResult | null)[]>
  close(): Promise<void>
}

function pool(size: number): Pool {
  // A worker reads the same starting table: it is given the same words after the command.
  const make = (): Worker => new Worker(new URL(import.meta.url), { argv: process.argv.slice(2) })
  const workers = Array.from({ length: size }, make)
  return {
    run(jobs) {
      return new Promise((resolve) => {
        const results: (MatchResult | null)[] = jobs.map(() => null)
        let next = 0
        let done = 0
        if (jobs.length === 0) resolve(results)
        const finish = (): void => {
          done++
          if (done === jobs.length) resolve(results)
        }
        const employ = (slot: number): void => {
          const worker = workers[slot]
          /** The job this worker is on, or -1. */
          let doing = -1
          const give = (): void => {
            if (next >= jobs.length) {
              doing = -1
              return
            }
            doing = next++
            worker.postMessage({ ...jobs[doing], id: doing })
          }
          worker.removeAllListeners('message')
          worker.removeAllListeners('error')
          worker.on('message', (message: { id: number; result: MatchResult | null }) => {
            results[message.id] = message.result
            finish()
            give()
          })
          // A worker that breaks down loses its game, and another takes its place.
          worker.on('error', () => {
            const lost = doing
            workers[slot] = make()
            employ(slot)
            if (lost >= 0) finish()
          })
          give()
        }
        for (let slot = 0; slot < workers.length; slot++) employ(slot)
      })
    },
    async close() {
      await Promise.all(workers.map((worker) => worker.terminate()))
    },
  }
}

// -- Games ---------------------------------------------------------------------

/** The two games of one world between two playbooks: the first has the seats 0 and 2, then the seats change over. */
function pairOf(seed: string, shift: number, mine: Playbook, theirs: Playbook): MatchJob[] {
  const seats = (first: Playbook, second: Playbook): Playbook[] => Array.from({ length: SEATS }, (_, seat) => (seat % 2 === 0 ? first : second))
  return [
    { seed, size: 'small', shift, books: seats(mine, theirs), maxTurns: MAX_TURNS },
    { seed, size: 'small', shift, books: seats(theirs, mine), maxTurns: MAX_TURNS },
  ]
}

/** What the first playbook of a pair scored in its two games, or null for games that were not played. */
function pairScore(results: readonly (MatchResult | null)[], at: number): number | null {
  const first = results[at]
  const second = results[at + 1]
  if (!first || !second || !first.played || !second.played) return null
  return (sideScore(first, [0, 2]) + sideScore(second, [1, 3])) / 2
}

interface Tried {
  readonly score: number
  readonly error: number
  readonly games: number
}

/** How one playbook does against another over some worlds: its average score, and how sure that is. */
async function versus(workers: Pool, mine: Playbook, theirs: Playbook, name: string, worlds: number): Promise<Tried> {
  const jobs: MatchJob[] = []
  for (let w = 0; w < worlds; w++) jobs.push(...pairOf(`${name}-${w}`, w, mine, theirs))
  const results = await workers.run(jobs)
  const scores: number[] = []
  for (let w = 0; w < worlds; w++) {
    const score = pairScore(results, w * 2)
    if (score !== null) scores.push(score)
  }
  const mean = scores.reduce((sum, one) => sum + one, 0) / Math.max(1, scores.length)
  const spread = Math.sqrt(scores.reduce((sum, one) => sum + (one - mean) ** 2, 0) / Math.max(1, scores.length - 1))
  return { score: mean, error: spread / Math.sqrt(Math.max(1, scores.length)), games: scores.length * 2 }
}

// -- The main loop -------------------------------------------------------------

/** The numbers that differ between two tables, as words. */
function changesOf(from: readonly number[], to: readonly number[]): string {
  const show = (value: number): string => String(Math.round(value * 1000) / 1000)
  return PARAMS.flatMap((param, k) => (from[k] === to[k] ? [] : [`${param.name} ${show(from[k])} to ${show(to[k])}`])).join(', ')
}

/** A table on its steps and inside its bounds. */
function settled(vector: readonly number[]): number[] {
  return toVector(toBook(vector))
}

/** The champion with one, two or three of its numbers changed. */
function varied(champion: readonly number[], random: () => number): number[] {
  const next = champion.slice()
  const count = 1 + Math.floor(random() * CHANGES)
  let made = 0
  for (let tries = 0; made < count && tries < 60; tries++) {
    const k = Math.floor(random() * PARAMS.length)
    if (next[k] !== champion[k]) continue
    const param = PARAMS[k]
    const by = NUDGE * (param.fresh ? 1 : OLD_SHARE) * (param.max - param.min) * bell(random)
    const moved = param.step > 0 ? (by < 0 ? -1 : 1) * Math.max(1, Math.round(Math.abs(by) / param.step)) * param.step : by
    const inside = Math.min(param.max, Math.max(param.min, champion[k] + moved))
    const value = param.step > 0 ? Math.round(inside / param.step) * param.step : Math.round(inside * 1000) / 1000
    if (value === champion[k]) continue
    next[k] = value
    made++
  }
  return next
}

async function main(): Promise<void> {
  const minutes = Number(process.argv[2] ?? 60)
  const size = Number(process.argv[3] ?? 12)
  mkdirSync(DIR, { recursive: true })
  const state: State = existsSync(STATE_FILE)
    ? (JSON.parse(readFileSync(STATE_FILE, 'utf8')) as State)
    : { generation: 0, deadline: Date.now() + minutes * 60_000, started: Date.now(), champion: settled(toVector(START)), hall: [], history: [], steps: [], games: 0, failed: 0, best: null, changed: true }
  const say = (line: string): void => {
    console.log(line)
    appendFileSync(PROGRESS_FILE, `${line}\n`)
  }
  const clock = (): string => new Date().toTimeString().slice(0, 5)
  say(
    state.generation === 0
      ? `${clock()}  Started: ${minutes} minutes, ${size} games at a time, ${PARAMS.length} numbers to tune. To be over by ${new Date(state.deadline).toTimeString().slice(0, 5)}.`
      : `${clock()}  Carrying on from generation ${state.generation}.`,
  )
  // Whatever happens, the run does not go on long past its time: ten minutes over, it is stopped where it stands.
  setTimeout(() => {
    say(`${clock()}  Out of time: stopped.`)
    process.exit(1)
  }, Math.max(1000, state.deadline + 10 * 60_000 - Date.now())).unref()
  const workers = pool(size)
  let lastTook = 0

  while (Date.now() + lastTook * 1.3 + RESERVE_MINUTES * 60_000 < state.deadline) {
    const began = Date.now()
    const generation = state.generation
    const random = chance(7000 + generation)
    const champion = toBook(state.champion)
    const candidates = Array.from({ length: CANDIDATES }, () => varied(state.champion, random))
    // The opponent of each world: the champion in half, and in the other half one of the other players of the
    // tournament, an earlier champion or a candidate that held its own against one. No table from outside it.
    const opponents = Array.from({ length: WORLDS }, (_, w) => {
      if (w % 2 === 0 && state.hall.length > 0) return toBook(state.hall[Math.floor(random() * state.hall.length)])
      return champion
    })
    const jobs: MatchJob[] = []
    for (const candidate of candidates) {
      const book = toBook(candidate)
      for (let w = 0; w < WORLDS; w++) jobs.push(...pairOf(`${FOLDER}-${generation}-${w}`, generation + w, book, opponents[w]))
    }
    const results = await workers.run(jobs)
    state.failed += results.filter((one) => one === null).length
    const scored = candidates.map((candidate, c) => {
      let sum = 0
      let count = 0
      for (let w = 0; w < WORLDS; w++) {
        const score = pairScore(results, (c * WORLDS + w) * 2)
        if (score === null) continue
        sum += score
        count++
      }
      return { candidate, score: count > 0 ? sum / count : 0 }
    })
    scored.sort((a, b) => b.score - a.score)
    const mean = scored.reduce((sum, one) => sum + one.score, 0) / scored.length
    state.games += jobs.length

    // The best candidates against the champion itself, on new worlds.
    const tops = scored.slice(0, CONFIRMED)
    const trials: MatchJob[] = []
    for (const one of tops) {
      const book = toBook(one.candidate)
      for (let w = 0; w < CONFIRM_WORLDS; w++) trials.push(...pairOf(`${FOLDER}-confirm-${generation}-${w}`, generation + w, book, champion))
    }
    const tried = await workers.run(trials)
    state.failed += tried.filter((one) => one === null).length
    state.games += trials.length
    const marks = tops.map((one, t) => {
      let sum = 0
      let count = 0
      for (let w = 0; w < CONFIRM_WORLDS; w++) {
        const score = pairScore(tried, (t * CONFIRM_WORLDS + w) * 2)
        if (score === null) continue
        sum += score
        count++
      }
      return { candidate: one.candidate, mark: count > 0 ? sum / count : 0 }
    })
    // One that passes plays the champion again, on as many worlds more: its mark is of both, and both must pass.
    // (A candidate no better than the champion passes the first 300 games about once in nine by luck alone.)
    const again = marks.filter((one) => one.mark >= ACCEPT)
    if (again.length > 0) {
      const second: MatchJob[] = []
      for (const one of again) {
        const book = toBook(one.candidate)
        for (let w = 0; w < CONFIRM_WORLDS; w++) second.push(...pairOf(`${FOLDER}-again-${generation}-${w}`, generation + w, book, champion))
      }
      const replayed = await workers.run(second)
      state.failed += replayed.filter((one) => one === null).length
      state.games += second.length
      again.forEach((one, t) => {
        let sum = 0
        let count = 0
        for (let w = 0; w < CONFIRM_WORLDS; w++) {
          const score = pairScore(replayed, (t * CONFIRM_WORLDS + w) * 2)
          if (score === null) continue
          sum += score
          count++
        }
        one.mark = count > 0 ? (one.mark + sum / count) / 2 : 0
      })
    }
    const passed = marks.filter((one) => one.mark >= ACCEPT).sort((a, b) => b.mark - a.mark)
    let stepped = ''
    if (passed.length > 0) {
      const next = passed[0].candidate.slice()
      for (const other of passed.slice(1)) {
        other.candidate.forEach((value, k) => {
          if (next[k] === state.champion[k]) next[k] = value
        })
      }
      stepped = changesOf(state.champion, next)
      state.steps.push({ generation: generation + 1, changes: stepped, score: passed[0].mark })
      state.champion = next
      state.changed = true
    }
    // The players the next candidates meet: every candidate that held its own against the champion, and the
    // champion that was. The last of them only, so that they stay about as strong as the champion.
    for (const one of marks) if (one.mark >= PEER) state.hall.push(one.candidate)
    if (state.hall.length > HALL) state.hall.splice(0, state.hall.length - HALL)
    state.generation = generation + 1

    // After a change, at most every fourth generation: the champion against the starting table, on worlds kept for that.
    let bench: number | null = null
    if (state.changed && state.generation % BENCH_EVERY === 0) {
      const against = await versus(workers, toBook(state.champion), START, 'bench-start', BENCH_WORLDS)
      bench = against.score
      state.games += against.games
      state.changed = false
      if (!state.best || bench >= state.best.bench) state.best = { champion: state.champion, bench, generation: state.generation }
    }
    state.history.push({ generation: state.generation, best: scored[0].score, mean, bench, games: state.games })
    writeFileSync(STATE_FILE, JSON.stringify(state))
    lastTook = Date.now() - began
    say(
      `${clock()}  Generation ${state.generation}: best candidate ${scored[0].score.toFixed(3)}, all ${mean.toFixed(3)}; against the champion ${marks.map((one) => one.mark.toFixed(3)).join(' and ')}` +
        (stepped ? `: NEW CHAMPION (${stepped})` : '') +
        (bench === null ? '' : `; champion against the starting table ${bench.toFixed(3)}`) +
        `. ${state.games} games so far, ${Math.round(lastTook / 1000)} s.`,
    )
  }

  await finish(workers, state, say, clock)
  await workers.close()
}

/** The final table, how it does on new worlds, and the report. */
async function finish(workers: Pool, state: State, say: (line: string) => void, clock: () => string): Promise<void> {
  const champion = toBook(state.champion)
  say(`${clock()}  Time to finish: ${state.generation} generations done, ${state.steps.length} changes of champion. Trying the tables on new worlds.`)
  const ofChampion = await versus(workers, champion, START, 'final', FINAL_WORLDS)
  say(`${clock()}  The last champion against the starting table: ${ofChampion.score.toFixed(3)} (give or take ${ofChampion.error.toFixed(3)}) over ${ofChampion.games} games.`)
  state.games += ofChampion.games
  let final = champion
  let againstStart = ofChampion
  let which = 'the last champion'
  let ofBest: Tried | null = null
  if (state.best && changesOf(state.best.champion, state.champion) !== '') {
    const best = toBook(state.best.champion)
    ofBest = await versus(workers, best, START, 'final', FINAL_WORLDS)
    say(`${clock()}  The champion that did best on the kept worlds (generation ${state.best.generation}) against the starting table: ${ofBest.score.toFixed(3)} (give or take ${ofBest.error.toFixed(3)}) over ${ofBest.games} games.`)
    state.games += ofBest.games
    writeFileSync(new URL('best.json', DIR), JSON.stringify(best, null, 2))
    if (ofBest.score > ofChampion.score) {
      final = best
      againstStart = ofBest
      which = `the champion of generation ${state.best.generation}`
    }
  }
  writeFileSync(new URL('champion.json', DIR), JSON.stringify(champion, null, 2))
  writeFileSync(new URL('final.json', DIR), JSON.stringify(final, null, 2))

  const out: string[] = []
  const took = Math.round((Date.now() - state.started) / 60_000)
  const line = (what: string, tried: Tried): string => `  ${what.padEnd(46)} ${tried.score.toFixed(3)}  (give or take ${tried.error.toFixed(3)}, ${tried.games} games)`
  out.push('THE NIGHT TRAINER')
  out.push('')
  out.push(`The starting table is ${START_FILE}.`)
  out.push(`The run took ${took} minutes: ${state.generation} generations and ${state.games} games.` + (state.failed > 0 ? ` ${state.failed} games broke down and were left out.` : ''))
  out.push(`The champion changed ${state.steps.length} times.`)
  out.push('A score of 0.500 means level. 1.000 would mean winning every game. Games are played to the end, turn 600.')
  out.push('')
  out.push('ON WORLDS NEVER USED IN THE TOURNAMENT, AGAINST THE STARTING TABLE')
  out.push(line('The last champion', ofChampion))
  if (ofBest && state.best) out.push(line(`The champion of generation ${state.best.generation}`, ofBest))
  out.push(`  The final table is ${which}: ${againstStart.score.toFixed(3)}.`)
  out.push('')
  out.push(`THE CHANGES OF CHAMPION (what the candidate scored against the champion before it, ${CONFIRM_WORLDS * 4} games)`)
  for (const one of state.steps) out.push(`  Generation ${String(one.generation).padStart(3)}    ${one.score.toFixed(3)}    ${one.changes}`)
  out.push('')
  out.push(`THE CHAMPION AGAINST THE STARTING TABLE AS THE RUN WENT (${BENCH_WORLDS * 2} games each time)`)
  for (const one of state.history) {
    if (one.bench !== null) out.push(`  Generation ${String(one.generation).padStart(3)}    ${one.bench.toFixed(3)}`)
  }
  out.push('')
  out.push('THE NUMBERS                             starting table    final table')
  PARAMS.forEach((param) => {
    const cells = [START, final].map((book) => String(Math.round(param.get(book) * 100) / 100).padStart(14))
    const edge = param.get(final) <= param.min || param.get(final) >= param.max ? '   at the edge of its range' : ''
    out.push(`  ${param.name.padEnd(34)}${cells.join(' ')}${edge}`)
  })
  out.push('')
  out.push('(The first six are the numbers of the light tactics and of attacking stacks. Science is in tens of points: 4 means 40% of Trade to science.)')
  writeFileSync(new URL('report.txt', DIR), `${out.join('\n')}\n`)
  writeFileSync(STATE_FILE, JSON.stringify(state))
  say(`${clock()}  Done. The report is in ${FOLDER}/report.txt and the final table in ${FOLDER}/final.json.`)
}
