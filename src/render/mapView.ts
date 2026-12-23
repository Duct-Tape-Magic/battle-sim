/**
 * The map on screen.
 *
 * MapView shows a window of the painted world on a canvas and handles
 * everything you do to it: a two-finger swipe (or the scroll wheel, or a
 * finger on a touch screen) to move, hover and click to pick a hex. It knows
 * nothing about the rest of the interface; the interface listens to it.
 *
 * The view does not zoom. It always shows about the same number of hexes,
 * drawn at a whole number of screen pixels per art pixel so the pixel art
 * never blurs. It is redrawn only when something changes, which is kind to
 * phone batteries; the one thing that keeps it drawing is a selected unit,
 * whose green ring turns, or a unit on the march. A riot in a city on screen
 * redraws it only as often as its picture changes.
 */

import { clamp, mod } from '../engine/core/math.ts'
import type { GameMap } from '../engine/map/types.ts'
import { pixelsToCanvas } from './mapImage.ts'
import type { MapImage } from './mapImage.ts'
import { BACKDROP, css, rgba } from './palette.ts'
import type { PixelList } from './pixelHex.ts'
import {
  HEX_H,
  HEX_PIXELS,
  HEX_W,
  hexOriginX,
  hexOriginY,
  hexOutline,
  inHex,
  pixelToIndex,
  ROW_STEP,
} from './pixelHex.ts'
import { RIOT_FRAME, RIOT_FRAMES, riotPixels } from './riotArt.ts'
import { viewScale } from './viewScale.ts'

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

/** A name written on the map, under a hex. */
export interface MapLabel {
  readonly hex: number
  readonly text: string
  /** Larger, and in gold: a capital. */
  readonly major: boolean
}

/** A unit, or the top of a stack, to draw on a hex. */
export interface MapUnit {
  readonly hex: number
  /** Its picture, the size of a hex in art pixels. */
  readonly picture: HTMLCanvasElement
  /** An aircraft in the air: drawn a little above the hex, over whatever stands on it. */
  readonly raised?: boolean
}

/** How far above its hex an aircraft in the air is drawn, in art pixels. */
const AIR_LIFT = 7

/** How the selected hex is shown: a plain white ring, or the turning green ring of a selected unit. */
export type SelectionStyle = 'hex' | 'unit'

export interface MapViewEvents {
  /** The mouse moved over a different hex (-1 when it leaves the map). */
  onHover?: (index: number) => void
  /** A hex was clicked or tapped (-1 for a tap off the map). */
  onTap?: (index: number) => void
  /**
   * A hex was clicked or tapped a second time, straight after the first. The
   * first click has been told as a tap already; the second is told here in
   * its place (or as another tap, if nobody listens for this).
   */
  onDoubleTap?: (index: number) => void
  /** A hex was right-clicked, or pressed and held on a touch screen. */
  onAltTap?: (index: number) => void
}

/** The color of land nobody has seen yet. */
const UNEXPLORED = 0x04060b

/** How far past the top and bottom of the world the view may slide, in art pixels. */
const EDGE_MARGIN = 12
/** A hex the game turns to is left where it is on screen if it is at least this share of the way in from every edge. */
const FOCUS_MARGIN = 0.2
const NOTHING = (): void => {}
const GRID_COLOR = 'rgba(8, 14, 26, 0.3)'
const LABEL_FONT = "ui-monospace, 'SF Mono', 'Cascadia Mono', 'Segoe UI Mono', Menlo, Consolas, monospace"
const LABEL_EDGE = 'rgba(8, 14, 26, 0.92)'
/** "The mouse button is up." Not -1, which means a press that missed the map. */
const NO_PRESS = -2
/** How long a finger must rest on a hex to count as press-and-hold, in milliseconds. */
const HOLD_TIME = 450
/** Two clicks on a hex no further apart than this, in milliseconds, are a double click. */
export const DOUBLE_TIME = 400

/** The green ring round a selected unit: one turn of its bright part, in milliseconds. */
const SPIN_PERIOD = 1500
/** How much of the ring the bright part and its fading tail cover. */
const SPIN_TAIL = 0.4
const SPIN_LEVELS = 8
/** Outer row of the ring, from its resting green to the bright head; then the inner row. */
const SPIN_OUTER = shades(0x25e04f, 0xf4fff6, SPIN_LEVELS)
const SPIN_INNER = shades(0x0f8a36, 0xb8ffc8, SPIN_LEVELS)
/** How long a marching unit takes over each hex, in milliseconds. */
const MARCH_PER_HEX = 95
/**
 * How long the view takes to glide to a new place, in milliseconds: every
 * change of the view but a drag and the scroll wheel, which the hand moves
 * itself (the user's number, 12 December 2026).
 */
export const SLIDE_TIME = 500

/** The red ring round an enemy the selected unit may attack: one beat of its glow, in milliseconds. */
const TARGET_PERIOD = 900
/** Its outer row, from deep red to white-hot. A dark inner row keeps it clear of a red unit. */
const TARGET_OUTER = [0xc81e12, 0xdc2e1e, 0xee4630, 0xff6248, 0xff846a, 0xffa890, 0xffcbb8, 0xffe9df]
const TARGET_INNER = 0x2a0505

/** A fight, in milliseconds: the attacker runs at the other hex, the loser goes up in a burst, the winner steps back. */
const CLASH_LUNGE = 170
const CLASH_BURST = 380
const CLASH_RETURN = 150
/** How far toward the other hex the attacker runs, as a share of the way. */
const CLASH_REACH = 0.42
/** How long each picture of the burst shows, in milliseconds. */
const BURST_FRAME = 70

export class MapView {
  private readonly canvas: HTMLCanvasElement
  private readonly ctx: CanvasRenderingContext2D
  private readonly events: MapViewEvents
  private readonly listeners = new Set<() => void>()

  private map: GameMap | null = null
  private image: MapImage | null = null

  // Camera: the art pixel at the centre of the screen.
  private camX = 0
  private camY = 0
  /** Screen pixels per art pixel. Fixed by the size of the screen, never by the player. */
  private scale = 1
  private dpr = 1
  private sized = false
  /** The hex the view was asked to go to before it had a size, or -1: it goes there once it has one. */
  private askedFor = -1

  private gridOn = true
  private labels: readonly MapLabel[] = []
  private selected = -1
  private selectedStyle: SelectionStyle = 'hex'
  private units: readonly MapUnit[] = []
  /** Hexes marked as places the selected unit may go. */
  private marks: readonly number[] = []
  /** The bases the selected aircraft may land at: ringed over the units that stand there already. */
  private bases: readonly number[] = []
  /** A unit sliding along its path. */
  private march: {
    picture: HTMLCanvasElement
    path: readonly number[]
    /** Milliseconds over each hex. */
    perHex: number
    start: number
    done: () => void
    /** It has reached the end and `done` has been called; it waits there for the next setUnits. */
    arrived: boolean
  } | null = null
  /** Hexes marked as ones the selected unit may attack. */
  private targets: readonly number[] = []
  /** The cities in disorder: a riot plays over each. */
  private riots: readonly number[] = []
  private riotTimer = 0
  /** 1 on every hex the player has seen, or null when the whole world is known. */
  private explored: Uint8Array | null = null
  /** The fog: a picture the size of the world, dark over every hex not yet seen. */
  private fog: HTMLCanvasElement | null = null
  private readonly fogHex: HTMLCanvasElement
  /** A fight being played out. */
  private clash: {
    attacker: HTMLCanvasElement
    /** The defender's hex as it was drawn before the fight. */
    defender: HTMLCanvasElement
    /** The defender's hex after the fight, or null if nobody is left on it. */
    after: HTMLCanvasElement | null
    from: number
    to: number
    won: boolean
    /** The attacker lost and came to no harm: an aircraft that a ground unit or a ship drove off. Nobody falls. */
    spared: boolean
    start: number
    done: () => void
    /** It has played out and `done` has been called; both hexes wait for the next setUnits. */
    over: boolean
    /** How far toward the other hex the attacker runs, as a part of the way: less for a hex that is not beside it, so that a ship that shells the land stays on the water. */
    reach: number
  } | null = null
  /** The view sliding to a place, in art pixels: from where it was by `dx` and `dy`. */
  private slide: { fromX: number; fromY: number; dx: number; dy: number; start: number; done: () => void } | null = null
  /** Something other than the turning ring changed since the last redraw. */
  private changed = true
  private hover = -1
  /** Where the mouse is resting over the canvas, in canvas pixels. */
  private mouse: { x: number; y: number } | null = null
  /** The part of the canvas hidden behind a panel, in CSS pixels. */
  private cover: Box | null = null

  private frame = 0
  private destroyed = false

  // Input state. Fingers and pens drag the map; a mouse only points and clicks.
  private readonly pointers = new Map<number, { x: number; y: number }>()
  private pressX = 0
  private pressY = 0
  private dragMoved = false
  /** The hex the mouse button went down on, or NO_PRESS while the button is up. */
  private mousePress = NO_PRESS
  /** The same for the right button. */
  private altPress = NO_PRESS
  /** The hex last clicked or tapped and when, to tell a double click. */
  private lastTap = NO_PRESS
  private lastTapAt = 0
  /** The timer that turns a resting finger into press-and-hold, or 0. */
  private holdTimer = 0
  /** The finger now down has already counted as press-and-hold, so lifting it is not a tap. */
  private held = false

  private readonly resizeObserver: ResizeObserver
  private readonly gridPatterns = new Map<number, CanvasPattern>()
  private readonly hoverRing: HTMLCanvasElement
  private readonly selectRing: HTMLCanvasElement
  private readonly markSprite: HTMLCanvasElement
  /** The mark for a base an aircraft can land at: a ring, since a base has units standing on it. */
  private readonly baseRing: HTMLCanvasElement
  /** The ring round a unit that may be attacked, from its dimmest to its brightest. */
  private readonly targetRings: readonly HTMLCanvasElement[]
  private readonly bursts: readonly HTMLCanvasElement[]
  /** The pictures of a riot, drawn when the first city riots. */
  private riotSprites: readonly HTMLCanvasElement[] = []
  private readonly spinRings: readonly PixelList[]

  constructor(canvas: HTMLCanvasElement, events: MapViewEvents = {}) {
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) throw new Error('This browser cannot draw to a canvas.')
    this.canvas = canvas
    this.ctx = ctx
    this.events = events
    this.hoverRing = ringSprite(rgba(0xffffff, 170), rgba(0x0b1220, 70))
    this.selectRing = ringSprite(rgba(0xffffff, 255), rgba(0x0b1220, 200))
    this.markSprite = markSprite()
    this.baseRing = ringSprite(rgba(0x6ff08f, 255), rgba(0x0b1220, 200))
    this.fogHex = solidHex(rgba(UNEXPLORED, 255))
    this.targetRings = TARGET_OUTER.map((color) => ringSprite(rgba(color, 255), rgba(TARGET_INNER, 235)))
    this.bursts = [burstSprite(0), burstSprite(1)]
    this.spinRings = hexOutline().map(aroundTheHex)

    canvas.addEventListener('pointerdown', this.onPointerDown)
    canvas.addEventListener('pointermove', this.onPointerMove)
    canvas.addEventListener('pointerup', this.onPointerUp)
    canvas.addEventListener('pointercancel', this.onPointerUp)
    canvas.addEventListener('pointerleave', this.onPointerLeave)
    canvas.addEventListener('wheel', this.onWheel, { passive: false })
    canvas.addEventListener('contextmenu', this.blockDefault)
    // Safari's own pinch events: swallowed, so a pinch cannot zoom the page.
    canvas.addEventListener('gesturestart', this.blockDefault)
    canvas.addEventListener('gesturechange', this.blockDefault)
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
    this.cancelHold()
    if (this.frame !== 0) cancelAnimationFrame(this.frame)
    this.frame = 0
    window.clearTimeout(this.riotTimer)
    this.resizeObserver.disconnect()
    const canvas = this.canvas
    canvas.removeEventListener('pointerdown', this.onPointerDown)
    canvas.removeEventListener('pointermove', this.onPointerMove)
    canvas.removeEventListener('pointerup', this.onPointerUp)
    canvas.removeEventListener('pointercancel', this.onPointerUp)
    canvas.removeEventListener('pointerleave', this.onPointerLeave)
    canvas.removeEventListener('wheel', this.onWheel)
    canvas.removeEventListener('contextmenu', this.blockDefault)
    canvas.removeEventListener('gesturestart', this.blockDefault)
    canvas.removeEventListener('gesturechange', this.blockDefault)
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
    // The same world with part of its picture painted again: nothing else about the view changes.
    const sameWorld = sameShape && this.map === map
    this.map = map
    this.image = image
    if (!sameWorld) this.hover = -1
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
      this.chooseScale()
      this.clampCamera()
    }
    if (!sameWorld || !this.fog) this.paintFog()
    this.invalidate()
  }

  /**
   * Hide the land the player has not seen: `explored` holds 1 for every hex
   * that is known. Null shows the whole world.
   */
  setFog(explored: Uint8Array | null): void {
    if (this.explored === explored) return
    this.explored = explored
    this.paintFog()
    this.invalidate()
  }

  /** The fog as a picture the size of the world in art pixels, or null when there is none. */
  getFog(): HTMLCanvasElement | null {
    return this.fog
  }

  /** Has the player seen this hex? */
  knows(index: number): boolean {
    return !this.explored || this.explored[index] === 1
  }

  private paintFog(): void {
    const { map, image, explored } = this
    if (!map || !image || !explored || explored.length !== map.width * map.height) {
      this.fog = null
      return
    }
    let fog = this.fog
    if (!fog || fog.width !== image.width || fog.height !== image.height) {
      fog = document.createElement('canvas')
      fog.width = image.width
      fog.height = image.height
      this.fog = fog
    }
    const ctx = fog.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, fog.width, fog.height)
    for (let index = 0; index < explored.length; index++) {
      if (explored[index] === 1) continue
      const col = index % map.width
      const row = (index - col) / map.width
      const x = hexOriginX(col, row)
      const y = hexOriginY(row)
      ctx.drawImage(this.fogHex, x, y)
      // A hex that straddles the seam of a wrapping world also shows at the far left.
      if (image.wraps && x + HEX_W > image.width) ctx.drawImage(this.fogHex, x - image.width, y)
    }
  }

  setGrid(on: boolean): void {
    if (this.gridOn === on) return
    this.gridOn = on
    this.invalidate()
  }

  /** The names to write on the map. An empty list writes none. */
  setLabels(labels: readonly MapLabel[]): void {
    this.labels = labels
    this.invalidate()
  }

  /** The selected hex, or -1. A selected unit gets the turning green ring. */
  setSelected(index: number, style: SelectionStyle = 'hex'): void {
    if (this.selected === index && this.selectedStyle === style) return
    this.selected = index
    this.selectedStyle = style
    this.invalidate()
  }

  /** The units to draw: one entry for each hex that holds any. */
  setUnits(units: readonly MapUnit[]): void {
    this.units = units
    // The unit that was marching, or that fought, is now among them.
    if (this.march?.arrived) this.march = null
    if (this.clash?.over) this.clash = null
    this.invalidate()
  }

  /**
   * Mark the hexes the selected unit may move to. An empty list marks none.
   * `bases` are ringed on top of the units there: where the selected
   * aircraft may land, units of its side stand already.
   */
  setMarks(hexes: readonly number[], bases: readonly number[] = []): void {
    if (this.marks.length === 0 && hexes.length === 0 && this.bases.length === 0 && bases.length === 0) return
    this.marks = hexes
    this.bases = bases
    this.invalidate()
  }

  /** The cities in disorder: a riot plays over each of them. */
  setRiots(hexes: readonly number[]): void {
    if (this.riots.length === 0 && hexes.length === 0) return
    this.riots = hexes
    if (this.riotSprites.length === 0) this.riotSprites = Array.from({ length: RIOT_FRAMES }, (_, frame) => pixelsToCanvas(riotPixels(frame), HEX_W, HEX_H))
    this.invalidate()
  }

  /** Mark the hexes the selected unit may attack. An empty list marks none. */
  setTargets(hexes: readonly number[]): void {
    if (this.targets.length === 0 && hexes.length === 0) return
    this.targets = hexes
    this.invalidate()
  }

  /**
   * Play out a fight that has already been decided, then call `done`. The
   * attacker runs at the defender's hex; the loser goes up in a burst; an
   * attacker that won steps back. `attacker` is the picture of the attacking
   * unit, `defender` the picture of the other hex before the fight and
   * `after` its picture once the fight is over (null if nobody is left).
   *
   * The caller keeps showing the units as they stood before the fight, with
   * the attacker left out, and hands over the new ones from `done`. Until
   * then the view draws the attacker and the defender's hex by itself.
   */
  playClash(
    attacker: HTMLCanvasElement,
    defender: HTMLCanvasElement,
    after: HTMLCanvasElement | null,
    from: number,
    to: number,
    won: boolean,
    done: () => void,
    spared = false,
    far = 1,
  ): void {
    this.endMarch()
    this.endClash()
    if (!this.sized) {
      done()
      return
    }
    this.clash = { attacker, defender, after, from, to, won, spared: !won && spared, start: performance.now(), done, over: false, reach: CLASH_REACH / Math.max(1, far) }
    this.invalidate()
  }

  private endClash(): void {
    const clash = this.clash
    if (!clash) return
    this.clash = null
    if (!clash.over) clash.done()
  }

  /**
   * Slide a unit's picture along a path of hexes, then call `done`. The
   * caller leaves the unit out of setUnits until then. A march still under
   * way is finished at once. `perHex` is the time it takes over each hex.
   */
  playMarch(picture: HTMLCanvasElement, path: readonly number[], done: () => void, perHex = MARCH_PER_HEX): void {
    this.endMarch()
    this.endClash()
    if (path.length < 2 || !this.sized) {
      done()
      return
    }
    this.march = { picture, path, perHex, start: performance.now(), done, arrived: false }
    this.invalidate()
  }

  /** Finish at once whatever is playing out on the map: the glide, then the march or the fight that waited for it. */
  hurry(): void {
    this.stopSlide()
    this.endMarch()
    this.endClash()
  }

  private endMarch(): void {
    const march = this.march
    if (!march) return
    this.march = null
    if (!march.arrived) march.done()
  }

  /** Glide the view by a number of hexes: from where a glide still under way was going, so that key presses add up. */
  panBy(hexesRight: number, hexesDown: number): void {
    const going = this.slide
    const fromX = going ? going.fromX + going.dx : this.camX
    const fromY = going ? going.fromY + going.dy : this.camY
    this.glideTo(fromX + hexesRight * HEX_W, fromY + hexesDown * ROW_STEP)
  }

  /** Glide the view to put an art pixel of the world at the centre of the screen. */
  centerOn(artX: number, artY: number): void {
    this.glideTo(artX, artY)
  }

  /**
   * Glide the view to a place, given as the art pixel at the centre of the
   * screen: as near it as the edges of the world allow, and the short way
   * round a world that wraps.
   */
  private glideTo(artX: number, artY: number, done?: () => void): void {
    const image = this.image
    if (!image || !this.sized) {
      this.stopSlide()
      done?.()
      return
    }
    const fromX = this.camX
    const fromY = this.camY
    this.camX = artX
    this.camY = artY
    this.clampCamera()
    let dx = this.camX - fromX
    if (image.wraps) dx = mod(dx + image.width / 2, image.width) - image.width / 2
    const dy = this.camY - fromY
    this.camX = fromX
    this.camY = fromY
    this.glideBy(dx, dy, done)
  }

  /** Glide the view by so many art pixels, and call `done` on arriving: at once if there is nowhere to go. */
  private glideBy(dx: number, dy: number, done?: () => void): void {
    const going = this.slide
    // Already on its way to that very place, and nobody new waits for it: it goes on as it was.
    if (going && !done && Math.abs(going.fromX + going.dx - this.camX - dx) < 0.5 && Math.abs(going.fromY + going.dy - this.camY - dy) < 0.5) return
    this.stopSlide()
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) {
      done?.()
      return
    }
    this.slide = { fromX: this.camX, fromY: this.camY, dx, dy, start: performance.now(), done: done ?? NOTHING }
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

  /**
   * Slide the view just enough that a hex is on screen and not behind the
   * covering panel. With `around`, that many hexes on every side of it are
   * brought on screen too, as far as the screen has room for them.
   */
  reveal(index: number, around = 0): void {
    const map = this.map
    const image = this.image
    if (!map || !image || !this.sized || index < 0 || index >= map.width * map.height) return
    // Reckoned from where the view will come to rest: a glide under way that will show the hex is left alone.
    const rest = this.rest()
    const move = this.from(rest, () => this.revealShift(index, around))
    if (move) this.glideTo(rest.x - move.x, rest.y - move.y)
  }

  /** How far the picture must move on the canvas, in canvas pixels, for `reveal`; null if it need not. */
  private revealShift(index: number, around: number): { x: number; y: number } | null {
    const map = this.map
    const image = this.image
    if (!map || !image) return null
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

    // First back onto the screen, with the room asked for round it...
    const roomW = Math.min(halfW + around * HEX_W * s, cw / 2)
    const roomH = Math.min(halfH + around * ROW_STEP * s, ch / 2)
    let moveX = 0
    let moveY = 0
    if (x - roomW < 0) moveX = roomW - x
    else if (x + roomW > cw) moveX = cw - roomW - x
    if (y - roomH < 0) moveY = roomH - y
    else if (y + roomH > ch) moveY = ch - roomH - y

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
    return moveX === 0 && moveY === 0 ? null : { x: moveX / s, y: moveY / s }
  }

  /** Where the view is, or where the glide under way will leave it. */
  private rest(): { x: number; y: number } {
    const going = this.slide
    return going ? { x: going.fromX + going.dx, y: going.fromY + going.dy } : { x: this.camX, y: this.camY }
  }

  /** Reckon something as if the view stood at a place. */
  private from<T>(place: { x: number; y: number }, reckon: () => T): T {
    const x = this.camX
    const y = this.camY
    this.camX = place.x
    this.camY = place.y
    this.clampCamera()
    const out = reckon()
    this.camX = x
    this.camY = y
    return out
  }

  /**
   * Go to a hex, as the game does when it turns to the next unit: if the hex
   * is off screen, behind the covering panel or near an edge, the view
   * moves to put it in the middle of the part of the screen that no panel
   * covers. A hex already well inside that part is left where it is, unless
   * `always`.
   */
  focus(index: number, always = false): void {
    if (!this.sized) {
      this.askedFor = index
      return
    }
    // Reckoned from where the view will come to rest: a glide under way that will leave the hex well in view goes on.
    const rest = this.rest()
    const shift = this.from(rest, () => this.shiftTo(index, always))
    if (shift) this.glideTo(rest.x + shift.dx, rest.y + shift.dy)
  }

  /**
   * Go to a hex as `focus` does, and call `done` on arriving: at once if
   * the hex is well in view already and the view is still.
   */
  panTo(index: number, done: () => void): void {
    const rest = this.rest()
    const shift = this.from(rest, () => this.shiftTo(index, false))
    if (shift) {
      this.glideTo(rest.x + shift.dx, rest.y + shift.dy, done)
      return
    }
    // Well in view where the view will rest: `done` waits for a glide under way to arrive.
    const going = this.slide
    if (!going) {
      done()
      return
    }
    const first = going.done
    going.done = () => {
      first()
      done()
    }
  }

  /** Stop a glide where it is: the view is moved another way. Whoever waited for it to arrive is told. */
  private stopSlide(): void {
    const slide = this.slide
    if (!slide) return
    this.slide = null
    slide.done()
  }

  /** Move the view along its slide. Says whether the slide has just arrived. */
  private stepSlide(): (() => void) | null {
    const slide = this.slide
    if (!slide) return null
    const part = Math.min(1, (performance.now() - slide.start) / SLIDE_TIME)
    // Quick away, gentle on arriving.
    const eased = part * (2 - part)
    this.camX = slide.fromX + slide.dx * eased
    this.camY = slide.fromY + slide.dy * eased
    this.clampCamera()
    this.changed = true
    if (part < 1) return null
    this.slide = null
    return slide.done
  }

  /** How far the view must move, in art pixels, to go to a hex as `focus` does; null if it need not move. */
  private shiftTo(index: number, always: boolean): { dx: number; dy: number } | null {
    const map = this.map
    const image = this.image
    if (!map || !image || !this.sized || index < 0 || index >= map.width * map.height) return null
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

    // The largest part of the screen clear of the panel: beside it, above it or below it.
    let free: Box = { left: 0, top: 0, right: cw, bottom: ch }
    const c = this.coverPixels()
    if (c) {
      const parts: Box[] = [
        { left: Math.min(cw, Math.max(0, c.right)), top: 0, right: cw, bottom: ch },
        { left: 0, top: 0, right: Math.max(0, Math.min(cw, c.left)), bottom: ch },
        { left: 0, top: 0, right: cw, bottom: Math.max(0, Math.min(ch, c.top)) },
        { left: 0, top: Math.min(ch, Math.max(0, c.bottom)), right: cw, bottom: ch },
      ]
      const area = (box: Box): number => Math.max(0, box.right - box.left) * Math.max(0, box.bottom - box.top)
      free = parts.reduce((best, part) => (area(part) > area(best) ? part : best), parts[0])
    }
    // Well inside it: no nearer an edge than a fifth of the way across.
    const marginX = (free.right - free.left) * FOCUS_MARGIN
    const marginY = (free.bottom - free.top) * FOCUS_MARGIN
    const inside = x >= free.left + marginX && x <= free.right - marginX && y >= free.top + marginY && y <= free.bottom - marginY
    if (inside && !always) return null
    const fromX = this.camX
    const fromY = this.camY
    this.camX += (x - (free.left + free.right) / 2) / s
    this.camY += (y - (free.top + free.bottom) / 2) / s
    this.clampCamera()
    // As far as the edges of the world let it go. On a world that wraps, the short way round.
    let moveX = this.camX - fromX
    if (image.wraps) moveX = mod(moveX + image.width / 2, image.width) - image.width / 2
    const moveY = this.camY - fromY
    this.camX = fromX
    this.camY = fromY
    return moveX === 0 && moveY === 0 ? null : { dx: moveX, dy: moveY }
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
    this.chooseScale()
    this.clampCamera()
    // Resizing wipes a canvas, so repaint now rather than on the next frame.
    this.draw()
    if (this.askedFor >= 0) {
      const hex = this.askedFor
      this.askedFor = -1
      this.focus(hex)
    }
  }

  /** Pick the one scale this screen gets. */
  private chooseScale(): void {
    const image = this.image
    const wrapWidth = image && image.wraps ? image.width : 0
    this.scale = viewScale(this.canvas.width, this.canvas.height, this.dpr, wrapWidth)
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

  // -------------------------------------------------------------------------
  // Drawing
  // -------------------------------------------------------------------------

  private invalidate(): void {
    this.changed = true
    this.requestFrame()
  }

  private requestFrame(): void {
    if (this.frame !== 0 || this.destroyed || !this.sized) return
    this.frame = requestAnimationFrame(() => {
      this.frame = 0
      this.draw()
    })
  }

  /** Is something on the map moving by itself? */
  private animating(): boolean {
    return (
      (this.march !== null && !this.march.arrived) ||
      (this.clash !== null && !this.clash.over) ||
      this.slide !== null ||
      this.targets.length > 0 ||
      (this.selected >= 0 && this.selectedStyle === 'unit')
    )
  }

  private draw(): void {
    const arrived = this.stepSlide()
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

      ctx.imageSmoothingEnabled = false
      for (const x of copies) ctx.drawImage(image.canvas, x, oy, mapW, mapH)

      if (this.gridOn) {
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

      if (this.fog) for (const x of copies) ctx.drawImage(this.fog, x, oy, mapW, mapH)

      for (const hex of this.marks) this.drawOnHex(this.markSprite, hex, copies, oy, s)
      // While a fight plays, the hex attacked is drawn by the fight.
      const fought = this.clash ? this.clash.to : -1
      for (const unit of this.units) {
        if (unit.hex === fought) continue
        if (unit.raised) this.drawRaised(unit.picture, unit.hex, copies, oy, s)
        else this.drawOnHex(unit.picture, unit.hex, copies, oy, s)
      }
      if (this.riots.length > 0) this.drawRiots(fought, copies, oy, s)
      for (const hex of this.bases) this.drawOnHex(this.baseRing, hex, copies, oy, s)
      if (this.march) this.drawMarch(copies, oy, s, mapW)
      if (this.clash) this.drawClash(copies, oy, s, mapW)
      if (this.targets.length > 0) {
        // The rings glow and dim together.
        const glow = 0.5 - 0.5 * Math.cos(((performance.now() % TARGET_PERIOD) / TARGET_PERIOD) * 2 * Math.PI)
        const ring = this.targetRings[Math.round(glow * (this.targetRings.length - 1))]
        for (const hex of this.targets) this.drawOnHex(ring, hex, copies, oy, s)
      }

      if (this.labels.length > 0) this.drawLabels(copies, oy, s, mapW)

      if (this.hover >= 0 && this.hover !== this.selected) {
        this.drawOnHex(this.hoverRing, this.hover, copies, oy, s)
      }
      if (this.selected >= 0) {
        if (this.selectedStyle === 'unit') this.drawSpinner(this.selected, copies, oy, s)
        else this.drawOnHex(this.selectRing, this.selected, copies, oy, s)
      }
    }

    // The turning ring alone moves nothing the listeners care about.
    if (this.changed) {
      this.changed = false
      for (const listener of this.listeners) listener()
    }
    // The slide is over: what waited for it may begin, on the view as it now stands.
    if (arrived) arrived()
    if (this.animating()) this.requestFrame()
  }

  /** Call `place` with the canvas position of every copy of a hex that is on screen. */
  private placesOf(
    index: number,
    copies: readonly number[],
    oy: number,
    s: number,
    place: (x: number, y: number) => void,
  ): void {
    const map = this.map
    if (!map || index < 0 || index >= map.width * map.height) return
    const col = index % map.width
    const row = (index - col) / map.width
    const y = oy + hexOriginY(row) * s
    if (y + HEX_H * s < 0 || y > this.canvas.height) return
    for (const start of copies) {
      const x = start + hexOriginX(col, row) * s
      if (x + HEX_W * s < 0 || x > this.canvas.width) continue
      place(x, y)
    }
    // A hex that straddles the seam also shows at the far left of the screen.
    const image = this.image
    if (image && image.wraps && hexOriginX(col, row) + HEX_W > image.width) {
      const x = copies[0] + (hexOriginX(col, row) - image.width) * s
      if (x + HEX_W * s >= 0) place(x, y)
    }
  }

  /** Draw a hex-sized picture on a hex. */
  private drawOnHex(sprite: HTMLCanvasElement, index: number, copies: readonly number[], oy: number, s: number): void {
    this.placesOf(index, copies, oy, s, (x, y) => this.ctx.drawImage(sprite, x, y, HEX_W * s, HEX_H * s))
  }

  /** The riots, over the city and any unit in it, each a little out of step with the next. */
  private drawRiots(fought: number, copies: readonly number[], oy: number, s: number): void {
    const beat = Math.floor(performance.now() / RIOT_FRAME)
    let shown = false
    for (const hex of this.riots) {
      if (hex === fought) continue
      const sprite = this.riotSprites[(beat + hex * 3) % RIOT_FRAMES]
      this.placesOf(hex, copies, oy, s, (x, y) => {
        shown = true
        this.ctx.drawImage(sprite, x, y, HEX_W * s, HEX_H * s)
      })
    }
    window.clearTimeout(this.riotTimer)
    // With none on screen nothing is drawn again until the view moves.
    if (shown) this.riotTimer = window.setTimeout(() => this.requestFrame(), RIOT_FRAME)
  }

  /** An aircraft in the air: its picture a little above the hex, and its shadow on the ground under it. */
  private drawRaised(sprite: HTMLCanvasElement, index: number, copies: readonly number[], oy: number, s: number): void {
    const ctx = this.ctx
    this.placesOf(index, copies, oy, s, (x, y) => {
      ctx.save()
      ctx.fillStyle = 'rgba(11, 18, 32, 0.35)'
      ctx.beginPath()
      ctx.ellipse(x + (HEX_W * s) / 2, y + HEX_H * s * 0.8, HEX_W * s * 0.26, HEX_H * s * 0.08, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
      ctx.drawImage(sprite, x, y - AIR_LIFT * s, HEX_W * s, HEX_H * s)
    })
  }

  /**
   * The ring round a selected unit: green along the edge of the hex, with a
   * bright part that runs round it and fades out behind.
   */
  private drawSpinner(index: number, copies: readonly number[], oy: number, s: number): void {
    const ctx = this.ctx
    const head = (performance.now() % SPIN_PERIOD) / SPIN_PERIOD
    this.placesOf(index, copies, oy, s, (x, y) => {
      this.spinRings.forEach((ring, k) => {
        const colors = k === 0 ? SPIN_OUTER : SPIN_INNER
        const count = ring.length / 2
        let last = -1
        for (let i = 0; i < count; i++) {
          // How far behind the bright head this pixel is, as a share of the way round.
          let behind = head - i / count
          if (behind < 0) behind += 1
          const glow = behind < SPIN_TAIL ? (1 - behind / SPIN_TAIL) ** 2 : 0
          const level = Math.round(glow * (SPIN_LEVELS - 1))
          if (level !== last) {
            ctx.fillStyle = colors[level]
            last = level
          }
          ctx.fillRect(x + ring[i * 2] * s, y + ring[i * 2 + 1] * s, s, s)
        }
      })
    })
  }

  /** The marching unit, partway between two hexes of its path. */
  private drawMarch(copies: readonly number[], oy: number, s: number, mapW: number): void {
    const march = this.march
    const map = this.map
    const image = this.image
    if (!march || !map || !image) return
    const steps = march.path.length - 1
    const at = (performance.now() - march.start) / march.perHex
    if (at >= steps) {
      // Arrived: stand on the last hex until the unit itself is drawn there.
      this.drawOnHex(march.picture, march.path[steps], copies, oy, s)
      if (!march.arrived) {
        march.arrived = true
        march.done()
      }
      return
    }
    const k = Math.floor(at)
    this.drawBetween(march.picture, march.path[k], march.path[k + 1], at - k, copies, oy, s, mapW)
  }

  /** A fight: the run at the other hex, the burst where the loser stood, and the winner's step back. */
  private drawClash(copies: readonly number[], oy: number, s: number, mapW: number): void {
    const clash = this.clash
    if (!clash) return
    const { attacker, defender, after, from, to, won, spared, reach } = clash
    /** The hex attacked once the fight is decided. */
    const settled = won ? after : defender
    /** The attacker goes back to its own hex: it won, or it lost and came to no harm. */
    const returns = won || spared
    const t = performance.now() - clash.start
    if (t < CLASH_LUNGE) {
      const part = t / CLASH_LUNGE
      this.drawOnHex(defender, to, copies, oy, s)
      this.drawBetween(attacker, from, to, reach * part * (2 - part), copies, oy, s, mapW)
      return
    }
    if (t < CLASH_LUNGE + CLASH_BURST) {
      const burst = this.bursts[Math.floor((t - CLASH_LUNGE) / BURST_FRAME) % this.bursts.length]
      // The loser shows for a moment under the first of the burst, then is gone.
      const early = t < CLASH_LUNGE + BURST_FRAME * 2
      if (won) {
        if (early) this.drawOnHex(defender, to, copies, oy, s)
        else if (after) this.drawOnHex(after, to, copies, oy, s)
        this.drawBetween(attacker, from, to, reach, copies, oy, s, mapW)
        this.drawOnHex(burst, to, copies, oy, s)
      } else if (spared) {
        // Driven off: nothing bursts, and it hangs there a moment before it turns back.
        this.drawOnHex(defender, to, copies, oy, s)
        this.drawBetween(attacker, from, to, reach, copies, oy, s, mapW)
      } else {
        this.drawOnHex(defender, to, copies, oy, s)
        if (early) this.drawBetween(attacker, from, to, reach, copies, oy, s, mapW)
        this.drawBetween(burst, from, to, reach, copies, oy, s, mapW)
      }
      return
    }
    if (settled) this.drawOnHex(settled, to, copies, oy, s)
    const back = (t - CLASH_LUNGE - CLASH_BURST) / CLASH_RETURN
    if (returns && back < 1) {
      this.drawBetween(attacker, from, to, reach * (1 - back), copies, oy, s, mapW)
      return
    }
    // Played out: an attacker that came through stands on its own hex again until it is drawn there with the rest.
    if (returns) this.drawOnHex(attacker, from, copies, oy, s)
    if (!clash.over) {
      clash.over = true
      clash.done()
    }
  }

  /** Draw a hex-sized picture part of the way from one hex to a neighbor. */
  private drawBetween(
    picture: HTMLCanvasElement,
    from: number,
    to: number,
    part: number,
    copies: readonly number[],
    oy: number,
    s: number,
    mapW: number,
  ): void {
    const map = this.map
    const image = this.image
    if (!map || !image) return
    const fromCol = from % map.width
    const fromRow = (from - fromCol) / map.width
    const toCol = to % map.width
    const toRow = (to - toCol) / map.width
    const fromX = hexOriginX(fromCol, fromRow)
    let dx = hexOriginX(toCol, toRow) - fromX
    // Across the seam of a wrapping world the next hex is one step away, not a world away.
    if (image.wraps) dx = mod(dx + image.width / 2, image.width) - image.width / 2
    const artX = Math.round(fromX + dx * part)
    const artY = Math.round(hexOriginY(fromRow) + (hexOriginY(toRow) - hexOriginY(fromRow)) * part)
    const starts = image.wraps ? [copies[0] - mapW, ...copies, copies[copies.length - 1] + mapW] : copies
    for (const start of starts) {
      const x = start + artX * s
      if (x + HEX_W * s < 0 || x > this.canvas.width) continue
      this.ctx.drawImage(picture, x, oy + artY * s, HEX_W * s, HEX_H * s)
    }
  }

  /** Names under their hexes: white on a dark edge so they read on any ground. */
  private drawLabels(copies: readonly number[], oy: number, s: number, mapW: number): void {
    const map = this.map
    const image = this.image
    if (!map || !image) return
    const { ctx, canvas } = this
    const n = map.width * map.height
    const small = Math.round(11 * this.dpr)
    const large = Math.round(12 * this.dpr)
    // A name that belongs to the copy of the world just off the left of the screen can still reach into view.
    const starts = image.wraps ? [copies[0] - mapW, ...copies] : copies
    ctx.save()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    ctx.lineJoin = 'round'
    ctx.lineWidth = Math.max(2, Math.round(3 * this.dpr))
    ctx.strokeStyle = LABEL_EDGE
    for (const label of this.labels) {
      if (label.hex < 0 || label.hex >= n) continue
      const col = label.hex % map.width
      const row = (label.hex - col) / map.width
      const y = oy + (hexOriginY(row) + HEX_H - 5) * s
      if (y < -large * 2 || y > canvas.height) continue
      ctx.font = `${label.major ? 700 : 600} ${label.major ? large : small}px ${LABEL_FONT}`
      ctx.fillStyle = label.major ? '#ffd76a' : '#ffffff'
      // The name alone: the city above it is in its holder's colour.
      for (const start of starts) {
        const x = start + (hexOriginX(col, row) + HEX_W / 2) * s
        if (x < -canvas.width * 0.25 || x > canvas.width * 1.25) continue
        ctx.strokeText(label.text, x, y)
        ctx.fillText(label.text, x, y)
      }
    }
    ctx.restore()
  }

  /** The hex grid as a repeating pattern, drawn for one scale. */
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

  /** The point midway between two fingers. */
  private midpoint(): { x: number; y: number } {
    const [a, b] = [...this.pointers.values()]
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  }

  private cancelHold(): void {
    if (this.holdTimer !== 0) clearTimeout(this.holdTimer)
    this.holdTimer = 0
  }

  private readonly onPointerDown = (e: PointerEvent): void => {
    const p = this.position(e)
    if (e.pointerType === 'mouse') {
      if (e.button === 2) {
        this.altPress = this.indexAt(p.x, p.y)
        return
      }
      if (e.button !== 0) return
      this.mousePress = this.indexAt(p.x, p.y)
      try {
        // So the release is heard even if it happens off the map.
        this.canvas.setPointerCapture(e.pointerId)
      } catch {
        // The pointer is already gone; nothing to hold on to.
      }
      return
    }
    if (this.pointers.size >= 2) return
    this.pointers.set(e.pointerId, p)
    try {
      this.canvas.setPointerCapture(e.pointerId)
    } catch {
      // The pointer is already gone; nothing to hold on to.
    }
    this.cancelHold()
    if (this.pointers.size === 1) {
      this.pressX = p.x
      this.pressY = p.y
      this.dragMoved = false
      this.held = false
      // A finger that rests where it landed is a press-and-hold.
      this.holdTimer = window.setTimeout(() => {
        this.holdTimer = 0
        if (this.pointers.size !== 1 || this.dragMoved) return
        this.held = true
        this.events.onAltTap?.(this.indexAt(this.pressX, this.pressY))
      }, HOLD_TIME)
    } else {
      // A second finger: the two move the map together, and this is not a tap.
      this.dragMoved = true
    }
    this.mouse = null
    this.setHover(-1)
  }

  private readonly onPointerMove = (e: PointerEvent): void => {
    const p = this.position(e)
    if (e.pointerType === 'mouse') {
      this.mouse = p
      this.setHover(this.indexAt(p.x, p.y))
      return
    }
    const held = this.pointers.get(e.pointerId)
    if (!held) return
    this.stopSlide()
    const s = this.scale
    if (this.pointers.size === 1) {
      if (!this.dragMoved) {
        // Small wobbles during a tap do not count as a drag.
        if (Math.hypot(p.x - this.pressX, p.y - this.pressY) < 10 * this.dpr) return
        this.dragMoved = true
        this.cancelHold()
      } else {
        this.camX -= (p.x - held.x) / s
        this.camY -= (p.y - held.y) / s
      }
      held.x = p.x
      held.y = p.y
    } else {
      // Two fingers: the map follows the point midway between them.
      const before = this.midpoint()
      held.x = p.x
      held.y = p.y
      const after = this.midpoint()
      this.camX -= (after.x - before.x) / s
      this.camY -= (after.y - before.y) / s
    }
    this.clampCamera()
    this.invalidate()
  }

  private readonly onPointerUp = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse') {
      if (e.button === 2) {
        const pressed = this.altPress
        this.altPress = NO_PRESS
        if (pressed === NO_PRESS || e.type !== 'pointerup') return
        const p = this.position(e)
        if (this.indexAt(p.x, p.y) === pressed) this.events.onAltTap?.(pressed)
        return
      }
      const pressed = this.mousePress
      this.mousePress = NO_PRESS
      if (pressed === NO_PRESS || e.type !== 'pointerup' || e.button !== 0) return
      // A click counts when the button comes up over the hex it went down on.
      const p = this.position(e)
      if (this.indexAt(p.x, p.y) === pressed) this.tap(pressed)
      return
    }
    if (!this.pointers.has(e.pointerId)) return
    this.pointers.delete(e.pointerId)
    try {
      this.canvas.releasePointerCapture(e.pointerId)
    } catch {
      // Already released.
    }
    this.cancelHold()
    if (this.pointers.size === 0) {
      if (!this.dragMoved && !this.held && e.type === 'pointerup') {
        this.tap(this.indexAt(this.pressX, this.pressY))
      }
    } else {
      // One of two fingers lifted: the other carries on as a drag.
      this.dragMoved = true
    }
  }

  /** Tell a click or a tap: the second one on the same hex, straight after the first, as a double one. */
  private tap(index: number): void {
    const now = performance.now()
    const double = index >= 0 && index === this.lastTap && now - this.lastTapAt < DOUBLE_TIME && this.events.onDoubleTap !== undefined
    // A third click starts over: it is not the second half of another double click.
    this.lastTap = double ? NO_PRESS : index
    this.lastTapAt = now
    if (double) this.events.onDoubleTap?.(index)
    else this.events.onTap?.(index)
  }

  private readonly onPointerLeave = (e: PointerEvent): void => {
    if (e.pointerType !== 'mouse') return
    this.mouse = null
    this.setHover(-1)
  }

  /**
   * A two-finger swipe on a trackpad, or a turn of the scroll wheel, moves
   * the map. Both arrive as wheel events measured in pixels of scrolling.
   */
  private readonly onWheel = (e: WheelEvent): void => {
    // Always ours: otherwise the page would scroll, zoom, or go back a page.
    e.preventDefault()
    // A trackpad pinch arrives with the Ctrl flag set. The view does not zoom.
    if (e.ctrlKey) return
    const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? this.canvas.height / this.dpr : 1
    let dx = e.deltaX * unit
    let dy = e.deltaY * unit
    // Shift turns a plain mouse wheel sideways.
    if (e.shiftKey && dx === 0) {
      dx = dy
      dy = 0
    }
    this.stopSlide()
    // Scrolling is measured in CSS pixels; the camera in art pixels.
    const artPerCss = this.dpr / this.scale
    this.camX += dx * artPerCss
    this.camY += dy * artPerCss
    this.clampCamera()
    // The world has moved under the mouse; the next redraw finds what it is over now.
    this.mouse = this.position(e)
    this.invalidate()
  }

  /** Stops the browser's own response: the right-click menu, or zooming the whole page. */
  private readonly blockDefault = (e: Event): void => {
    e.preventDefault()
  }
}

/** `count` CSS colours running evenly from one colour to another. */
function shades(from: number, to: number, count: number): string[] {
  const list: string[] = []
  for (let k = 0; k < count; k++) {
    const t = k / (count - 1)
    const channel = (shift: number): number =>
      Math.round(((from >> shift) & 0xff) + (((to >> shift) & 0xff) - ((from >> shift) & 0xff)) * t)
    list.push(css((channel(16) << 16) | (channel(8) << 8) | channel(0)))
  }
  return list
}

/** A list of a hex's pixels put in order round its centre, clockwise from the right-hand side. */
function aroundTheHex(pixels: PixelList): PixelList {
  const points: { x: number; y: number; angle: number }[] = []
  for (let k = 0; k < pixels.length; k += 2) {
    const x = pixels[k]
    const y = pixels[k + 1]
    points.push({ x, y, angle: Math.atan2(y - (HEX_H - 1) / 2, x - (HEX_W - 1) / 2) })
  }
  points.sort((a, b) => a.angle - b.angle)
  return Int8Array.from(points.flatMap((point) => [point.x, point.y]))
}

/** A hex filled with one color. */
function solidHex(color: number): HTMLCanvasElement {
  const pixels = new Uint32Array(HEX_PIXELS)
  for (let y = 0; y < HEX_H; y++) {
    for (let x = 0; x < HEX_W; x++) if (inHex(x, y)) pixels[y * HEX_W + x] = color
  }
  return pixelsToCanvas(pixels, HEX_W, HEX_H)
}

/** A small blue dot in the middle of a hex: "the selected unit may go here". Green was lost against forest and red looked angry (the user, 22 December 2026); this blue is far lighter than the sea. */
function markSprite(): HTMLCanvasElement {
  const pixels = new Uint32Array(HEX_PIXELS)
  const dot = ['.kk.', 'kBBk', 'kBBk', '.kk.']
  const inks: Record<string, number> = { k: rgba(0x0b1220, 190), B: rgba(0x3db2ff, 255) }
  const left = (HEX_W - dot[0].length) / 2
  const top = (HEX_H - dot.length) / 2
  dot.forEach((line, y) => {
    for (let x = 0; x < line.length; x++) {
      const ink = inks[line[x]]
      if (ink !== undefined) pixels[(top + y) * HEX_W + left + x] = ink
    }
  })
  return pixelsToCanvas(pixels, HEX_W, HEX_H)
}

/**
 * A burst of fire and smoke over the middle of a hex: where a unit is
 * destroyed. Two pictures, shown in turn, make it flicker.
 */
function burstSprite(frame: number): HTMLCanvasElement {
  const pixels = new Uint32Array(HEX_PIXELS)
  const cx = (HEX_W - 1) / 2
  const cy = (HEX_H - 1) / 2
  const points = frame === 0 ? 4 : 5
  const turn = frame === 0 ? 0 : 0.6
  const reach = frame === 0 ? 11.5 : 9.5
  for (let y = 0; y < HEX_H; y++) {
    for (let x = 0; x < HEX_W; x++) {
      const dx = x - cx
      const dy = y - cy
      const far = Math.hypot(dx, dy)
      // A star: the edge runs in and out as it goes round.
      const edge = reach * (0.45 + 0.55 * Math.abs(Math.cos((points / 2) * (Math.atan2(dy, dx) + turn))))
      if (far > edge + 1) continue
      let ink = 0x1a1410
      if (far <= edge * 0.38) ink = 0xfff6c8
      else if (far <= edge * 0.68) ink = 0xffc531
      else if (far <= edge) ink = 0xe8541c
      pixels[y * HEX_W + x] = rgba(ink, 255)
    }
  }
  return pixelsToCanvas(pixels, HEX_W, HEX_H)
}

/** A hex-shaped ring: the outer row of pixels in one colour, the next row in another. */
function ringSprite(outer: number, inner: number): HTMLCanvasElement {
  const pixels = new Uint32Array(HEX_PIXELS)
  const [outerRing, innerRing] = hexOutline()
  for (let k = 0; k < innerRing.length; k += 2) pixels[innerRing[k + 1] * HEX_W + innerRing[k]] = inner
  for (let k = 0; k < outerRing.length; k += 2) pixels[outerRing[k + 1] * HEX_W + outerRing[k]] = outer
  return pixelsToCanvas(pixels, HEX_W, HEX_H)
}
