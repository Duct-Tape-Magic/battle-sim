/**
 * A tournament for the three bots (src/engine/bots): finds better numbers
 * for their table by playing games, and scores a table by nothing but how
 * its games come out.
 *
 *   node tools/bots.ts <minutes> <workers> <folder> <starting table> [yardstick table]
 *
 * Each generation, 24 candidates are made from the champion by changing
 * one to three of its numbers a little. Each plays the champion on 20
 * small worlds of four nations, two seats each, every world twice with the
 * seats changed over, to turn 600. The two that do best play it again on
 * 100 fresh worlds, and the better of them takes the champion's place if
 * it scores 0.540 or more there. Every fourth generation a champion that
 * has changed plays the yardstick (the old rivals' best table, if one is
 * named) on 50 worlds, for the record only: it decides nothing.
 *
 * When the time is up the champion plays the table it started from, and
 * the yardstick, on 150 worlds each. Everything is written to the folder:
 * `progress.txt` as it goes, `final.json` (the champion, after every
 * change), and `report.json` at the end.
 */

import { mkdirSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs'
import { isMainThread, parentPort, Worker } from 'node:worker_threads'
import type { Playbook } from '../src/engine/ai/playbook.ts'
import { wholeTable } from '../src/engine/bots/table.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { playMatch, sideScore } from './match.ts'
import type { MatchJob, MatchResult } from './match.ts'

declare const process: { readonly argv: readonly string[]; readonly env: Record<string, string | undefined>; exit(code: number): never }

type Part = 'government' | 'cities' | 'military'

interface Param {
  readonly part: Part
  readonly name: string
  readonly min: number
  readonly max: number
  /** The step its values go in, or 0 for any number. */
  readonly step: number
}

const p = (part: Part, name: string, min: number, max: number, step = 0): Param => ({ part, name, min, max, step })

/** Every number of the table, with the bounds it is kept in. */
const PARAMS: readonly Param[] = [
  p('government', 'share', 0, 100, 5),
  p('government', 'tax', 0, 70, 10),
  p('government', 'luxury', 0, 40, 10),
  p('government', 'rule', 0, 3, 1),
  p('government', 'warAt', 50, 300, 10),
  p('government', 'wars', 1, 3, 1),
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
  p('cities', 'settlersEvery', 1, 8, 1),
  p('cities', 'siteReach', 4, 14, 1),
  p('cities', 'siteWorth', 2, 14, 1),
  p('military', 'guards', 0, 3, 1),
  p('military', 'guardsNear', 0, 2, 1),
  p('military', 'alarm', 1, 6, 1),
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
  p('military', 'defend', 0, 5),
  p('military', 'hunt', 0, 5),
  p('military', 'cities', 0, 5),
  p('military', 'warChest', 0, 300, 10),
  p('military', 'raids', 0, 1, 1),
  p('military', 'aircraft', 0, 50, 5),
  p('military', 'bombers', 0, 100, 10),
  p('military', 'bombAt', 20, 80, 2),
  p('military', 'flak', 0, 2, 1),
  p('military', 'warships', 0, 2, 0.25),
  p('military', 'ferries', 0, 4, 1),
]

type Loose = Record<Part, Record<string, number>>
const get = (table: BotTable, param: Param): number => (table as unknown as Loose)[param.part][param.name]

/** The table with one number changed: brought inside its bounds and onto its step. */
function withNumber(table: BotTable, param: Param, value: number): BotTable {
  const inside = Math.min(param.max, Math.max(param.min, value))
  const fitted = param.step > 0 ? Math.round(inside / param.step) * param.step : Math.round(inside * 1000) / 1000
  return { ...table, [param.part]: { ...table[param.part], [param.name]: fitted } }
}

// ---------------------------------------------------------------------------

const TRIAL = process.env.BOTS_TRIAL === '1'
const CANDIDATES = TRIAL ? 4 : 24
const WORLDS = TRIAL ? 2 : 20
const MAX_TURNS = TRIAL ? 60 : 600
const SEATS = 4
const CHANGES = 3
/** How far a number is changed, as a share of its range (a number that goes in steps by a step at least). */
const NUDGE = Number(process.env.BOTS_NUDGE ?? 0.15)
const CONFIRMED = 2
const CONFIRM_WORLDS = TRIAL ? 2 : 100
const ACCEPT = Number(process.env.BOTS_ACCEPT ?? 0.54)
const BENCH_EVERY = TRIAL ? 1 : 4
const BENCH_WORLDS = TRIAL ? 2 : 50
const FINAL_WORLDS = TRIAL ? 2 : 150
/** Kept back at the end for the last games, in minutes. */
const RESERVE_MINUTES = TRIAL ? 0.2 : 9

type Table = BotTable | Playbook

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

/** Play a list of games on so many workers. A game whose worker breaks down comes back null. */
function pool(size: number): { run(jobs: readonly MatchJob[]): Promise<(MatchResult | null)[]>; close(): Promise<void> } {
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
          if (++done === jobs.length) resolve(results)
        }
        const employ = (slot: number): void => {
          const worker = workers[slot]
          let doing = -1
          const give = (): void => {
            doing = next < jobs.length ? next++ : -1
            if (doing >= 0) worker.postMessage({ ...jobs[doing], id: doing })
          }
          worker.removeAllListeners('message')
          worker.removeAllListeners('error')
          worker.on('message', (message: { id: number; result: MatchResult | null }) => {
            results[message.id] = message.result
            finish()
            give()
          })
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

/** The two games of one world between two tables: the first has the seats 0 and 2, then the seats change over. */
function pairOf(seed: string, shift: number, mine: Table, theirs: Table): MatchJob[] {
  const seats = (first: Table, second: Table): Table[] => Array.from({ length: SEATS }, (_, seat) => (seat % 2 === 0 ? first : second))
  return [
    { seed, size: 'small', shift, books: seats(mine, theirs), maxTurns: MAX_TURNS },
    { seed, size: 'small', shift, books: seats(theirs, mine), maxTurns: MAX_TURNS },
  ]
}

interface Tally {
  score: number
  games: number
  /** Games that ended with a winner before turn 600, and the turns of all of them. */
  won: number
  turns: number
}

/** What the first table of each pair scored over a run of pairs. */
function tallyOf(results: readonly (MatchResult | null)[]): Tally {
  const tally: Tally = { score: 0, games: 0, won: 0, turns: 0 }
  for (let at = 0; at + 1 < results.length; at += 2) {
    const first = results[at]
    const second = results[at + 1]
    if (!first || !second || !first.played || !second.played) continue
    tally.score += sideScore(first, [0, 2]) + sideScore(second, [1, 3])
    tally.games += 2
    tally.won += Number(first.winner >= 0) + Number(second.winner >= 0)
    tally.turns += first.turns + second.turns
  }
  return tally
}

const mean = (tally: Tally): number => (tally.games > 0 ? tally.score / tally.games : 0.5)

async function main(): Promise<void> {
  const minutes = Number(process.argv[2] ?? 0)
  const size = Math.max(1, Math.floor(Number(process.argv[3] ?? 12)) || 12)
  const folder = process.argv[4] ?? ''
  const startFile = process.argv[5] ?? ''
  const yardFile = process.argv[6] ?? ''
  if (!(minutes > 0) || !folder || !startFile) {
    console.error('Use: node tools/bots.ts <minutes> <workers> <folder> <starting table> [yardstick table]')
    process.exit(1)
  }
  const start = wholeTable(JSON.parse(readFileSync(startFile, 'utf8')) as BotTable)
  const yard = yardFile ? (JSON.parse(readFileSync(yardFile, 'utf8')) as Table) : null
  const dir = new URL(`../${TRIAL ? 'bots-trial' : folder}/`, import.meta.url)
  mkdirSync(dir, { recursive: true })
  const say = (line: string): void => {
    console.log(line)
    appendFileSync(new URL('progress.txt', dir), `${line}\n`)
  }
  const began = Date.now()
  const deadline = began + minutes * 60000
  const workers = pool(size)
  let champion = start
  let changed = false
  let games = 0
  const steps: { generation: number; changes: string; first: number; confirmed: number }[] = []
  const benches: { generation: number; score: number }[] = []
  say(`Started ${new Date(began).toISOString()} for ${minutes} minutes on ${size} workers, from ${startFile}.`)

  const versus = async (mine: Table, theirs: Table, worlds: number, label: string): Promise<Tally> => {
    const jobs: MatchJob[] = []
    for (let world = 0; world < worlds; world++) jobs.push(...pairOf(`${label}-${world}`, world, mine, theirs))
    const tally = tallyOf(await workers.run(jobs))
    games += tally.games
    return tally
  }

  for (let generation = 1; Date.now() < deadline - RESERVE_MINUTES * 60000; generation++) {
    const random = chance(generation * 7919 + 17)
    const candidates: { table: BotTable; changes: string }[] = []
    while (candidates.length < CANDIDATES) {
      let table = champion
      const notes: string[] = []
      const count = 1 + Math.floor(random() * CHANGES)
      for (let k = 0; k < count; k++) {
        const param = PARAMS[Math.floor(random() * PARAMS.length)]
        const before = get(table, param)
        let move = bell(random) * NUDGE * (param.max - param.min)
        if (param.step > 0 && Math.abs(move) < param.step) move = move < 0 ? -param.step : param.step
        table = withNumber(table, param, before + move)
        if (get(table, param) !== before) notes.push(`${param.part}.${param.name} ${before} to ${get(table, param)}`)
      }
      if (notes.length > 0) candidates.push({ table, changes: notes.join(', ') })
    }
    // Every candidate meets the champion on the same worlds, new ones each generation.
    const jobs: MatchJob[] = []
    for (const candidate of candidates) for (let world = 0; world < WORLDS; world++) jobs.push(...pairOf(`bots-${generation}-${world}`, world, candidate.table, champion))
    const results = await workers.run(jobs)
    const per = WORLDS * 2
    const tried = candidates.map((candidate, at) => ({ ...candidate, tally: tallyOf(results.slice(at * per, (at + 1) * per)) }))
    for (const one of tried) games += one.tally.games
    tried.sort((a, b) => mean(b.tally) - mean(a.tally))
    let accepted: { changes: string; first: number; confirmed: number; table: BotTable } | null = null
    for (const one of tried.slice(0, CONFIRMED)) {
      if (mean(one.tally) <= 0.5) continue
      const again = await versus(one.table, champion, CONFIRM_WORLDS, `confirm-${generation}`)
      if (mean(again) >= ACCEPT && (!accepted || mean(again) > accepted.confirmed)) {
        accepted = { changes: one.changes, first: mean(one.tally), confirmed: mean(again), table: one.table }
      }
    }
    const all = tried.reduce((sum, one) => sum + mean(one.tally), 0) / tried.length
    const length = tried.reduce((sum, one) => sum + one.tally.turns, 0) / Math.max(1, tried.reduce((sum, one) => sum + one.tally.games, 0))
    let line = `Generation ${generation}: best ${mean(tried[0].tally).toFixed(3)}, mean ${all.toFixed(3)}, ${Math.round(length)} turns a game, ${games} games, ${Math.round((Date.now() - began) / 60000)} min.`
    if (accepted) {
      champion = accepted.table
      changed = true
      steps.push({ generation, changes: accepted.changes, first: accepted.first, confirmed: accepted.confirmed })
      writeFileSync(new URL('final.json', dir), `${JSON.stringify(champion, null, 2)}\n`)
      line += ` New champion (${accepted.confirmed.toFixed(3)} over ${CONFIRM_WORLDS * 2} games): ${accepted.changes}.`
    }
    if (yard && changed && generation % BENCH_EVERY === 0) {
      const bench = await versus(champion, yard, BENCH_WORLDS, `bench-${generation}`)
      benches.push({ generation, score: mean(bench) })
      changed = false
      line += ` Against the yardstick: ${mean(bench).toFixed(3)}.`
    }
    say(line)
  }

  writeFileSync(new URL('final.json', dir), `${JSON.stringify(champion, null, 2)}\n`)
  const overStart = await versus(champion, start, FINAL_WORLDS, 'final-start')
  const overYard = yard ? await versus(champion, yard, FINAL_WORLDS, 'final-yard') : null
  say(`Final: against the table it started from ${mean(overStart).toFixed(3)} over ${overStart.games} games (${overStart.won} with a winner, ${Math.round(overStart.turns / Math.max(1, overStart.games))} turns a game).`)
  if (overYard) say(`Final: against the yardstick ${mean(overYard).toFixed(3)} over ${overYard.games} games (${overYard.won} with a winner, ${Math.round(overYard.turns / Math.max(1, overYard.games))} turns a game).`)
  say(`${steps.length} changes of champion in ${games} games and ${Math.round((Date.now() - began) / 60000)} minutes.`)
  writeFileSync(
    new URL('report.json', dir),
    `${JSON.stringify({ start: startFile, yardstick: yardFile, minutes, games, steps, benches, overStart: mean(overStart), overYardstick: overYard ? mean(overYard) : null }, null, 2)}\n`,
  )
  await workers.close()
}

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
