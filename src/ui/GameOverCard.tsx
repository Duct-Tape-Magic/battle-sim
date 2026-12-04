/** How a game ended: one nation held four cities in five, the last city of a nation fell, or its last unit was destroyed. */
export type Ending = 'superpower' | 'city' | 'army'

interface Props {
  /** Did the person at the screen win? */
  won: boolean
  how: Ending
  /** The nation that won, by name, or '' while the rivals that are left fight on. */
  winner: string
  /** The date the game ended on: "Spring 1803". */
  date: string
  /** Turns played, counting the one the game ended in. */
  turns: number
  onPlayAgain: () => void
  onNewWorld: () => void
}

/** The end of a game: who won, and what to do next. */
export function GameOverCard({ won, how, winner, date, turns, onPlayAgain, onNewWorld }: Props) {
  const count = turns === 1 ? '1 turn' : `${turns} turns`
  const lines: Record<Ending, readonly [string, string]> = {
    superpower: [
      'You hold four cities in five: you are the Dominant Superpower.',
      `${winner === '' ? 'A rival' : winner} holds four cities in five: it is the Dominant Superpower.`,
    ],
    city: ['You took the last city of your last rival.', 'Your last city has fallen.'],
    army: ['You destroyed the last rival army.', 'Your army was destroyed.'],
  }
  return (
    <section className={won ? 'panel game-over is-won' : 'panel game-over is-lost'} aria-label="The game is over">
      <h2 className="game-over-title">{won ? 'Victory' : 'Defeat'}</h2>
      <p className="game-over-line">
        {lines[how][won ? 0 : 1]} {date}, after {count}.
      </p>
      <div className="game-over-actions">
        <button type="button" className="button" onClick={onPlayAgain}>
          Play this world again
        </button>
        <button type="button" className="button" onClick={onNewWorld}>
          New world
        </button>
      </div>
    </section>
  )
}
