/**
 * Saving a game: turning its state into plain text and back (PLAN.md,
 * section 4.6).
 *
 * A save holds the state of the game and the name of its world. The land is
 * not saved: the same seed and size always make the same world, and what
 * the game has done to it is in the state's list of changes. Every save
 * carries a version number, so that old saves can be told apart when the
 * rules change.
 */

import { BUILDINGS } from '../../data/buildings.ts'
import { DISCOVERIES } from '../../data/discoveries.ts'
import { Government, GOVERNMENTS } from '../../data/governments.ts'
import { isShelved, isSoldier } from '../../data/soldiers.ts'
import { GONE_WEAPON, weaponByKey, WEAPONS } from '../../data/weapons.ts'
import type { GameState } from './game.ts'
import { withoutStaleOffers } from '../diplomacy/trade.ts'
import type { Fights } from '../units/luck.ts'
import { carriesOf, isLandUnit, isShip } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'

/** The party state, a government and a discovery the game no longer has: a save may still hold them. */
/** Discoveries that are gone: the party state's, and four that brought nothing of their own (PLAN.md decision 163). */
const GONE_DISCOVERIES: readonly string[] = ['party-state', 'herding', 'navigation', 'physics', 'computers', 'ironclads', 'rocketry', 'heavy-jets']
/** The discoveries that have another name now, by the name a saved game may hold: Submarines is Bombardment (14 December 2026). */
const RENAMED_DISCOVERIES: Readonly<Record<string, string>> = { submarines: 'bombardment', 'metal-aircraft': 'heavy-aircraft' }
/** What a unit with a weapon that is no longer made carries when its game is loaded, by the weapon's key. Any other such weapon was a fighter (the biplane, the fighter, the modern fighter): an attack helicopter. */
const NOW_MADE: Readonly<Record<string, string>> = { 'rocket-launcher': 'howitzer', submarine: 'destroyer', ironclad: 'frigate', transport: 'frigate' }

/**
 * The version of the save format. Raise it whenever the shape of a game
 * changes. Version 5 is the first of the civilization game, which starts
 * on an empty world: a save from the game of 1800 (versions 1 to 4) was
 * played on a world with its cities already built, and cannot be read.
 * Version 8 came with ships: the weapons were renumbered, and a city knows
 * whether it stands beside water. Version 9 came with governments, wonders,
 * trade routes and embassies. Version 10 came with the four types of
 * soldier and the training switch: the types were renumbered and the
 * generals are gone. Version 11 came with the land: rivers run through
 * hexes, plains and special resources are on the map, and Settlers can
 * change the land itself.
 */
export const SAVE_VERSION = 11

/** The tree of discoveries a save is written under: 2 since the jets were set apart (12 December 2026). */
const TREE = 2

/** The record of the player's fights in a save, or undefined if it makes no sense. */
function readFights(fights: Fights | undefined): Fights | undefined {
  if (typeof fights !== 'object' || fights === null || !Array.isArray(fights.odds)) return undefined
  const whole = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0
  if (!whole(fights.won) || !fights.odds.every((one) => Array.isArray(one) && whole(one[0]) && one[0] <= 1000 && whole(one[1]))) return undefined
  return fights.won <= fights.odds.reduce((sum, [, count]) => sum + count, 0) ? fights : undefined
}

/** A game as it is written down: everything in it is plain JSON. */
export interface SavedGame {
  readonly app: 'battle-sim'
  readonly version: number
  /** The world it is played on. */
  readonly seed: string
  readonly size: string
  /**
   * Which tree of discoveries the game was saved under. Absent for a save
   * from before 12 December 2026, when the jet engine brought both jets.
   */
  readonly tree?: number
  /** The game, with each nation's seen land packed into runs (see `pack`). */
  readonly game: Omit<GameState, 'explored'> & { readonly explored: readonly (readonly number[])[] }
}

/**
 * Pack a list of 0s and 1s into the lengths of its runs, starting with a
 * run of 0s (which may be empty): 0 0 0 1 1 0 becomes 3, 2, 1.
 */
export function pack(bits: Uint8Array): number[] {
  const runs: number[] = []
  let value = 0
  let run = 0
  for (const bit of bits) {
    if ((bit === 0 ? 0 : 1) === value) {
      run++
    } else {
      runs.push(run)
      value = 1 - value
      run = 1
    }
  }
  runs.push(run)
  return runs
}

/** The list of 0s and 1s that `pack` made these runs from. */
export function unpack(runs: readonly number[]): Uint8Array {
  let length = 0
  for (const run of runs) length += run
  const bits = new Uint8Array(length)
  let at = 0
  let value = 0
  for (const run of runs) {
    if (value === 1) bits.fill(1, at, at + run)
    at += run
    value = 1 - value
  }
  return bits
}

/** A game as it is written down. */
export function saveGame(game: GameState, seed: string, size: string): SavedGame {
  return { app: 'battle-sim', version: SAVE_VERSION, seed, size, tree: TREE, game: { ...game, explored: game.explored.map(pack) } }
}

/**
 * The game a save holds, or null if this is not a save this version of the
 * game can read. `hexes` is the number of hexes in the save's world, if it
 * is known: a save whose seen land does not fit it is turned away.
 */
export function loadGame(saved: unknown, hexes?: number): GameState | null {
  if (typeof saved !== 'object' || saved === null) return null
  const file = saved as Partial<SavedGame>
  if (file.app !== 'battle-sim' || typeof file.game !== 'object' || file.game === null) return null
  if (file.version !== SAVE_VERSION) return null
  // (The one power graph of before 17 December 2026 is dropped: there are three now, and they begin where the game stands.)
  const { power: _power, powerFrom: _from, ...game } = file.game as SavedGame['game'] & { power?: unknown; powerFrom?: unknown }
  const lists: unknown[] = [
    game.nations,
    game.units,
    game.explored,
    game.home,
    game.cities,
    game.towns,
    game.treasury,
    game.rates,
    game.science,
    game.changes,
    game.drills,
    game.relations,
    game.spoke,
    game.talks,
  ]
  if (!lists.every(Array.isArray) || typeof game.turn !== 'number' || typeof game.rng !== 'object') return null
  const explored = game.explored.map((runs) => unpack(runs))
  if (hexes !== undefined && explored.some((seen) => seen.length !== hexes)) return null
  // A save from before units fortified: the rivals' units that stood still had done what fortifying is now.
  // A save from when there were envoys and caravans: those units are gone, and a city that was building one has no order.
  const noMore = (soldier: number): boolean => !isSoldier(soldier) || isShelved(soldier)
  // A save from when there were biplanes (decision 198): each is a fighter now, and a city that was building one builds a fighter.
  // The same for the rocket launcher (12 December 2026): each is a howitzer now. And for the submarine (14 December 2026): a destroyer.
  const made = (weapon: number | null): number | null =>
    weapon !== null && WEAPONS[weapon]?.discovery === GONE_WEAPON ? weaponByKey(NOW_MADE[WEAPONS[weapon].key] ?? 'attack-helicopter').id : weapon
  const rearmed = (unit: Unit): Unit => ({
    ...(made(unit.weapon) === unit.weapon ? unit : { ...unit, weapon: made(unit.weapon) }),
    ...(unit.cargo ? { cargo: unit.cargo.map(rearmed) } : {}),
  })
  const units = game.units
    .filter((unit) => !noMore(unit.soldier))
    .map((unit) => (typeof unit.fortified === 'boolean' ? unit : { ...unit, fortified: unit.dugIn && unit.owner !== game.player }))
    .map((unit) => (made(unit.weapon) === unit.weapon && !unit.cargo ? unit : rearmed(unit)))
  // A save from when there were transports, which carried 8 (14 December 2026): each is a frigate now, which carries 4. One at
  // sea with more aboard than its nation's ships there carry now has a second frigate beside it: nobody drowns for the change.
  const cityHexes = new Set(game.cities.flat())
  const extra: Unit[] = []
  let nextId = typeof game.nextId === 'number' ? game.nextId : units.reduce((most, unit) => Math.max(most, unit.id), -1) + 1
  for (const old of game.units) {
    if (old.weapon === null || WEAPONS[old.weapon]?.key !== 'transport' || cityHexes.has(old.hex)) continue
    const there = [...units, ...extra].filter((unit) => unit.owner === old.owner && unit.hex === old.hex)
    const seats = there.reduce((sum, unit) => sum + (isShip(unit) ? carriesOf(unit) : 0), 0)
    const now = units.find((unit) => unit.id === old.id)
    if (now && there.filter(isLandUnit).length > seats) extra.push({ ...now, id: nextId++ })
  }
  const fleet = extra.length > 0 ? [...units, ...extra] : units
  // A save from when there was a party state: the nation it ruled is a kingdom, a revolution toward it is called
  // off, and nobody knows or works on its discovery any more.
  const gone = (id: number): boolean => GOVERNMENTS[id] === undefined
  const government = Array.isArray(game.government) ? game.government.map((id) => (gone(id) ? Government.Kingdom : id)) : game.government
  const revolution = Array.isArray(game.revolution) ? game.revolution.map((one) => (one && gone(one.to) ? null : one)) : game.revolution
  // A discovery that has another name now is known, or worked on, by that name.
  const named = (key: string): string => RENAMED_DISCOVERIES[key] ?? key
  const science = game.science
    .map((one) =>
      one.known.some((key) => named(key) !== key) || (one.researching !== null && named(one.researching) !== one.researching)
        ? { ...one, known: one.known.map(named), researching: one.researching === null ? null : named(one.researching) }
        : one,
    )
    .map((one) =>
    one.known.some((key) => GONE_DISCOVERIES.includes(key)) || (one.researching !== null && GONE_DISCOVERIES.includes(one.researching))
      ? {
          ...one,
          known: one.known.filter((key) => !GONE_DISCOVERIES.includes(key)),
          researching: one.researching !== null && GONE_DISCOVERIES.includes(one.researching) ? null : one.researching,
        }
      : one,
  )
  // A nation that knew All-metal aircraft knows Heavy aircraft now, and with it The helicopter, which Heavy aircraft needs since
  // 14 December 2026. And a nation at work on a discovery that now needs something it does not know chooses again.
  const jets = science
    .map((one) => (one.known.includes('heavy-aircraft') && !one.known.includes('helicopter') ? { ...one, known: [...one.known, 'helicopter'] } : one))
    .map((one) => {
      const toward = one.researching === null ? undefined : DISCOVERIES.find((each) => each.key === one.researching)
      return toward && !toward.needs.every((need) => one.known.includes(need)) ? { ...one, researching: null } : one
    })
  // A save from before a building was added: its cities have the place for it, empty.
  const towns = game.towns
    .map((town) =>
      Array.isArray(town.buildings) && town.buildings.length < BUILDINGS.length
        ? { ...town, buildings: BUILDINGS.map((_, id) => town.buildings[id] ?? 0) }
        : town,
    )
    .map((town) => (town.build?.kind === 'unit' && noMore(town.build.soldier) ? { ...town, build: null } : town))
    .map((town) => (town.build?.kind === 'unit' && made(town.build.weapon) !== town.build.weapon ? { ...town, build: { ...town.build, weapon: made(town.build.weapon) } } : town))
  // What the player knew of the rivals' units, if the save says: anything that is not a pair of numbers is dropped.
  const sightings = Array.isArray(game.sightings)
    ? game.sightings.filter((one) => Array.isArray(one) && one.length === 2 && typeof one[0] === 'number' && typeof one[1] === 'number')
    : undefined
  // Huts: a save from before there were any has none, and a list that is not hexes and finds is dropped.
  const huts = Array.isArray(game.huts) ? game.huts.filter((hex) => typeof hex === 'number') : undefined
  const opened = Array.isArray(game.opened) ? game.opened.filter((find) => typeof find === 'object' && find !== null && typeof find.hex === 'number') : undefined
  // Watchtowers: a list that is not hexes and nations is dropped.
  const towers = Array.isArray(game.towers) ? game.towers.filter((one) => typeof one === 'object' && one !== null && typeof one.hex === 'number' && typeof one.owner === 'number') : undefined
  // Battle results: a line that is not a count of a kind of unit there is, between two nations of the game, is dropped.
  const nation = (id: unknown): boolean => typeof id === 'number' && game.nations[id] !== undefined
  const battles = Array.isArray(game.battles)
    ? game.battles.filter(
        (one) =>
          typeof one === 'object' && one !== null && nation(one.owner) && nation(one.by) && isSoldier(one.soldier) &&
          (one.weapon === null || WEAPONS[one.weapon] !== undefined) && typeof one.count === 'number' && one.count > 0,
      )
    : undefined
  // The player's fights, for the luck: dropped as a whole unless every line is a chance and a count, and no more were won than fought.
  const fights = readFights(game.fights)
  // A save from before nations traded science (15 December 2026): its rivals trade as the rivals of a new game do, never with
  // the nation far ahead in Power.
  const trades = Array.isArray(game.bots)
    ? game.bots.map((table) => (table && table.government.tradeScience === undefined ? { ...table, government: { ...table.government, tradeScience: 2 } } : table))
    : game.bots
  // Nor did a level 5 rival of a game saved before 23 December 2026 send ships to look for a nation it had met and not found,
  // go on carrying its army over the sea once it held a city there, or send its bombers at ships that could not harm them.
  const bots = Array.isArray(trades)
    ? trades.map((table) => (table && table.military.shipAt === undefined && (table.military.aloneScouts ?? 0) >= 1 ? { ...table, military: { seekScouts: table.military.aloneScouts, seekKnow: 50, invadeAshore: 50, shipAt: 10, ...table.military } } : table))
    : trades
  // A save from before 22 December 2026 may hold an offer of a trade that can no longer be made.
  return withoutStaleOffers({ ...game, ...(bots ? { bots } : {}), units: fleet, nextId, explored, government, revolution, science: jets, towns, sightings, huts, opened, ...(towers ? { towers } : {}), ...(battles ? { battles } : {}), fights })
}
