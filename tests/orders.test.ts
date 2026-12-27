import { describe, expect, it } from 'vitest'
import { Soldier } from '../src/data/soldiers.ts'
import { weaponByKey } from '../src/data/weapons.ts'
import { loadGame, saveGame } from '../src/engine/game/save.ts'
import { unitById } from '../src/engine/game/game.ts'
import { setFortified } from '../src/engine/units/fortify.ts'
import { moveUnit } from '../src/engine/units/movement.ts'
import { orderWork } from '../src/engine/units/settlers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { inHex } from '../src/render/pixelHex.ts'
import { rgb } from '../src/render/palette.ts'
import { COUNTER, inCounter, paintUnit, UNIT_H, UNIT_W } from '../src/render/unitArt.ts'
import { cityInk, cityPixels, cityShades, fadedPixels, fortPixels, FREE_CITY, garrisonPixels, inWall, stackPixels } from '../src/render/unitSprites.ts'
import { actionOf, KEY_ACTIONS, keyHint, keyLabel, keyName, readBindings, rebind, usualBindings, withKey } from '../src/ui/keys.ts'
import { drawnStacks, shipTaken, tapOrder } from '../src/ui/stacks.ts'
import { awaitsOrders, heldInCity, nextWaiting, waitingUnits } from '../src/ui/waiting.ts'
import { at, field, game, MIDDLE, settle, settlers, toward, unit } from './field.ts'

const NOBODY: ReadonlySet<number> = new Set()

describe('the units that wait for orders', () => {
  it('are those with Movement left that are not fortified, at work, on auto or passed over', () => {
    // A road starts beside a city.
    const ground = settle(field(), at(2, 3))
    const spent = { ...unit(1, 0, at(1, 1)), movesLeft: 0 }
    const working = orderWork(ground, game(settlers(2, 0, at(2, 2))), 2, 'road')
    if (!working) throw new Error('the road was refused')
    const auto = { ...settlers(3, 0, at(3, 3)), tends: MIDDLE }
    const state = setFortified(
      game(unit(0, 0, at(0, 0)), spent, working.units[0], auto, unit(4, 0, at(5, 5)), unit(5, 0, at(6, 6)), unit(6, 1, at(8, 8))),
      4,
      true,
    )
    expect(state.units.map(awaitsOrders)).toEqual([true, false, false, false, false, true, true])
    // Only the player's own, and not the one told "no orders this turn".
    expect(waitingUnits(state, NOBODY).map((one) => one.id)).toEqual([0, 5])
    expect(waitingUnits(state, new Set([5])).map((one) => one.id)).toEqual([0])
  })

  it('do not count a unit fortified inside a city of its nation, which is woken from the city screen alone', () => {
    const city = at(2, 3)
    const start = { ...game(unit(0, 0, city), unit(1, 0, city), unit(2, 0, at(5, 5)), unit(3, 1, at(8, 8))), cities: [[city], [at(8, 8)]] }
    const state = setFortified(setFortified(setFortified(start, 0, true), 2, true), 3, true)
    // Fortified in its own city it is held; one that is not fortified, or is fortified in the field, is not.
    expect(state.units.map((one) => heldInCity(state, one))).toEqual([true, false, false, true])
    expect(heldInCity(setFortified(state, 0, false), unitById(setFortified(state, 0, false), 0)!)).toBe(false)
  })

  it('are gone to nearest first, and those told to wait after all the others', () => {
    const ground = field()
    const state = game(unit(0, 0, at(0, 0)), unit(1, 0, at(8, 8)), unit(2, 0, at(4, 5)), unit(3, 0, at(4, 3)))
    expect(nextWaiting(ground, state, NOBODY, [], MIDDLE)?.id).toBe(2)
    expect(nextWaiting(ground, state, NOBODY, [], at(7, 8))?.id).toBe(1)
    // With nowhere to measure from, the first unit.
    expect(nextWaiting(ground, state, NOBODY, [], -1)?.id).toBe(0)
    // Told to wait, the nearest two come last, in the order they were told.
    expect(nextWaiting(ground, state, NOBODY, [3, 2], MIDDLE)?.id).toBe(0)
    expect(nextWaiting(ground, state, new Set([0, 1]), [3, 2], MIDDLE)?.id).toBe(3)
    expect(nextWaiting(ground, state, new Set([0, 1, 3]), [3, 2], MIDDLE)?.id).toBe(2)
    expect(nextWaiting(ground, state, new Set([0, 1, 2, 3]), [3, 2], MIDDLE)).toBeNull()
  })

  it('do not include soldiers who have gone aboard a ship: they stand on sentry until ordered ashore', () => {
    const sea = at(5, 4)
    const ground = field((map) => {
      map.terrain[sea] = Terrain.Coast
    })
    const ship = unit(1, 0, sea, Soldier.Operator, 'galley')
    const boarded = moveUnit(ground, game(unit(0, 0, MIDDLE), ship), 0, sea)
    if (!boarded) throw new Error('boarding was refused')
    expect(unitById(boarded.game, 0)).toMatchObject({ hex: sea, fortified: true })
    expect(waitingUnits(boarded.game, NOBODY).map((one) => one.id)).toEqual([1])
  })
})

describe('a click on a ship with soldiers aboard', () => {
  const sea = at(5, 4)
  const ground = field((map) => {
    map.terrain[sea] = Terrain.Coast
  })
  // The soldiers come before the ship in the list of units, and have Movement left; the ship has none.
  const aboard = [unit(0, 0, sea), unit(1, 0, sea), { ...unit(2, 0, sea, Soldier.Operator, 'galley'), movesLeft: 0 }]

  it('takes the ship first, always, and then those aboard it', () => {
    expect(shipTaken(ground, sea, aboard)?.id).toBe(2)
    expect(tapOrder(ground, sea, aboard).map((one) => one.id)).toEqual([2, 0, 1])
  })

  it('changes nothing on land: units are taken as they stand', () => {
    const ashore = aboard.map((one) => ({ ...one, hex: MIDDLE }))
    expect(shipTaken(ground, MIDDLE, ashore)).toBeUndefined()
    expect(tapOrder(ground, MIDDLE, ashore).map((one) => one.id)).toEqual([0, 1, 2])
    expect(shipTaken(ground, -1, aboard)).toBeUndefined()
  })
})

describe('an older save', () => {
  it('opens with nobody of the player\'s fortified, and the rivals\' units that stood still fortified', () => {
    const state = game({ ...unit(0, 0, MIDDLE), dugIn: true }, { ...unit(1, 1, at(1, 1)), dugIn: true }, unit(2, 1, at(2, 2)))
    const saved = JSON.parse(JSON.stringify(saveGame(state, 'test', 'small'))) as { game: { units: Record<string, unknown>[] } }
    for (const one of saved.game.units) delete one.fortified
    const opened = loadGame(saved)
    expect(opened?.units.map((one) => one.fortified)).toEqual([false, true, false])
    // A save of today keeps what it says.
    const kept = loadGame(JSON.parse(JSON.stringify(saveGame(setFortified(state, 0, true), 'test', 'small'))))
    expect(kept?.units.map((one) => one.fortified)).toEqual([true, false, false])
  })
})

describe('what the map draws on a hex', () => {
  const CITY = at(2, 4)
  const ground = settle(field(), CITY)

  it('is the selected unit, or the first that is not fortified, greyed if it is fortified', () => {
    const state = setFortified(game(unit(0, 0, MIDDLE), unit(1, 0, MIDDLE), unit(2, 0, at(6, 6))), 0, true)
    expect(drawnStacks(ground, state.units, -1).map((one) => [one.hex, one.top?.id, one.count, one.faded])).toEqual([
      [MIDDLE, 1, 2, false],
      [at(6, 6), 2, 1, false],
    ])
    expect(drawnStacks(ground, state.units, 0)[0]).toMatchObject({ top: { id: 0 }, faded: true })
    // Alone and fortified in the open, a unit is still drawn, greyed.
    const alone = setFortified(game(unit(0, 0, MIDDLE)), 0, true)
    expect(drawnStacks(ground, alone.units, -1)[0]).toMatchObject({ top: { id: 0 }, count: 1, faded: true })
  })

  it('is not greyed for Settlers at work, fortified or not: they are busy, not on sentry', () => {
    // (A rival fortifies every unit of its that did not move, its Settlers at work among them.)
    const roadside = settle(field(), at(2, 3))
    const working = orderWork(roadside, game(settlers(2, 0, at(2, 2))), 2, 'road')
    if (!working) throw new Error('the road was refused')
    const rested = { ...working, units: working.units.map((one) => ({ ...one, fortified: true })) }
    expect(drawnStacks(roadside, rested.units, -1)[0]).toMatchObject({ top: { id: 2 }, faded: false })
    // With no work they are on sentry, and greyed.
    const sentry = rested.units.map((one) => ({ ...one, job: null }))
    expect(drawnStacks(roadside, sentry, -1)[0]).toMatchObject({ top: { id: 2 }, faded: true })
  })

  it('is the city alone when everyone in it is fortified, with their number', () => {
    let state = game(unit(0, 0, CITY), unit(1, 0, CITY))
    expect(drawnStacks(ground, state.units, -1)[0]).toMatchObject({ top: { id: 0 }, count: 2, faded: false })
    state = setFortified(state, 0, true)
    expect(drawnStacks(ground, state.units, -1)[0]).toMatchObject({ top: { id: 1 }, count: 2, faded: false })
    state = setFortified(state, 1, true)
    expect(drawnStacks(ground, state.units, -1)[0]).toEqual({ hex: CITY, top: null, count: 2, faded: false, aloft: false })
    // Selected, one of them is shown.
    expect(drawnStacks(ground, state.units, 1)[0]).toMatchObject({ top: { id: 1 }, count: 2, faded: true })
  })

  it('is a counter in the shape of a smaller hexagon that leaves the edge of the hex clear', () => {
    let covered = 0
    let hex = 0
    const widths: number[] = []
    for (let y = 0; y < UNIT_H; y++) {
      let width = 0
      for (let x = 0; x < UNIT_W; x++) {
        if (inHex(x, y)) hex++
        if (!inCounter(x, y)) continue
        covered++
        width++
        // Every pixel of the counter is inside the hex, and so is the pixel beyond it on each side.
        expect(inHex(x - 1, y) && inHex(x + 1, y) && inHex(x, y - 1) && inHex(x, y + 1), `${x},${y}`).toBe(true)
        // The same on both sides of the middle, and within its outermost pixels.
        expect(inCounter(UNIT_W - 1 - x, y)).toBe(true)
        expect(x >= COUNTER.left && x <= COUNTER.right && y >= COUNTER.top && y <= COUNTER.bottom).toBe(true)
      }
      if (width > 0) widths.push(width)
    }
    // Pointed at the top and the bottom like the hex: 4 pixels more each row, then a straight side, then back to a point.
    expect(widths.slice(0, 6)).toEqual([4, 8, 12, 16, 20, 22])
    expect([...widths].reverse()).toEqual(widths)
    expect(Math.max(...widths)).toBe(COUNTER.right - COUNTER.left + 1)
    expect(widths).toHaveLength(COUNTER.bottom - COUNTER.top + 1)
    // Three tenths of the hex shows round it.
    expect(covered / hex).toBeLessThan(0.71)
  })

  it('greys a fortified unit without hiding whose it is, and leaves its pips white', () => {
    const musket = weaponByKey('musket')
    const plain = paintUnit(Soldier.Attacker, musket, 0x2e6fd6).pixels
    const faded = fadedPixels(plain)
    const spread = (pixel: number): number => {
      const parts = [pixel & 0xff, (pixel >>> 8) & 0xff, (pixel >>> 16) & 0xff]
      return Math.max(...parts) - Math.min(...parts)
    }
    // On the counter's straight side, inside its lit edge and clear of the figure.
    const face = (COUNTER.top + 6) * UNIT_W + COUNTER.left + 1
    // The same shape: clear where it was clear, solid where it was solid.
    for (let i = 0; i < plain.length; i++) expect(faded[i] >>> 24).toBe(plain[i] >>> 24)
    // Duller, but still more blue than anything else.
    expect(spread(faded[face])).toBeLessThan(spread(plain[face]) / 2)
    expect((faded[face] >>> 16) & 0xff).toBeGreaterThan(faded[face] & 0xff)
    const stack = stackPixels(Soldier.Attacker, musket.id, 0x2e6fd6, 2, true)
    expect(Array.from(stack).filter((pixel) => pixel === 0xffffffff)).toHaveLength(8)
  })

  it('marks a garrison with a pip for each unit in it, even for one', () => {
    for (const count of [1, 2, 3]) {
      const pixels = garrisonPixels(count)
      expect(Array.from(pixels).filter((pixel) => pixel === 0xffffffff)).toHaveLength(count * 4)
      // Nothing but the pips and the line round them: all of it in the top point of the hex.
      for (let i = 0; i < pixels.length; i++) if (pixels[i] !== 0) expect(Math.floor(i / UNIT_W)).toBeLessThan(7)
    }
    expect(garrisonPixels(0).every((pixel) => pixel === 0)).toBe(true)
  })

  it('draws a city over its whole hex in patches of shades of its holder’s colour, with its citizens in a dark shade of it', () => {
    const BLUE = 0x2e6fd6
    const count = (pixels: Uint32Array, color: number): number => pixels.filter((pixel) => pixel === rgb(color)).length
    const one = cityPixels(1, BLUE)
    // The city is the hex, pixel for pixel.
    for (let y = 0; y < UNIT_H; y++) {
      for (let x = 0; x < UNIT_W; x++) expect(one[y * UNIT_W + x] !== 0, `${x},${y}`).toBe(inHex(x, y))
    }
    // Several shades of the colour, the colour itself among them, and each a fair share of the hex.
    const shades = cityShades(BLUE)
    expect(shades).toContain(BLUE)
    expect(shades.length).toBeGreaterThanOrEqual(4)
    for (const shade of shades) expect(count(one, shade)).toBeGreaterThan(40)
    // The digits are a dark shade of the same colour: navy on blue, and never white or black.
    const ink = cityInk(BLUE)
    const [r, g, b] = [(ink >> 16) & 0xff, (ink >> 8) & 0xff, ink & 0xff]
    expect(b).toBeGreaterThan(r)
    expect(b).toBeGreaterThan(g)
    expect(b).toBeLessThan(100)
    expect(count(one, ink)).toBe(27)
    expect(count(one, 0xffffff)).toBe(0)
    // Every number is its own picture, the same shape, and two digits fit.
    const seen = new Set<string>()
    for (let citizens = 0; citizens <= 30; citizens++) {
      const pixels = cityPixels(citizens, BLUE)
      seen.add(Array.from(pixels).join())
      for (let i = 0; i < pixels.length; i++) expect(pixels[i] !== 0).toBe(one[i] !== 0)
    }
    expect(seen.size).toBe(31)
    expect(count(cityPixels(11, BLUE), ink)).toBe(54)
    // Other colours get their own dark shade: a dark pink on pink, and grey for a city nobody holds.
    const pink = cityInk(0xd6478f)
    expect((pink >> 16) & 0xff).toBeGreaterThan(pink & 0xff)
    expect(pink & 0xff).toBeGreaterThan((pink >> 8) & 0xff)
    expect(count(cityPixels(1, 0xd6478f), pink)).toBe(27)
    expect(cityShades(null)).toContain(FREE_CITY)
    // A colour too dark to carry a darker number is lightened first.
    expect(cityShades(0x101830)).not.toContain(0x101830)
  })

  it('draws a Fortress as wall round the city: bits at the corners, then further down the sides, then all round', () => {
    const edge: number[] = []
    for (let y = 0; y < UNIT_H; y++) {
      for (let x = 0; x < UNIT_W; x++) {
        if (inHex(x, y) && (!inHex(x - 1, y) || !inHex(x + 1, y) || !inHex(x, y - 1) || !inHex(x, y + 1))) edge.push(y * UNIT_W + x)
      }
    }
    /** How many pixels of the hex's edge are wall. */
    const walled = (parts: number): number => edge.filter((index) => inWall(index % UNIT_W, Math.floor(index / UNIT_W), parts)).length
    expect(walled(0)).toBe(0)
    // Each part encloses more of the city, and the fourth closes the wall.
    expect(walled(1)).toBeGreaterThan(0)
    expect(walled(1)).toBeLessThan(edge.length / 3)
    expect(walled(2)).toBeGreaterThan(walled(1))
    expect(walled(3)).toBeGreaterThan(walled(2))
    expect(walled(3)).toBeLessThan(edge.length)
    expect(walled(4)).toBe(edge.length)
    // With one part every corner has its bit of wall and the middle of every side has none.
    for (const [x, y] of [[13, 1], [27, 7], [27, 24], [13, 30], [0, 24], [0, 7]]) expect(inWall(x, y, 1), `${x},${y}`).toBe(true)
    for (const [x, y] of [[27, 15], [0, 16], [6, 4], [21, 4], [6, 27], [21, 27]]) {
      expect(inHex(x, y)).toBe(true)
      expect(inWall(x, y, 1), `${x},${y}`).toBe(false)
      expect(inWall(x, y, 3), `${x},${y}`).toBe(false)
      expect(inWall(x, y, 4), `${x},${y}`).toBe(true)
    }
    // The wall is drawn on the city, and nothing else of the city changes shape.
    const bare = cityPixels(5, 0x2e6fd6)
    const full = cityPixels(5, 0x2e6fd6, 4)
    for (let i = 0; i < bare.length; i++) expect(full[i] !== 0).toBe(bare[i] !== 0)
    for (const index of edge) expect(full[index]).not.toBe(bare[index])
    expect(cityPixels(5, 0x2e6fd6, 0)).toEqual(bare)
  })

  it('shows a fort as a wall right round its hex, and round a unit that stands in it', () => {
    const fort = fortPixels()
    const unit = stackPixels(Soldier.Defender, null, 0x2e6fd6, 1)
    let wall = 0
    let round = 0
    for (let i = 0; i < fort.length; i++) {
      if (!inWall(i % UNIT_W, Math.floor(i / UNIT_W), 4)) continue
      wall++
      expect(fort[i]).not.toBe(0)
      if (unit[i] === 0) round++
    }
    expect(wall).toBeGreaterThan(150)
    expect(round / wall).toBeGreaterThan(0.6)
    // The keep in the middle, and the land between it and the wall.
    expect(fort[16 * UNIT_W + 14]).not.toBe(0)
    expect(fort[26 * UNIT_W + 14]).toBe(0)
  })
})

describe('the keys', () => {
  const press = (key: string, code = '', shiftKey = false, more: object = {}) => ({ key, code, shiftKey, ...more })

  it('name a key press the way it is shown', () => {
    expect(keyName(press('f', 'KeyF'))).toBe('F')
    expect(keyName(press('F', 'KeyF', true))).toBe('Shift+F')
    expect(keyName(press(' ', 'Space'))).toBe('Space')
    expect(keyName(press('Enter', 'Enter'))).toBe('Enter')
    expect(keyName(press('Enter', 'NumpadEnter'))).toBe('Enter')
    expect(keyName(press('ArrowLeft', 'ArrowLeft'))).toBe('ArrowLeft')
    // A digit or a sign is itself, whatever it took to type it.
    expect(keyName(press('?', 'Slash', true))).toBe('?')
    expect(keyName(press('1', 'Digit1'))).toBe('1')
    // The number pad is told from the digits, with NumLock on or off.
    expect(keyName(press('7', 'Numpad7'))).toBe('Numpad7')
    expect(keyName(press('Home', 'Numpad7'))).toBe('Numpad7')
    // Shift alone is no key, and Ctrl, Alt and the command key belong to the browser.
    expect(keyName(press('Shift', 'ShiftLeft', true))).toBeNull()
    expect(keyName(press('r', 'KeyR', false, { ctrlKey: true }))).toBeNull()
    expect(keyName(press('r', 'KeyR', false, { metaKey: true }))).toBeNull()
    expect(keyLabel('ArrowLeft')).toBe('←')
    expect(keyLabel('Numpad7')).toBe('Num 7')
    expect(keyLabel('Shift+D')).toBe('Shift+D')
    expect(keyLabel('Escape')).toBe('Esc')
  })

  it('start with one key for one thing, and a key for every order', () => {
    const usual = usualBindings()
    const seen = new Map<string, string>()
    for (const action of KEY_ACTIONS) {
      expect(action.keys.length, action.id).toBeGreaterThan(0)
      for (const key of action.keys) {
        expect(seen.get(key), `${key} is for ${action.id} and for ${seen.get(key)}`).toBeUndefined()
        seen.set(key, action.id)
      }
    }
    // The six directions, on the letters round S and on the number pad.
    expect(['Q', 'E', 'A', 'D', 'Z', 'C'].map((key) => actionOf(usual, key))).toEqual(['move-nw', 'move-ne', 'move-w', 'move-e', 'move-sw', 'move-se'])
    expect(actionOf(usual, 'Numpad9')).toBe('move-ne')
    // Civilization's own: fortify, the Settlers' orders, no orders, wait.
    expect(['F', 'B', 'R', 'I', 'M', 'Space', 'W', 'Enter'].map((key) => actionOf(usual, key))).toEqual([
      'fortify',
      'found',
      'road',
      'farmland',
      'mine',
      'skip',
      'wait',
      'end-turn',
    ])
    expect(actionOf(usual, 'J')).toBeNull()
    expect(keyHint(usual, 'fortify')).toBe('F')
    expect(withKey(usual, 'fortify', 'Fortify')).toBe('Fortify (F)')
    // With nothing kept in the browser, the usual keys.
    expect(readBindings()).toEqual(usual)
  })

  it('can be changed: a key does one thing, and what had it loses it', () => {
    const usual = usualBindings()
    // Fortify moves to J: nothing had J.
    const moved = rebind(usual, 'fortify', 0, 'J')
    expect(moved.took).toBeNull()
    expect(actionOf(moved.bindings, 'J')).toBe('fortify')
    expect(actionOf(moved.bindings, 'F')).toBeNull()
    // Moving left takes W in its second place: waiting loses it.
    const taken = rebind(usual, 'move-w', 1, 'W')
    expect(taken.took).toBe('wait')
    expect(taken.bindings['move-w']).toEqual(['A', 'W'])
    expect(taken.bindings.wait).toEqual(['', ''])
    expect(keyHint(taken.bindings, 'wait')).toBe('')
    expect(withKey(taken.bindings, 'wait', 'Wait')).toBe('Wait')
    // A key moved from one place of an action to its other place takes nothing from anybody.
    const swapped = rebind(usual, 'move-w', 1, 'A')
    expect(swapped.took).toBeNull()
    expect(swapped.bindings['move-w']).toEqual(['', 'A'])
    // Emptied.
    expect(rebind(usual, 'fortify', 0, '').bindings.fortify).toEqual(['', ''])
    // The usual keys are not changed by any of it.
    expect(usual.fortify).toEqual(['F', ''])
  })

  it('step toward the neighbor each direction names', () => {
    // The table of a hex's neighbors runs east, north-east, north-west, west, south-west, south-east.
    const ground = field()
    expect(toward(ground, MIDDLE, 0)).toBe(at(5, 4))
    expect(toward(ground, MIDDLE, 3)).toBe(at(3, 4))
    expect(Math.floor(toward(ground, MIDDLE, 1) / 9)).toBe(3)
    expect(Math.floor(toward(ground, MIDDLE, 4) / 9)).toBe(5)
  })
})
