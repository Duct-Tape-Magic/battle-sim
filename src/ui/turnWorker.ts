/**
 * Ending the turn without freezing the page: the rivals' turn is worked out
 * by a background worker. Where a worker cannot be had, or fails, the turn
 * is worked out on the spot instead, as it always was.
 */

import { endPlayerTurn } from '../engine/ai/skirmishAi.ts'
import type { TurnEnd } from '../engine/ai/skirmishAi.ts'
import type { GameState, Ground } from '../engine/game/game.ts'

/** The worker, once it has been started; null once it has failed. */
let worker: Worker | null | undefined

function start(): Worker | null {
  try {
    return new Worker(new URL('../worker/turn.ts', import.meta.url), { type: 'module' })
  } catch {
    return null
  }
}

/** Everything that happens between the player's turn and the next one. */
export function runTurn(ground: Ground, game: GameState): Promise<TurnEnd> {
  if (worker === undefined) worker = start()
  const helper = worker
  if (!helper) return Promise.resolve(endPlayerTurn(ground, game))
  return new Promise((resolve) => {
    const here = (): void => {
      worker = null
      helper.terminate()
      resolve(endPlayerTurn(ground, game))
    }
    helper.onmessage = (event: MessageEvent<TurnEnd>) => resolve(event.data)
    helper.onerror = here
    try {
      helper.postMessage({ ground, game })
    } catch {
      here()
    }
  })
}
