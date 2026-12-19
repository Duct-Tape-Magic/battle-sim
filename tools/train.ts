/**
 * The trainer: finds a better playbook for the computer's nations by
 * tournament (PLAN.md, section 0.6, "After 1.0").
 *
 *   node tools/train.ts [hours] [workers]
 *
 * It keeps one table of numbers, the champion, which starts as the playbook
 * of version 1.0. Each generation:
 *
 * - it makes 24 candidates, each the champion with every number nudged a
 *   little by chance;
 * - every candidate plays the same 32 games: 16 small worlds of four
 *   nations, two seats the candidate's and two an opponent's, and each
 *   world twice with the seats changed over. The opponent is the champion
 *   in half the worlds, the 1.0 playbook in a quarter, and an earlier
 *   champion in a quarter. A game is called off after 300 turns;
 * - a game scores 1 for the side a winner belongs to, and in a game called
 *   off each side scores the share of the cities it holds;
 * - the new champion is the average of the six candidates that scored best.
 *
 * Every fourth generation the champion plays the 1.0 playbook on 40 worlds
 * kept for that, and is put among the earlier champions. Everything is
 * saved after each generation in the `experiments/training` folder, so a run that is
 * stopped carries on where it was when started again.
 *
 * When the time is nearly up it averages the champions of the last ten
 * generations into the final table, makes the three tables between that and
 * the 1.0 playbook, plays all four against the 1.0 playbook on worlds never
 * used before, and writes `experiments/training/report.txt` and `experiments/training/result.json`.
 */

import { mkdirSync, readFileSync, writeFileSync, existsSync, appendFileSync } from 'node:fs'
import { isMainThread, parentPort, Worker } from 'node:worker_threads'
import { Personality } from '../src/data/nations.ts'
import { DEFAULT_PLAYBOOK } from '../src/engine/ai/playbook.ts'
import type { Mind, Playbook } from '../src/engine/ai/playbook.ts'
import { playMatch, sideScore } from './match.ts'
import type { MatchJob, MatchResult } from './match.ts'

// ---------------------------------------------------------------------------
// The numbers that are tuned
// ---------------------------------------------------------------------------

interface Param {
  readonly name: string
  readonly min: number
  readonly max: number
  /** The step its values go in: 1 for whole numbers, 0 for any number. */
  readonly step: number
  readonly get: (book: Playbook) => number
  readonly set: (book: Draft, value: number) => void
}

/** The numbers of a playbook: all of it but the minds and what was added after the run: the rule its units attack by, how bold they are at stacks and cities, its memory, its objective and its Rangers. */
type Plain = Exclude<keyof Playbook, 'taxRate' | 'luxuryRate' | 'stackMost' | 'unitsOver' | 'learnAfter' | 'farmingAfter' | 'miningAfter' | 'kingdomAfter' | 'republicAfter' | 'democracyAfter' | 'courthouseAt' | 'minds' | 'mixed' | 'fieldGuards' | 'guardNear' | 'guardQuiet' | 'stackShy' | 'settlersShy' | 'byValue' | 'boldAtStack' | 'boldAtCity' | 'memoryTurns' | 'objectiveTurns' | 'unitAim' | 'massRatio' | 'massWait' | 'assaultBold' | 'reactRatio' | 'alarmTurns' | 'rangersEvery' | 'rush' | 'rushSoldier' | 'goals' | 'stages'>
type Draft = { -readonly [K in Plain]: Playbook[K] } & { minds: { -readonly [K in keyof Mind]: Mind[K] }[] }

declare const process: { readonly argv: readonly string[]; readonly env: Readonly<Record<string, string | undefined>>; exit(code: number): never }
declare function setTimeout(run: () => void, after: number): { unref(): void }

const plain = (name: Plain, min: number, max: number): Param => ({
  name,
  min,
  max,
  step: 1,
  get: (book) => book[name],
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
  get: (book) => book.minds[id][name] / scale,
  set: (book, value) => {
    book.minds[id][name] = value * scale
  },
})

const PARAMS: readonly Param[] = [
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
  ...DEFAULT_PLAYBOOK.minds.flatMap((_, id) => [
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
  const draft: Draft = { ...DEFAULT_PLAYBOOK, minds: DEFAULT_PLAYBOOK.minds.map((one) => ({ ...one })) }
  PARAMS.forEach((param, k) => {
    const inside = Math.min(param.max, Math.max(param.min, vector[k]))
    param.set(draft, param.step > 0 ? Math.round(inside / param.step) * param.step : Math.round(inside * 1000) / 1000)
  })
  return draft
}

// ---------------------------------------------------------------------------
// The run
// ---------------------------------------------------------------------------

/** A trial of the trainer itself: a few short games, to see that it runs. */
const TRIAL = process.env.TRAIN_TRIAL === '1'
const CANDIDATES = TRIAL ? 4 : 24
const PARENTS = TRIAL ? 2 : 6
const WORLDS = TRIAL ? 2 : 16
const MAX_TURNS = TRIAL ? 60 : 300
const SEATS = 4
/** How far a number is nudged, as a share of its range: at first, each generation's share of the one before, and at least. */
const NUDGE = 0.12
const NUDGE_DECAY = 0.985
const NUDGE_LEAST = 0.035
/** A whole number is nudged by at least this, so that it does change. */
const WHOLE_NUDGE = 0.6
const BENCH_EVERY = TRIAL ? 1 : 4
const BENCH_WORLDS = TRIAL ? 3 : 40
const FINAL_WORLDS = TRIAL ? 3 : 150
const AVERAGED = 10
/** Kept back at the end for the last games and the report, in minutes. */
const RESERVE_MINUTES = TRIAL ? 0.5 : 20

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
  history: { generation: number; best: number; mean: number; bench: number | null; games: number }[]
  games: number
  failed: number
}

const DIR = new URL(TRIAL ? '../experiments/training-trial/' : '../experiments/training/', import.meta.url)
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

/** How one playbook does against another over some worlds: its average score, and how sure that is. */
async function versus(workers: Pool, mine: Playbook, theirs: Playbook, name: string, worlds: number): Promise<{ score: number; error: number; games: number }> {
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
  // "levels a b c d": make the four upper levels again from a finished run, this far along the way to the final table, and try them.
  if (process.argv[2] === 'levels') {
    const state = JSON.parse(readFileSync(STATE_FILE, 'utf8')) as State
    const shares = process.argv.slice(3, 7).map(Number)
    const workers = pool(12)
    const say = (line: string): void => {
      console.log(line)
      appendFileSync(PROGRESS_FILE, `${line}\n`)
    }
    await finish(workers, { ...state, deadline: Date.now() + 3600_000 }, say, () => new Date().toTimeString().slice(0, 5), shares)
    await workers.close()
    return
  }
  const hours = Number(process.argv[2] ?? 6)
  const size = Number(process.argv[3] ?? 12)
  mkdirSync(DIR, { recursive: true })
  const start = toVector(DEFAULT_PLAYBOOK)
  const state: State = existsSync(STATE_FILE)
    ? (JSON.parse(readFileSync(STATE_FILE, 'utf8')) as State)
    : { generation: 0, deadline: Date.now() + hours * 3600_000, started: Date.now(), champion: start, nudge: NUDGE, champions: [], hall: [], history: [], games: 0, failed: 0 }
  const say = (line: string): void => {
    console.log(line)
    appendFileSync(PROGRESS_FILE, `${line}\n`)
  }
  const clock = (): string => new Date().toTimeString().slice(0, 5)
  say(
    state.generation === 0
      ? `${clock()}  Started: ${hours} hours, ${size} games at a time, ${PARAMS.length} numbers to tune. To be over by ${new Date(state.deadline).toTimeString().slice(0, 5)}.`
      : `${clock()}  Carrying on from generation ${state.generation}.`,
  )
  // Whatever happens, the run does not go on past its time: ten minutes over, it is stopped where it stands.
  // What it had found is in experiments/training/state.json, and starting it again writes the report.
  setTimeout(() => {
    say(`${clock()}  Out of time: stopped.`)
    process.exit(1)
  }, Math.max(1000, state.deadline + 10 * 60_000 - Date.now())).unref()
  const workers = pool(size)
  const usual = DEFAULT_PLAYBOOK
  let lastTook = 0

  while (Date.now() + lastTook * 1.3 + RESERVE_MINUTES * 60_000 < state.deadline) {
    const began = Date.now()
    const generation = state.generation
    const random = chance(1000 + generation)
    const champion = toBook(state.champion)
    // The candidates: the champion with every number nudged.
    const candidates = Array.from({ length: CANDIDATES }, () =>
      state.champion.map((value, k) => {
        const param = PARAMS[k]
        const by = Math.max(state.nudge * (param.max - param.min), param.step > 0 ? WHOLE_NUDGE * param.step : 0)
        return Math.min(param.max, Math.max(param.min, value + by * bell(random)))
      }),
    )
    // The opponent of each world: the champion in half, the 1.0 playbook in a quarter, an earlier champion in a quarter.
    const opponents = Array.from({ length: WORLDS }, (_, w) => {
      if (w % 4 === 0) return usual
      if (w % 4 === 1 && state.hall.length > 0) return toBook(state.hall[Math.floor(random() * state.hall.length)])
      return champion
    })
    const jobs: MatchJob[] = []
    for (const candidate of candidates) {
      const book = toBook(candidate)
      for (let w = 0; w < WORLDS; w++) jobs.push(...pairOf(`train-${generation}-${w}`, generation + w, book, opponents[w]))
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

    // Every fourth generation: the champion against the 1.0 playbook, on worlds kept for that.
    let bench: number | null = null
    if (state.generation % BENCH_EVERY === 0) {
      const tried = await versus(workers, toBook(state.champion), usual, 'bench', BENCH_WORLDS)
      bench = tried.score
      state.games += tried.games
      state.hall.push(state.champion)
    }
    state.history.push({ generation: state.generation, best: scored[0].score, mean, bench, games: state.games })
    writeFileSync(STATE_FILE, JSON.stringify(state))
    lastTook = Date.now() - began
    say(
      `${clock()}  Generation ${state.generation}: best candidate ${scored[0].score.toFixed(3)}, all ${mean.toFixed(3)}` +
        (bench === null ? '' : `; champion against 1.0: ${bench.toFixed(3)}`) +
        `. ${state.games} games so far, ${Math.round(lastTook / 1000)} s.`,
    )
  }

  await finish(workers, state, say, clock)
  await workers.close()
}

/** The final table, the tables between it and the 1.0 playbook, how each does, and the report. */
async function finish(
  workers: Pool,
  state: State,
  say: (line: string) => void,
  clock: () => string,
  shares: readonly number[] = [0.25, 0.5, 0.75, 1],
): Promise<void> {
  const usual = toVector(DEFAULT_PLAYBOOK)
  const last = state.champions.slice(-AVERAGED)
  const final = last.length > 0 ? PARAMS.map((_, k) => last.reduce((sum, one) => sum + one[k], 0) / last.length) : usual
  // Levels 2 to 5: part of the way from the 1.0 playbook to the final table, and the final table.
  const levels = shares.map((share) => toBook(usual.map((value, k) => value + share * (final[k] - value))))
  say(`${clock()}  Time to finish: ${state.generation} generations done. Trying the final tables on new worlds.`)
  const tried: { score: number; error: number; games: number }[] = []
  for (let k = 0; k < levels.length; k++) {
    // Short of time, fewer worlds.
    const left = state.deadline - Date.now()
    const worlds = TRIAL || left > 12 * 60_000 ? FINAL_WORLDS : left > 4 * 60_000 ? 60 : 20
    // The same worlds for every level, so that the levels can be told apart.
    tried.push(await versus(workers, levels[k], DEFAULT_PLAYBOOK, 'final', worlds))
    state.games += tried[k].games
    say(`${clock()}  Level ${k + 2} against the 1.0 playbook: ${tried[k].score.toFixed(3)} (give or take ${tried[k].error.toFixed(3)}) over ${tried[k].games} games.`)
  }
  writeFileSync(
    new URL('result.json', DIR),
    JSON.stringify({ generations: state.generation, games: state.games, shares: [0, ...shares], levels: [DEFAULT_PLAYBOOK, ...levels], scores: [null, ...tried] }, null, 2),
  )

  const out: string[] = []
  const hours = ((Date.now() - state.started) / 3600_000).toFixed(1)
  out.push('TRAINING REPORT')
  out.push('')
  out.push(`The run took ${hours} hours: ${state.generation} generations and ${state.games} games.` + (state.failed > 0 ? ` ${state.failed} games broke down and were left out.` : ''))
  out.push('A score of 0.500 against the 1.0 playbook means no better than it. 1.000 would mean winning every game.')
  out.push('')
  out.push('THE FIVE LEVELS, each against the 1.0 playbook on worlds never used in training')
  out.push('  Level 1    the 1.0 playbook itself                      0.500')
  levels.forEach((_, k) => {
    const what = shares[k] === 1 ? 'the final table' : `${Math.round(shares[k] * 100)}% of the way to the final table`
    out.push(`  Level ${k + 2}    ${what.padEnd(40)}     ${tried[k].score.toFixed(3)}  (give or take ${tried[k].error.toFixed(3)}, ${tried[k].games} games)`)
  })
  out.push('')
  out.push('THE CHAMPION AGAINST THE 1.0 PLAYBOOK AS THE RUN WENT (80 games each time)')
  for (const one of state.history) if (one.bench !== null) out.push(`  Generation ${String(one.generation).padStart(3)}    ${one.bench.toFixed(3)}`)
  out.push('')
  out.push('THE NUMBERS                               1.0     level 2  level 3  level 4  level 5')
  PARAMS.forEach((param) => {
    const cells = [DEFAULT_PLAYBOOK, ...levels].map((book) => String(Math.round(param.get(book) * 100) / 100).padStart(8))
    out.push(`  ${param.name.padEnd(36)}${cells.join(' ')}`)
  })
  out.push('')
  out.push('(Science is in tens of points: 4 means 40% of Trade to science.)')
  writeFileSync(new URL('report.txt', DIR), `${out.join('\n')}\n`)
  writeFileSync(STATE_FILE, JSON.stringify(state))
  say(`${clock()}  Done. The report is in experiments/training/report.txt and the five tables in experiments/training/result.json.`)
}
