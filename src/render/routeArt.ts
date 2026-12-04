/**
 * Rivers, roads, railroads, bridges and harbors: the lines on the map.
 *
 * They are drawn straight onto the picture of the world, after the ground
 * and before anything that stands on it. Every pixel they use is noted in
 * the `built` layer, so that trees and hills leave them showing.
 *
 * Rivers follow the hex sides the map gives them, with their corners rounded
 * off and a slight wander, and they widen as other streams join. Roads and
 * railroads run from the middle of one hex to the middle of the next.
 */

import type { Development } from '../engine/map/development.ts'
import type { RiverNetwork } from '../engine/map/riverNetwork.ts'
import type { GameMap } from '../engine/map/types.ts'
import { Ground, groundTone, isWaterGround, RAMP_BASE } from './groundArt.ts'
import { hash2, SmoothField } from './noise.ts'
import { rgb, RIVER, RIVER_GLINT, SHALLOWS } from './palette.ts'
import { HALF_W, HEX_H, hexOriginX, hexOriginY, NEIGHBOR_PIXEL_OFFSET } from './pixelHex.ts'
import { curvePoints, linePoints, strokePixels, tracePixels } from './strokes.ts'
import type { Points } from './strokes.ts'

/** What is built on a pixel. */
export const Built = {
  None: 0,
  River: 1,
  Road: 2,
  Rail: 3,
  /** The dark line along the lower right of a road or railroad. */
  Verge: 4,
  /** Bridges, piers, cleared ground: things that are not a line but still keep trees off. */
  Works: 5,
} as const

/** The picture of the world while it is being painted. */
export interface Layers {
  readonly width: number
  readonly height: number
  readonly wrap: boolean
  readonly pixels: Uint32Array
  /** The ground under each pixel (see groundArt.ts). */
  readonly grounds: Uint8Array
  /** What is built on each pixel (see Built). */
  readonly built: Uint8Array
}

/**
 * The part of the world one paint covers: all of it, or the hexes around
 * something that changed (see MapPainter in mapImage.ts).
 */
export interface Span {
  /** The hexes to paint, in index order. */
  readonly hexes: Int32Array
  /** 1 for each hex of the world that is being painted. */
  readonly inside: Uint8Array
  /** The pixels those hexes, and what stands on them, can reach: rows `top` to `bottom - 1`, columns `left` to `right - 1`. */
  readonly top: number
  readonly bottom: number
  readonly left: number
  readonly right: number
}

/** The position of a pixel in the layers, or -1 if it is off the picture. */
export function pixelAt(layers: Layers, x: number, y: number): number {
  if (y < 0 || y >= layers.height) return -1
  if (x < 0 || x >= layers.width) {
    if (!layers.wrap) return -1
    x %= layers.width
    if (x < 0) x += layers.width
  }
  return y * layers.width + x
}

/** A colour part of the way from one to another: 0 gives `a`, 1 gives `b`. */
export function mixColors(a: number, b: number, t: number): number {
  const part = (shift: number): number => {
    const from = (a >>> shift) & 0xff
    const to = (b >>> shift) & 0xff
    return Math.round(from + (to - from) * t) << shift
  }
  return (0xff000000 | part(16) | part(8) | part(0)) >>> 0
}

const SALT_WANDER_X = 31
const SALT_WANDER_Y = 32
const SALT_RIVER = 33
const SALT_NODE = 34
const SALT_CROSSING = 35
const SALT_BEND = 36
const SALT_ROAD = 37

// ---------------------------------------------------------------------------
// Rivers
// ---------------------------------------------------------------------------

export const RIVER_SHADE = 0x2c74c4
export const RIVER_BANK = 0x1c2c34

/** Half the width of a river, in pixels, for the amount of water it carries. */
function riverRadius(flow: number): number {
  if (flow <= 2) return 0.62
  if (flow <= 5) return 0.9
  if (flow <= 11) return 1.15
  if (flow <= 23) return 1.5
  return 1.85
}

/** The slow patterns that make rivers wander. They are the same for a world however often it is painted. */
export interface RiverWander {
  readonly x: SmoothField
  readonly y: SmoothField
}

export function riverWander(width: number, height: number, wrap: boolean): RiverWander {
  return {
    x: new SmoothField(width, height, 7, SALT_WANDER_X, wrap),
    y: new SmoothField(width, height, 7, SALT_WANDER_Y, wrap),
  }
}

export function paintRivers(layers: Layers, map: GameMap, network: RiverNetwork, span: Span, wander: RiverWander): void {
  const { stretches } = network
  if (stretches.length === 0) return
  const { width, height, wrap, pixels, grounds, built } = layers
  const wanderX = wander.x
  const wanderY = wander.y
  const { inside } = span

  // Where a corner is: the north or south tip of the hex that owns it.
  const cornerX = (corner: number): number => {
    const hex = corner >> 1
    const col = hex % map.width
    return hexOriginX(col, (hex - col) / map.width) + HALF_W
  }
  const cornerY = (corner: number): number =>
    hexOriginY(Math.floor((corner >> 1) / map.width)) + ((corner & 1) === 0 ? 1 : HEX_H - 1)
  /** On a world that wraps, the copy of x nearest to a reference point. */
  const near = (x: number, reference: number): number => {
    if (!wrap) return x
    while (x - reference > width / 2) x -= width
    while (reference - x > width / 2) x += width
    return x
  }

  const fed = new Uint8Array(stretches.length)
  for (const stretch of stretches) if (stretch.next >= 0) fed[stretch.next] = 1

  const mark = (x: number, y: number): void => {
    const g = pixelAt(layers, x, y)
    if (g >= 0 && grounds[g] !== Ground.None) built[g] = Built.River
  }
  /** Stroke a run of points, letting it wander a little so no stretch is ruler-straight. */
  const stroke = (points: Points, from: number, to: number): void => {
    const count = points.length >> 1
    const radii: number[] = []
    for (let k = 0; k < count; k++) {
      const t = count > 1 ? k / (count - 1) : 0
      radii.push(from + (to - from) * t)
      let wx = points[2 * k] % width
      if (wx < 0) wx += width
      const wy = Math.min(height - 1, Math.max(0, points[2 * k + 1]))
      points[2 * k] += 1.4 * wanderX.at(wx, wy)
      points[2 * k + 1] += 1.4 * wanderY.at(wx, wy)
    }
    strokePixels(points, radii, mark)
  }

  for (let s = 0; s < stretches.length; s++) {
    const stretch = stretches[s]
    // Only the stretches that run by a hex being painted.
    const after = stretch.next >= 0 ? stretches[stretch.next].to >> 1 : stretch.to >> 1
    if (inside[stretch.from >> 1] === 0 && inside[stretch.to >> 1] === 0 && inside[after] === 0) continue
    const ax = cornerX(stretch.from)
    const ay = cornerY(stretch.from)
    const bx = near(cornerX(stretch.to), ax)
    const by = cornerY(stretch.to)
    const midX = (ax + bx) / 2
    const midY = (ay + by) / 2
    const radius = riverRadius(stretch.flow)

    if (fed[s] === 0) {
      // A spring: the stream starts as a trickle.
      const points: Points = []
      linePoints(points, ax, ay, midX, midY)
      stroke(points, 0.5, radius)
    }
    if (stretch.next >= 0) {
      // Round the corner into the next stretch, growing to its width.
      const next = stretches[stretch.next]
      const cx = near(cornerX(next.to), bx)
      const cy = cornerY(next.to)
      const points: Points = []
      curvePoints(points, midX, midY, bx, by, (bx + cx) / 2, (by + cy) / 2)
      stroke(points, radius, riverRadius(next.flow))
    } else {
      // The mouth: run on a little way into the sea, spreading out.
      const length = Math.hypot(bx - ax, by - ay) || 1
      const points: Points = []
      linePoints(points, midX, midY, bx + ((bx - ax) / length) * 4, by + ((by - ay) / length) * 4)
      stroke(points, radius, radius * 1.7)
    }
  }

  // Colour: bright water, darker under the upper-left bank of a wide river, the odd glint.
  const river = rgb(RIVER)
  const shade = rgb(RIVER_SHADE)
  const glint = rgb(RIVER_GLINT)
  const plume = rgb(SHALLOWS)
  const isRiver = (x: number, y: number): boolean => {
    const g = pixelAt(layers, x, y)
    return g >= 0 && built[g] === Built.River
  }
  for (let y = span.top; y < span.bottom; y++) {
    for (let x = span.left; x < span.right; x++) {
      const g = y * width + x
      if (built[g] !== Built.River) continue
      if (isWaterGround(grounds[g])) {
        // Where the river meets the sea its water fans out, paler than the sea around it.
        pixels[g] = ((x + y) & 1) === 0 ? plume : groundTone(Ground.Coast, RAMP_BASE + 1)
        continue
      }
      const h = hash2(x, y, SALT_RIVER)
      let color = river
      const wideDown = isRiver(x, y + 1) && isRiver(x, y + 2)
      const wideAcross = isRiver(x + 1, y) && isRiver(x + 2, y)
      if ((!isRiver(x, y - 1) && wideDown) || (!isRiver(x - 1, y) && wideAcross)) color = shade
      else if (h % 13 === 0) color = glint
      pixels[g] = color
    }
  }
  // The near bank, below and to the right of the water, is a line of darker ground:
  // the river runs in a bed of its own instead of lying on top of the land.
  const bank = rgb(RIVER_BANK)
  for (let y = span.top; y < span.bottom; y++) {
    for (let x = span.left; x < span.right; x++) {
      const g = y * width + x
      if (built[g] !== Built.None || grounds[g] === Ground.None || isWaterGround(grounds[g])) continue
      if (isRiver(x, y - 1) || isRiver(x - 1, y)) pixels[g] = mixColors(pixels[g], bank, 0.34)
    }
  }
}

// ---------------------------------------------------------------------------
// Roads and railroads
// ---------------------------------------------------------------------------

export const ROAD = 0xd6b888
export const ROAD_RUT = 0xbe9c6e
export const ROAD_VERGE = 0x5a4630
export const RAIL_BED = 0xb0a696
export const RAIL_TIE = 0x5e4832
export const RAIL_STEEL = 0x22222a
export const BRIDGE_DECK = 0xe6d4a6
export const BRIDGE_PLANK = 0xc9b386
export const BRIDGE_SIDE = 0x4c3e32
export const BRIDGE_STONE = 0xaaa69e
export const GIRDER = 0x565a66
export const PIER = 0xa5825a
export const PIER_POST = 0x4a3826
export const HULL = 0x4a3020
export const SAIL = 0xf4f0e4
export const FUNNEL = 0x2e2e36

/** Which way along a hex side a road may shift where it crosses, for sides facing E, NE and NW. */
const ALONG: readonly (readonly [number, number])[] = [
  [0, 1],
  [0.919, 0.394],
  [-0.919, 0.394],
]

/**
 * The geometry of routes: where a route passes through each hex and where it
 * crosses each hex side. Both hexes that share a side agree on the crossing.
 */
export class RouteLines {
  private readonly map: GameMap
  private readonly development: Development
  private readonly neighbors: Int32Array

  constructor(map: GameMap, development: Development, neighbors: Int32Array) {
    this.map = map
    this.development = development
    this.neighbors = neighbors
  }

  private originX(hex: number): number {
    const col = hex % this.map.width
    return hexOriginX(col, (hex - col) / this.map.width)
  }

  private originY(hex: number): number {
    return hexOriginY(Math.floor(hex / this.map.width))
  }

  /** The middle of a hex. */
  centerX(hex: number): number {
    return this.originX(hex) + HALF_W
  }

  centerY(hex: number): number {
    return this.originY(hex) + HEX_H / 2
  }

  /** Where routes meet inside a hex: dead centre under a city, a little off it elsewhere. */
  nodeX(hex: number): number {
    if (this.development.cityAt[hex] >= 0) return this.centerX(hex)
    return this.centerX(hex) + ((hash2(hex, 0, SALT_NODE) % 7) - 3)
  }

  nodeY(hex: number): number {
    if (this.development.cityAt[hex] >= 0) return this.centerY(hex)
    return this.centerY(hex) + ((hash2(hex, 1, SALT_NODE) % 7) - 3)
  }

  /** How far along the side the crossing sits from its middle: the same seen from either hex. */
  private shift(hex: number, direction: number): number {
    const owner = direction < 3 ? hex : this.neighbors[hex * 6 + direction]
    return ((hash2(owner, direction % 3, SALT_CROSSING) % 71) / 70) * 7 - 3.5
  }

  /** Where a route leaving a hex in a direction crosses the hex side. */
  crossingX(hex: number, direction: number): number {
    const along = ALONG[direction % 3]
    return this.centerX(hex) + NEIGHBOR_PIXEL_OFFSET[direction][0] / 2 + along[0] * this.shift(hex, direction)
  }

  crossingY(hex: number, direction: number): number {
    const along = ALONG[direction % 3]
    return this.centerY(hex) + NEIGHBOR_PIXEL_OFFSET[direction][1] / 2 + along[1] * this.shift(hex, direction)
  }
}

interface Line {
  readonly points: Points
  readonly rail: boolean
}

/** The runs of road and track inside one hex. */
function hexLines(lines: RouteLines, development: Development, hex: number, out: Line[]): void {
  const roadBits = development.roads[hex]
  if (roadBits === 0) return
  const railBits = development.rails[hex]
  const railDirs: number[] = []
  const roadDirs: number[] = []
  for (let d = 0; d < 6; d++) {
    if ((railBits & (1 << d)) !== 0) railDirs.push(d)
    else if ((roadBits & (1 << d)) !== 0) roadDirs.push(d)
  }
  const nodeX = lines.nodeX(hex)
  const nodeY = lines.nodeY(hex)
  const through = (a: number, b: number, rail: boolean): void => {
    const points: Points = []
    curvePoints(
      points,
      lines.crossingX(hex, a),
      lines.crossingY(hex, a),
      nodeX,
      nodeY,
      lines.crossingX(hex, b),
      lines.crossingY(hex, b),
    )
    out.push({ points, rail })
  }
  const spoke = (d: number, toX: number, toY: number, rail: boolean): void => {
    const fromX = lines.crossingX(hex, d)
    const fromY = lines.crossingY(hex, d)
    // A slight bend, so that no road is ruler-straight.
    const bend = ((hash2(hex, d, SALT_BEND) % 31) / 30 - 0.5) * 3
    const length = Math.hypot(toX - fromX, toY - fromY) || 1
    const points: Points = []
    curvePoints(
      points,
      fromX,
      fromY,
      (fromX + toX) / 2 - ((toY - fromY) / length) * bend,
      (fromY + toY) / 2 + ((toX - fromX) / length) * bend,
      toX,
      toY,
    )
    out.push({ points, rail })
  }

  if (development.cityAt[hex] >= 0) {
    // Every route into a city runs to its middle.
    for (const d of railDirs) spoke(d, nodeX, nodeY, true)
    for (const d of roadDirs) spoke(d, nodeX, nodeY, false)
    return
  }
  // A route that only passes through sweeps round in one curve. Anything
  // else joins that curve at its middle, or meets at the hex's node.
  let meetX = nodeX
  let meetY = nodeY
  const sweep = railDirs.length === 2 ? railDirs : railDirs.length === 0 && roadDirs.length === 2 ? roadDirs : null
  if (sweep) {
    through(sweep[0], sweep[1], sweep === railDirs)
    meetX = 0.25 * lines.crossingX(hex, sweep[0]) + 0.5 * nodeX + 0.25 * lines.crossingX(hex, sweep[1])
    meetY = 0.25 * lines.crossingY(hex, sweep[0]) + 0.5 * nodeY + 0.25 * lines.crossingY(hex, sweep[1])
  }
  if (sweep !== railDirs) for (const d of railDirs) spoke(d, meetX, meetY, true)
  if (sweep === railDirs && roadDirs.length === 2) {
    // A road crossing a railroad: each keeps its own curve.
    through(roadDirs[0], roadDirs[1], false)
  } else if (sweep !== roadDirs) {
    for (const d of roadDirs) spoke(d, meetX, meetY, false)
  }
}

export function paintRoutes(
  layers: Layers,
  map: GameMap,
  development: Development,
  neighbors: Int32Array,
  network: RiverNetwork,
  span: Span,
): void {
  const { width, pixels, grounds, built } = layers
  const lines = new RouteLines(map, development, neighbors)
  const all: Line[] = []
  for (const hex of span.hexes) hexLines(lines, development, hex, all)

  const onLand = (g: number): boolean => g >= 0 && grounds[g] !== Ground.None && !isWaterGround(grounds[g])

  // --- Roads: two pixels of packed earth -------------------------------------------
  const road = rgb(ROAD)
  const rut = rgb(ROAD_RUT)
  for (const line of all) {
    if (line.rail) continue
    tracePixels(line.points, (x, y, flat) => {
      for (let k = 0; k < 2; k++) {
        const g = pixelAt(layers, flat ? x : x + k, flat ? y + k : y)
        if (!onLand(g)) continue
        built[g] = Built.Road
        pixels[g] = hash2(x, y + k, SALT_ROAD) % 6 === 0 ? rut : road
      }
    })
  }

  // --- Railroads: a gravel bed, ties across it, the rails a dark line down the middle
  const bed = rgb(RAIL_BED)
  const tie = rgb(RAIL_TIE)
  const steel = rgb(RAIL_STEEL)
  for (const line of all) {
    if (!line.rail) continue
    tracePixels(line.points, (x, y, flat) => {
      for (let k = -1; k <= 1; k++) {
        const g = pixelAt(layers, flat ? x : x + k, flat ? y + k : y)
        if (!onLand(g)) continue
        built[g] = Built.Rail
        pixels[g] = bed
      }
    })
  }
  for (const line of all) {
    if (!line.rail) continue
    let step = 0
    tracePixels(line.points, (x, y, flat) => {
      if (step++ % 3 === 1) {
        for (const k of [-1, 1]) {
          const g = pixelAt(layers, flat ? x : x + k, flat ? y + k : y)
          if (onLand(g)) pixels[g] = tie
        }
      }
    })
  }
  for (const line of all) {
    if (!line.rail) continue
    tracePixels(line.points, (x, y) => {
      const g = pixelAt(layers, x, y)
      if (onLand(g)) pixels[g] = steel
    })
  }

  // --- A dark verge along the lower right of every route, as if lit from the upper left
  const verge = rgb(ROAD_VERGE)
  for (let y = span.top; y < span.bottom; y++) {
    for (let x = span.left; x < span.right; x++) {
      const g = y * width + x
      if (built[g] !== Built.None || !onLand(g)) continue
      const above = pixelAt(layers, x, y - 1)
      const left = pixelAt(layers, x - 1, y)
      const lined = (p: number): boolean => p >= 0 && (built[p] === Built.Road || built[p] === Built.Rail)
      if (lined(above) || lined(left)) {
        pixels[g] = mixColors(pixels[g], verge, 0.62)
        built[g] = Built.Verge
      }
    }
  }

  // --- Bridges wherever a route crosses a river ----------------------------------------
  for (const hex of span.hexes) {
    // East, north-east and north-west only: the other sides belong to the neighbors.
    for (let d = 0; d < 3; d++) {
      const bit = 1 << d
      if ((development.roads[hex] & bit) === 0 || (map.rivers[hex] & bit) === 0) continue
      paintBridge(
        layers,
        lines.crossingX(hex, d),
        lines.crossingY(hex, d),
        NEIGHBOR_PIXEL_OFFSET[d][0],
        NEIGHBOR_PIXEL_OFFSET[d][1],
        // Long enough to clear the water and its wandering, with a footing on each bank.
        riverRadius(network.flowBySide[hex * 6 + d]) + 3.4,
        (development.rails[hex] & bit) !== 0,
      )
    }
  }

  // --- Harbors: a pier out from every port, with a boat alongside ------------------------
  for (const city of development.cities) {
    if (!city.port || city.harbor < 0 || span.inside[city.hex] === 0) continue
    paintHarbor(layers, lines, city.hex, city.harbor, development.year)
  }
}

/** Visit the pixels around a point, with how far each is along and across a direction. */
function around(
  x: number,
  y: number,
  dirX: number,
  dirY: number,
  reach: number,
  visit: (px: number, py: number, along: number, across: number) => void,
): void {
  const length = Math.hypot(dirX, dirY) || 1
  const ux = dirX / length
  const uy = dirY / length
  for (let py = Math.floor(y - reach); py <= Math.floor(y + reach); py++) {
    for (let px = Math.floor(x - reach); px <= Math.floor(x + reach); px++) {
      const dx = px + 0.5 - x
      const dy = py + 0.5 - y
      visit(px, py, dx * ux + dy * uy, dy * ux - dx * uy)
    }
  }
}

function paintBridge(
  layers: Layers,
  x: number,
  y: number,
  dirX: number,
  dirY: number,
  half: number,
  rail: boolean,
): void {
  const { pixels, grounds, built } = layers
  const deck = rgb(BRIDGE_DECK)
  const plank = rgb(BRIDGE_PLANK)
  const side = rgb(BRIDGE_SIDE)
  const stone = rgb(BRIDGE_STONE)
  const girder = rgb(GIRDER)
  const bed = rgb(RAIL_BED)
  const tie = rgb(RAIL_TIE)
  const steel = rgb(RAIL_STEEL)
  around(x, y, dirX, dirY, 7, (px, py, along, across) => {
    const far = Math.abs(along)
    const wide = Math.abs(across)
    if (far > half || wide > 2.5) return
    const g = pixelAt(layers, px, py)
    if (g < 0 || grounds[g] === Ground.None) return
    let color: number
    if (far > half - 1.1) {
      // Stone footings at either end.
      if (wide > 2.1) return
      color = stone
    } else if (rail) {
      if (wide <= 0.55) color = steel
      else if (wide <= 1.5) color = Math.floor(along + 16) % 2 === 0 ? tie : bed
      else color = girder
    } else if (wide <= 1.25) {
      color = Math.floor(along + 16) % 2 === 0 ? plank : deck
    } else {
      color = side
    }
    pixels[g] = color
    built[g] = Built.Works
  })
}

function paintHarbor(layers: Layers, lines: RouteLines, hex: number, direction: number, year: number): void {
  const { pixels, grounds, built } = layers
  const x = lines.centerX(hex) + NEIGHBOR_PIXEL_OFFSET[direction][0] / 2
  const y = lines.centerY(hex) + NEIGHBOR_PIXEL_OFFSET[direction][1] / 2
  const dirX = NEIGHBOR_PIXEL_OFFSET[direction][0]
  const dirY = NEIGHBOR_PIXEL_OFFSET[direction][1]
  const pier = rgb(PIER)
  const post = rgb(PIER_POST)
  around(x, y, dirX, dirY, 9, (px, py, along, across) => {
    const wide = Math.abs(across)
    if (along < -2.5 || along > 7.2 || wide > 1.9) return
    const g = pixelAt(layers, px, py)
    if (g < 0 || grounds[g] === Ground.None) return
    if (wide <= 1.05) pixels[g] = pier
    else if (isWaterGround(grounds[g]) && Math.floor(along + 16) % 3 === 0) pixels[g] = post
    else return
    built[g] = Built.Works
  })

  // A boat lying off the end of the pier: sail before steam.
  const length = Math.hypot(dirX, dirY)
  const boatX = Math.round(x + (dirX / length) * 5.5 - (dirY / length) * 4.5)
  const boatY = Math.round(y + (dirY / length) * 5.5 + (dirX / length) * 4.5)
  const rows = year < 1880 ? ['.s..', '.ss.', 'hhhh'] : ['.f..', 'whw.', 'hhhh']
  const colors: Record<string, number> = { s: rgb(SAIL), h: rgb(HULL), f: rgb(FUNNEL), w: rgb(SAIL) }
  // The boat needs open water under all of it.
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < rows.length; j++) {
      for (let i = 0; i < rows[j].length; i++) {
        const color = colors[rows[j][i]]
        const g = pixelAt(layers, boatX + i - 1, boatY + j - 2)
        if (pass === 0) {
          if (g < 0 || !isWaterGround(grounds[g]) || built[g] !== Built.None) return
        } else if (color !== undefined) {
          pixels[g] = color
          built[g] = Built.Works
        }
      }
    }
  }
}
