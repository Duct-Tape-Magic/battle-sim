/**
 * Lets the published game open with no internet (PLAN.md, decision 212).
 *
 * The build writes `sw.js`, a service worker: a small script the browser
 * keeps beside the page. It stores every file of the game the first time the
 * page is opened. After that the page itself still comes from the internet
 * where there is any, so a new version is seen at once, and from the store
 * where there is none or it is slow. The other files have their contents in
 * their names, so the stored ones are always right.
 */

import type { Plugin } from 'vite'

/** The files that are copied as they are, and so are not in the bundle. */
const COPIED = ['favicon.svg', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png']

/** A short name for a text that changes when the text does. */
function nameFor(text: string): string {
  let hash = 0x811c9dc5
  for (let k = 0; k < text.length; k++) hash = Math.imul(hash ^ text.charCodeAt(k), 0x01000193)
  return (hash >>> 0).toString(36)
}

/** The service worker's script. */
export function workerScript(files: readonly string[], version: string): string {
  return `const OURS = 'battle-sim-files-'
const STORE = OURS + ${JSON.stringify(version)}
const FILES = ${JSON.stringify(files)}
const SLOW = 4000

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STORE)
      .then((store) => store.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  )
})

// The version before this one is kept too: a page still open on it may yet ask for one of its files.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) => {
      const old = names.filter((name) => name.startsWith(OURS) && name !== STORE)
      return Promise.all(old.slice(0, -1).map((name) => caches.delete(name)))
    }),
  )
})

// However a file is asked for, it is the same file: a server's Vary header must not hide the stored one.
const ANY = { ignoreSearch: true, ignoreVary: true }
const stored = (request) =>
  caches.open(STORE).then((store) => store.match(request, ANY)).then((found) => found || caches.match(request, ANY))

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return
  if (request.mode !== 'navigate') {
    event.respondWith(stored(request).then((found) => found || fetch(request)))
    return
  }
  const live = fetch(request)
  const late = new Promise((done) => setTimeout(done, SLOW)).then(() => stored('./')).then((found) => found || live)
  event.respondWith(Promise.race([live, late]).catch(() => stored('./').then((found) => found || Response.error())))
})
`
}

export function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const page = bundle['index.html']
      const text = page?.type === 'asset' ? String(page.source) : ''
      const files = ['./', ...Object.keys(bundle).filter((file) => file !== 'index.html').sort(), ...COPIED]
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: workerScript(files, nameFor(files.join() + text)) })
    },
  }
}
