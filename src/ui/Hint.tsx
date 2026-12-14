import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'

/** How wide the pop-up is at most, and how far it keeps from the edges of the window. */
const WIDTH = 340
const EDGE = 8

/**
 * A small "?" button: a click opens a pop-up with the explanation, and a
 * click anywhere else, or Esc, closes it. The screens keep their words few
 * and put what explains them here.
 */
export function Hint({ children, label = 'What is this?' }: { children: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false)
  const [place, setPlace] = useState<{ left: number; top: number; width: number } | null>(null)
  const button = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)

  // Below the button, or above it where there is no room below; never off the side of the window.
  useLayoutEffect(() => {
    if (!open || !button.current || !pop.current) return
    const at = button.current.getBoundingClientRect()
    const width = Math.min(WIDTH, window.innerWidth - 2 * EDGE)
    const height = pop.current.offsetHeight
    const left = Math.max(EDGE, Math.min(at.left, window.innerWidth - width - EDGE))
    const below = at.bottom + 6
    const top = below + height > window.innerHeight - EDGE && at.top - 6 - height >= EDGE ? at.top - 6 - height : below
    setPlace({ left, top, width })
  }, [open])

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent): void => {
      const target = e.target as Node
      if (button.current?.contains(target) || pop.current?.contains(target)) return
      setOpen(false)
    }
    // Esc closes the pop-up and nothing else: the screen under it stays open.
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      setOpen(false)
    }
    const close = (): void => setOpen(false)
    window.addEventListener('pointerdown', onDown, true)
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('resize', close)
    window.addEventListener('wheel', close, { passive: true })
    return () => {
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('resize', close)
      window.removeEventListener('wheel', close)
    }
  }, [open])

  return (
    <>
      <button
        ref={button}
        type="button"
        className={open ? 'hint-button is-on' : 'hint-button'}
        aria-label={label}
        aria-expanded={open}
        onClick={(e) => {
          // Inside a label, a click must not also tick its box.
          e.preventDefault()
          e.stopPropagation()
          setPlace(null)
          setOpen(!open)
        }}
      >
        ?
      </button>
      {open &&
        createPortal(
          <div
            ref={pop}
            className="hint-pop"
            role="note"
            style={place ? { left: place.left, top: place.top, width: place.width } : { left: 0, top: 0, width: WIDTH, visibility: 'hidden' }}
          >
            {children}
          </div>,
          document.body,
        )}
    </>
  )
}
