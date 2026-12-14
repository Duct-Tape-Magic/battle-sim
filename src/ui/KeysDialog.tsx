import { useEffect, useState } from 'react'
import { Hint } from './Hint.tsx'
import { KEY_ACTIONS, KEY_GROUPS, keyLabel, keyName, rebind, usualBindings } from './keys.ts'
import type { Bindings } from './keys.ts'

interface Props {
  bindings: Bindings
  onChange: (bindings: Bindings) => void
  onClose: () => void
}

/**
 * The Keys window: everything the keyboard can do, with the one or two keys
 * that do it. Click a key and press another to change it.
 */
export function KeysDialog({ bindings, onChange, onClose }: Props) {
  /** The place that waits for a key to be pressed, or null. */
  const [asking, setAsking] = useState<{ id: string; place: 0 | 1 } | null>(null)
  const [note, setNote] = useState('')

  // While a place waits, the next key pressed is its key: nothing else hears it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!asking) {
        if (e.key !== 'Escape') return
        // The map must not hear this Escape too: it would let go of the selected unit.
        e.stopPropagation()
        onClose()
        return
      }
      e.preventDefault()
      e.stopPropagation()
      if (e.key === 'Escape' && !e.shiftKey) {
        setAsking(null)
        return
      }
      const cleared = e.key === 'Backspace' || e.key === 'Delete'
      const key = cleared ? '' : keyName(e)
      if (key === null) return
      const changed = rebind(bindings, asking.id, asking.place, key)
      const loser = KEY_ACTIONS.find((action) => action.id === changed.took)
      setNote(loser ? `${keyLabel(key)} was the key for "${loser.label}", which has lost it.` : '')
      onChange(changed.bindings)
      setAsking(null)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [asking, bindings, onChange, onClose])

  return (
    <div
      className="dialog-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="panel dialog government-dialog" role="dialog" aria-label="Keys">
        <button type="button" className="button square close" onClick={onClose} aria-label="Close the keys">
          ×
        </button>
        <h2 className="panel-title">
          Keys{' '}
          <Hint>
            Everything here can be done from the keyboard. To change a key, click it and press the key you want; Backspace empties it, Esc
            leaves it as it was. A key does one thing: give it to something new and the old thing loses it. Your keys are kept in this
            browser.
          </Hint>
        </h2>
        {note !== '' && <p className="is-warning">{note}</p>}
        {KEY_GROUPS.map((group) => (
          <section key={group}>
            <h3 className="section-title">{group}</h3>
            <ul className="key-list">
              {KEY_ACTIONS.filter((action) => action.group === group).map((action) => (
                <li key={action.id}>
                  <span className="key-what">{action.label}</span>
                  {([0, 1] as const).map((place) => {
                    const waits = asking !== null && asking.id === action.id && asking.place === place
                    const key = bindings[action.id]?.[place] ?? ''
                    return (
                      <button
                        key={place}
                        type="button"
                        className={waits ? 'button key-cap is-on' : key === '' ? 'button key-cap is-empty' : 'button key-cap'}
                        aria-label={`${action.label}: ${place === 0 ? 'key' : 'second key'} ${key === '' ? 'none' : keyLabel(key)}`}
                        onClick={(e) => {
                          // So that the key pressed next does not press this button again.
                          e.currentTarget.blur()
                          setAsking(waits ? null : { id: action.id, place })
                        }}
                      >
                        {waits ? 'Press a key' : key === '' ? '—' : keyLabel(key)}
                      </button>
                    )
                  })}
                </li>
              ))}
            </ul>
          </section>
        ))}
        <div className="dialog-actions is-left">
          <button
            type="button"
            className="button"
            onClick={() => {
              onChange(usualBindings())
              setAsking(null)
              setNote('The usual keys are back.')
            }}
          >
            Back to the usual keys
          </button>
        </div>
      </div>
    </div>
  )
}
