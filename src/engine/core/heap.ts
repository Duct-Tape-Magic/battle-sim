/**
 * A binary min-heap of (key, value) pairs of numbers.
 *
 * Used wherever the engine needs "the cheapest thing next": river flow now,
 * pathfinding later. Ties on key are broken by the smaller value, so the pop
 * order never depends on the order things were pushed in.
 */
export class MinHeap {
  // Kept in two plain arrays of numbers that grow as needed, so that a search pushes and pops without making anything.
  private keys = new Float64Array(64)
  private values = new Float64Array(64)
  private count = 0

  get size(): number {
    return this.count
  }

  push(key: number, value: number): void {
    if (this.count === this.keys.length) {
      const keys = new Float64Array(this.count * 2)
      const values = new Float64Array(this.count * 2)
      keys.set(this.keys)
      values.set(this.values)
      this.keys = keys
      this.values = values
    }
    const keys = this.keys
    const values = this.values
    // The new pair rises from the end for as long as it comes before the one above it.
    let i = this.count++
    while (i > 0) {
      const parent = (i - 1) >> 1
      const above = keys[parent]
      if (!(key < above || (key === above && value < values[parent]))) break
      keys[i] = above
      values[i] = values[parent]
      i = parent
    }
    keys[i] = key
    values[i] = value
  }

  /** Empty the heap, to use it again. */
  clear(): void {
    this.count = 0
  }

  /** Remove and return the value with the smallest key. The heap must not be empty. */
  pop(): number {
    if (this.count === 0) throw new Error('MinHeap.pop: empty heap')
    const keys = this.keys
    const values = this.values
    const top = values[0]
    const n = --this.count
    if (n > 0) {
      // The last pair sinks from the top for as long as the lesser of the two below it comes before it.
      const key = keys[n]
      const value = values[n]
      let i = 0
      for (;;) {
        let child = 2 * i + 1
        if (child >= n) break
        const right = child + 1
        if (right < n && (keys[right] < keys[child] || (keys[right] === keys[child] && values[right] < values[child]))) child = right
        if (!(keys[child] < key || (keys[child] === key && values[child] < value))) break
        keys[i] = keys[child]
        values[i] = values[child]
        i = child
      }
      keys[i] = key
      values[i] = value
    }
    return top
  }

  /** The smallest key, without removing it. */
  peekKey(): number {
    if (this.count === 0) throw new Error('MinHeap.peekKey: empty heap')
    return this.keys[0]
  }
}
