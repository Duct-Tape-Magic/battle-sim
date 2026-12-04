import { FIRST_YEAR, LAST_YEAR } from '../data/cities.ts'
import { YEAR_STEP } from './world.ts'
import type { WorldChoice } from './world.ts'

interface Props {
  world: WorldChoice
  /** The year the world is shown in. */
  year: number
  onYear: (year: number) => void
  names: boolean
  onToggleNames: () => void
  /** What the mouse is over, e.g. "Forest · 12, 30". Empty when it is over nothing. */
  hoverLabel: string
  grid: boolean
  onToggleGrid: () => void
  onRandomWorld: () => void
  onOpenWorldDialog: () => void
  onOpenUnits: () => void
  /** Turns played so far: 0 during the first turn. */
  turn: number
  onEndTurn: () => void
  /** The enemy is moving: the turn cannot be ended again until it is done. */
  enemyMoving: boolean
  /** The skirmish has been won or lost. */
  over: boolean
}

export function TopBar(props: Props) {
  return (
    <header className="topbar">
      <div className="brand">
        <svg className="brand-mark" viewBox="0 0 28 32" aria-hidden="true">
          <path d="M14 1 27 8.5v15L14 31 1 23.5v-15z" />
        </svg>
        <span className="brand-name">Battle Sim</span>
        <span className="brand-tag">World map preview</span>
      </div>

      <button
        type="button"
        className="button world-button"
        onClick={props.onOpenWorldDialog}
        title="Choose a world by its seed"
      >
        <span className="world-label">World</span>
        <span className="world-seed">{props.world.seed}</span>
      </button>
      <button
        type="button"
        className="button new-button"
        onClick={props.onRandomWorld}
        title="Make a new random world"
      >
        New world
      </button>

      <div className="year" role="group" aria-label="Year shown">
        <button
          type="button"
          className="button square"
          disabled={props.year <= FIRST_YEAR}
          onClick={() => props.onYear(props.year - YEAR_STEP)}
          title="Earlier: see less of the world built ([)"
          aria-label="Earlier"
        >
          ‹
        </button>
        <span className="year-value" title="The year the world is shown in. Roads, railroads, cities and farmland grow with time.">
          <span className="year-label">Year</span> {props.year}
        </span>
        <button
          type="button"
          className="button square"
          disabled={props.year >= LAST_YEAR}
          onClick={() => props.onYear(props.year + YEAR_STEP)}
          title="Later: see more of the world built (])"
          aria-label="Later"
        >
          ›
        </button>
      </div>

      <div className="spacer" />
      <span className="hover-readout">{props.hoverLabel}</span>

      <span className="turn-value" title="Each turn, every unit can spend its Movement once.">
        <span className="turn-label">Turn</span> {props.turn + 1}
      </span>
      <button
        type="button"
        className="button end-turn"
        onClick={props.onEndTurn}
        disabled={props.enemyMoving || props.over}
        title="End the turn: the enemy moves, then every unit gets its Movement back (Enter)"
      >
        {props.enemyMoving ? 'Enemy turn' : 'End turn'}
      </button>

      <button
        type="button"
        className="button"
        onClick={props.onOpenUnits}
        title="See every soldier type and weapon (U)"
      >
        Units
      </button>

      <button
        type="button"
        className={props.names ? 'button names-button is-on' : 'button names-button'}
        aria-pressed={props.names}
        onClick={props.onToggleNames}
        title="Show or hide city names (N)"
      >
        Names
      </button>

      <button
        type="button"
        className={props.grid ? 'button is-on' : 'button'}
        aria-pressed={props.grid}
        onClick={props.onToggleGrid}
        title="Show or hide the hex grid (G)"
      >
        Grid
      </button>
    </header>
  )
}
