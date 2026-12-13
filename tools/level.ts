/**
 * Says how hard a difficulty level is: one player (the probe, standing in
 * for the person) is set against the rivals the level deals, and its score
 * is counted:
 *
 *   node tools/level.ts <probe> <level> <easy> <medium> <hard> [games] [workers] [size] [nations]
 *
 * A playbook is `base` (version 1.0) or a `.json` file. The level is 1 to
 * 5. The rivals are dealt as the game deals them (LEVEL_RIVALS, and
 * dealPlayers in src/engine/ai/playbook.ts): on level 4 with three rivals,
 * one hard and two medium. The probe sits in each seat in turn, the games
 * are played out to turn 600, and a game is scored by points (`sideScore`
 * in match.ts): 1 for a win before turn 600 ends, 0.75 for a win when it
 * ends, 0.25 for a loss then, 0 for a loss before. Among four equals the
 * probe would score 0.250 over games that end early and 0.375 over games
 * that reach turn 600.
 */

import { readFileSync } from 'node:fs'
import { isMainThread, parentPort, Worker } from 'node:worker_threads'
import { dealPlayers, DEFAULT_PLAYBOOK } from '../src/engine/ai/playbook.ts'
import type { Playbook } from '../src/engine/ai/playbook.ts'
import { playMatch, sideScore } from './match.ts'
import type { MatchJob, MatchResult } from './match.ts'

declare const process: { readonly argv: readonly string[]; exit(code: number): never }

const TURNS = 600

function bookOf(name: string): Playbook {
  return name === 'base' ? DEFAULT_PLAYBOOK : (JSON.parse(readFileSync(name, 'utf8')) as Playbook)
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
  const words = process.argv.slice(2)
  const level = Math.floor(Number(words[1]))
  if (words.length < 5 || !(level >= 1 && level <= 5)) {
    console.error('Use: node tools/level.ts <probe> <level 1 to 5> <easy> <medium> <hard> [games] [workers] [size] [nations]')
    process.exit(1)
  }
  const probe = bookOf(words[0] ?? '')
  const players = [bookOf(words[2] ?? ''), bookOf(words[3] ?? ''), bookOf(words[4] ?? '')]
  const games = Math.max(1, Math.floor(Number(words[5] ?? 100)) || 100)
  const size = Math.max(1, Math.floor(Number(words[6] ?? 12)) || 12)
  const worldSize = (words[7] ?? 'small') as MatchJob['size']
  const nations = Math.max(2, Math.floor(Number(words[8] ?? 4)) || 4)
  const jobs: MatchJob[] = []
  const seats: number[] = []
  for (let world = 0; jobs.length < games; world++) {
    const seat = world % nations
    const grades = dealPlayers(level - 1, nations, seat, `level-${world}`)
    const books = grades.map((grade, nation) => (nation === seat ? probe : (players[grade] ?? probe)))
    jobs.push({ seed: `level-${world}`, size: worldSize, shift: world, books, maxTurns: TURNS })
    seats.push(seat)
  }
  const results = await new Promise<(MatchResult | null)[]>((resolve) => {
    const out: (MatchResult | null)[] = jobs.map(() => null)
    let next = 0
    let done = 0
    const workers = Array.from({ length: Math.min(size, jobs.length) }, () => new Worker(new URL(import.meta.url)))
    const end = (): void => {
      if (++done < jobs.length) return
      void Promise.all(workers.map((worker) => worker.terminate())).then(() => resolve(out))
    }
    for (const worker of workers) {
      let doing = -1
      const give = (): void => {
        doing = next < jobs.length ? next++ : -1
        if (doing >= 0) worker.postMessage({ ...jobs[doing], id: doing })
      }
      worker.on('message', (message: { id: number; result: MatchResult | null }) => {
        out[message.id] = message.result
        end()
        give()
      })
      // A worker that breaks down loses its game and takes no more.
      worker.on('error', () => {
        if (doing >= 0) end()
      })
      give()
    }
  })

  let played = 0
  let won = 0
  let ended = 0
  let score = 0
  let turns = 0
  results.forEach((result, at) => {
    if (!result || !result.played) return
    const seat = seats[at] ?? 0
    played++
    turns += result.turns
    score += sideScore(result, [seat])
    if (result.winner >= 0) ended++
    if (result.winner === seat) won++
  })
  const percent = (count: number): string => `${played > 0 ? Math.round((count / played) * 100) : 0}%`
  console.log(`${words[0]} on level ${level} with ${nations} nations: ${played} games, ${Math.round(turns / Math.max(1, played))} turns each on average.`)
  console.log(`  It won ${won} (${percent(won)}), a rival won ${ended - won} (${percent(ended - won)}), and ${played - ended} had no winner by turn ${TURNS}.`)
  console.log(`  Score of the probe: ${(score / Math.max(1, played)).toFixed(3)} (among equals ${(1 / nations).toFixed(3)}).`)
}
