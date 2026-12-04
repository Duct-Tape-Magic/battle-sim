/**
 * Which world is on screen: its seed and size, kept in the page address so
 * a world can be bookmarked or shared as a link.
 */

import { WORLD_SIZES } from '../engine/map/generator.ts'
import type { WorldSizeKey } from '../engine/map/generator.ts'

export interface WorldChoice {
  readonly seed: string
  readonly size: WorldSizeKey
}

const FIRST = [
  'amber', 'ashen', 'bitter', 'black', 'bold', 'brass', 'bright', 'broken', 'cold', 'copper',
  'crimson', 'distant', 'dusty', 'eastern', 'fallen', 'golden', 'grand', 'grey', 'hidden', 'hollow',
  'iron', 'ivory', 'last', 'lone', 'long', 'lost', 'northern', 'old', 'pale', 'quiet',
  'red', 'royal', 'rusted', 'salt', 'scarlet', 'silent', 'silver', 'southern', 'steel', 'stone',
  'storm', 'western', 'white', 'wild', 'winter',
]

const SECOND = [
  'anchor', 'banner', 'bastion', 'bay', 'bridge', 'cannon', 'cape', 'citadel', 'coast', 'column',
  'crossing', 'delta', 'divide', 'eagle', 'falcon', 'field', 'flank', 'ford', 'fort', 'front',
  'garrison', 'gate', 'harbor', 'heights', 'line', 'march', 'pass', 'plain', 'post', 'rampart',
  'reach', 'redoubt', 'ridge', 'river', 'road', 'salient', 'sentinel', 'shore', 'signal', 'spur',
  'standard', 'strait', 'summit', 'tower', 'vale', 'watch',
]

/** A fresh, easy-to-remember seed such as "iron-ridge-42". */
export function randomSeed(): string {
  const picks = new Uint32Array(3)
  crypto.getRandomValues(picks)
  const first = FIRST[picks[0] % FIRST.length]
  const second = SECOND[picks[1] % SECOND.length]
  return `${first}-${second}-${10 + (picks[2] % 90)}`
}

/** Tidy up typed seed text: no stray spaces, not too long. */
export function cleanSeed(text: string): string {
  return text.trim().replace(/\s+/g, '-').slice(0, 40)
}

export function isWorldSize(value: string | null): value is WorldSizeKey {
  return value !== null && Object.hasOwn(WORLD_SIZES, value)
}

/** The world named in the page address, if there is one. */
export function readWorldFromUrl(): WorldChoice | null {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const seed = cleanSeed(params.get('seed') ?? '')
  if (seed === '') return null
  const size = params.get('size')
  return { seed, size: isWorldSize(size) ? size : 'standard' }
}

export function writeWorldToUrl(world: WorldChoice): void {
  const hash = `#${new URLSearchParams({ seed: world.seed, size: world.size }).toString()}`
  if (window.location.hash !== hash) window.history.replaceState(null, '', hash)
}
