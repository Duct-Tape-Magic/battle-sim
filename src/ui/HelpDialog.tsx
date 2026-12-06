import { useEffect, useState } from 'react'
import { MANUAL, VERSION } from './manual.ts'

interface Props {
  /** The chapter to open at. */
  chapter: string
  onClose: () => void
}

/** The manual: its chapters down the side, the one chosen beside them. */
export function HelpDialog({ chapter, onClose }: Props) {
  const [open, setOpen] = useState(chapter)

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const shown = MANUAL.find((one) => one.key === open) ?? MANUAL[0]
  const at = MANUAL.indexOf(shown)
  const next = MANUAL[at + 1]

  return (
    <div
      className="dialog-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="panel dialog help-dialog" role="dialog" aria-label="How to play">
        <button type="button" className="button square close" onClick={onClose} aria-label="Close the help">
          ×
        </button>
        <h2 className="panel-title">
          How to play <span className="muted help-version">Battle Sim {VERSION}</span>
        </h2>
        <div className="help-body">
          {/* On a narrow screen the chapters are a list to pick from; on a wide one they stand down the side. */}
          <label className="help-pick">
            <span className="field-label">Chapter</span>
            <select value={shown.key} onChange={(e) => setOpen(e.target.value)} aria-label="Chapter">
              {MANUAL.map((one) => (
                <option key={one.key} value={one.key}>
                  {one.title}
                </option>
              ))}
            </select>
          </label>
          <nav className="help-chapters" aria-label="Chapters">
            {MANUAL.map((one) => (
              <button
                key={one.key}
                type="button"
                className={one.key === shown.key ? 'help-chapter is-on' : 'help-chapter'}
                aria-current={one.key === shown.key ? 'page' : undefined}
                onClick={() => setOpen(one.key)}
              >
                {one.title}
              </button>
            ))}
          </nav>
          <article className="help-text">
            <h3 className="section-title">{shown.title}</h3>
            {shown.blocks.map((block, index) =>
              block.kind === 'text' ? (
                <p key={index}>{block.text}</p>
              ) : block.kind === 'steps' ? (
                <ol key={index}>
                  {block.steps.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ol>
              ) : (
                <ul key={index}>
                  {block.points.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              ),
            )}
            <div className="dialog-actions">
              {next && (
                <button type="button" className="button" onClick={() => setOpen(next.key)}>
                  Next: {next.title}
                </button>
              )}
              <button type="button" className="button primary" onClick={onClose}>
                {at === 0 ? 'Start playing' : 'Close'}
              </button>
            </div>
          </article>
        </div>
      </div>
    </div>
  )
}
