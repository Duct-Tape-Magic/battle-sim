/**
 * How large the map is drawn.
 *
 * The view does not zoom. Every screen gets one scale, chosen here, and it
 * is always a whole number of screen pixels per art pixel so the pixel art
 * never blurs.
 */

import { HEX_W, ROW_STEP } from './pixelHex.ts'

/**
 * About how many hexes the view shows at once. The map is drawn at the
 * whole-number scale that comes closest to this on the screen it is given, so
 * a big monitor shows much the same stretch of the world as a laptop, only
 * larger.
 */
export const VIEW_HEXES = 400

/** A hex is never drawn narrower than this many CSS pixels, so a finger can still pick one. */
export const MIN_HEX_CSS = 40

/**
 * Screen pixels per art pixel for a canvas `width` by `height` screen pixels
 * on a display with `dpr` screen pixels to the CSS pixel. `wrapWidth` is the
 * width in art pixels of a world that wraps around, or 0 for one that does not.
 */
export function viewScale(width: number, height: number, dpr: number, wrapWidth = 0): number {
  // Each hex takes up HEX_W x ROW_STEP art pixels of the map.
  const ideal = Math.sqrt((width * height) / (VIEW_HEXES * HEX_W * ROW_STEP))
  let scale = Math.max(1, Math.floor(ideal))
  // Step up when the next whole number is the closer of the two.
  if (scale * (scale + 1) < ideal * ideal) scale += 1
  // Small screens show fewer hexes rather than hexes too small to pick.
  scale = Math.max(scale, Math.ceil((MIN_HEX_CSS * dpr) / HEX_W))
  // A wrapping world must never appear twice side by side.
  if (wrapWidth > 0) scale = Math.max(scale, Math.ceil(width / wrapWidth))
  return scale
}
