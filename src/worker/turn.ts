/**
 * The background worker: it works out the rivals' turn away from the
 * screen, so that the page never freezes while they think (PLAN.md,
 * section 3.11). It is handed the land and the game as the player's turn
 * ends, and hands back everything `endPlayerTurn` does.
 */

import { endPlayerTurn } from '../engine/ai/skirmishAi.ts'
import type { GameState, Ground } from '../engine/game/game.ts'

/** The little of a worker's own scope this file uses. */
interface WorkerScope {
  onmessage: ((event: { readonly data: { readonly ground: Ground; readonly game: GameState } }) => void) | null
  postMessage(message: unknown): void
}

const scope = self as unknown as WorkerScope

scope.onmessage = (event) => {
  scope.postMessage(endPlayerTurn(event.data.ground, event.data.game))
}
