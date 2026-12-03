import { describe, expect, it } from 'vitest'
import { MinHeap } from '../src/engine/core/heap.ts'
import { clamp, dcos, dsin, lerp, mod, smoothstep, TWO_PI } from '../src/engine/core/math.ts'
import { Rng, seedFromString } from '../src/engine/core/rng.ts'

describe('Rng', () => {
  it('repeats exactly for the same seed', () => {
    const a = new Rng('valdren-1800')
    const b = new Rng('valdren-1800')
    for (let i = 0; i < 200; i++) expect(a.uint32()).toBe(b.uint32())
  })

  it('differs for different seeds', () => {
    const a = new Rng('seed-a')
    const b = new Rng('seed-b')
    const same = Array.from({ length: 20 }, () => a.uint32() === b.uint32()).filter(Boolean)
    expect(same.length).toBeLessThan(3)
  })

  it('matches the recorded sequence (guards against accidental algorithm changes)', () => {
    const rng = new Rng('battle-sim')
    const first = Array.from({ length: 5 }, () => rng.uint32())
    expect(first).toEqual(GOLDEN_SEQUENCE)
  })

  it('can be saved and resumed from its state', () => {
    const rng = new Rng('save-me')
    for (let i = 0; i < 37; i++) rng.uint32()
    const saved = JSON.parse(JSON.stringify(rng.state))
    const expected = Array.from({ length: 10 }, () => rng.uint32())
    const resumed = new Rng(saved)
    expect(Array.from({ length: 10 }, () => resumed.uint32())).toEqual(expected)
  })

  it('keeps floats in [0, 1) and ints in range', () => {
    const rng = new Rng('ranges')
    for (let i = 0; i < 2000; i++) {
      const f = rng.float()
      expect(f).toBeGreaterThanOrEqual(0)
      expect(f).toBeLessThan(1)
      const n = rng.int(7)
      expect(Number.isInteger(n)).toBe(true)
      expect(n).toBeGreaterThanOrEqual(0)
      expect(n).toBeLessThan(7)
      const b = rng.between(-3, 3)
      expect(b).toBeGreaterThanOrEqual(-3)
      expect(b).toBeLessThanOrEqual(3)
    }
  })

  it('spreads values evenly', () => {
    const rng = new Rng('spread')
    const buckets = new Array<number>(10).fill(0)
    const samples = 20000
    for (let i = 0; i < samples; i++) buckets[rng.int(10)]!++
    for (const count of buckets) {
      expect(count).toBeGreaterThan(samples / 10 - 300)
      expect(count).toBeLessThan(samples / 10 + 300)
    }
  })

  it('shuffles without losing items', () => {
    const rng = new Rng('shuffle')
    const items = Array.from({ length: 50 }, (_, i) => i)
    const shuffled = rng.shuffle(items.slice())
    expect(shuffled).not.toEqual(items)
    expect(shuffled.slice().sort((x, y) => x - y)).toEqual(items)
  })

  it('derives independent streams without disturbing the parent', () => {
    const parent = new Rng('parent')
    const before = JSON.stringify(parent.state)
    const child1 = parent.derive('terrain')
    const child2 = parent.derive('rivers')
    expect(JSON.stringify(parent.state)).toBe(before)
    expect(child1.uint32()).not.toBe(child2.uint32())
    expect(parent.derive('terrain').uint32()).toBe(new Rng(child1Seed(parent)).uint32())
  })

  it('produces unsigned 32-bit state values', () => {
    const state = seedFromString('unsigned')
    for (const v of [state.a, state.b, state.c, state.d]) {
      expect(Number.isInteger(v)).toBe(true)
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThanOrEqual(0xffffffff)
    }
  })
})

function child1Seed(parent: Rng): string {
  const { a, b, c, d } = parent.state
  return `${a}.${b}.${c}.${d}/terrain`
}

// First five numbers for the seed "battle-sim". If this test fails, the
// generator changed and every saved game and shared map seed would change too.
const GOLDEN_SEQUENCE: number[] = [3962957181, 2043215602, 350605503, 3914314544, 354039302]

describe('math helpers', () => {
  it('clamps, lerps and wraps', () => {
    expect(clamp(5, 0, 3)).toBe(3)
    expect(clamp(-1, 0, 3)).toBe(0)
    expect(clamp(2, 0, 3)).toBe(2)
    expect(lerp(10, 20, 0.25)).toBe(12.5)
    expect(mod(-1, 5)).toBe(4)
    expect(mod(7, 5)).toBe(2)
    expect(smoothstep(0, 1, -2)).toBe(0)
    expect(smoothstep(0, 1, 0.5)).toBe(0.5)
    expect(smoothstep(0, 1, 9)).toBe(1)
  })

  it('has deterministic sine and cosine that agree with the built-in ones', () => {
    for (let i = -400; i <= 400; i++) {
      const x = (i / 100) * TWO_PI
      expect(Math.abs(dsin(x) - Math.sin(x))).toBeLessThan(1e-12)
      expect(Math.abs(dcos(x) - Math.cos(x))).toBeLessThan(1e-12)
    }
    expect(dsin(0)).toBe(0)
    expect(dcos(0)).toBe(1)
  })
})

describe('MinHeap', () => {
  it('pops values in key order', () => {
    const rng = new Rng('heap')
    const heap = new MinHeap()
    const keys: number[] = []
    for (let i = 0; i < 500; i++) {
      const key = rng.int(1000)
      keys.push(key)
      heap.push(key, i)
    }
    expect(heap.size).toBe(500)
    let previous = -1
    while (heap.size > 0) {
      const key = heap.peekKey()
      const value = heap.pop()
      expect(keys[value]).toBe(key)
      expect(key).toBeGreaterThanOrEqual(previous)
      previous = key
    }
  })

  it('breaks ties by the smaller value', () => {
    const heap = new MinHeap()
    for (const v of [5, 1, 4, 2, 3]) heap.push(7, v)
    expect([heap.pop(), heap.pop(), heap.pop(), heap.pop(), heap.pop()]).toEqual([1, 2, 3, 4, 5])
  })

  it('refuses to pop when empty', () => {
    expect(() => new MinHeap().pop()).toThrow()
  })
})
