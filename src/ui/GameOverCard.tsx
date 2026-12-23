import { END_TURN, SUPERPOWER_SHARE } from '../data/economy.ts'
/**
 * How a game ended: one nation's cities held 85 in 100 of the world's citizens, turn 600 ended
 * and the scores were counted, the last city of a nation fell, or its last
 * unit was destroyed.
 */
export type Ending = 'superpower' | 'score' | 'city' | 'army'

/** One nation's score at the end of the game. */
export interface ScoreLine {
  readonly name: string
  readonly score: number
  /** The nation of the person at the screen. */
  readonly you: boolean
}

interface Props {
  /** Did the person at the screen win? */
  won: boolean
  how: Ending
  /** The nation that won, by name, or '' while the rivals that are left fight on. */
  winner: string
  /** Turns played, counting the one the game ended in. */
  turns: number
  /** Every nation still in the game and its score, the highest first: shown when the scores decided it. */
  scores: readonly ScoreLine[]
  /** Go on with the game that was won. */
  onPlayOn: () => void
  onPlayAgain: () => void
  /** Open the game creation menu on a new random world. */
  onNewGame: () => void
}

/** The end of a game: who won, and what to do next. */
export function GameOverCard({ won, how, winner, turns, scores, onPlayOn, onPlayAgain, onNewGame }: Props) {
  const count = turns === 1 ? '1 turn' : `${turns} turns`
  const share = Math.round(SUPERPOWER_SHARE * 100)
  const lines: Record<Ending, readonly [string, string]> = {
    superpower: [
      `Your cities hold ${share} in every 100 citizens in the world: you are the Dominant Superpower.`,
      `${winner === '' ? 'A rival' : winner} holds ${share} in every 100 citizens in the world: it is the Dominant Superpower.`,
    ],
    score: [
      `Turn ${END_TURN} has ended, and your nation has the highest score.`,
      `Turn ${END_TURN} has ended, and ${winner === '' ? 'a rival' : winner} has the highest score.`,
    ],
    city: ['You took the last city of your last rival.', 'Your last city has fallen.'],
    army: ['Your last rival is no more.', 'Your nation is no more: its last unit is lost, and it holds no city.'],
  }
  return (
    <section className={won ? 'panel game-over is-won' : 'panel game-over is-lost'} aria-label="The game is over">
      <h2 className="game-over-title">{won ? 'Victory' : 'Defeat'}</h2>
      <p className="game-over-line">
        {lines[how][won ? 0 : 1]} {how === 'score' ? '' : `The game lasted ${count}.`}
      </p>
      {how === 'score' && (
        <ol className="game-over-scores">
          {scores.map((line, place) => (
            <li key={place} className={line.you ? 'is-you' : undefined}>
              <span>{line.you ? `${line.name} (you)` : line.name}</span>
              <span>{line.score}</span>
            </li>
          ))}
        </ol>
      )}
      <div className="game-over-actions">
        {won && (
          <button type="button" className="button is-on" onClick={onPlayOn}>
            Play on
          </button>
        )}
        <button type="button" className="button" onClick={onPlayAgain}>
          Play this world again
        </button>
        <button type="button" className="button" onClick={onNewGame}>
          New game
        </button>
      </div>
    </section>
  )
}
