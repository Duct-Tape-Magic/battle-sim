/**
 * Games played on worker threads: the tool that asks for them starts the
 * workers from its own file, and each worker answers `serve()`.
 */

import { parentPort, Worker } from 'node:worker_threads'
import { playMatch } from './match.ts'
import type { MatchJob, MatchResult } from './match.ts'

declare const process: { readonly argv: readonly string[] }

/** Play a list of games on so many workers; `env`, if given, is the environment they run in (a tuning of the game: src/data/tuning.ts).
 *  A game whose worker breaks down comes back null. */
export function pool<Job extends object = MatchJob, Result = MatchResult>(
  size: number,
  script: URL,
  env?: Record<string, string | undefined>,
): { run(jobs: readonly Job[]): Promise<(Result | null)[]>; close(): Promise<void> } {
  const make = (): Worker => new Worker(script, env ? { argv: process.argv.slice(2), env } : { argv: process.argv.slice(2) })
  const workers = Array.from({ length: size }, make)
  return {
    run(jobs) {
      return new Promise((resolve) => {
        const results: (Result | null)[] = jobs.map(() => null)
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
          worker.on('message', (message: { id: number; result: Result | null }) => {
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

/** A worker's part: play each game it is sent, and send back how it came out (null if it broke down). By `playMatch`, unless the tool names its own way to play. */
export function serve<Job = MatchJob, Result = MatchResult>(play: (job: Job) => Result = playMatch as unknown as (job: Job) => Result): void {
  parentPort?.on('message', (job: Job & { id: number }) => {
    let result: Result | null = null
    try {
      result = play(job)
    } catch {
      result = null
    }
    parentPort?.postMessage({ id: job.id, result })
  })
}
