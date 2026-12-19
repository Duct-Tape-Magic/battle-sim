/**
 * The tournament of the fully built rivals: the ones that choose a city to
 * go for, mass before they attack it, and answer a threat to a city of
 * their own (PLAN.md, section 0.6, "smarter rivals").
 *
 *   node tools/tourney.ts [minutes] [workers] [folder] [starting table]
 *
 * It keeps one table of numbers, the champion. That starts as the Marshal
 * with every new behaviour switched on at the settings first tried, or as
 * the table in the file named last, such as the final table of an earlier
 * tournament: `node tools/tourney.ts 60 14 experiments/tourney-2 experiments/tourney/final.json`.
 * Each generation:
 *
 * - it makes 16 candidates, each the champion with every number nudged a
 *   little by chance: the numbers of the new behaviours by more, the
 *   numbers the Marshal was trained on by less;
 * - every candidate plays the same 24 games: 12 small worlds of four
 *   nations, two seats the candidate's and two an opponent's, and each
 *   world twice with the seats changed over. The opponent is the champion
 *   in half the worlds, the starting table in a quarter, and an earlier
 *   champion in a quarter: all of them fully built. A game is called off
 *   after 300 turns;
 * - a game scores 1 for the side a winner belongs to, and in a game called
 *   off each side scores the share of the cities it holds;
 * - the new champion is the average of the four candidates that scored
 *   best.
 *
 * Every third generation the champion plays the starting table on worlds
 * kept for that: this is how progress shows. Everything is saved after
 * each generation in the folder (`experiments/tourney` unless another is named), so a
 * run that is stopped carries on where it was when started again.
 *
 * When the time is nearly up it averages the champions of the last five
 * generations into the final table, plays it against the starting table on
 * worlds never used before, and writes `report.txt` and `final.json` in
 * the folder.
 */

import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { isMainThread, parentPort, Worker } from 'node:worker_threads'
import { Personality } from '../src/data/nations.ts'
import { LEVEL_PLAYBOOKS } from './old-levels.ts'
import type { Mind, Playbook } from '../src/engine/ai/playbook.ts'
import { playMatch, sideScore } from './match.ts'
import type { MatchJob, MatchResult } from './match.ts'

declare const process: { readonly argv: readonly string[]; readonly env: Readonly<Record<string, string | undefined>>; exit(code: number): never }
declare function setTimeout(run: () => void, after: number): { unref(): void }

// ---------------------------------------------------------------------------
// The tables
// ---------------------------------------------------------------------------

/** The Marshal: the best table of the training (level 5). */
const MARSHAL = LEVEL_PLAYBOOKS[4]

/** The folder the run is kept in, and the file of the table it starts from, if one is named. */
const FOLDER = process.argv[4] ?? 'experiments/tourney'
const START_FILE = process.argv[5] ?? ''

/** The first fully built rival: the Marshal with every new behaviour on, at the settings first tried. */
const FIRST: Playbook = {
  ...MARSHAL,
  memoryTurns: 6,
  objectiveTurns: 10,
  massRatio: 200,
  massWait: 10,
  assaultBold: 50,
  reactRatio: 200,
  alarmTurns: 5,
  boldAtStack: 0,
  boldAtCity: 0,
}

/** The table the tournament starts from, and the one its champions are measured against. */
const START: Playbook = START_FILE ? (JSON.parse(readFileSync(START_FILE, 'utf8')) as Playbook) : FIRST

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

/** The numbers of the new behaviours. */
type Fresh = 'boldAtStack' | 'boldAtCity' | 'memoryTurns' | 'objectiveTurns' | 'massRatio' | 'massWait' | 'assaultBold' | 'reactRatio' | 'alarmTurns'
/** The numbers the Marshal was trained on. */
type Plain = Exclude<keyof Playbook, 'taxRate' | 'luxuryRate' | 'stackMost' | 'unitsOver' | 'learnAfter' | 'farmingAfter' | 'miningAfter' | 'kingdomAfter' | 'republicAfter' | 'democracyAfter' | 'courthouseAt' | 'minds' | 'mixed' | 'fieldGuards' | 'guardNear' | 'guardQuiet' | 'stackShy' | 'settlersShy' | 'byValue' | 'unitAim' | 'rangersEvery' | 'rush' | 'rushSoldier' | 'goals' | 'stages' | Fresh>
type Draft = { -readonly [K in Plain]: Playbook[K] } & { -readonly [K in Fresh]?: number } & { minds: { -readonly [K in keyof Mind]: Mind[K] }[] }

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

const fresh = (name: Fresh, min: number, max: number): Param => ({
  name,
  min,
  max,
  step: 1,
  fresh: true,
  get: (book) => book[name] ?? 0,
  set: (book, value) => {
    book[name] = value
  },
})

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

const PARAMS: readonly Param[] = [
  // The new behaviours. Each stays switched on: none of these can fall to nothing.
  fresh('memoryTurns', 2, 15),
  fresh('objectiveTurns', 4, 30),
  fresh('massRatio', 25, 400),
  fresh('massWait', 1, 20),
  fresh('assaultBold', 0, 75),
  fresh('reactRatio', 25, 400),
  fresh('alarmTurns', 1, 15),
  fresh('boldAtStack', 0, 50),
  fresh('boldAtCity', 0, 50),
  // The numbers the Marshal was trained on, within the same bounds as then.
  plain('fieldPerCity', 0, 3),
  plain('fieldBesides', 0, 6),
  plain('fieldAtWar', 0, 3),
  plain('siteReach', 5, 12),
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
const TRIAL = process.env.TOURNEY_TRIAL === '1'
const CANDIDATES = TRIAL ? 4 : 16
const PARENTS = TRIAL ? 2 : 4
const WORLDS = TRIAL ? 2 : 12
const MAX_TURNS = TRIAL ? 60 : 300
const SEATS = 4
/**
 * How far a number is nudged, as a share of its range: at first, each
 * generation's share of the one before, and at least. A run that carries on
 * from an earlier table starts with smaller nudges.
 */
const NUDGE = START_FILE ? 0.1 : 0.15
const NUDGE_DECAY = 0.97
const NUDGE_LEAST = 0.05
/** The numbers the Marshal was trained on are nudged by this share of that. */
const OLD_SHARE = 1 / 3
/** A whole number is nudged by at least this, so that it does change. */
const WHOLE_NUDGE = 0.6
const BENCH_EVERY = TRIAL ? 1 : 3
const BENCH_WORLDS = TRIAL ? 2 : 60
const FINAL_WORLDS = TRIAL ? 2 : 200
const AVERAGED = 5
/** Kept back at the end for the last games and the report, in minutes. */
const RESERVE_MINUTES = TRIAL ? 0.3 : 5

interface State {
  generation: number
  /** When the run must be over, as a time in milliseconds. */
  deadline: number
  started: number
  champion: number[]
  nudge: number
  /** The champions of the generations so far, the latest last. */
  champions: number[][]
  /** Earlier champions the candidates are tried against. */
  hall: number[][]
  /** `bench` is what the champion scored against the starting table, when it was tried. */
  history: { generation: number; best: number; mean: number; bench: number | null; games: number }[]
  games: number
  failed: number
}

const DIR = new URL(TRIAL ? '../experiments/tourney-trial/' : `../${FOLDER}/`, import.meta.url)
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
  const make = (): Worker => new Worker(new URL(import.meta.url))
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

async function main(): Promise<void> {
  const minutes = Number(process.argv[2] ?? 60)
  const size = Number(process.argv[3] ?? 12)
  mkdirSync(DIR, { recursive: true })
  const state: State = existsSync(STATE_FILE)
    ? (JSON.parse(readFileSync(STATE_FILE, 'utf8')) as State)
    : { generation: 0, deadline: Date.now() + minutes * 60_000, started: Date.now(), champion: toVector(START), nudge: NUDGE, champions: [], hall: [], history: [], games: 0, failed: 0 }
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
    const random = chance(5000 + generation)
    const champion = toBook(state.champion)
    // The candidates: the champion with every number nudged.
    const candidates = Array.from({ length: CANDIDATES }, () =>
      state.champion.map((value, k) => {
        const param = PARAMS[k]
        const share = state.nudge * (param.fresh ? 1 : OLD_SHARE)
        const by = Math.max(share * (param.max - param.min), param.step > 0 ? WHOLE_NUDGE * param.step : 0)
        return Math.min(param.max, Math.max(param.min, value + by * bell(random)))
      }),
    )
    // The opponent of each world: the champion in half, the starting table in a quarter, an earlier champion in a quarter.
    const opponents = Array.from({ length: WORLDS }, (_, w) => {
      if (w % 4 === 0) return START
      if (w % 4 === 1 && state.hall.length > 0) return toBook(state.hall[Math.floor(random() * state.hall.length)])
      return champion
    })
    const jobs: MatchJob[] = []
    for (const candidate of candidates) {
      const book = toBook(candidate)
      for (let w = 0; w < WORLDS; w++) jobs.push(...pairOf(`tourney-${generation}-${w}`, generation + w, book, opponents[w]))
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
    const parents = scored.slice(0, PARENTS)
    state.champion = PARAMS.map((_, k) => parents.reduce((sum, one) => sum + one.candidate[k], 0) / parents.length)
    state.champions.push(state.champion)
    state.nudge = Math.max(NUDGE_LEAST, state.nudge * NUDGE_DECAY)
    state.games += jobs.length
    state.generation = generation + 1
    const mean = scored.reduce((sum, one) => sum + one.score, 0) / scored.length

    // Every third generation: the champion against the starting table, on worlds kept for that.
    let bench: number | null = null
    if (state.generation % BENCH_EVERY === 0) {
      const tried = await versus(workers, toBook(state.champion), START, 'bench-start', BENCH_WORLDS)
      bench = tried.score
      state.games += tried.games
      state.hall.push(state.champion)
    }
    state.history.push({ generation: state.generation, best: scored[0].score, mean, bench, games: state.games })
    writeFileSync(STATE_FILE, JSON.stringify(state))
    lastTook = Date.now() - began
    say(
      `${clock()}  Generation ${state.generation}: best candidate ${scored[0].score.toFixed(3)}, all ${mean.toFixed(3)}` +
        (bench === null ? '' : `; champion against the starting table ${bench.toFixed(3)}`) +
        `. ${state.games} games so far, ${Math.round(lastTook / 1000)} s.`,
    )
  }

  await finish(workers, state, say, clock)
  await workers.close()
}

/** The final table, how it does on new worlds, and the report. */
async function finish(workers: Pool, state: State, say: (line: string) => void, clock: () => string): Promise<void> {
  const last = state.champions.slice(-AVERAGED)
  const vector = last.length > 0 ? PARAMS.map((_, k) => last.reduce((sum, one) => sum + one[k], 0) / last.length) : toVector(START)
  const final = toBook(vector)
  writeFileSync(new URL('final.json', DIR), JSON.stringify(final, null, 2))
  say(`${clock()}  Time to finish: ${state.generation} generations done. Trying the final table on new worlds.`)
  const againstStart = await versus(workers, final, START, 'final', FINAL_WORLDS)
  say(`${clock()}  The final table against the starting table: ${againstStart.score.toFixed(3)} (give or take ${againstStart.error.toFixed(3)}) over ${againstStart.games} games.`)
  state.games += againstStart.games

  const out: string[] = []
  const took = Math.round((Date.now() - state.started) / 60_000)
  const line = (what: string, tried: Tried): string => `  ${what.padEnd(46)} ${tried.score.toFixed(3)}  (give or take ${tried.error.toFixed(3)}, ${tried.games} games)`
  out.push('TOURNAMENT OF THE FULLY BUILT RIVALS')
  out.push('')
  out.push(START_FILE ? `The starting table is ${START_FILE}.` : 'The starting table is the Marshal with every new behaviour on at the settings first tried.')
  out.push(`The run took ${took} minutes: ${state.generation} generations and ${state.games} games.` + (state.failed > 0 ? ` ${state.failed} games broke down and were left out.` : ''))
  out.push('A score of 0.500 means level. 1.000 would mean winning every game. Games are called off at turn 300.')
  out.push('')
  out.push('ON WORLDS NEVER USED IN THE TOURNAMENT')
  out.push(line('The final table against the starting table', againstStart))
  out.push('')
  out.push(`THE CHAMPION AGAINST THE STARTING TABLE AS THE RUN WENT (${BENCH_WORLDS * 2} games each time)`)
  for (const one of state.history) {
    if (one.bench !== null) out.push(`  Generation ${String(one.generation).padStart(3)}    ${one.bench.toFixed(3)}`)
  }
  out.push('')
  out.push('THE NUMBERS                             starting table    final table')
  PARAMS.forEach((param) => {
    const cells = [START, final].map((book) => String(Math.round(param.get(book) * 100) / 100).padStart(14))
    out.push(`  ${param.name.padEnd(34)}${cells.join(' ')}`)
  })
  out.push('')
  out.push('(The first nine are the numbers of the new behaviours. Science is in tens of points: 4 means 40% of Trade to science.)')
  writeFileSync(new URL('report.txt', DIR), `${out.join('\n')}\n`)
  writeFileSync(STATE_FILE, JSON.stringify(state))
  say(`${clock()}  Done. The report is in ${FOLDER}/report.txt and the final table in ${FOLDER}/final.json.`)
}
