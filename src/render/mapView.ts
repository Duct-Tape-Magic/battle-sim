/**
 * The map on screen.
 *
 * MapView shows a window of the painted world on a canvas and handles
 * everything you do to it: drag to move, wheel or pinch to zoom, hover and
 * tap to pick a hex. It knows nothing about the rest of the interface; the
 * interface listens to it.
 *
 * Zoom is always a whole number of screen pixels per art pixel (or exactly
 * one half, for the far-out view), so the pixel art never blurs. The view is
 * redrawn only when something changes, which is kind to phone batteries.
 */

import { clamp, mod } from '../engine/core/math.ts'
import type { GameMap } from '../engine/map/types.ts'
import { pixelsToCanvas } from './mapImage.ts'
import type { MapImage } from './mapImage.ts'
import { BACKDROP, css, rgba } from './palette.ts'
import {
  HEX_H,
  HEX_PIXELS,
  HEX_W,
  hexOriginX,
  hexOriginY,
  hexOutline,
  pixelToIndex,
  ROW_STEP,
} from './pixelHex.ts'

/** The part of the world on screen, in art pixels. */
export interface ViewRect {
  /** Centre of the view. */
  readonly cx: number
  readonly cy: number
  readonly width: number
  readonly height: number
}

/** A rectangle, measured from the top-left corner of the canvas. */
export interface Box {
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
}

export interface MapViewEvents {
  /** The mouse moved over a different hex (-1 when it leaves the map). */
  onHover?: (index: number) => void
  /** A hex was clicked or tapped (-1 for a tap off the map). */
  onTap?: (index: number) => void
}

/** Screen pixels per art pixel that the view may use. */
const ZOOM_STEPS = [0.5, 1, 2, 3, 4, 5, 6, 8, 10, 12, 16]
/** A hex is never drawn narrower or wider than this, in CSS pixels. */
const MIN_HEX_CSS = 8
const MAX_HEX_CSS = 132
/** How far past the top and bottom of the world the view may slide, in art pixels. */
const EDGE_MARGIN = 12
const GRID_COLOR = 'rgba(8, 14, 26, 0.3)'

export class MapView {
  private readonly canvas: HTMLCanvasElement
  private readonly ctx: CanvasRenderingContext2D
  private readonly events: MapViewEvents
  private readonly listeners = new Set<() => void>()

  private map: GameMap | null = null
  private image: MapImage | null = null

  // Camera: the art pixel at the centre of the screen, and the zoom.
  private camX = 0
  private camY = 0
  private scales: number[] = [1]
  private scaleIndex = 0
  private dpr = 1
  /** The zoom the player last chose, as CSS pixels per hex. Null until they choose. */
  private preferredHexCss: number | null = null
  private sized = false

  private gridOn = true
  private selected = -1
  private hover = -1
  /** Where the mouse is resting over the canvas, in canvas pixels. */
  private mouse: { x: number; y: number } | null = null
  /** The part of the canvas hidden behind a panel, in CSS pixels. */
  private cover: Box | null = null

  private frame = 0
  private destroyed = false

  // Input state.
  private readonly pointers = new Map<number, { x: number; y: number }>()
  private pressX = 0
  private pressY = 0
  private dragMoved = false
  private pinchDistance = 1
  private pinchScale = 1
  private gestureScale = 1
  private wheelSum = 0
  private wheelTime = 0

  private readonly resizeObserver: ResizeObserver
  private readonly gridPatterns = new Map<number, CanvasPattern>()
  private readonly hoverRing: HTMLCanvasElement
  private readonly selectRing: HTMLCanvasElement

  constructor(canvas: HTMLCanvasElement, events: MapViewEvents = {}) {
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) throw new Error('This browser cannot draw to a canvas.')
    this.canvas = canvas
    this.ctx = ctx
    this.events = events
    this.hoverRing = ringSprite(rgba(0xffffff, 170), rgba(0x0b1220, 70))
    this.selectRing = ringSprite(rgba(0xffffff, 255), rgba(0x0b1220, 200))

    canvas.addEventListener('pointerdown', this.onPointerDown)
    canvas.addEventListener('pointermove', this.onPointerMove)
    canvas.addEventListener('pointerup', this.onPointerUp)
    canvas.addEventListener('pointercancel', this.onPointerUp)
    canvas.addEventListener('pointerleave', this.onPointerLeave)
    canvas.addEventListener('wheel', this.onWheel, { passive: false })
    canvas.addEventListener('contextmenu', this.blockDefault)
    canvas.addEventListener('gesturestart', this.onGestureStart)
    canvas.addEventListener('gesturechange', this.onGestureChange)
    canvas.addEventListener('gestureend', this.blockDefault)

    // Keep the canvas exactly one canvas pixel per screen pixel.
    this.resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1]
      const dpr = window.devicePixelRatio || 1
      const exact = entry.devicePixelContentBoxSize?.[0]
      const width = exact ? exact.inlineSize : Math.round(entry.contentRect.width * dpr)
      const height = exact ? exact.blockSize : Math.round(entry.contentRect.height * dpr)
      this.resize(width, height, dpr)
    })
    try {
      this.resizeObserver.observe(canvas, { box: 'device-pixel-content-box' })
    } catch {
      this.resizeObserver.observe(canvas)
    }
  }

  /** Stop listening and drawing. Call when the canvas goes away. */
  destroy(): void {
    this.destroyed = true
    if (this.frame !== 0) cancelAnimationFrame(this.frame)
    this.frame = 0
    this.resizeObserver.disconnect()
    const canvas = this.canvas
    canvas.removeEventListener('pointerdown', this.onPointerDown)
    canvas.removeEventListener('pointermove', this.onPointerMove)
    canvas.removeEventListener('pointerup', this.onPointerUp)
    canvas.removeEventListener('pointercancel', this.onPointerUp)
    canvas.removeEventListener('pointerleave', this.onPointerLeave)
    canvas.removeEventListener('wheel', this.onWheel)
    canvas.removeEventListener('contextmenu', this.blockDefault)
    canvas.removeEventListener('gesturestart', this.onGestureStart)
    canvas.removeEventListener('gesturechange', this.onGestureChange)
    canvas.removeEventListener('gestureend', this.blockDefault)
    this.listeners.clear()
  }

  // -------------------------------------------------------------------------
  // What the interface can ask for
  // -------------------------------------------------------------------------

  /**
   * Show a world, looking at the given hex. Without one, the camera stays
   * where it was if the new world is the same size, and otherwise recentres.
   */
  setWorld(map: GameMap, image: MapImage, focusIndex = -1): void {
    const sameShape =
      this.image !== null && this.image.width === image.width && this.image.height === image.height
    this.map = map
    this.image = image
    this.hover = -1
    if (focusIndex >= 0 && focusIndex < map.width * map.height) {
      const col = focusIndex % map.width
      const row = (focusIndex - col) / map.width
      this.camX = hexOriginX(col, row) + HEX_W / 2
      this.camY = hexOriginY(row) + HEX_H / 2
    } else if (!sameShape) {
      this.camX = image.width / 2
      this.camY = image.height / 2
    }
    if (this.sized) {
      this.chooseScales()
      this.clampCamera()
    }
    this.invalidate()
  }

  setGrid(on: boolean): void {
    if (this.gridOn === on) return
    this.gridOn = on
    this.invalidate()
  }

  setSelected(index: number): void {
    if (this.selected === index) return
    this.selected = index
    this.invalidate()
  }

  /** Zoom in (positive) or out (negative) around the middle of the screen. */
  zoomBy(steps: number): void {
    this.zoomTo(this.scaleIndex + steps, this.canvas.width / 2, this.canvas.height / 2)
  }

  get canZoomIn(): boolean {
    return this.scaleIndex < this.scales.length - 1
  }

  get canZoomOut(): boolean {
    return this.scaleIndex > 0
  }

  /** Slide the view by a number of hexes. */
  panBy(hexesRight: number, hexesDown: number): void {
    this.camX += hexesRight * HEX_W
    this.camY += hexesDown * ROW_STEP
    this.clampCamera()
    this.invalidate()
  }

  /** Put an art pixel of the world at the centre of the screen. */
  centerOn(artX: number, artY: number): void {
    this.camX = artX
    this.camY = artY
    this.clampCamera()
    this.invalidate()
  }

  /**
   * Say which part of the canvas a panel is covering, in CSS pixels, or null
   * for none. A panel right across the bottom (the phone layout) lets the
   * world slide up from under it.
   */
  setCover(cover: Box | null): void {
    this.cover = cover
    this.clampCamera()
    this.invalidate()
  }

  /** The covered part of the canvas in canvas pixels. */
  private coverPixels(): Box | null {
    const c = this.cover
    if (!c) return null
    const k = this.dpr
    return { left: c.left * k, top: c.top * k, right: c.right * k, bottom: c.bottom * k }
  }

  /** Slide the view just enough that a hex is on screen and not behind the covering panel. */
  reveal(index: number): void {
    const map = this.map
    const image = this.image
    if (!map || !image || !this.sized || index < 0 || index >= map.width * map.height) return
    const s = this.scale
    const cw = this.canvas.width
    const ch = this.canvas.height
    const col = index % map.width
    const row = (index - col) / map.width

    // Centre of the hex on screen, using the nearest copy of a wrapping world.
    let dx = hexOriginX(col, row) + HEX_W / 2 - this.camX
    if (image.wraps) dx = mod(dx + image.width / 2, image.width) - image.width / 2
    const x = cw / 2 + dx * s
    const y = ch / 2 + (hexOriginY(row) + HEX_H / 2 - this.camY) * s
    const pad = 10 * this.dpr
    const halfW = (HEX_W * s) / 2 + pad
    const halfH = (HEX_H * s) / 2 + pad

    // First back onto the screen...
    let moveX = 0
    let moveY = 0
    if (x - halfW < 0) moveX = halfW - x
    else if (x + halfW > cw) moveX = cw - halfW - x
    if (y - halfH < 0) moveY = halfH - y
    else if (y + halfH > ch) moveY = ch - halfH - y

    // ...then out from under the panel, by the shortest way that stays on screen.
    const c = this.coverPixels()
    if (c) {
      const nx = x + moveX
      const ny = y + moveY
      const hidden = nx + halfW > c.left && nx - halfW < c.right && ny + halfH > c.top && ny - halfH < c.bottom
      if (hidden) {
        const options: { x: number; y: number }[] = []
        if (c.top - 2 * halfH >= 0) options.push({ x: 0, y: c.top - halfH - ny })
        if (c.right + 2 * halfW <= cw) options.push({ x: c.right + halfW - nx, y: 0 })
        if (c.left - 2 * halfW >= 0) options.push({ x: c.left - halfW - nx, y: 0 })
        if (c.bottom + 2 * halfH <= ch) options.push({ x: 0, y: c.bottom + halfH - ny })
        let best: { x: number; y: number } | null = null
        for (const option of options) {
          if (!best || Math.abs(option.x) + Math.abs(option.y) < Math.abs(best.x) + Math.abs(best.y)) {
            best = option
          }
        }
        if (best) {
          moveX += best.x
          moveY += best.y
        }
      }
    }
    if (moveX === 0 && moveY === 0) return
    this.camX -= moveX / s
    this.camY -= moveY / s
    this.clampCamera()
    this.invalidate()
  }

  /** The part of the world now on screen, or null before the first layout. */
  getView(): ViewRect | null {
    if (!this.image || !this.sized) return null
    const s = this.scale
    return { cx: this.camX, cy: this.camY, width: this.canvas.width / s, height: this.canvas.height / s }
  }

  /** Be told after every redraw. Returns a function that stops the calls. */
  onChange(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  // -------------------------------------------------------------------------
  // Camera
  // -------------------------------------------------------------------------

  private get scale(): number {
    return this.scales[this.scaleIndex]
  }

  private resize(width: number, height: number, dpr: number): void {
    if (this.destroyed || width <= 0 || height <= 0) return
    if (this.sized && width === this.canvas.width && height === this.canvas.height && dpr === this.dpr) {
      return
    }
    this.canvas.width = width
    this.canvas.height = height
    this.dpr = dpr
    this.sized = true
    this.gridPatterns.clear()
    this.chooseScales()
    this.clampCamera()
    // Resizing wipes a canvas, so repaint now rather than on the next frame.
    this.draw()
  }

  /** Work out which zoom steps suit this screen, and pick the one nearest the player's choice. */
  private chooseScales(): void {
    const dpr = this.dpr
    let list = ZOOM_STEPS.filter((s) => {
      const hexCss = (HEX_W * s) / dpr
      return hexCss >= MIN_HEX_CSS && hexCss <= MAX_HEX_CSS
    })
    // Never zoom out so far that a wrapping world would appear twice.
    const image = this.image
    if (image && image.wraps) {
      const wideEnough = list.filter((s) => image.width * s >= this.canvas.width)
      if (wideEnough.length > 0) list = wideEnough
    }
    if (list.length === 0) list = [1]

    const cssWidth = this.canvas.width / dpr
    const wanted = this.preferredHexCss ?? (cssWidth >= 720 ? 56 : 44)
    let best = 0
    let bestGap = Infinity
    for (let k = 0; k < list.length; k++) {
      const hexCss = (HEX_W * list[k]) / dpr
      const gap = Math.abs(Math.log(hexCss / wanted))
      if (gap < bestGap) {
        bestGap = gap
        best = k
      }
    }
    this.scales = list
    this.scaleIndex = best
  }

  private clampCamera(): void {
    const image = this.image
    if (!image) return
    const s = this.scale
    const viewW = this.canvas.width / s
    const viewH = this.canvas.height / s
    if (image.wraps) {
      this.camX = mod(this.camX, image.width)
    } else if (image.width + 2 * EDGE_MARGIN <= viewW) {
      this.camX = image.width / 2
    } else {
      this.camX = clamp(this.camX, viewW / 2 - EDGE_MARGIN, image.width - viewW / 2 + EDGE_MARGIN)
    }
    // A panel right across the bottom hides the map there, so the world may
    // slide up by the panel's height to bring its last rows into view.
    let lift = 0
    const cover = this.coverPixels()
    if (cover && cover.right - cover.left >= this.canvas.width * 0.7) {
      lift = Math.max(0, this.canvas.height - cover.top) / s
    }
    const lowest = viewH / 2 - EDGE_MARGIN
    const highest = image.height - viewH / 2 + EDGE_MARGIN + lift
    this.camY = lowest > highest ? (lowest + highest) / 2 : clamp(this.camY, lowest, highest)
  }

  /** Where art pixel (0, 0) lands on the canvas. Whole numbers keep the art crisp. */
  private originX(): number {
    return Math.round(this.canvas.width / 2 - this.camX * this.scale)
  }

  private originY(): number {
    return Math.round(this.canvas.height / 2 - this.camY * this.scale)
  }

  /** The hex under a point on the canvas, or -1. */
  private indexAt(x: number, y: number): number {
    if (!this.map) return -1
    const s = this.scale
    return pixelToIndex(this.map, (x - this.originX()) / s, (y - this.originY()) / s)
  }

  /** Change zoom step while keeping the world point under (x, y) where it is. */
  private zoomTo(index: number, x: number, y: number): void {
    const next = clamp(Math.round(index), 0, this.scales.length - 1)
    if (next === this.scaleIndex || !this.image) return
    const before = this.scale
    const artX = (x - this.originX()) / before
    const artY = (y - this.originY()) / before
    this.scaleIndex = next
    const after = this.scale
    this.camX = artX - (x - this.canvas.width / 2) / after
    this.camY = artY - (y - this.canvas.height / 2) / after
    this.preferredHexCss = (HEX_W * after) / this.dpr
    this.clampCamera()
    this.invalidate()
  }

  // -------------------------------------------------------------------------
  // Drawing
  // -------------------------------------------------------------------------

  private invalidate(): void {
    if (this.frame !== 0 || this.destroyed || !this.sized) return
    this.frame = requestAnimationFrame(() => {
      this.frame = 0
      this.draw()
    })
  }

  private draw(): void {
    const { ctx, canvas } = this
    const cw = canvas.width
    const ch = canvas.height
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = css(BACKDROP)
    ctx.fillRect(0, 0, cw, ch)

    const image = this.image
    if (image) {
      const s = this.scale
      const ox = this.originX()
      const oy = this.originY()
      const mapW = image.width * s
      const mapH = image.height * s

      // The world may have moved under a resting mouse.
      if (this.mouse && this.pointers.size === 0) {
        const under = this.indexAt(this.mouse.x, this.mouse.y)
        if (under !== this.hover) {
          this.hover = under
          this.events.onHover?.(under)
        }
      }

      // Where each copy of the world starts. A wrapping world repeats sideways.
      const copies: number[] = []
      if (image.wraps) {
        let x = ox % mapW
        if (x > 0) x -= mapW
        for (; x < cw; x += mapW) copies.push(x)
      } else {
        copies.push(ox)
      }

      ctx.imageSmoothingEnabled = s < 1
      for (const x of copies) ctx.drawImage(image.canvas, x, oy, mapW, mapH)

      if (this.gridOn && s >= 1) {
        const top = Math.max(0, oy)
        const bottom = Math.min(ch, oy + mapH)
        const left = image.wraps ? 0 : Math.max(0, ox)
        const right = image.wraps ? cw : Math.min(cw, ox + mapW)
        if (bottom > top && right > left) {
          ctx.save()
          ctx.beginPath()
          ctx.rect(left, top, right - left, bottom - top)
          ctx.clip()
          ctx.translate(ox, oy)
          ctx.fillStyle = this.gridPattern(s)
          ctx.fillRect(left - ox, top - oy, right - left, bottom - top)
          ctx.restore()
        }
      }

      ctx.imageSmoothingEnabled = s < 1
      if (this.hover >= 0 && this.hover !== this.selected) {
        this.drawRing(this.hoverRing, this.hover, copies, oy, s)
      }
      if (this.selected >= 0) this.drawRing(this.selectRing, this.selected, copies, oy, s)
    }

    for (const listener of this.listeners) listener()
  }

  private drawRing(
    ring: HTMLCanvasElement,
    index: number,
    copies: readonly number[],
    oy: number,
    s: number,
  ): void {
    const map = this.map
    if (!map || index >= map.width * map.height) return
    const col = index % map.width
    const row = (index - col) / map.width
    const y = oy + hexOriginY(row) * s
    for (const start of copies) {
      const x = start + hexOriginX(col, row) * s
      if (x + HEX_W * s < 0 || x > this.canvas.width) continue
      this.ctx.drawImage(ring, x, y, HEX_W * s, HEX_H * s)
    }
    // A hex that straddles the seam also shows at the far left of the screen.
    const image = this.image
    if (image && image.wraps && hexOriginX(col, row) + HEX_W > image.width) {
      const x = copies[0] + (hexOriginX(col, row) - image.width) * s
      if (x + HEX_W * s >= 0) this.ctx.drawImage(ring, x, y, HEX_W * s, HEX_H * s)
    }
  }

  /** The hex grid as a repeating pattern, drawn for one zoom step. */
  private gridPattern(s: number): CanvasPattern {
    const cached = this.gridPatterns.get(s)
    if (cached) return cached
    // The grid repeats every hex sideways and every two rows downward.
    const tileW = HEX_W
    const tileH = ROW_STEP * 2
    const helper = { width: 8, height: 8, wrap: true }
    const cellAt = (x: number, y: number): number =>
      pixelToIndex(helper, x + HEX_W * 2, y + ROW_STEP * 4)
    const tile = document.createElement('canvas')
    tile.width = tileW * s
    tile.height = tileH * s
    const tileCtx = tile.getContext('2d')
    if (!tileCtx) throw new Error('This browser cannot draw to a canvas.')
    tileCtx.fillStyle = GRID_COLOR
    for (let y = 0; y < tileH; y++) {
      for (let x = 0; x < tileW; x++) {
        const here = cellAt(x, y)
        // A line runs wherever the pixel to the right or below is another hex.
        if (cellAt(x + 1, y) !== here || cellAt(x, y + 1) !== here) {
          tileCtx.fillRect(x * s, y * s, s, s)
        }
      }
    }
    const pattern = this.ctx.createPattern(tile, 'repeat')
    if (!pattern) throw new Error('This browser cannot draw patterns.')
    this.gridPatterns.set(s, pattern)
    return pattern
  }

  // -------------------------------------------------------------------------
  // Input
  // -------------------------------------------------------------------------

  /** Where a pointer is, in canvas pixels. */
  private position(e: MouseEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) * this.canvas.width) / (rect.width || 1),
      y: ((e.clientY - rect.top) * this.canvas.height) / (rect.height || 1),
    }
  }

  private setHover(index: number): void {
    if (index === this.hover) return
    this.hover = index
    this.events.onHover?.(index)
    this.invalidate()
  }

  private pinch(): { x: number; y: number; distance: number } {
    const [a, b] = [...this.pointers.values()]
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
    }
  }

  private readonly onPointerDown = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if (this.pointers.size >= 2) return
    const p = this.position(e)
    this.pointers.set(e.pointerId, p)
    try {
      this.canvas.setPointerCapture(e.pointerId)
    } catch {
      // The pointer is already gone; nothing to hold on to.
    }
    if (this.pointers.size === 1) {
      this.pressX = p.x
      this.pressY = p.y
      this.dragMoved = false
    } else {
      // A second finger: this is a pinch, not a tap.
      this.dragMoved = true
      this.pinchDistance = this.pinch().distance
      this.pinchScale = this.scale
    }
    if (e.pointerType !== 'mouse') {
      this.mouse = null
      this.setHover(-1)
    }
  }

  private readonly onPointerMove = (e: PointerEvent): void => {
    const p = this.position(e)
    const held = this.pointers.get(e.pointerId)
    if (!held) {
      if (e.pointerType === 'mouse') {
        this.mouse = p
        this.setHover(this.indexAt(p.x, p.y))
      }
      return
    }
    if (e.pointerType === 'mouse') this.mouse = p

    if (this.pointers.size === 1) {
      if (!this.dragMoved) {
        // Small wobbles during a click or tap do not count as a drag.
        const slop = (e.pointerType === 'mouse' ? 4 : 10) * this.dpr
        if (Math.hypot(p.x - this.pressX, p.y - this.pressY) < slop) return
        this.dragMoved = true
        this.canvas.style.cursor = 'grabbing'
      } else {
        const s = this.scale
        this.camX -= (p.x - held.x) / s
        this.camY -= (p.y - held.y) / s
      }
      held.x = p.x
      held.y = p.y
    } else {
      const before = this.pinch()
      held.x = p.x
      held.y = p.y
      const after = this.pinch()
      const s = this.scale
      this.camX -= (after.x - before.x) / s
      this.camY -= (after.y - before.y) / s
      const index = this.stepToward((this.pinchScale * after.distance) / this.pinchDistance)
      if (index !== this.scaleIndex) this.zoomTo(index, after.x, after.y)
    }
    this.clampCamera()
    this.invalidate()
  }

  /**
   * The zoom step to use while a pinch asks for a given scale. The view moves
   * to the next step once the fingers are most of the way there, which stops
   * it flickering between two steps.
   */
  private stepToward(target: number): number {
    const scales = this.scales
    let index = this.scaleIndex
    while (index + 1 < scales.length && target > scales[index] * Math.pow(scales[index + 1] / scales[index], 0.6)) {
      index++
    }
    while (index > 0 && target < scales[index] * Math.pow(scales[index - 1] / scales[index], 0.6)) {
      index--
    }
    return index
  }

  // Safari on a Mac reports a trackpad pinch through its own gesture events.
  private readonly onGestureStart = (e: Event): void => {
    e.preventDefault()
    this.gestureScale = this.scale
  }

  private readonly onGestureChange = (e: Event): void => {
    e.preventDefault()
    // Fingers on a touch screen are already handled as pointers.
    if (this.pointers.size > 0) return
    const factor = (e as Event & { scale?: number }).scale
    if (typeof factor !== 'number' || !(factor > 0)) return
    const index = this.stepToward(this.gestureScale * factor)
    const at = this.mouse ?? { x: this.canvas.width / 2, y: this.canvas.height / 2 }
    if (index !== this.scaleIndex) this.zoomTo(index, at.x, at.y)
  }

  private readonly onPointerUp = (e: PointerEvent): void => {
    if (!this.pointers.has(e.pointerId)) return
    this.pointers.delete(e.pointerId)
    try {
      this.canvas.releasePointerCapture(e.pointerId)
    } catch {
      // Already released.
    }
    if (this.pointers.size === 0) {
      this.canvas.style.cursor = ''
      if (!this.dragMoved && e.type === 'pointerup') {
        this.events.onTap?.(this.indexAt(this.pressX, this.pressY))
      }
    } else {
      // One finger of a pinch lifted: the other carries on as a drag.
      this.dragMoved = true
    }
  }

  private readonly onPointerLeave = (e: PointerEvent): void => {
    if (this.pointers.has(e.pointerId)) return
    this.mouse = null
    this.setHover(-1)
  }

  private readonly onWheel = (e: WheelEvent): void => {
    e.preventDefault()
    const now = performance.now()
    if (now - this.wheelTime > 300) this.wheelSum = 0
    this.wheelTime = now
    const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 300 : 1
    this.wheelSum += e.deltaY * unit
    // A trackpad pinch arrives as small wheel steps with the Ctrl flag set.
    const notch = e.ctrlKey ? 30 : 100
    const p = this.position(e)
    while (this.wheelSum <= -notch) {
      this.wheelSum += notch
      this.zoomTo(this.scaleIndex + 1, p.x, p.y)
    }
    while (this.wheelSum >= notch) {
      this.wheelSum -= notch
      this.zoomTo(this.scaleIndex - 1, p.x, p.y)
    }
    this.mouse = p
    this.setHover(this.indexAt(p.x, p.y))
  }

  /** Stops the browser's own response: the right-click menu, or zooming the whole page. */
  private readonly blockDefault = (e: Event): void => {
    e.preventDefault()
  }
}

/** A hex-shaped ring: the outer row of pixels in one colour, the next row in another. */
function ringSprite(outer: number, inner: number): HTMLCanvasElement {
  const pixels = new Uint32Array(HEX_PIXELS)
  const [outerRing, innerRing] = hexOutline()
  for (let k = 0; k < innerRing.length; k += 2) pixels[innerRing[k + 1] * HEX_W + innerRing[k]] = inner
  for (let k = 0; k < outerRing.length; k += 2) pixels[outerRing[k + 1] * HEX_W + outerRing[k]] = outer
  return pixelsToCanvas(pixels, HEX_W, HEX_H)
}
