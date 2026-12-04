import { useEffect, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import type { Development } from '../engine/map/development.ts'
import type { GameMap } from '../engine/map/types.ts'
import { pixelsToCanvas, shrinkPixels, shrinkRows, shrunkRows } from '../render/mapImage.ts'
import type { MapImage } from '../render/mapImage.ts'
import type { MapView } from '../render/mapView.ts'
import { HEX_H, HEX_W, hexOriginX, hexOriginY } from '../render/pixelHex.ts'

interface Props {
  view: MapView
  map: GameMap
  image: MapImage
  development: Development
  /** The color of the nation holding each city, as a CSS color by the city's hex. A city not in it is free. */
  holders: ReadonlyMap<number, string>
}

/**
 * The whole world in miniature, with a frame showing the part on screen.
 * Click or drag on it to jump there.
 */
export function Minimap({ view, map, image, development, holders }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  /** The world shrunk to the size of the minimap, kept so that a change to the world shrinks only its own rows again. */
  const shrunk = useRef<{ pixels: Uint32Array; w: number; h: number; edition: number; small: HTMLCanvasElement } | null>(
    null,
  )

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let small: HTMLCanvasElement | null = null

    /** The world at the size of the minimap. */
    const shrink = (w: number, h: number): HTMLCanvasElement => {
      const last = shrunk.current
      if (last && last.pixels === image.pixels && last.w === w && last.h === h) {
        if (last.edition === image.edition) return last.small
        const smallCtx = last.small.getContext('2d')
        if (last.edition === image.edition - 1 && image.fresh && smallCtx) {
          // Part of the same picture has been painted again: shrink those rows only.
          for (const rect of image.fresh) {
            const [from, to] = shrunkRows(image, h, rect.top, rect.bottom)
            if (to <= from) continue
            const bytes = new Uint8ClampedArray(shrinkRows(image, w, h, from, to).buffer as ArrayBuffer)
            smallCtx.putImageData(new ImageData(bytes, w, to - from), 0, from)
          }
          last.edition = image.edition
          return last.small
        }
      }
      const made = pixelsToCanvas(shrinkPixels(image, w, h), w, h)
      shrunk.current = { pixels: image.pixels, w, h, edition: image.edition, small: made }
      return made
    }

    const draw = (): void => {
      if (!small) return
      const w = canvas.width
      const h = canvas.height
      ctx.drawImage(small, 0, 0)
      // Land the player has not seen stays dark here too.
      const fog = view.getFog()
      if (fog) ctx.drawImage(fog, 0, 0, w, h)
      const kx = w / image.width
      const ky = h / image.height
      // Cities show as dots, capitals larger: in the color of the nation that holds them, or white for a free city.
      const dot = Math.max(2, Math.round((window.devicePixelRatio || 1) * 1.5))
      for (const pass of [false, true]) {
        for (const city of development.cities) {
          if (city.capital !== pass || !view.knows(city.hex)) continue
          const col = city.hex % map.width
          const row = (city.hex - col) / map.width
          const size = city.capital ? dot + 1 : dot
          const cx = Math.round((hexOriginX(col, row) + HEX_W / 2) * kx - size / 2)
          const cy = Math.round((hexOriginY(row) + HEX_H / 2) * ky - size / 2)
          ctx.fillStyle = 'rgba(5, 8, 15, 0.85)'
          ctx.fillRect(cx - 1, cy - 1, size + 2, size + 2)
          ctx.fillStyle = holders.get(city.hex) ?? '#ffffff'
          ctx.fillRect(cx, cy, size, size)
        }
      }
      const rect = view.getView()
      if (!rect) return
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
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      small = shrink(w, h)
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
  }, [view, map, image, development, holders])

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
