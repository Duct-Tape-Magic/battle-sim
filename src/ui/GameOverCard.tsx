interface Props {
  /** Did the person at the screen win? */
  won: boolean
  /** Turns played, counting the one the game ended in. */
  turns: number
  onPlayAgain: () => void
  onNewWorld: () => void
}

/** The end of a skirmish: who won, and what to do next. */
export function GameOverCard({ won, turns, onPlayAgain, onNewWorld }: Props) {
  const count = turns === 1 ? '1 turn' : `${turns} turns`
  return (
    <section className={won ? 'panel game-over is-won' : 'panel game-over is-lost'} aria-label="The skirmish is over">
      <h2 className="game-over-title">{won ? 'Victory' : 'Defeat'}</h2>
      <p className="game-over-line">
        {won ? `You destroyed the enemy army in ${count}.` : `Your army was destroyed in ${count}.`}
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
