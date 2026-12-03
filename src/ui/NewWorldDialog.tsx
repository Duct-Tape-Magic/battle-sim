import { useState } from 'react'
import type { FormEvent } from 'react'
import { WORLD_SIZES } from '../engine/map/generator.ts'
import type { WorldSizeKey } from '../engine/map/generator.ts'
import { cleanSeed, isWorldSize, randomSeed } from './world.ts'
import type { WorldChoice } from './world.ts'

interface Props {
  world: WorldChoice
  onCreate: (world: WorldChoice) => void
  onClose: () => void
}

const SIZE_KEYS = Object.keys(WORLD_SIZES).filter(isWorldSize)

export function NewWorldDialog({ world, onCreate, onClose }: Props) {
  const [seed, setSeed] = useState(world.seed)
  const [size, setSize] = useState<WorldSizeKey>(world.size)

  const submit = (e: FormEvent): void => {
    e.preventDefault()
    const clean = cleanSeed(seed)
    onCreate({ seed: clean === '' ? randomSeed() : clean, size })
  }

  return (
    <div
      className="dialog-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <form
        className="panel dialog"
        onSubmit={submit}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose()
        }}
      >
        <h2 className="panel-title">Choose a world</h2>
        <p className="muted">
          A seed is the name of a world. The same seed always makes the same world, on any device.
        </p>

        <label className="field">
          <span className="field-label">Seed</span>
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

        <label className="field">
          <span className="field-label">Size</span>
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
            Create world
          </button>
        </div>
      </form>
    </div>
  )
}
