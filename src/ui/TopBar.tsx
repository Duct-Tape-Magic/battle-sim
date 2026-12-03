import type { WorldChoice } from './world.ts'

interface Props {
  world: WorldChoice
  /** What the mouse is over, e.g. "Forest · 12, 30". Empty when it is over nothing. */
  hoverLabel: string
  grid: boolean
  onToggleGrid: () => void
  /** False once the view is zoomed as far as it goes that way. */
  canZoomIn: boolean
  canZoomOut: boolean
  onZoomIn: () => void
  onZoomOut: () => void
  onRandomWorld: () => void
  onOpenWorldDialog: () => void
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
        className="button"
        onClick={props.onRandomWorld}
        title="Make a new random world"
      >
        <span className="wide-only">New world</span>
        <span className="narrow-only">New</span>
      </button>

      <div className="spacer" />
      <span className="hover-readout">{props.hoverLabel}</span>

      <button
        type="button"
        className={props.grid ? 'button is-on' : 'button'}
        aria-pressed={props.grid}
        onClick={props.onToggleGrid}
        title="Show or hide the hex grid (G)"
      >
        Grid
      </button>
      <button
        type="button"
        className="button square"
        onClick={props.onZoomOut}
        disabled={!props.canZoomOut}
        aria-label="Zoom out"
        title="Zoom out (-)"
      >
        −
      </button>
      <button
        type="button"
        className="button square"
        onClick={props.onZoomIn}
        disabled={!props.canZoomIn}
        aria-label="Zoom in"
        title="Zoom in (+)"
      >
        +
      </button>
    </header>
  )
}
