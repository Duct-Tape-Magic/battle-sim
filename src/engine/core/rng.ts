/**
 * Seeded random numbers.
 *
 * All luck in the game comes from here, never from Math.random, so that the
 * same seed (or the same save) always replays the same way. The generator
 * state is a plain object of four integers, which lets it live inside the
 * saved game.
 *
 * Algorithm: sfc32 (Small Fast Counter), seeded through the cyrb128 hash.
 */

export interface RngState {
  a: number
  b: number
  c: number
  d: number
}

/** Hash any text into a full generator state. */
export function seedFromString(seed: string): RngState {
  let h1 = 1779033703
  let h2 = 3144134277
  let h3 = 1013904242
  let h4 = 2773480762
  for (let i = 0; i < seed.length; i++) {
    const k = seed.charCodeAt(i)
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067)
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233)
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213)
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179)
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067)
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233)
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213)
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179)
  h1 ^= h2 ^ h3 ^ h4
  h2 ^= h1
  h3 ^= h1
  h4 ^= h1
  const state: RngState = { a: h1 >>> 0, b: h2 >>> 0, c: h3 >>> 0, d: h4 >>> 0 }
  // Let the generator settle before anyone uses it.
  for (let i = 0; i < 16; i++) nextUint32(state)
  return state
}

/** Advance the state and return an integer from 0 to 2^32 - 1. */
export function nextUint32(state: RngState): number {
  const a = state.a | 0
  const b = state.b | 0
  const c = state.c | 0
  const d = state.d | 0
  const t = (((a + b) | 0) + d) | 0
  state.d = (d + 1) >>> 0
  state.a = (b ^ (b >>> 9)) >>> 0
  state.b = (c + (c << 3)) >>> 0
  const rotated = (c << 21) | (c >>> 11)
  state.c = (rotated + t) >>> 0
  return t >>> 0
}

/** A convenient wrapper around a generator state. It changes the state in place. */
export class Rng {
  readonly state: RngState

  /** Pass text to start a fresh stream, or an existing state object to continue one. */
  constructor(seed: string | RngState) {
    this.state = typeof seed === 'string' ? seedFromString(seed) : seed
  }

  /** Integer from 0 to 2^32 - 1. */
  uint32(): number {
    return nextUint32(this.state)
  }

  /** Number from 0 (inclusive) to 1 (exclusive). */
  float(): number {
    return nextUint32(this.state) / 4294967296
  }

  /** Integer from 0 to n - 1. */
  int(n: number): number {
    return Math.floor(this.float() * n)
  }

  /** Integer from min to max, both included. */
  between(min: number, max: number): number {
    return min + this.int(max - min + 1)
  }

  /** True with the given probability (0 to 1). */
  chance(probability: number): boolean {
    return this.float() < probability
  }

  /** One item picked at random. The list must not be empty. */
  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error('Rng.pick: empty list')
    return items[this.int(items.length)] as T
  }

  /** Shuffle a list in place and return it. */
  shuffle<T>(items: T[]): T[] {
    for (let i = items.length - 1; i > 0; i--) {
      const j = this.int(i + 1)
      const tmp = items[i] as T
      items[i] = items[j] as T
      items[j] = tmp
    }
    return items
  }

  /**
   * A new, independent stream named by a label. Deriving does not advance
   * this stream, so adding a new derived stream later never changes the
   * numbers the existing ones produce.
   */
  derive(label: string): Rng {
    const { a, b, c, d } = this.state
    return new Rng(`${a}.${b}.${c}.${d}/${label}`)
  }
}
