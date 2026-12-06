import { TAX_RATES } from '../data/economy.ts'
import { END_TURN } from '../data/economy.ts'
import type { WorldChoice } from './world.ts'

interface Props {
  world: WorldChoice
  /** The player's treasury, and what it gains or loses each turn as things stand: tax less upkeep and salaries. */
  money: number
  net: number
  /** The player's tax rate in percent. */
  tax: number
  onTax: (percent: number) => void
  onOpenSaves: () => void
  names: boolean
  onToggleNames: () => void
  /** What the mouse is over, e.g. "Forest · 12, 30". Empty when it is over nothing. */
  hoverLabel: string
  grid: boolean
  onToggleGrid: () => void
  onRandomWorld: () => void
  onOpenWorldDialog: () => void
  onOpenUnits: () => void
  onOpenCabinet: () => void
  onOpenNations: () => void
  /** The player is at war with a nation it has met. */
  atWar: boolean
  /** Something in the cabinet wants the player's attention: an inventor with nothing to do. */
  cabinetAlert: boolean
  /** Turns played so far: 0 during the first turn. */
  turn: number
  /** How many cities the player holds, and how many there are. */
  cities: number
  allCities: number
  onEndTurn: () => void
  /** The rivals are moving: the turn cannot be ended again until it is done. */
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
        <span className="brand-tag">Rival nations</span>
      </div>

      <button
        type="button"
        className="button world-button"
        onClick={props.onOpenWorldDialog}
        title="Start a new game: choose your nation, your rivals, how hard, and the world"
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

      <span
        className="year-value"
        title={`The game is ${END_TURN} turns long. Every unit can spend its Movement once a turn. When turn ${END_TURN} ends, the highest score wins.`}
      >
        Turn {Math.min(props.turn + 1, END_TURN)} of {END_TURN}
      </span>

      <div className="spacer" />
      <span className="hover-readout">{props.hoverLabel}</span>

      <span
        className={props.net < 0 ? 'turn-value money is-losing' : 'turn-value money'}
        title="Your treasury, and what it gains or loses each turn: the tax your cities pay, less 6 for every unit and the salaries of your cabinet."
      >
        <span className="turn-label">Money</span> {props.money}{' '}
        <span className="money-net">
          ({props.net >= 0 ? '+' : '−'}
          {Math.abs(props.net)})
        </span>
      </span>
      <div className="year second-row" role="group" aria-label="Tax rate">
        <button
          type="button"
          className="button square"
          disabled={props.over || props.tax <= TAX_RATES[0]}
          onClick={() => props.onTax(props.tax - 10)}
          title="Lower the tax"
          aria-label="Lower the tax"
        >
          ‹
        </button>
        <span
          className="year-value"
          title="One tax rate for all your cities. Each citizen pays 2 for every 10%. Every step above 30% adds a point of unrest in every city."
        >
          <span className="year-label">Tax</span> {props.tax}%
        </span>
        <button
          type="button"
          className="button square"
          disabled={props.over || props.tax >= TAX_RATES[TAX_RATES.length - 1]}
          onClick={() => props.onTax(props.tax + 10)}
          title="Raise the tax"
          aria-label="Raise the tax"
        >
          ›
        </button>
      </div>
      <span className="turn-value" title="The cities you hold, of all the cities in the world.">
        <span className="turn-label">Cities</span> {props.cities} of {props.allCities}
      </span>
      <button
        type="button"
        className="button end-turn second-row"
        onClick={props.onEndTurn}
        disabled={props.enemyMoving || props.over}
        title="End the turn: your rivals move, then your cities pay their tax and your units get their Movement back (Enter)"
      >
        {props.enemyMoving ? 'Rivals move' : 'End turn'}
      </button>

      <button
        type="button"
        className={props.cabinetAlert ? 'button second-row has-alert' : 'button second-row'}
        onClick={props.onOpenCabinet}
        title={
          props.cabinetAlert
            ? 'Your War Cabinet: an inventor has nothing to work on (C)'
            : 'Your War Cabinet: inventors, generals and advocates (C)'
        }
      >
        Cabinet
      </button>

      <button
        type="button"
        className="button second-row"
        onClick={props.onOpenNations}
        title={props.atWar ? 'The nations you have met: you are at war (R)' : 'The nations you have met, and war and peace with them (R)'}
      >
        Nations
      </button>

      <button type="button" className="button second-row" onClick={props.onOpenSaves} title="Save or load a game">
        Game
      </button>

      <button
        type="button"
        className="button second-row"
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
