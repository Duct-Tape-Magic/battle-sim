import { useState } from 'react'
import type { FormEvent } from 'react'
import { DIFFICULTIES, MOST_NATIONS, NATIONS, personalityDef } from '../data/nations.ts'
import { WORLD_SIZES } from '../engine/map/generator.ts'
import type { WorldSizeKey } from '../engine/map/generator.ts'
import { cleanSetup } from './setup.ts'
import type { SetupChoice } from './setup.ts'
import { cleanSeed, isWorldSize, randomSeed } from './world.ts'
import type { WorldChoice } from './world.ts'

interface Props {
  world: WorldChoice
  setup: SetupChoice
  onCreate: (world: WorldChoice, setup: SetupChoice) => void
  onClose: () => void
}

const SIZE_KEYS = Object.keys(WORLD_SIZES).filter(isWorldSize)
const COLOR_NAMES = ['Blue', 'Red', 'Gold', 'Purple', 'Orange', 'Teal', 'Pink', 'Slate']

function hex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`
}

/** A new game: the world, the nation to play, how many rivals, and how hard. */
export function NewGameDialog({ world, setup, onCreate, onClose }: Props) {
  const [seed, setSeed] = useState(world.seed)
  const [size, setSize] = useState<WorldSizeKey>(world.size)
  const [nation, setNation] = useState(setup.nation)
  const [ownName, setOwnName] = useState(setup.ownName)
  const [ownColor, setOwnColor] = useState(setup.ownColor)
  const [rivals, setRivals] = useState(setup.rivals)
  const [difficulty, setDifficulty] = useState(setup.difficulty)

  const submit = (e: FormEvent): void => {
    e.preventDefault()
    const clean = cleanSeed(seed)
    onCreate({ seed: clean === '' ? randomSeed() : clean, size }, cleanSetup({ nation, ownName, ownColor, rivals, difficulty }))
  }

  const picked = nation >= 0 ? NATIONS[nation] : null
  const level = DIFFICULTIES[difficulty]
  const levelText =
    level.incomePercent === 100
      ? 'The computer has no help and no handicap.'
      : `The computer's cities make ${level.incomePercent}% of the Production and Trade yours would, and it pays ${level.pricePercent}% of your costs.`

  return (
    <div
      className="dialog-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <form
        className="panel dialog new-game-dialog"
        onSubmit={submit}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose()
        }}
      >
        <h2 className="panel-title">New game</h2>

        <label className="field">
          <span className="field-label">Your nation</span>
          <span className="field-row">
            <span className="flag-dot" style={{ background: hex((picked ?? NATIONS[ownColor]).color) }} aria-hidden="true" />
            <select value={nation} onChange={(e) => setNation(Number(e.target.value))}>
              {NATIONS.map((one, index) => (
                <option key={one.key} value={index}>
                  {one.name}
                </option>
              ))}
              <option value={-1}>A nation of your own</option>
            </select>
          </span>
        </label>
        {picked ? (
          <p className="muted">Led by {picked.leader}. Its color is yours; its ways are up to you.</p>
        ) : (
          <>
            <label className="field">
              <span className="field-label">Its name</span>
              <input
                type="text"
                value={ownName}
                maxLength={24}
                placeholder="Your nation"
                autoComplete="off"
                onChange={(e) => setOwnName(e.target.value)}
              />
            </label>
            <label className="field">
              <span className="field-label">Its color</span>
              <select value={ownColor} onChange={(e) => setOwnColor(Number(e.target.value))}>
                {NATIONS.map((one, index) => (
                  <option key={one.key} value={index}>
                    {COLOR_NAMES[index]} (in place of {one.name})
                  </option>
                ))}
              </select>
            </label>
          </>
        )}

        <label className="field">
          <span className="field-label">Rivals</span>
          <select value={rivals} onChange={(e) => setRivals(Number(e.target.value))}>
            {Array.from({ length: MOST_NATIONS - 1 }, (_, index) => index + 1).map((count) => (
              <option key={count} value={count}>
                {count}
              </option>
            ))}
          </select>
        </label>
        <p className="muted">
          Each nation starts in a capital. A world with fewer capitals than that holds fewer rivals. Rivals are an{' '}
          {personalityDef(0).name}, a {personalityDef(1).name}, a {personalityDef(2).name} or a {personalityDef(3).name}.
        </p>

        <label className="field">
          <span className="field-label">Difficulty</span>
          <select value={difficulty} onChange={(e) => setDifficulty(Number(e.target.value))}>
            {DIFFICULTIES.map((one, index) => (
              <option key={one.name} value={index}>
                {index + 1}. {one.name}
              </option>
            ))}
          </select>
        </label>
        <p className="muted">{levelText}</p>

        <label className="field">
          <span className="field-label">World seed</span>
          <span className="field-row">
            <input
              type="text"
              value={seed}
              maxLength={40}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              autoComplete="off"
              onChange={(e) => setSeed(e.target.value)}
            />
            <button type="button" className="button" onClick={() => setSeed(randomSeed())}>
              Random
            </button>
          </span>
        </label>
        <p className="muted">A seed is the name of a world. The same seed always makes the same world, on any device.</p>

        <label className="field">
          <span className="field-label">World size</span>
          <select
            value={size}
            onChange={(e) => {
              if (isWorldSize(e.target.value)) setSize(e.target.value)
            }}
          >
            {SIZE_KEYS.map((key) => (
              <option key={key} value={key}>
                {WORLD_SIZES[key].label} ({WORLD_SIZES[key].width} × {WORLD_SIZES[key].height} hexes)
              </option>
            ))}
          </select>
        </label>

        <div className="dialog-actions">
          <button type="button" className="button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button primary">
            Start the game
          </button>
        </div>
      </form>
    </div>
  )
}
