/** The little of Node that the tools use, declared here so that the project needs no types package for it. */

declare module 'node:fs' {
  export function mkdirSync(path: URL | string, options?: { recursive?: boolean }): void
  export function existsSync(path: URL | string): boolean
  export function readFileSync(path: URL | string, encoding: 'utf8'): string
  export function writeFileSync(path: URL | string, data: string): void
  export function appendFileSync(path: URL | string, data: string): void
}

declare module 'node:worker_threads' {
  export const isMainThread: boolean
  export const parentPort: {
    on(event: 'message', listener: (message: never) => void): void
    postMessage(message: unknown): void
  } | null
  export class Worker {
    constructor(file: URL | string, options?: { argv?: readonly string[]; env?: Record<string, string | undefined> })
    on(event: 'message', listener: (message: never) => void): void
    on(event: 'error', listener: (error: unknown) => void): void
    removeAllListeners(event: 'message' | 'error'): void
    postMessage(message: unknown): void
    terminate(): Promise<number>
  }
}
