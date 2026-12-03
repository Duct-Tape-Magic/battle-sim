/**
 * A binary min-heap of (key, value) pairs of numbers.
 *
 * Used wherever the engine needs "the cheapest thing next": river flow now,
 * pathfinding later. Ties on key are broken by the smaller value, so the pop
 * order never depends on the order things were pushed in.
 */
export class MinHeap {
  private readonly keys: number[] = []
  private readonly values: number[] = []

  get size(): number {
    return this.keys.length
  }

  push(key: number, value: number): void {
    const keys = this.keys
    const values = this.values
    let i = keys.length
    keys.push(key)
    values.push(value)
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (!this.less(i, parent)) break
      this.swap(i, parent)
      i = parent
    }
  }

  /** Remove and return the value with the smallest key. The heap must not be empty. */
  pop(): number {
    const keys = this.keys
    const values = this.values
    if (keys.length === 0) throw new Error('MinHeap.pop: empty heap')
    const top = values[0] as number
    const lastKey = keys.pop() as number
    const lastValue = values.pop() as number
    const n = keys.length
    if (n > 0) {
      keys[0] = lastKey
      values[0] = lastValue
      let i = 0
      for (;;) {
        const left = 2 * i + 1
        const right = left + 1
        let smallest = i
        if (left < n && this.less(left, smallest)) smallest = left
        if (right < n && this.less(right, smallest)) smallest = right
        if (smallest === i) break
        this.swap(i, smallest)
        i = smallest
      }
    }
    return top
  }

  /** The smallest key, without removing it. */
  peekKey(): number {
    if (this.keys.length === 0) throw new Error('MinHeap.peekKey: empty heap')
    return this.keys[0] as number
  }

  private less(i: number, j: number): boolean {
    const ki = this.keys[i] as number
    const kj = this.keys[j] as number
    if (ki !== kj) return ki < kj
    return (this.values[i] as number) < (this.values[j] as number)
  }

  private swap(i: number, j: number): void {
    const keys = this.keys
    const values = this.values
    const k = keys[i] as number
    keys[i] = keys[j] as number
    keys[j] = k
    const v = values[i] as number
    values[i] = values[j] as number
    values[j] = v
  }
}
