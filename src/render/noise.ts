/**
 * Repeatable "randomness" for the art.
 *
 * The same place always gets the same number, on every device, so a world
 * always paints the same way. Nothing here uses a clock or Math.random.
 */

/** A well-mixed 32-bit number from two whole numbers and a salt. */
export function hash2(x: number, y: number, salt: number): number {
  let h =
    Math.imul(x + 0x632be5ab, 0x9e3779b1) ^
    Math.imul(y + 0x1f123bb5, 0x85ebca6b) ^
    Math.imul(salt + 1, 0xc2b2ae35)
  h ^= h >>> 15
  h = Math.imul(h, 0x2c1b3c6d)
  h ^= h >>> 12
  h = Math.imul(h, 0x297a2d39)
  h ^= h >>> 15
  return h >>> 0
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t)
}

/**
 * Gently varying values over a picture: random numbers on a coarse grid,
 * smoothed in between. Values run from -1 to 1. On a wrapping picture the
 * right edge runs into the left with no seam. Give `cellY` a different size
 * from `cell` to stretch the pattern sideways or upright.
 */
export class SmoothField {
  private readonly values: Float32Array
  private readonly columns: number
  private readonly perPixelX: number
  private readonly perPixelY: number
  private readonly wrap: boolean

  constructor(
    width: number,
    height: number,
    cell: number,
    salt: number,
    wrap: boolean,
    cellY: number = cell,
  ) {
    this.wrap = wrap
    // A wrapping picture needs a whole number of grid cells across it.
    this.columns = wrap ? Math.max(1, Math.round(width / cell)) : Math.ceil(width / cell) + 2
    this.perPixelX = wrap ? this.columns / width : 1 / cell
    this.perPixelY = 1 / cellY
    const rows = Math.ceil(height / cellY) + 2
    this.values = new Float32Array(this.columns * rows)
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < this.columns; c++) {
        this.values[r * this.columns + c] = hash2(c, r, salt) / 2147483648 - 1
      }
    }
  }

  /** The value at one pixel. */
  at(x: number, y: number): number {
    const fx = x * this.perPixelX
    const fy = y * this.perPixelY
    const cx = Math.floor(fx)
    const cy = Math.floor(fy)
    const tx = smooth(fx - cx)
    const ty = smooth(fy - cy)
    const columns = this.columns
    const nextX = this.wrap ? (cx + 1) % columns : cx + 1
    const top = cy * columns
    const bottom = top + columns
    const v = this.values
    const a = v[top + cx] + (v[top + nextX] - v[top + cx]) * tx
    const b = v[bottom + cx] + (v[bottom + nextX] - v[bottom + cx]) * tx
    return a + (b - a) * ty
  }

  /**
   * What `addTo` adds at one pixel. The sums are done the same way, step for
   * step, so that a part of the world painted on its own comes out exactly
   * as it does when the whole world is painted.
   */
  part(x: number, y: number, amount: number): number {
    const columns = this.columns
    const v = this.values
    const fx = x * this.perPixelX
    const l = Math.floor(fx)
    const r = this.wrap ? (l + 1) % columns : l + 1
    const t = Math.fround(smooth(fx - l))
    const fy = y * this.perPixelY
    const cy = Math.floor(fy)
    const ty = smooth(fy - cy) * amount
    const keep = amount - ty
    const top = cy * columns
    const bottom = top + columns
    const a = v[top + l] + (v[top + r] - v[top + l]) * t
    const b = v[bottom + l] + (v[bottom + r] - v[bottom + l]) * t
    return a * keep + b * ty
  }

  /** Add this field, times `amount`, to every pixel of `out` (one number per pixel, row by row). */
  addTo(out: Float32Array, width: number, height: number, amount: number): void {
    const columns = this.columns
    const v = this.values
    // The column each pixel falls in, and how far across it, are the same on every row.
    const left = new Int32Array(width)
    const right = new Int32Array(width)
    const across = new Float32Array(width)
    for (let x = 0; x < width; x++) {
      const fx = x * this.perPixelX
      const cx = Math.floor(fx)
      left[x] = cx
      right[x] = this.wrap ? (cx + 1) % columns : cx + 1
      across[x] = smooth(fx - cx)
    }
    for (let y = 0; y < height; y++) {
      const fy = y * this.perPixelY
      const cy = Math.floor(fy)
      const ty = smooth(fy - cy) * amount
      const keep = amount - ty
      const top = cy * columns
      const bottom = top + columns
      const row = y * width
      for (let x = 0; x < width; x++) {
        const l = left[x]
        const r = right[x]
        const t = across[x]
        const a = v[top + l] + (v[top + r] - v[top + l]) * t
        const b = v[bottom + l] + (v[bottom + r] - v[bottom + l]) * t
        out[row + x] += a * keep + b * ty
      }
    }
  }
}
