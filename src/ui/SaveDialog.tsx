import { useRef, useState } from 'react'
import { couldGoOnHomeScreen } from './device.ts'
import { Hint } from './Hint.tsx'
import type { GameState } from '../engine/game/game.ts'
import { loadGame } from '../engine/game/save.ts'
import { deleteSave, downloadSave, importText, listSaves, saveAs, worldOf } from './saves.ts'
import type { WorldChoice } from './world.ts'

interface Props {
  world: WorldChoice
  game: GameState
  onLoad: (world: WorldChoice, game: GameState) => void
  onRestart: () => void
  /** Whether the game's sounds are on, and the switch for them. */
  sound: boolean
  onToggleSound: () => void
  /** Whether the map shows its grid and the names of its cities, and the switches for them. */
  grid: boolean
  onToggleGrid: () => void
  names: boolean
  onToggleNames: () => void
  onClose: () => void
}

/** Saving and loading: the game's own saves, saves under a name, and save files. */
export function SaveDialog({ world, game, onLoad, onRestart, sound, onToggleSound, grid, onToggleGrid, names, onToggleNames, onClose }: Props) {
  const [saves, setSaves] = useState(listSaves)
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const save = (): void => {
    const kept = saveAs(name, world, game)
    setNote(kept ? 'Saved.' : 'This browser would not store the save. Save it to a file instead.')
    setSaves(listSaves())
    setName('')
  }

  const open = (file: File | undefined): void => {
    if (!file) return
    void file.text().then((text) => {
      const found = importText(text)
      if (found) onLoad(found.world, found.game)
      else setNote('That file is not a saved game this version can read.')
    })
  }

  return (
    <div
      className="dialog-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className="panel dialog save-dialog"
        role="dialog"
        aria-label="Saved games"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose()
        }}
      >
        <h2 className="panel-title">
          Saved games{' '}
          <Hint>
            The game saves itself at the start of every turn and carries on from there when you come back. Saves live in this browser:
            keep a file of any game you care about.
          </Hint>
        </h2>

        <div className="field">
          <span className="field-label">Save this game as</span>
          <span className="field-row">
            <input
              type="text"
              value={name}
              maxLength={40}
              placeholder="A name"
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') save()
              }}
            />
            <button type="button" className="button" onClick={save}>
              Save
            </button>
          </span>
        </div>

        <div className="dialog-actions is-left">
          <button type="button" className="button" onClick={() => downloadSave(world, game)}>
            Save to a file
          </button>
          <button type="button" className="button" onClick={() => fileRef.current?.click()}>
            Load from a file
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => open(e.target.files?.[0])}
          />
        </div>
        {note !== '' && <p className="muted">{note}</p>}

        <h3 className="section-title">In this browser</h3>
        {saves.length === 0 && <p className="muted">Nothing saved yet.</p>}
        <ul className="save-list">
          {saves.map((one) => {
            const where = worldOf(one.saved)
            return (
              <li key={one.id}>
                <span className="save-name">
                  {one.name !== '' ? one.name : one.left ? 'Saved when you left' : 'Saved by the game'}
                  <span className="muted">
                    {one.date} · world {one.saved.seed} · {new Date(one.when).toLocaleString()}
                  </span>
                </span>
                <button
                  type="button"
                  className="button"
                  disabled={!where}
                  onClick={() => {
                    const loaded = loadGame(one.saved)
                    if (where && loaded) onLoad(where, loaded)
                    else setNote('That save cannot be read by this version of the game.')
                  }}
                >
                  Load
                </button>
                <button
                  type="button"
                  className="button"
                  onClick={() => {
                    deleteSave(one.id)
                    setSaves(listSaves())
                  }}
                >
                  Delete
                </button>
              </li>
            )
          })}
        </ul>

        <h3 className="section-title">Sound</h3>
        <div className="field-row">
          <button type="button" className={sound ? 'button is-on' : 'button'} aria-pressed={sound} onClick={onToggleSound}>
            {sound ? 'Sound is on' : 'Sound is off'}
          </button>
          <Hint>Short sounds for moves, fights and news.</Hint>
        </div>

        <h3 className="section-title">Map</h3>
        <div className="field-row">
          <button type="button" className={grid ? 'button is-on' : 'button'} aria-pressed={grid} onClick={onToggleGrid}>
            {grid ? 'Grid is on' : 'Grid is off'}
          </button>
          <button type="button" className={names ? 'button is-on' : 'button'} aria-pressed={names} onClick={onToggleNames}>
            {names ? 'City names are on' : 'City names are off'}
          </button>
        </div>

        {couldGoOnHomeScreen() && (
          <>
            <h3 className="section-title">Home screen</h3>
            <p>
              Play it as an app{' '}
              <Hint label="How to play it as an app">
                In Safari, tap Share, then Add to Home Screen. The game then opens full screen from its own icon, and works with no internet.
                It keeps its own saved games: to take this one along, press Save to a file here, and Load from a file there.
              </Hint>
            </p>
          </>
        )}

        <div className="dialog-actions">
          <button type="button" className="button" onClick={onRestart}>
            Start this world again
          </button>
          <button type="button" className="button primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
