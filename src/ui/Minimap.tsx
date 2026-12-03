import { useEffect, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { pixelsToCanvas, shrinkPixels } from '../render/mapImage.ts'
import type { MapImage } from '../render/mapImage.ts'
import type { MapView } from '../render/mapView.ts'

interface Props {
  view: MapView
  image: MapImage
}

/**
 * The whole world in miniature, with a frame showing the part on screen.
 * Click or drag on it to jump there.
 */
export function Minimap({ view, image }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let small: HTMLCanvasElement | null = null

    const draw = (): void => {
      if (!small) return
      const w = canvas.width
      const h = canvas.height
      ctx.drawImage(small, 0, 0)
      const rect = view.getView()
      if (!rect) return
      const kx = w / image.width
      const ky = h / image.height
      const frameW = Math.min(rect.width, image.width) * kx
      const frameH = Math.min(rect.height, image.height + 24) * ky
      const x = (rect.cx - rect.width / 2) * kx
      const y = (rect.cy - rect.height / 2) * ky
      const line = Math.max(1, Math.round(window.devicePixelRatio || 1))
      // On a wrapping world the frame can run off one side and back in the other.
      const shifts = image.wraps ? [-w, 0, w] : [0]
      for (const shift of shifts) {
        ctx.lineWidth = line * 3
        ctx.strokeStyle = 'rgba(5, 8, 15, 0.75)'
        ctx.strokeRect(x + shift, y, frameW, frameH)
        ctx.lineWidth = line
        ctx.strokeStyle = '#ffffff'
        ctx.strokeRect(x + shift, y, frameW, frameH)
      }
    }

    // Match the canvas to its size on screen, then shrink the world to fit it.
    const layout = (): void => {
      const box = canvas.getBoundingClientRect()
      const dpr = window.devicePixelRatio || 1
      const w = Math.max(1, Math.round(box.width * dpr))
      const h = Math.max(1, Math.round(box.height * dpr))
      if (!small || canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
        small = pixelsToCanvas(shrinkPixels(image, w, h), w, h)
      }
      draw()
    }

    const observer = new ResizeObserver(layout)
    observer.observe(canvas)
    const stop = view.onChange(draw)
    layout()
    return () => {
      observer.disconnect()
      stop()
    }
  }, [view, image])

  const jump = (e: ReactPointerEvent<HTMLCanvasElement>): void => {
    const box = e.currentTarget.getBoundingClientRect()
    if (box.width === 0 || box.height === 0) return
    view.centerOn(
      ((e.clientX - box.left) / box.width) * image.width,
      ((e.clientY - box.top) / box.height) * image.height,
    )
  }

  return (
    <div className="panel minimap">
      <canvas
        ref={canvasRef}
        aria-label="Minimap"
        style={{ aspectRatio: `${image.width} / ${image.height}` }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          jump(e)
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) jump(e)
        }}
      />
    </div>
  )
}
