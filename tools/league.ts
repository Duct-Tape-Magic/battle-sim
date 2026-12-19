/**
 * A league for the three bots (src/engine/bots): several tables that play
 * each other, scored by nothing but how their games come out.
 *
 *   node tools/league.ts plans <workers> <worlds> <folder> <table> <table> ...
 *   node tools/league.ts train <minutes> <workers> <folder> <table> <table> <table> [yardstick table]
 *
 * **plans** is a round robin: every table meets every other on the same
 * small worlds of four nations, two seats each, every world twice with the
 * seats changed over, to turn 600. A table's place is its mean score over
 * all the others. The folder gets `ranking.json` and the best three as
 * `top-1.json`, `top-2.json` and `top-3.json`.
 *
 * **train** keeps three lines, one from each table it is given, and each
 * line has a champion. Every generation, eight candidates are made from
 * each champion by changing one to three of its numbers a little, and each
 * candidate meets all three champions (its own line's too) on ten worlds.
 * What counts is how much better it does against the three than its own
 * champion does on the same worlds. The best of each line plays them again
 * on 34 fresh worlds, and takes its champion's place if it is 0.040 better
 * there. The three lines change together at the end of a generation, so a
 * line is always measured against the others as they stand: the three
 * train against each other, and each stays its own line.
 *
 * When the time is up each champion plays the table its line started from
 * and the yardstick, and the three play each other, on 50 worlds each.
 * Everything is written to the folder: `progress.txt` as it goes, a table
 * for each line (`line-1.json` and so on, after every change), and
 * `report.json` at the end.
 *
 * The numbers of games are the full ones; a shorter, noisier round sets
 * LEAGUE_CANDIDATES, LEAGUE_WORLDS, LEAGUE_CONFIRM, LEAGUE_FINAL and
 * LEAGUE_RESERVE (minutes) in its environment. A tuning of the game
 * (src/data/tuning.ts) named in BATTLE_SIM_TUNING is in force in every game.
 */

import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { isMainThread } from 'node:worker_threads'
import type { Playbook } from '../src/engine/ai/playbook.ts'
import { wholeTable } from '../src/engine/bots/table.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { sideScore } from './match.ts'
import type { MatchJob, MatchResult } from './match.ts'
import { bell, chance, get, PARAMS, withNumber } from './numbers.ts'
import { pool, serve } from './pool.ts'

declare const process: { readonly argv: readonly string[]; readonly env: Record<string, string | undefined>; exit(code: number): never }

const TRIAL = process.env.LEAGUE_TRIAL === '1'
const MAX_TURNS = TRIAL ? 60 : 600
const SEATS = 4
const LINES = 3
const CANDIDATES = TRIAL ? 2 : Number(process.env.LEAGUE_CANDIDATES ?? 8)
const WORLDS = TRIAL ? 1 : Number(process.env.LEAGUE_WORLDS ?? 10)
const CHANGES = 3
/** How far a number is changed, as a share of its range (a number that goes in steps by a step at least). */
const NUDGE = Number(process.env.LEAGUE_NUDGE ?? 0.15)
const CONFIRM_WORLDS = TRIAL ? 1 : Number(process.env.LEAGUE_CONFIRM ?? 34)
/** A candidate takes its champion's place when it does this much better against the three, confirmed. */
const ACCEPT = Number(process.env.LEAGUE_ACCEPT ?? 0.04)
const FINAL_WORLDS = TRIAL ? 1 : Number(process.env.LEAGUE_FINAL ?? 50)
/** Kept back at the end for the last games, in minutes. */
const RESERVE_MINUTES = TRIAL ? 0.2 : Number(process.env.LEAGUE_RESERVE ?? 12)

type Table = BotTable | Playbook

/** The two games of one world between two tables: the first has the seats 0 and 2, then the seats change over. */
function pairOf(seed: string, shift: number, mine: Table, theirs: Table, size: MatchJob['size'] = 'small'): MatchJob[] {
  const seats = (first: Table, second: Table): Table[] => Array.from({ length: SEATS }, (_, seat) => (seat % 2 === 0 ? first : second))
  return [
    { seed, size, shift, books: seats(mine, theirs), maxTurns: MAX_TURNS },
    { seed, size, shift, books: seats(theirs, mine), maxTurns: MAX_TURNS },
  ]
}

interface Tally {
  score: number
  games: number
  /** Games that ended with a winner before turn 600, and the turns of all of them. */
  won: number
  turns: number
}

const NOTHING: Tally = { score: 0, games: 0, won: 0, turns: 0 }

/** What the first table of each pair scored over a run of pairs. */
function tallyOf(results: readonly (MatchResult | null)[]): Tally {
  const tally: Tally = { ...NOTHING }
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
/** The same games as the other table saw them. */
const turned = (tally: Tally): Tally => ({ ...tally, score: tally.games - tally.score })
const nameOf = (file: string): string => file.replace(/^.*\//, '').replace(/\.json$/, '')
const read = (file: string): BotTable => wholeTable(JSON.parse(readFileSync(file, 'utf8')) as BotTable)

function folderOf(folder: string): { dir: URL; say(line: string): void } {
  const dir = new URL(`../${TRIAL ? 'experiments/league-trial' : folder}/`, import.meta.url)
  mkdirSync(dir, { recursive: true })
  return {
    dir,
    say(line) {
      console.log(line)
      appendFileSync(new URL('progress.txt', dir), `${line}\n`)
    },
  }
}

/** Every table against every other on the same worlds: `scores[i][j]` is what table i scored against table j. */
async function roundRobin(
  workers: ReturnType<typeof pool<MatchJob, MatchResult>>,
  tables: readonly Table[],
  worlds: number,
  label: string,
): Promise<{ tallies: Tally[][]; games: number }> {
  const jobs: MatchJob[] = []
  const pairs: [number, number][] = []
  for (let i = 0; i < tables.length; i++) {
    for (let j = i + 1; j < tables.length; j++) {
      pairs.push([i, j])
      for (let world = 0; world < worlds; world++) jobs.push(...pairOf(`${label}-${world}`, world, tables[i], tables[j]))
    }
  }
  const results = await workers.run(jobs)
  const tallies = tables.map(() => tables.map(() => ({ ...NOTHING })))
  let games = 0
  const per = worlds * 2
  pairs.forEach(([i, j], at) => {
    const tally = tallyOf(results.slice(at * per, (at + 1) * per))
    tallies[i][j] = tally
    tallies[j][i] = turned(tally)
    games += tally.games
  })
  return { tallies, games }
}

/** A table's mean score over all the others. */
function standing(tallies: readonly Tally[][], at: number): number {
  let score = 0
  let games = 0
  tallies[at].forEach((tally, other) => {
    if (other === at) return
    score += tally.score
    games += tally.games
  })
  return games > 0 ? score / games : 0.5
}

async function plans(): Promise<void> {
  const size = Math.max(1, Math.floor(Number(process.argv[3] ?? 12)) || 12)
  const worlds = TRIAL ? 1 : Math.max(1, Math.floor(Number(process.argv[4] ?? 20)) || 20)
  const folder = process.argv[5] ?? ''
  const files = process.argv.slice(6)
  if (!folder || files.length < 2) {
    console.error('Use: node tools/league.ts plans <workers> <worlds> <folder> <table> <table> ...')
    process.exit(1)
  }
  const tables = files.map(read)
  const names = files.map(nameOf)
  const { dir, say } = folderOf(folder)
  const began = Date.now()
  say(`Started ${new Date(began).toISOString()}: ${tables.length} tables, every pair on ${worlds} worlds, on ${size} workers.`)
  const workers = pool(size, new URL(import.meta.url))
  const { tallies, games } = await roundRobin(workers, tables, worlds, 'plans')
  await workers.close()
  const order = tables.map((_, at) => at).sort((a, b) => standing(tallies, b) - standing(tallies, a))
  const wide = Math.max(...names.map((name) => name.length))
  say(`${games} games in ${Math.round((Date.now() - began) / 60000)} minutes. Each row: the table's mean score over all the others, then against each in the order of the rows.`)
  for (const at of order) {
    const row = order.map((other) => (other === at ? '  -  ' : mean(tallies[at][other]).toFixed(3))).join(' ')
    say(`${names[at].padEnd(wide)}  ${standing(tallies, at).toFixed(3)}   ${row}`)
  }
  const won = tallies.reduce((sum, row, i) => sum + row.reduce((part, tally, j) => part + (j > i ? tally.won : 0), 0), 0)
  const turns = tallies.reduce((sum, row, i) => sum + row.reduce((part, tally, j) => part + (j > i ? tally.turns : 0), 0), 0)
  say(`${won} of ${games} games had a winner before turn ${MAX_TURNS}; ${Math.round(turns / Math.max(1, games))} turns a game.`)
  order.slice(0, 3).forEach((at, place) => writeFileSync(new URL(`top-${place + 1}.json`, dir), `${JSON.stringify(tables[at], null, 2)}\n`))
  writeFileSync(
    new URL('ranking.json', dir),
    `${JSON.stringify(
      {
        worlds,
        games,
        ranking: order.map((at) => ({
          name: names[at],
          file: files[at],
          score: standing(tallies, at),
          against: Object.fromEntries(order.filter((other) => other !== at).map((other) => [names[other], mean(tallies[at][other])])),
        })),
      },
      null,
      2,
    )}\n`,
  )
}

async function train(): Promise<void> {
  const minutes = Number(process.argv[3] ?? 0)
  const size = Math.max(1, Math.floor(Number(process.argv[4] ?? 12)) || 12)
  const folder = process.argv[5] ?? ''
  const files = process.argv.slice(6, 6 + LINES)
  const yardFile = process.argv[6 + LINES] ?? ''
  if (!(minutes > 0) || !folder || files.length < LINES) {
    console.error('Use: node tools/league.ts train <minutes> <workers> <folder> <table> <table> <table> [yardstick table]')
    process.exit(1)
  }
  const starts = files.map(read)
  const names = files.map(nameOf)
  const yard = yardFile ? (JSON.parse(readFileSync(yardFile, 'utf8')) as Table) : null
  const { dir, say } = folderOf(folder)
  const began = Date.now()
  const deadline = began + minutes * 60000
  const workers = pool(size, new URL(import.meta.url))
  const champions = [...starts]
  let games = 0
  const steps: { generation: number; line: string; changes: string; first: number; confirmed: number }[] = []
  say(`Started ${new Date(began).toISOString()} for ${minutes} minutes on ${size} workers: ${names.join(', ')}.`)
  const save = (): void => champions.forEach((table, line) => writeFileSync(new URL(`line-${line + 1}.json`, dir), `${JSON.stringify(table, null, 2)}\n`))
  save()

  /** What each of some tables scores against the three champions, on the same worlds: one tally for each champion. */
  const against = async (tables: readonly Table[], worlds: number, label: string): Promise<Tally[][]> => {
    const jobs: MatchJob[] = []
    for (const table of tables) for (const champion of champions) for (let world = 0; world < worlds; world++) jobs.push(...pairOf(`${label}-${world}`, world, table, champion))
    const results = await workers.run(jobs)
    const per = worlds * 2
    return tables.map((_, at) =>
      champions.map((__, line) => {
        const tally = tallyOf(results.slice((at * LINES + line) * per, (at * LINES + line + 1) * per))
        games += tally.games
        return tally
      }),
    )
  }
  /** A table's mean score over the three champions. */
  const overall = (tallies: readonly Tally[]): number => tallies.reduce((sum, tally) => sum + mean(tally), 0) / tallies.length
  /** What each champion scores against the three on some worlds: against itself a half, by the change of seats. */
  const baselines = async (worlds: number, label: string): Promise<number[]> => {
    const robin = await roundRobin(workers, champions, worlds, label)
    games += robin.games
    return champions.map((_, line) => champions.reduce((sum, __, other) => sum + (other === line ? 0.5 : mean(robin.tallies[line][other])), 0) / LINES)
  }

  for (let generation = 1; Date.now() < deadline - RESERVE_MINUTES * 60000; generation++) {
    const random = chance(generation * 7919 + 31)
    const candidates: { line: number; table: BotTable; changes: string }[] = []
    for (let line = 0; line < LINES; line++) {
      let made = 0
      while (made < CANDIDATES) {
        let table = champions[line]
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
        if (notes.length === 0) continue
        candidates.push({ line, table, changes: notes.join(', ') })
        made++
      }
    }
    const base = await baselines(WORLDS, `league-${generation}`)
    const tried = (
      await against(
        candidates.map((one) => one.table),
        WORLDS,
        `league-${generation}`,
      )
    ).map((tallies, at) => ({ ...candidates[at], gain: overall(tallies) - base[candidates[at].line] }))
    // The best of each line, if it did better than its champion, plays again on fresh worlds.
    const best = champions.map((_, line) => tried.filter((one) => one.line === line).sort((a, b) => b.gain - a.gain)[0])
    const again = best.filter((one) => one.gain > 0)
    const accepted: typeof steps = []
    if (again.length > 0) {
      const firm = await baselines(CONFIRM_WORLDS, `confirm-${generation}`)
      const confirmed = await against(
        again.map((one) => one.table),
        CONFIRM_WORLDS,
        `confirm-${generation}`,
      )
      const next = [...champions]
      again.forEach((one, at) => {
        const gain = overall(confirmed[at]) - firm[one.line]
        if (gain < ACCEPT) return
        next[one.line] = one.table
        accepted.push({ generation, line: names[one.line], changes: one.changes, first: one.gain, confirmed: gain })
      })
      next.forEach((table, line) => (champions[line] = table))
    }
    let line = `Generation ${generation}: best of each line ${best.map((one) => (one.gain >= 0 ? '+' : '') + one.gain.toFixed(3)).join(', ')}; the three against each other ${base.map((score) => score.toFixed(3)).join(', ')}; ${games} games, ${Math.round((Date.now() - began) / 60000)} min.`
    for (const step of accepted) line += ` New champion of ${step.line} (+${step.confirmed.toFixed(3)} over ${CONFIRM_WORLDS * 2 * LINES} games): ${step.changes}.`
    if (accepted.length > 0) {
      steps.push(...accepted)
      save()
    }
    say(line)
  }

  save()
  const ends: Table[] = [...champions]
  const robin = await roundRobin(workers, ends, FINAL_WORLDS, 'final-league')
  games += robin.games
  const final: { line: string; overStart: number; overYardstick: number | null; inLeague: number }[] = []
  for (let line = 0; line < LINES; line++) {
    const jobs: MatchJob[] = []
    for (let world = 0; world < FINAL_WORLDS; world++) jobs.push(...pairOf(`final-start-${world}`, world, champions[line], starts[line]))
    if (yard) for (let world = 0; world < FINAL_WORLDS; world++) jobs.push(...pairOf(`final-yard-${world}`, world, champions[line], yard))
    const results = await workers.run(jobs)
    const overStart = tallyOf(results.slice(0, FINAL_WORLDS * 2))
    const overYard = yard ? tallyOf(results.slice(FINAL_WORLDS * 2)) : null
    games += overStart.games + (overYard?.games ?? 0)
    final.push({ line: names[line], overStart: mean(overStart), overYardstick: overYard ? mean(overYard) : null, inLeague: standing(robin.tallies, line) })
    say(
      `Final, ${names[line]}: against the table it started from ${mean(overStart).toFixed(3)} over ${overStart.games} games` +
        (overYard ? `; against the yardstick ${mean(overYard).toFixed(3)} (${overYard.won} of ${overYard.games} with a winner)` : '') +
        `; against the other two ${standing(robin.tallies, line).toFixed(3)}.`,
    )
  }
  say(`${steps.length} changes of champion in ${games} games and ${Math.round((Date.now() - began) / 60000)} minutes.`)
  writeFileSync(new URL('report.json', dir), `${JSON.stringify({ lines: files, yardstick: yardFile, minutes, games, steps, final }, null, 2)}\n`)
  await workers.close()
}

/**
 * **drift** trains the three lines by moving every number of a champion a
 * little every generation, toward what wins (PLAN.md, decision 171). Each
 * generation, each line's champion is pushed every number at once, each
 * up or down by chance, by a tenth of its range (a step at least): one
 * table pushed so, and its mirror pushed the other way. A number whose
 * step is more than that (a switch, a count of guards) is pushed a whole
 * step in some generations and sits out the rest, so that over time it is
 * pushed as far as the others: pushed every time, the switches decided
 * most games and drowned what the small pushes did. The two play in
 * the same games, seats 0 and 2, against the other two lines' champions in
 * seats 1 and 3, on so many worlds, each world twice with the two changed
 * over. Every number then moves toward the side that did better, by how
 * much better it did. So every game says something about every number,
 * where a candidate that changes one to three numbers says little about
 * the rest. The champions are kept as numbers between their bounds and
 * played rounded onto their steps.
 *
 *   node tools/league.ts drift <minutes> <workers> <folder> <table> <table> <table> [yardstick table]
 *
 * DRIFT_WORLDS (16), DRIFT_PUSH (0.1 of a range) and DRIFT_RATE (0.03)
 * in the environment change the worlds a generation, the push and how far
 * a number moves for a whole game's lead. DRIFT_GUESTS names tables, with
 * commas between, that stand still and sit in every third world in place
 * of one of the other two lines. DRIFT_CHECK sets every line against the
 * table it last kept every so many generations (on DRIFT_CHECK_WORLDS
 * worlds, 50) and keeps the new one only at DRIFT_CHECK_NEED (0.51) or
 * better; the kept tables are then the champions. The folder gets `progress.txt`,
 * `line-1.json` and so on after every generation, a copy of each line every
 * 30 minutes (`line-1-at-030.json`), and at the end each line against the
 * table it started from and the three against each other.
 */
async function drift(): Promise<void> {
  const minutes = Number(process.argv[3] ?? 0)
  const size = Math.max(1, Math.floor(Number(process.argv[4] ?? 12)) || 12)
  const folder = process.argv[5] ?? ''
  const files = process.argv.slice(6, 6 + LINES)
  const yardFile = process.argv[6 + LINES] ?? ''
  if (!(minutes > 0) || !folder || files.length < LINES) {
    console.error('Use: node tools/league.ts drift <minutes> <workers> <folder> <table> <table> <table> [yardstick table]')
    process.exit(1)
  }
  const worlds = TRIAL ? 1 : Number(process.env.DRIFT_WORLDS ?? 16)
  const push = Number(process.env.DRIFT_PUSH ?? 0.1)
  const rate = Number(process.env.DRIFT_RATE ?? 0.03)
  const starts = files.map(read)
  const names = files.map(nameOf)
  const yard = yardFile ? (JSON.parse(readFileSync(yardFile, 'utf8')) as Table) : null
  /** Guests (DRIFT_GUESTS, files with commas between): players that stand still and sit in every third world in place of one of the other two lines, so a line goes on meeting play the lines have left behind. */
  const guestFiles = (process.env.DRIFT_GUESTS ?? '').split(',').filter((file) => file.length > 0)
  const guests = guestFiles.map(read)
  const { dir, say } = folderOf(folder)
  const began = Date.now()
  const deadline = began + minutes * 60000
  const workers = pool(size, new URL(import.meta.url))
  const span = (param: (typeof PARAMS)[number]): number => param.max - param.min
  /** Each line's numbers, each from 0 at its least to 1 at its most. */
  const places = starts.map((table) => PARAMS.map((param) => (get(table, param) - param.min) / span(param)))
  /** How far each number is pushed, as a share of its range: a step at least. */
  const pushes = PARAMS.map((param) => Math.max(push, param.step > 0 ? param.step / span(param) : 0))
  const tableAt = (base: BotTable, place: readonly number[]): BotTable =>
    PARAMS.reduce((table, param, at) => withNumber(table, param, param.min + Math.min(1, Math.max(0, place[at])) * span(param)), base)
  const champions = places.map((place, line) => tableAt(starts[line], place))
  const save = (suffix = ''): void => champions.forEach((table, line) => writeFileSync(new URL(`line-${line + 1}${suffix}.json`, dir), `${JSON.stringify(table, null, 2)}\n`))
  say(`Started ${new Date(began).toISOString()} for ${minutes} minutes on ${size} workers, drifting: ${names.join(', ')}; ${worlds} worlds a line a generation, push ${push}, rate ${rate}${guests.length > 0 ? `; guests in every third world: ${guestFiles.map(nameOf).join(', ')}` : ''}.`)
  save()
  let games = 0
  let nextCopy = 30
  /**
   * With DRIFT_CHECK, a line is set against the table it last kept every so many generations, on
   * DRIFT_CHECK_WORLDS worlds (50): at DRIFT_CHECK_NEED (0.51) or better the new table is kept, and
   * otherwise the line goes back to the kept one. The kept tables are the champions: what the other
   * lines meet and what is saved. Without it a line that has stopped gaining wanders off by chance.
   */
  const checkEvery = Math.max(0, Math.floor(Number(process.env.DRIFT_CHECK ?? 0)) || 0)
  const checkWorlds = TRIAL ? 1 : Number(process.env.DRIFT_CHECK_WORLDS ?? 50)
  const checkNeed = Number(process.env.DRIFT_CHECK_NEED ?? 0.51)
  const keptPlaces = places.map((place) => place.slice())
  const check = async (generation: number): Promise<void> => {
    const jobs: MatchJob[] = []
    for (let line = 0; line < LINES; line++) {
      for (let world = 0; world < checkWorlds; world++) jobs.push(...pairOf(`check-${generation}-${world}`, world, tableAt(starts[line], places[line]), tableAt(starts[line], keptPlaces[line])))
    }
    const results = await workers.run(jobs)
    for (let line = 0; line < LINES; line++) {
      const tally = tallyOf(results.slice(line * checkWorlds * 2, (line + 1) * checkWorlds * 2))
      games += tally.games
      const score = mean(tally)
      if (score >= checkNeed) keptPlaces[line] = places[line].slice()
      else places[line] = keptPlaces[line].slice()
      say(`Check at generation ${generation}, line ${line + 1}: ${score.toFixed(3)} against the table it last kept, over ${tally.games} games: ${score >= checkNeed ? 'kept' : 'gone back'}.`)
    }
  }
  /** Over the last generations: each line's lead of the pushed table over its mirror, and its share against the other two. */
  const recent: { lead: number[]; share: number[] }[] = []
  for (let generation = 1; Date.now() < deadline - RESERVE_MINUTES * 60000; generation++) {
    const random = chance(generation * 7919 + 17)
    // A number whose step is more than the push is pushed a whole step, in so many generations only that over time it is pushed as far as the rest (0 here is a generation it sits out).
    const ways = champions.map(() => PARAMS.map((_, at) => (random() < push / pushes[at] ? (random() < 0.5 ? -1 : 1) : 0)))
    const jobs: MatchJob[] = []
    for (let line = 0; line < LINES; line++) {
      const plus = tableAt(starts[line], places[line].map((value, at) => value + ways[line][at] * pushes[at]))
      const minus = tableAt(starts[line], places[line].map((value, at) => value - ways[line][at] * pushes[at]))
      const others = champions.filter((_, other) => other !== line)
      for (let world = 0; world < worlds; world++) {
        const seed = `drift-${generation}-${line}-${world}`
        const turn = Math.floor(world / 3) + generation
        const guest = guests.length > 0 && world % 3 === 2 ? guests[turn % guests.length] : null
        const one = guest ? others[turn % 2] : others[0]
        const two = guest ?? others[1]
        jobs.push({ seed, size: 'small', shift: world, books: [plus, one, minus, two], maxTurns: MAX_TURNS })
        jobs.push({ seed, size: 'small', shift: world, books: [minus, one, plus, two], maxTurns: MAX_TURNS })
      }
    }
    const results = await workers.run(jobs)
    const lead = [0, 0, 0]
    const share = [0, 0, 0]
    for (let line = 0; line < LINES; line++) {
      let sum = 0
      let played = 0
      let mine = 0
      for (let at = 0; at < worlds * 2; at++) {
        const result = results[line * worlds * 2 + at]
        if (!result || !result.played) continue
        const plusSeat = at % 2 === 0 ? 0 : 2
        sum += sideScore(result, [plusSeat]) - sideScore(result, [2 - plusSeat])
        mine += sideScore(result, [0, 2])
        played++
      }
      games += played
      if (played === 0) continue
      lead[line] = sum / played
      share[line] = mine / played
      places[line] = places[line].map((value, at) => Math.min(1, Math.max(0, value + rate * lead[line] * ways[line][at])))
    }
    if (checkEvery > 0 && generation % checkEvery === 0) await check(generation)
    ;(checkEvery > 0 ? keptPlaces : places).forEach((place, line) => (champions[line] = tableAt(starts[line], place)))
    save()
    recent.push({ lead, share })
    const elapsed = (Date.now() - began) / 60000
    if (elapsed >= nextCopy) {
      save(`-at-${String(nextCopy).padStart(3, '0')}`)
      nextCopy += 30
    }
    if (generation % 10 === 0) {
      const last = recent.splice(0)
      const meanOf = (pick: (one: (typeof last)[number]) => number[], line: number): number => last.reduce((sum, one) => sum + pick(one)[line], 0) / last.length
      const moved = champions.map((table, line) =>
        PARAMS.map((param, at) => ({ param, by: Math.abs(places[line][at] - (get(starts[line], param) - param.min) / span(param)), now: get(table, param), was: get(starts[line], param) }))
          .filter((one) => one.now !== one.was)
          .sort((a, b) => b.by - a.by)
          .slice(0, 4)
          .map((one) => `${one.param.name} ${one.was}>${one.now}`)
          .join(' '),
      )
      say(
        `Generation ${generation}, ${games} games, ${Math.round(elapsed)} min: two seats of each line against the other two ${champions.map((_, line) => meanOf((one) => one.share, line).toFixed(3)).join(', ')}; mean lead of the pushed tables ${champions.map((_, line) => (last.reduce((sum, one) => sum + Math.abs(one.lead[line]), 0) / last.length).toFixed(3)).join(', ')}. Moved most: ${moved.map((text, line) => `${line + 1}: ${text}`).join('; ')}.`,
      )
    }
  }
  save()
  const robin = await roundRobin(workers, champions, FINAL_WORLDS / 2, 'final-drift')
  games += robin.games
  const final: { line: string; overStart: number; overYardstick: number | null; inLeague: number }[] = []
  for (let line = 0; line < LINES; line++) {
    const jobs: MatchJob[] = []
    for (let world = 0; world < FINAL_WORLDS; world++) jobs.push(...pairOf(`final-start-${world}`, world, champions[line], starts[line]))
    if (yard) for (let world = 0; world < FINAL_WORLDS; world++) jobs.push(...pairOf(`final-yard-${world}`, world, champions[line], yard))
    const results = await workers.run(jobs)
    const overStart = tallyOf(results.slice(0, FINAL_WORLDS * 2))
    const overYard = yard ? tallyOf(results.slice(FINAL_WORLDS * 2)) : null
    games += overStart.games + (overYard?.games ?? 0)
    final.push({ line: names[line], overStart: mean(overStart), overYardstick: overYard ? mean(overYard) : null, inLeague: standing(robin.tallies, line) })
    say(
      `Final, ${names[line]}: against the table it started from ${mean(overStart).toFixed(3)} over ${overStart.games} games` +
        (overYard ? `; against the yardstick ${mean(overYard).toFixed(3)} (${overYard.won} of ${overYard.games} with a winner)` : '') +
        `; against the other two ${standing(robin.tallies, line).toFixed(3)}.`,
    )
  }
  say(`${games} games in ${Math.round((Date.now() - began) / 60000)} minutes.`)
  writeFileSync(new URL('report.json', dir), `${JSON.stringify({ lines: files, yardstick: yardFile, minutes, games, worlds, push, rate, final }, null, 2)}\n`)
  await workers.close()
}

/**
 * Sets tables against each other, two at a time, for the record: it trains
 * nothing.
 *
 *   node tools/league.ts versus <workers> <worlds> <table> <table> [<table> <table> ...]
 *
 * Each pair plays so many small worlds of four nations, two seats each,
 * every world twice with the seats changed over. It says what the first of
 * each pair scored, and how far that may be off by chance (one standard
 * error, worlds taken as the unit). VERSUS_SIZE=standard plays standard
 * worlds, which take about four times as long.
 */
async function versus(): Promise<void> {
  const size = Math.max(1, Math.floor(Number(process.argv[3] ?? 12)) || 12)
  const worlds = Math.max(1, Math.floor(Number(process.argv[4] ?? 50)) || 50)
  const files = process.argv.slice(5)
  if (files.length < 2 || files.length % 2 !== 0) {
    console.error('Use: node tools/league.ts versus <workers> <worlds> <table> <table> [<table> <table> ...]')
    process.exit(1)
  }
  const tables = files.map((file) => JSON.parse(readFileSync(file, 'utf8')) as Table).map((table) => ('kind' in table && table.kind === 'bots' ? wholeTable(table as BotTable) : table))
  const label = process.env.VERSUS_SEED ?? 'versus'
  const worldSize: MatchJob['size'] = process.env.VERSUS_SIZE === 'standard' ? 'standard' : 'small'
  const workers = pool(size, new URL(import.meta.url))
  const jobs: MatchJob[] = []
  for (let pair = 0; pair * 2 < tables.length; pair++) {
    for (let world = 0; world < worlds; world++) jobs.push(...pairOf(`${label}-${world}`, world, tables[pair * 2], tables[pair * 2 + 1], worldSize))
  }
  const began = Date.now()
  const results = await workers.run(jobs)
  for (let pair = 0; pair * 2 < tables.length; pair++) {
    const mine = results.slice(pair * worlds * 2, (pair + 1) * worlds * 2)
    const tally = tallyOf(mine)
    // By world: what the first table scored of the two games there, from 0 to 1.
    const each: number[] = []
    for (let at = 0; at + 1 < mine.length; at += 2) {
      const first = mine[at]
      const second = mine[at + 1]
      if (first && second && first.played && second.played) each.push((sideScore(first, [0, 2]) + sideScore(second, [1, 3])) / 2)
    }
    const middle = each.reduce((sum, one) => sum + one, 0) / Math.max(1, each.length)
    const spread = Math.sqrt(each.reduce((sum, one) => sum + (one - middle) ** 2, 0) / Math.max(1, each.length - 1) / Math.max(1, each.length))
    console.log(
      `${nameOf(files[pair * 2])} against ${nameOf(files[pair * 2 + 1])}: ${mean(tally).toFixed(3)} (give or take ${spread.toFixed(3)}) over ${tally.games} games; ${tally.won} ended with a winner before turn ${MAX_TURNS}, ${Math.round(tally.turns / Math.max(1, tally.games))} turns a game.`,
    )
  }
  console.log(`${jobs.length} games in ${((Date.now() - began) / 1000).toFixed(0)} s.`)
  await workers.close()
}

if (!isMainThread) serve()
else if (process.argv[2] === 'versus') await versus()
else if (process.argv[2] === 'plans') await plans()
else if (process.argv[2] === 'train') await train()
else if (process.argv[2] === 'drift') await drift()
else {
  console.error('Use: node tools/league.ts plans ... or node tools/league.ts train ... (see the top of the file)')
  process.exit(1)
}
