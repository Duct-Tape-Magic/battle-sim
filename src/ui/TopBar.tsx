import { END_TURN, RATE_STEP } from '../data/economy.ts'
import type { Rates } from '../data/economy.ts'
import type { WorldChoice } from './world.ts'

interface Props {
  world: WorldChoice
  /** The player's treasury, and what it gains or loses each turn as things stand: tax less upkeep. */
  money: number
  net: number
  /** How the player splits the Trade of its cities: tax, science and Luxury, in percent. */
  rates: Rates
  onRates: (rates: Rates) => void
  /** The player's government: its name, and the units outside its cities it keeps for nothing. */
  government: string
  /** The military units outside its cities the nation keeps for nothing. */
  /** A revolution is under way. */
  revolution: boolean
  onOpenGovernment: () => void
  /** What the player's scholars work toward: "Rifling 34 of 120, 6 turns", or "Choose a discovery". */
  research: string
  /** Nothing is chosen: the science the cities make is stored, but leads nowhere yet. */
  researchAlert: boolean
  onOpenScience: () => void
  onOpenSaves: () => void
  /** What the mouse is over, e.g. "Forest · 12, 30". Empty when it is over nothing. */
  hoverLabel: string
  /** Open the game creation menu on a new random world: nothing starts until the player says so there. */
  onNewGame: () => void
  onOpenWorldDialog: () => void
  onOpenUnits: () => void
  onOpenHelp: () => void
  /** The type of soldier the player's nation trains now: "Defenders". */
  training: string
  onOpenTraining: () => void
  onOpenNations: () => void
  onOpenPower: () => void
  /** The player is at war with a nation it has met. */
  atWar: boolean
  /** Turns played so far: 0 during the first turn. */
  turn: number
  /** The player has won and plays on: the game has no last turn. */
  playOn: boolean
  /** How many cities the player holds, and how many there are. */
  cities: number
  allCities: number
  onEndTurn: () => void
  /** The rivals are moving: the turn cannot be ended again until it is done. */
  enemyMoving: boolean
  /** The skirmish has been won or lost. */
  over: boolean
  /** How many of the player's units still wait for orders this turn. */
  waiting: number
  /** Go to the next unit that waits for orders. */
  onNextUnit: () => void
  onOpenKeys: () => void
  /** The key for an action as it is shown, in brackets with a space before it, or '' if it has none: " (Enter)". */
  keyOf: (action: string) => string
  /** There is a keyboard: without one the Keys window is no use. */
  keyboard: boolean
}

export function TopBar(props: Props) {
  const { tax, science, luxury } = props.rates
  // Science is what tax and Luxury leave: a step up in either comes out of it. Any government may put anything from 0 to 100% into each.
  const most = 100
  const step = (to: 'tax' | 'luxury', by: number): void => {
    props.onRates({ tax, science: science - by, luxury, [to]: props.rates[to] + by })
  }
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
        title="This world. Opens the new game menu with this world filled in"
      >
        <span className="world-label">World</span>
        <span className="world-seed">{props.world.seed}</span>
      </button>
      <button
        type="button"
        className="button new-button"
        onClick={props.onNewGame}
        title="Start a new game: opens the menu, with a new random world filled in"
      >
        New game
      </button>

      <span
        className="year-value"
        title={
          props.playOn
            ? 'You have won this game and play on: it has no end. Every unit can spend its Movement once a turn.'
            : `The game is ${END_TURN} turns long. Every unit can spend its Movement once a turn. When turn ${END_TURN} ends, the highest score wins.`
        }
      >
        {props.playOn ? `Turn ${props.turn + 1}` : `Turn ${Math.min(props.turn + 1, END_TURN)} of ${END_TURN}`}
      </span>

      <div className="spacer" />
      <span className="hover-readout">{props.hoverLabel}</span>

      <span
        className={props.net < 0 ? 'turn-value money is-losing' : 'turn-value money'}
        title={`Your treasury, and what it gains or loses each turn: the tax your cities pay, less the upkeep of their buildings. Units cost no money: each is paid for by the city that built it, in Production.`}
      >
        <span className="turn-label">Money</span> {props.money}{' '}
        <span className="money-net">
          ({props.net >= 0 ? '+' : '−'}
          {Math.abs(props.net)})
        </span>
      </span>
      <span className="row-break" aria-hidden="true" />
      <div className="rates second-row" role="group" aria-label="How your cities' Trade is split">
        <button
          type="button"
          className="button square"
          disabled={props.over || tax < RATE_STEP}
          onClick={() => step('tax', -RATE_STEP)}
          title="Lower the tax: more science"
          aria-label="Lower the tax"
        >
          ‹
        </button>
        <span className="rate" title={`The share of your cities' Trade that comes to the treasury as money.`}>
          <span className="rate-label">Tax</span> {tax}%
        </span>
        <button
          type="button"
          className="button square"
          disabled={props.over || science < RATE_STEP || tax >= most}
          onClick={() => step('tax', RATE_STEP)}
          title="Raise the tax: less science"
          aria-label="Raise the tax"
        >
          ›
        </button>
        <span className="rate" title={`The share of your cities' Trade that goes to discoveries: what tax and Luxury leave.`}>
          <span className="rate-label">
            Sci<span className="rate-rest">ence</span>
          </span> {science}%
        </span>
        <button
          type="button"
          className="button square"
          disabled={props.over || luxury < RATE_STEP}
          onClick={() => step('luxury', -RATE_STEP)}
          title="Lower the Luxury: more science"
          aria-label="Lower the Luxury"
        >
          ‹
        </button>
        <span className="rate" title="The share of your cities' Trade spent on Luxury: every 2 Luxury in a city makes a content citizen happy, or an unhappy one content.">
          <span className="rate-label">
            Lux<span className="rate-rest">ury</span>
          </span> {luxury}%
        </span>
        <button
          type="button"
          className="button square"
          disabled={props.over || science < RATE_STEP || luxury >= most}
          onClick={() => step('luxury', RATE_STEP)}
          title="Raise the Luxury: less science"
          aria-label="Raise the Luxury"
        >
          ›
        </button>
      </div>
      <button
        type="button"
        className={props.researchAlert ? 'button second-row research has-alert' : 'button second-row research'}
        onClick={props.onOpenScience}
        title={
          props.researchAlert
            ? `Your scholars have nothing to work toward: choose a discovery${props.keyOf('science')}`
            : `What your scholars work toward, and everything you have discovered${props.keyOf('science')}`
        }
      >
        {props.research}
      </button>
      <span className="turn-value" title="The cities you hold, of all the cities in the world.">
        <span className="turn-label">Cities</span> {props.cities} of {props.allCities}
      </span>
      {props.waiting > 0 && !props.enemyMoving && !props.over && (
        <button
          type="button"
          className="button second-row waiting-button"
          onClick={props.onNextUnit}
          title={`${props.waiting === 1 ? '1 unit waits' : `${props.waiting} units wait`} for orders this turn. Go to the next one${props.keyOf('wait')}`}
        >
          {props.waiting === 1 ? '1 unit waits' : `${props.waiting} units wait`}
        </button>
      )}
      <button
        type="button"
        className={props.waiting === 0 && !props.enemyMoving && !props.over ? 'button end-turn second-row is-ready' : 'button end-turn second-row'}
        onClick={props.onEndTurn}
        // Space gives a unit no orders: it never ends the turn, not even with the keyboard on this button (a browser presses a button as Space comes up).
        onKeyUp={(e) => {
          if (e.key === ' ') e.preventDefault()
        }}
        // While the rivals move it skips their moves, whatever one of them has just said or the game has come to.
        disabled={props.over && !props.enemyMoving}
        title={
          props.enemyMoving
            ? `Your rivals are moving: each move your units can see is shown in turn. Press to skip the rest${props.keyOf('end-turn')}`
            : `End the turn: your rivals move, then your cities grow, build and pay their tax, and your units get their Movement back${props.keyOf('end-turn')}${
                props.waiting > 0 ? '. Units that wait for orders are left where they are' : ''
              }`
        }
      >
        {props.enemyMoving ? 'Skip moves' : 'End turn'}
      </button>

      <button
        type="button"
        className="button second-row staff-button"
        onClick={props.onOpenTraining}
        title={`Your nation trains its ${props.training} now: they rise a level every 10 turns. Choose the type to train${props.keyOf('training')}`}
      >
        Training: {props.training}
      </button>

      <button
        type="button"
        className={props.revolution ? 'button second-row government-button has-alert' : 'button second-row government-button'}
        onClick={props.onOpenGovernment}
        title={
          props.revolution
            ? `A revolution is under way: your nation makes no science until it is over${props.keyOf('government')}`
            : `How your nation is ruled, the governments you could change to, and the wonders of the world${props.keyOf('government')}`
        }
      >
        {props.revolution ? 'Revolution' : props.government}
      </button>

      <button
        type="button"
        className="button second-row"
        onClick={props.onOpenNations}
        title={
          props.atWar
            ? `The nations you have met: you are at war${props.keyOf('nations')}`
            : `The nations you have met, and war and peace with them${props.keyOf('nations')}`
        }
      >
        Nations
      </button>

      <button
        type="button"
        className="button second-row"
        onClick={props.onOpenPower}
        title={`The power graphs: every nation's armies, science and cities, turn by turn${props.keyOf('power')}`}
      >
        Power
      </button>

      <button type="button" className="button second-row upper-button" onClick={props.onOpenSaves} title={`Save or load a game${props.keyOf('game')}`}>
        Game
      </button>

      <button
        type="button"
        className="button second-row upper-button"
        onClick={props.onOpenUnits}
        title={`The encyclopedia: every unit, discovery, wonder, city improvement and kind of land, and what each does${props.keyOf('units')}`}
      >
        Encyclopedia
      </button>

      <button type="button" className="button second-row upper-button" onClick={props.onOpenHelp} title={`How to play${props.keyOf('help')}`}>
        Help
      </button>

      {props.keyboard && (
        <button
          type="button"
          className="button second-row"
          onClick={props.onOpenKeys}
          title={`Everything the keyboard can do, and the keys that do it: change any of them${props.keyOf('keys')}`}
        >
          Keys
        </button>
      )}
    </header>
  )
}
