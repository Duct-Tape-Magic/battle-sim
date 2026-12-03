/**
 * Drawing lines and curves in pixels: rivers, roads and railroads.
 *
 * Positions are in art pixels with fractions: pixel (x, y) covers the square
 * from (x, y) to (x + 1, y + 1), so its middle is at (x + 0.5, y + 0.5).
 * Nothing here knows about the map's edges; the caller's plot function
 * decides what to do with a pixel that falls outside.
 */

/** A run of points: x, y, x, y, ... */
export type Points = number[]

/**
 * Add the points of a curve to `out`, about one pixel apart. The curve
 * leaves (x0, y0) heading for (cx, cy) and arrives at (x1, y1) coming from
 * it, without ever reaching (cx, cy) itself: a corner rounded off.
 */
export function curvePoints(
  out: Points,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
): void {
  const length = Math.hypot(cx - x0, cy - y0) + Math.hypot(x1 - cx, y1 - cy)
  const steps = Math.max(2, Math.ceil(length))
  for (let k = 0; k <= steps; k++) {
    const t = k / steps
    const u = 1 - t
    out.push(u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1)
  }
}

/** Add the points of a straight line to `out`, about one pixel apart. */
export function linePoints(out: Points, x0: number, y0: number, x1: number, y1: number): void {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)))
  for (let k = 0; k <= steps; k++) {
    const t = k / steps
    out.push(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)
  }
}

/**
 * Walk the pixels of a thin line through the points, in order, each pixel
 * once. Neighboring pixels of the line always touch, at least corner to
 * corner. `flat` says whether the line is running more across than up and
 * down at that pixel.
 */
export function tracePixels(points: Points, visit: (x: number, y: number, flat: boolean) => void): void {
  if (points.length < 2) return
  let x = Math.floor(points[0])
  let y = Math.floor(points[1])
  let flat = true
  if (points.length >= 4) flat = Math.abs(points[2] - points[0]) >= Math.abs(points[3] - points[1])
  visit(x, y, flat)
  for (let k = 2; k < points.length; k += 2) {
    const tx = Math.floor(points[k])
    const ty = Math.floor(points[k + 1])
    // Step from the last pixel to this one, a pixel at a time (Bresenham's line).
    const dx = Math.abs(tx - x)
    const dy = Math.abs(ty - y)
    if (dx === 0 && dy === 0) continue
    const sx = tx > x ? 1 : -1
    const sy = ty > y ? 1 : -1
    // Which way the line is heading here, judged over a few points so it does not flicker.
    const ahead = Math.min(points.length - 2, k + 4)
    const behind = Math.max(0, k - 6)
    flat = Math.abs(points[ahead] - points[behind]) >= Math.abs(points[ahead + 1] - points[behind + 1])
    let error = dx - dy
    while (x !== tx || y !== ty) {
      const twice = 2 * error
      if (twice > -dy) {
        error -= dy
        x += sx
      }
      if (twice < dx) {
        error += dx
        y += sy
      }
      visit(x, y, flat)
    }
  }
}

/**
 * Plot every pixel whose middle lies within a distance of the line through
 * the points. `radii` gives that distance at each point (one number per
 * point), so the line can swell and taper. A pixel may be plotted more than
 * once.
 */
export function strokePixels(
  points: Points,
  radii: readonly number[],
  plot: (x: number, y: number) => void,
): void {
  const count = points.length >> 1
  for (let k = 0; k + 1 < count; k++) {
    const ax = points[2 * k]
    const ay = points[2 * k + 1]
    const bx = points[2 * k + 2]
    const by = points[2 * k + 3]
    const ra = radii[k]
    const rb = radii[k + 1]
    const reach = Math.max(ra, rb)
    const dx = bx - ax
    const dy = by - ay
    const lengthSquared = dx * dx + dy * dy
    const x0 = Math.floor(Math.min(ax, bx) - reach)
    const x1 = Math.floor(Math.max(ax, bx) + reach)
    const y0 = Math.floor(Math.min(ay, by) - reach)
    const y1 = Math.floor(Math.max(ay, by) + reach)
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5 - ax
        const py = y + 0.5 - ay
        // How far along the piece the nearest point is, from 0 to 1.
        let t = lengthSquared > 0 ? (px * dx + py * dy) / lengthSquared : 0
        t = t < 0 ? 0 : t > 1 ? 1 : t
        const ox = px - dx * t
        const oy = py - dy * t
        const r = ra + (rb - ra) * t
        if (ox * ox + oy * oy <= r * r) plot(x, y)
      }
    }
  }
}
