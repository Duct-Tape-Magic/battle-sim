import { describe, expect, it } from 'vitest'
import { workerScript } from '../tools/offline.ts'

type Handler = (event: unknown) => void

/** The service worker, run with a stand-in for the browser round it. */
function worker(version: string, online: () => boolean, shelves = new Map<string, Map<string, string>>()) {
  const handlers = new Map<string, Handler>()
  const nameOf = (request: { url: string } | string): string => new URL(typeof request === 'string' ? request : request.url, 'https://a.test/game/').pathname
  const fetched = (request: { url: string } | string): Promise<string> =>
    online() ? Promise.resolve(`${version} ${nameOf(request)}`) : Promise.reject(new Error('offline'))
  const store = (name: string) => {
    const shelf = shelves.get(name) ?? new Map<string, string>()
    shelves.set(name, shelf)
    return {
      addAll: async (list: { url: string }[]) => {
        for (const one of list) shelf.set(nameOf(one), await fetched(one))
      },
      // As a server that sends "Vary: Origin" makes it: a stored file is found only by a request that says not to mind that.
      match: async (request: { url: string } | string, how?: { ignoreVary?: boolean }) => (how?.ignoreVary ? shelf.get(nameOf(request)) : undefined),
    }
  }
  const caches = {
    open: async (name: string) => store(name),
    keys: async () => [...shelves.keys()],
    delete: async (name: string) => shelves.delete(name),
    match: async (request: { url: string } | string, how?: { ignoreVary?: boolean }) => (how?.ignoreVary ? [...shelves.values()] : []).map((shelf) => shelf.get(nameOf(request))).find((found) => found),
  }
  const self = { addEventListener: (kind: string, handler: Handler) => handlers.set(kind, handler), skipWaiting: async () => undefined, location: { origin: 'https://a.test' } }
  const Request = class {
    url: string
    constructor(url: string) {
      this.url = new URL(url, 'https://a.test/game/').href
    }
  }
  new Function('self', 'caches', 'fetch', 'Request', 'Response', workerScript(['./', `assets/${version}.js`], version))(self, caches, fetched, Request, { error: () => 'failed' })
  const wait = async (kind: string): Promise<void> => {
    let work: Promise<unknown> = Promise.resolve()
    handlers.get(kind)?.({ waitUntil: (one: Promise<unknown>) => (work = one) })
    await work
  }
  const ask = async (path: string, mode = 'no-cors'): Promise<unknown> => {
    let answer: unknown = 'left alone'
    handlers.get('fetch')?.({ request: { method: 'GET', mode, url: new URL(path, 'https://a.test/game/').href }, respondWith: (one: unknown) => (answer = one) })
    return answer
  }
  return { wait, ask, shelves }
}

describe('the game with no internet', () => {
  it('opens from the files it stored, and from the internet where there is any', async () => {
    let online = true
    const one = worker('one', () => online)
    await one.wait('install')
    await one.wait('activate')
    expect(await one.ask('./', 'navigate')).toBe('one /game/')
    online = false
    expect(await one.ask('./', 'navigate')).toBe('one /game/')
    expect(await one.ask('assets/one.js')).toBe('one /game/assets/one.js')
    await expect(one.ask('assets/other.js')).rejects.toThrow('offline')
    expect(await one.ask('https://b.test/x')).toBe('left alone')
  })

  it('keeps the version before, for a page still open on it, and drops the ones before that', async () => {
    const shelves = new Map<string, Map<string, string>>([['someone-else', new Map()]])
    for (const version of ['one', 'two', 'three']) {
      const now = worker(version, () => true, shelves)
      await now.wait('install')
      await now.wait('activate')
    }
    expect([...shelves.keys()]).toEqual(['someone-else', 'battle-sim-files-two', 'battle-sim-files-three'])
  })
})
