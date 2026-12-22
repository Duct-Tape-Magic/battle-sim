/**
 * The keys of the game: everything that can be done from the keyboard, the
 * key each thing starts with, and the keys the player has chosen in their
 * place. The player's choice is kept in this browser.
 *
 * A key is written the way it is shown: "F", "Shift+D", "Space", "Enter",
 * "ArrowLeft", "Numpad7". Shift counts for letters and named keys; a digit
 * or a sign is the character itself, whatever it took to type it.
 */

export type KeyGroup = 'Units' | 'Settlers' | 'The turn' | 'The map' | 'Windows'

export interface KeyAction {
  readonly id: string
  readonly group: KeyGroup
  /** What it does, for the Keys window. */
  readonly label: string
  /** The keys it starts with: one or two. */
  readonly keys: readonly string[]
}

/** Every action a key can be given to, in the order the Keys window lists them. */
export const KEY_ACTIONS: readonly KeyAction[] = [
  { id: 'move-nw', group: 'Units', label: 'Move or attack up and left', keys: ['Q', 'Numpad7'] },
  { id: 'move-ne', group: 'Units', label: 'Move or attack up and right', keys: ['E', 'Numpad9'] },
  { id: 'move-w', group: 'Units', label: 'Move or attack left', keys: ['A', 'Numpad4'] },
  { id: 'move-e', group: 'Units', label: 'Move or attack right', keys: ['D', 'Numpad6'] },
  { id: 'move-sw', group: 'Units', label: 'Move or attack down and left', keys: ['Z', 'Numpad1'] },
  { id: 'move-se', group: 'Units', label: 'Move or attack down and right', keys: ['C', 'Numpad3'] },
  { id: 'fortify', group: 'Units', label: 'Fortify, or wake a fortified unit', keys: ['F'] },
  { id: 'skip', group: 'Units', label: 'No orders this turn', keys: ['Space'] },
  { id: 'wait', group: 'Units', label: 'Wait: go to the next unit, and come back to this one', keys: ['W'] },
  { id: 'show-unit', group: 'Units', label: 'Put the selected unit in the middle of the screen', keys: ['X'] },
  { id: 'open-city', group: 'Units', label: 'Open the city on the selected hex', keys: ['O'] },
  { id: 'wreck', group: 'Units', label: 'Wreck what the unit stands on', keys: ['Shift+P'] },
  { id: 'disband', group: 'Units', label: 'Disband the unit', keys: ['Shift+D'] },
  { id: 'rehome', group: 'Units', label: 'Make the city the unit stands in its home', keys: ['Shift+H'] },
  { id: 'order-1', group: 'Units', label: 'First order listed for an aircraft', keys: ['1'] },
  { id: 'order-2', group: 'Units', label: 'Second order listed', keys: ['2'] },
  { id: 'order-3', group: 'Units', label: 'Third order listed', keys: ['3'] },
  { id: 'order-4', group: 'Units', label: 'Fourth order listed', keys: ['4'] },
  { id: 'found', group: 'Settlers', label: 'Found a city, or build a watchtower with a Sentinel', keys: ['B'] },
  { id: 'road', group: 'Settlers', label: 'Build a road, or a railroad over a road', keys: ['R'] },
  { id: 'farmland', group: 'Settlers', label: 'Lay farmland', keys: ['I'] },
  { id: 'mine', group: 'Settlers', label: 'Dig a mine', keys: ['M'] },
  { id: 'lumber', group: 'Settlers', label: 'Build a lumber camp', keys: ['L'] },
  { id: 'fort', group: 'Settlers', label: 'Build a fort', keys: ['Shift+F'] },
  { id: 'clear', group: 'Settlers', label: 'Clear the forest, jungle or wetland', keys: ['K'] },
  { id: 'plant', group: 'Settlers', label: 'Plant a forest', keys: ['P'] },
  { id: 'auto', group: 'Settlers', label: 'Put on auto, or take off it', keys: ['Shift+A'] },
  { id: 'end-turn', group: 'The turn', label: 'End the turn', keys: ['Enter'] },
  { id: 'pan-left', group: 'The map', label: 'Move the map left', keys: ['ArrowLeft'] },
  { id: 'pan-right', group: 'The map', label: 'Move the map right', keys: ['ArrowRight'] },
  { id: 'pan-up', group: 'The map', label: 'Move the map up', keys: ['ArrowUp'] },
  { id: 'pan-down', group: 'The map', label: 'Move the map down', keys: ['ArrowDown'] },
  { id: 'grid', group: 'The map', label: 'Show or hide the hex grid', keys: ['G'] },
  { id: 'names', group: 'The map', label: 'Show or hide the city names', keys: ['Shift+N'] },
  { id: 'sound', group: 'The map', label: 'Turn the sound on or off', keys: ['Shift+M'] },
  { id: 'let-go', group: 'The map', label: 'Let go of what is selected', keys: ['Escape'] },
  { id: 'science', group: 'Windows', label: 'Science', keys: ['S'] },
  { id: 'training', group: 'Windows', label: 'Training', keys: ['T'] },
  { id: 'nations', group: 'Windows', label: 'Nations', keys: ['N'] },
  { id: 'power', group: 'Windows', label: 'Power: the graph of every nation', keys: ['Shift+G'] },
  { id: 'government', group: 'Windows', label: 'Government and wonders', keys: ['V'] },
  { id: 'units', group: 'Windows', label: 'Encyclopedia: your units, units, discoveries, wonders, city improvements and land', keys: ['U'] },
  { id: 'game', group: 'Windows', label: 'Game: save and load', keys: ['Shift+S'] },
  { id: 'help', group: 'Windows', label: 'Help', keys: ['H', '?'] },
  { id: 'keys', group: 'Windows', label: 'Keys: this window', keys: ['Shift+K'] },
]

export const KEY_GROUPS: readonly KeyGroup[] = ['Units', 'Settlers', 'The turn', 'The map', 'Windows']

/** The two keys of every action, by its id. '' is an empty place. */
export type Bindings = Readonly<Record<string, readonly [string, string]>>

/** The keys the game starts with. */
export function usualBindings(): Bindings {
  const bindings: Record<string, readonly [string, string]> = {}
  for (const action of KEY_ACTIONS) bindings[action.id] = [action.keys[0] ?? '', action.keys[1] ?? '']
  return bindings
}

const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'NumLock', 'AltGraph', 'Dead', 'Unidentified', 'Process'])

/**
 * The name of the key a key press is, or null for a press that is no key of
 * its own (Shift alone) or that belongs to the browser (with Ctrl, Alt or
 * the command key held).
 */
export function keyName(e: { key: string; code: string; shiftKey: boolean; ctrlKey?: boolean; altKey?: boolean; metaKey?: boolean }): string | null {
  if (e.ctrlKey || e.altKey || e.metaKey || MODIFIERS.has(e.key)) return null
  // The number pad is told from the row of digits, with NumLock on or off. Its Enter is Enter.
  if (e.code.startsWith('Numpad') && e.code !== 'NumpadEnter') return e.code
  let base: string
  if (e.key === ' ') {
    base = 'Space'
  } else if (e.key.length === 1) {
    const upper = e.key.toUpperCase()
    // A digit or a sign is itself: Shift is part of typing it.
    if (upper === e.key.toLowerCase()) return e.key
    base = upper
  } else {
    base = e.key
  }
  return e.shiftKey ? `Shift+${base}` : base
}

const SHOWN: Readonly<Record<string, string>> = {
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  Escape: 'Esc',
  NumpadAdd: 'Num +',
  NumpadSubtract: 'Num -',
  NumpadMultiply: 'Num *',
  NumpadDivide: 'Num /',
  NumpadDecimal: 'Num .',
}

/** A key as it is shown: "F", "Shift+D", "←", "Num 7". */
export function keyLabel(key: string): string {
  if (key === '') return ''
  const shift = key.startsWith('Shift+') && key.length > 6
  const base = shift ? key.slice(6) : key
  const shown = SHOWN[base] ?? (/^Numpad\d$/.test(base) ? `Num ${base.slice(6)}` : base)
  return shift ? `Shift+${shown}` : shown
}

/** The action a key is given to, or null. */
export function actionOf(bindings: Bindings, key: string): string | null {
  for (const action of KEY_ACTIONS) {
    const keys = bindings[action.id]
    if (keys && (keys[0] === key || keys[1] === key)) return action.id
  }
  return null
}

/** The first key of an action as it is shown, or '' if it has none. */
export function keyHint(bindings: Bindings, id: string): string {
  const keys = bindings[id]
  return keys ? keyLabel(keys[0] !== '' ? keys[0] : keys[1]) : ''
}

/** Words for a button with its key after them: "Fortify (F)". */
export function withKey(bindings: Bindings, id: string, words: string): string {
  const hint = keyHint(bindings, id)
  return hint === '' ? words : `${words} (${hint})`
}

/**
 * Give a key to an action, in its first or second place ('' empties the
 * place). A key does one thing: whatever had it before loses it, and `took`
 * names that action.
 */
export function rebind(bindings: Bindings, id: string, place: 0 | 1, key: string): { bindings: Bindings; took: string | null } {
  const next: Record<string, readonly [string, string]> = { ...bindings }
  let took: string | null = null
  if (key !== '') {
    for (const action of KEY_ACTIONS) {
      const keys = next[action.id]
      if (!keys || (keys[0] !== key && keys[1] !== key)) continue
      if (action.id !== id) took = action.id
      next[action.id] = [keys[0] === key ? '' : keys[0], keys[1] === key ? '' : keys[1]]
    }
  }
  const mine = next[id] ?? ['', '']
  next[id] = place === 0 ? [key, mine[1]] : [mine[0], key]
  return { bindings: next, took }
}

const STORE = 'battle-sim/keys'

/**
 * The keys chosen in this browser, or the usual ones. An action added to
 * the game since the choice was made gets its usual keys, unless the player
 * has given them to something else.
 */
export function readBindings(): Bindings {
  const usual = usualBindings()
  let kept: unknown
  try {
    kept = JSON.parse(window.localStorage.getItem(STORE) ?? 'null')
  } catch {
    return usual
  }
  if (typeof kept !== 'object' || kept === null) return usual
  const chosen = kept as Record<string, unknown>
  const bindings: Record<string, readonly [string, string]> = {}
  const used = new Set<string>()
  for (const action of KEY_ACTIONS) {
    const keys = chosen[action.id]
    if (!Array.isArray(keys)) continue
    const pair: [string, string] = [typeof keys[0] === 'string' ? keys[0] : '', typeof keys[1] === 'string' ? keys[1] : '']
    for (let place = 0; place < 2; place++) {
      if (used.has(pair[place])) pair[place] = ''
      else if (pair[place] !== '') used.add(pair[place])
    }
    bindings[action.id] = pair
  }
  for (const action of KEY_ACTIONS) {
    if (bindings[action.id]) continue
    const pair: [string, string] = [usual[action.id][0], usual[action.id][1]]
    for (let place = 0; place < 2; place++) {
      if (used.has(pair[place])) pair[place] = ''
      else if (pair[place] !== '') used.add(pair[place])
    }
    bindings[action.id] = pair
  }
  return bindings
}

/** Keep the keys the player chose. */
export function writeBindings(bindings: Bindings): void {
  try {
    window.localStorage.setItem(STORE, JSON.stringify(bindings))
  } catch {
    // Nothing is kept: the keys hold for this visit.
  }
}
