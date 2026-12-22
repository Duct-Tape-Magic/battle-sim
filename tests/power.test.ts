import { describe, expect, it } from 'vitest'
import { Building } from '../src/data/buildings.ts'
import { priceOfDiscovery } from '../src/data/discoveries.ts'
import { CIVIL_PRODUCTION } from '../src/data/economy.ts'
import { Soldier, Training } from '../src/data/soldiers.ts'
import { endPlayerTurn } from '../src/engine/ai/skirmishAi.ts'
import { outputOf } from '../src/engine/city/city.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { countScience, lastPower, powerLines, powerScale, powersNow, powerShares, recordPower, scienceMade } from '../src/engine/game/power.ts'
import { loadGame, saveGame } from '../src/engine/game/save.ts'
import { militaryWorth, unitWorth } from '../src/engine/units/worth.ts'
import { at, field, game, graphs, MIDDLE, settle, town, unit } from './field.ts'

const ground = settle(field(), MIDDLE, at(8, 8))

/** A nation with a city of one, a city of two and Rangers with clubs; the other nation has one unit and no city. */
function two(): GameState {
  return {
    ...game(unit(0, 0, MIDDLE, Soldier.Ranger, 'club'), unit(1, 1, at(0, 0))),
    home: [MIDDLE, -1],
    cities: [[MIDDLE, at(8, 8)], []],
    towns: [town(MIDDLE, 1), town(at(8, 8), 2)],
  }
}

describe('what a unit is worth in battle', () => {
  const worth = (weapon: string, soldier: number = Soldier.Operator): number => unitWorth(unit(0, 0, MIDDLE, soldier as never, weapon))
  const club = worth('club', Soldier.Defender)

  it('puts a hundred Defenders with clubs about level with an attack helicopter', () => {
    expect(club).toBe(3)
    // (Above 80 until the late weapons were pulled down on 21 December 2026: the helicopter is worth 80 clubs now, not 100.)
    expect(worth('attack-helicopter') / club).toBeGreaterThan(70)
    expect(worth('attack-helicopter') / club).toBeLessThan(120)
  })

  it('puts helicopters and bombers far above any unit on foot', () => {
    // (Four times, until the assault rifle's Defense went from 20 to 70 on 21 December 2026: the first bomber is three times it now.)
    for (const weapon of ['jet-bomber', 'attack-helicopter']) expect(worth(weapon)).toBeGreaterThan(4 * worth('assault-rifle', Soldier.Attacker))
    expect(worth('bomber')).toBeGreaterThan(3 * worth('assault-rifle', Soldier.Attacker))
  })

  it('goes up from each weapon to the one that follows it', () => {
    const lines: string[][] = [
      ['club', 'sword', 'crossbow', 'rifle', 'assault-rifle'],
      ['lance', 'sabre-and-pistol', 'armored-car', 'tank', 'modern-tank'],
      ['catapult', 'trebuchet', 'cannon', 'field-gun', 'howitzer'],
      ['galley', 'sailing-ship', 'frigate', 'destroyer', 'battleship'],
      ['bomber', 'jet-bomber'],
      ['anti-aircraft-gun', 'air-defense'],
    ]
    for (const line of lines) for (let k = 1; k < line.length; k++) expect(worth(line[k]!, Soldier.Attacker)).toBeGreaterThan(worth(line[k - 1]!, Soldier.Attacker))
  })

  it('counts training, and nothing for Settlers', () => {
    const raw = unit(0, 0, MIDDLE, Soldier.Attacker, 'rifle')
    expect(unitWorth({ ...raw, training: Training.Elite })).toBeGreaterThan(unitWorth(raw))
    expect(unitWorth({ ...raw, soldier: Soldier.Settlers, weapon: null })).toBe(0)
  })

  it('is added up for a nation with the units aboard others', () => {
    const rider = unit(5, 0, MIDDLE, Soldier.Attacker, 'rifle')
    const plane = { ...unit(6, 0, MIDDLE, Soldier.Operator, 'support-plane'), cargo: [rider] }
    expect(militaryWorth([plane, unit(7, 1, at(0, 0))], 2)).toEqual([unitWorth(plane) + unitWorth(rider), unitWorth(unit(7, 1, at(0, 0)))])
  })
})

describe('civil power', () => {
  const rich = (rates: GameState['rates'][number], buildings: number[] = []): GameState => ({
    ...two(),
    units: [],
    rates: [rates, two().rates[1]!],
    towns: [{ ...town(MIDDLE, 4), buildings }, town(at(8, 8), 2)] as GameState['towns'],
  })

  it('is three times the Production and the money and science at half and half, whatever the rates are', () => {
    const even = rich({ tax: 50, science: 50, luxury: 0 })
    const output = outputOf(ground, even, even.towns[0]!)
    expect(CIVIL_PRODUCTION).toBe(3)
    expect(output.civil).toBe(3 * output.production + output.tax + output.science)
    const taxed = rich({ tax: 100, science: 0, luxury: 0 })
    expect(outputOf(ground, taxed, taxed.towns[0]!).civil).toBe(output.civil)
    expect(powersNow(ground, even).civil).toEqual([output.civil + outputOf(ground, even, even.towns[1]!).civil, 0])
  })

  it('counts Production before the units are paid', () => {
    const free = rich({ tax: 50, science: 50, luxury: 0 })
    const paying = { ...free, units: [{ ...unit(1, 0, at(0, 0)), home: MIDDLE }] }
    const [a, b] = [outputOf(ground, free, free.towns[0]!), outputOf(ground, paying, paying.towns[0]!)]
    expect(b.units).toBeGreaterThan(0)
    expect(b.production).toBeLessThan(a.production)
    expect(b.civil).toBe(a.civil)
  })

  it('counts what a Workshop adds', () => {
    const plain = rich({ tax: 50, science: 50, luxury: 0 })
    const built = { ...plain, towns: [{ ...plain.towns[0]!, buildings: [Building.Workshop] }, plain.towns[1]!] as GameState['towns'] }
    expect(outputOf(ground, built, built.towns[0]!).civil).toBeGreaterThanOrEqual(outputOf(ground, plain, plain.towns[0]!).civil)
  })
})

describe('tech power', () => {
  it('is all the science made so far, kept when a discovery spends it', () => {
    const fresh = { ...two(), scienceMade: [0, 0] }
    const later = countScience(countScience(fresh, 0, 12), 0, 30)
    expect([scienceMade(later, 0), scienceMade(later, 1)]).toEqual([42, 0])
  })

  it('starts a game saved before it was counted from what the nation knows', () => {
    const old = { ...two(), science: [{ known: ['writing'], researching: null, beakers: 9 }, two().science[1]!] }
    expect(scienceMade(old, 0)).toBe(priceOfDiscovery('writing') + 9)
    expect(scienceMade(countScience(old, 0, 5), 0)).toBe(priceOfDiscovery('writing') + 14)
  })
})

describe('the record of power', () => {
  it('begins with the first turn written down and grows by one figure a turn', () => {
    const first = recordPower(ground, two(), 7)
    const second = recordPower(ground, { ...first, units: first.units.filter((one) => one.owner !== 0) }, 8)
    expect(second.powers?.from).toBe(7)
    const own = unitWorth(two().units[0]!)
    expect(powerLines(second, 'military')).toEqual({
      from: 7,
      lines: [
        { nation: 0, values: [own, 0] },
        { nation: 1, values: [unitWorth(two().units[1]!), unitWorth(two().units[1]!)] },
      ],
    })
    expect(lastPower(second, 'military', 0)).toBe(0)
    expect(lastPower(second, 'civil', 0)).toBe(powersNow(ground, two()).civil[0])
  })

  it('is empty before a turn has ended', () => {
    expect(powerLines(two(), 'civil')).toEqual({ from: 0, lines: [] })
    expect(lastPower(two(), 'tech', 0)).toBe(0)
  })

  it('is written once each time the player ends the turn', () => {
    const one = endPlayerTurn(field(), { ...two(), towns: [town(MIDDLE, 1), town(at(8, 8), 2), town(at(1, 8))] }).game
    expect(one.powers?.from).toBe(0)
    const next = endPlayerTurn(field(), one).game
    for (const kind of ['military', 'tech', 'civil'] as const) expect(next.powers?.[kind].map((line) => line.length)).toEqual([2, 2])
  })

  it('is kept in a saved game, and the one graph of an older save is dropped', () => {
    const played = { ...recordPower(ground, two(), 3), scienceMade: [5, 6] }
    const saved = JSON.parse(JSON.stringify(saveGame(played, 'x', 'small')))
    expect(loadGame(saved)?.powers).toEqual(played.powers)
    expect(loadGame(saved)?.scienceMade).toEqual([5, 6])
    const { powers: _powers, ...older } = saved.game
    const loaded = loadGame({ ...saved, game: { ...older, power: [[1], [2]], powerFrom: 0 } })!
    expect(loaded.powers).toBeUndefined()
    expect('power' in loaded).toBe(false)
  })

  it('taken together gives each nation in play its share of each graph, added up', () => {
    const state = { ...two(), powers: { ...graphs(30, 10), civil: [[10], [10]] } }
    const shares = powerShares(state)
    expect(shares[0]).toBeCloseTo(0.75 + 0.75 + 0.5)
    expect(shares[1]).toBeCloseTo(0.25 + 0.25 + 0.5)
  })
})

describe('the scale of the power graph', () => {
  it('tops out at the first round line at or above the most held, never far over it', () => {
    // (The user's graph of 14 December 2026: 22,000 held was drawn on a scale to 50,000.)
    expect(powerScale(22000)).toEqual({ top: 25000, step: 5000 })
    expect(powerScale(15205)).toEqual({ top: 16000, step: 2000 })
    expect(powerScale(20000)).toEqual({ top: 20000, step: 2500 })
    expect(powerScale(20001)).toEqual({ top: 25000, step: 5000 })
    expect(powerScale(0)).toEqual({ top: 1, step: 1 })
  })

  it('fills four fifths of the height or more, with eight lines at most, whatever is held', () => {
    for (let most = 10; most < 400000; most = Math.ceil(most * 1.013)) {
      const { top, step } = powerScale(most)
      expect(top).toBeGreaterThanOrEqual(most)
      expect(most / top).toBeGreaterThanOrEqual(0.8)
      expect(top / step).toBeLessThanOrEqual(8)
      expect(Number.isInteger(top / step)).toBe(true)
    }
  })
})
