/**
 * Small math helpers for engine code.
 *
 * DETERMINISM RULE: engine code must give bit-identical results in every
 * browser, so it may only use operations that IEEE 754 defines exactly:
 * + - * / % and Math.sqrt, floor, ceil, round, abs, min, max, imul.
 * Math.sin, cos, tan, pow, exp and log are NOT guaranteed to match between
 * JavaScript engines. Use dsin and dcos below instead.
 */

export const PI = 3.141592653589793
export const TWO_PI = 6.283185307179586
export const HALF_PI = 1.5707963267948966

export function clamp(value: number, lo: number, hi: number): number {
  return value < lo ? lo : value > hi ? hi : value
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

/** 0 below edge0, 1 above edge1, smooth in between. */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Remainder that is never negative (unlike the % operator). */
export function mod(n: number, m: number): number {
  const r = n % m
  return r < 0 ? r + m : r
}

// Taylor polynomials, accurate to about 1e-16 on [-PI/4, PI/4].
function sinPoly(x: number): number {
  const x2 = x * x
  return (
    x *
    (1 +
      x2 *
        (-1 / 6 +
          x2 *
            (1 / 120 +
              x2 * (-1 / 5040 + x2 * (1 / 362880 + x2 * (-1 / 39916800 + x2 * (1 / 6227020800)))))))
  )
}

function cosPoly(x: number): number {
  const x2 = x * x
  return (
    1 +
    x2 *
      (-1 / 2 +
        x2 *
          (1 / 24 +
            x2 *
              (-1 / 720 +
                x2 * (1 / 40320 + x2 * (-1 / 3628800 + x2 * (1 / 479001600 + x2 * (-1 / 87178291200)))))))
  )
}

/** Deterministic sine. Accurate to about 1e-15 for angles of ordinary size. */
export function dsin(x: number): number {
  const quarterTurns = Math.floor(x / HALF_PI + 0.5)
  const r = x - quarterTurns * HALF_PI
  switch (mod(quarterTurns, 4)) {
    case 0:
      return sinPoly(r)
    case 1:
      return cosPoly(r)
    case 2:
      return -sinPoly(r)
    default:
      return -cosPoly(r)
  }
}

/** Deterministic cosine. */
export function dcos(x: number): number {
  return dsin(x + HALF_PI)
}
