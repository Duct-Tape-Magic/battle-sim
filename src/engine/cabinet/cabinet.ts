/**
 * The War Cabinet: a nation's ten seats, and the inventors, generals and
 * advocates who fill them (PLAN.md, section 3.8).
 *
 * - Candidates come forward every few years. Hiring one costs a fee and
 *   then a salary every turn; both rise with the official's ability.
 * - An inventor works on one invention at a time. A finished weapon carries
 *   the inventor's name and quirk.
 * - A general gains experience every turn and with every fight the nation
 *   wins. At level 5 the general's tactic becomes the nation's for good. A
 *   general leads one unit in person, and any number through subordinates.
 * - An advocate gives the whole nation a bonus by their portfolio.
 * - From their mid-fifties officials retire, a few each year.
 *
 * Like the rest of the engine, nothing here changes a game in place.
 */

import {
  ADVOCATE_PERCENT_PER_POINT,
  CANDIDATE_TURNS,
  CANDIDATES,
  EXPERIENCE_PER_LEVEL,
  EXPERIENCE_PER_TURN,
  EXPERIENCE_PER_WIN,
  FAMILY_NAMES,
  FEE_PER_POINT,
  FIELDS_NOW,
  GENERAL_TYPES,
  GENERALS_NOW,
  GIVEN_NAMES,
  HELPER_PERCENT,
  inventionDef,
  INVENTIONS,
  MORALE_TURNS_PER_POINT,
  MOST_CANDIDATE_ABILITY,
  MOST_LEVEL,
  OfficialKind,
  OLDEST,
  OWN_FIELD_TIMES,
  Portfolio,
  PORTFOLIOS_NOW,
  Quirk,
  QUIRKS,
  RETIRE_PERCENT_PER_YEAR,
  RETIRING_AGE,
  SALARY_PER_POINT,
  SEATS,
  SECOND_ADVOCATE_PERCENT,
  STARTING_ABILITY,
  SUBORDINATE_PERCENT,
  TACTICS_NOW,
  YOUNGEST,
} from '../../data/cabinet.ts'
import type { InventionDef } from '../../data/cabinet.ts'
import { FIRST_YEAR } from '../../data/cities.ts'
import { CAPTURE_UNREST_TURNS, SAMPLE_WORK_PERCENT, TURNS_PER_YEAR } from '../../data/economy.ts'
import { Soldier } from '../../data/soldiers.ts'
import { startingWeapons, weaponByKey, WEAPONS } from '../../data/weapons.ts'
import type { WeaponDef } from '../../data/weapons.ts'
import { nextUint32 } from '../core/rng.ts'
import type { RngState } from '../core/rng.ts'
import type { GameState } from '../game/game.ts'
import type { Unit } from '../units/unit.ts'

/** One person: a candidate waiting to be hired, or an official in a seat. */
export interface Official {
  readonly id: number
  readonly name: string
  /** Inventor, general or advocate (see OfficialKind). */
  readonly kind: number
  /** The year they were born. */
  readonly born: number
  /** From 1 to 5: an inventor's Ingenuity, an advocate's Skill, the level a general was hired at. */
  readonly ability: number
  /** An inventor's field, a general's type or an advocate's portfolio. */
  readonly specialty: number
  /** The quirk an inventor stamps on every design, or the tactic a general will develop. 0 for an advocate. */
  readonly trait: number
  /** A general's experience gained in office. */
  readonly experience: number
  /** The key of the invention an inventor is working on, or null. */
  readonly project: string | null
}

/** Something a nation's inventors have finished. */
export interface Invented {
  /** The key of the invention (see INVENTIONS). */
  readonly key: string
  /** The name of the inventor who led the work. */
  readonly by: string
  /** The quirk that inventor's designs carry. */
  readonly quirk: number
}

export interface Cabinet {
  /** The officials in office, in the order they were hired. Never more than there are seats. */
  readonly officials: readonly Official[]
  /** The candidates who can be hired now. */
  readonly candidates: readonly Official[]
  /** The turn new candidates come forward. */
  readonly refreshAt: number
  readonly invented: readonly Invented[]
  /** The work done so far on each invention not yet finished, by its key. */
  readonly progress: Readonly<Record<string, number>>
  /** The tactics its generals have developed (see TACTICS). */
  readonly tactics: readonly number[]
}

export const EMPTY_CABINET: Cabinet = { officials: [], candidates: [], refreshAt: 0, invented: [], progress: {}, tactics: [] }

export function cabinetOf(game: GameState, nation: number): Cabinet {
  return game.cabinets?.[nation] ?? EMPTY_CABINET
}

function withCabinet(game: GameState, nation: number, cabinet: Cabinet): GameState {
  const cabinets = game.nations.map((_, owner) => (owner === nation ? cabinet : cabinetOf(game, owner)))
  return { ...game, cabinets }
}

/** The calendar year a turn falls in. */
export function yearOf(turn: number): number {
  return FIRST_YEAR + Math.floor(turn / TURNS_PER_YEAR)
}

export function ageOf(official: Official, turn: number): number {
  return yearOf(turn) - official.born
}

/** What it costs to hire them. */
export function feeOf(official: Official): number {
  return official.ability * FEE_PER_POINT
}

/** What they are paid each turn. */
export function salaryOf(official: Official): number {
  return official.ability * SALARY_PER_POINT
}

/** What a nation's cabinet is paid each turn. */
export function salariesOf(game: GameState, nation: number): number {
  return cabinetOf(game, nation).officials.reduce((sum, official) => sum + salaryOf(official), 0)
}

/** A general's level now: the level they were hired at, and one more for every stretch of experience. */
export function rankOf(general: Official): number {
  return Math.min(MOST_LEVEL, general.ability + Math.floor(general.experience / EXPERIENCE_PER_LEVEL))
}

/** Experience a general still needs for the next level, or 0 at the top. */
export function experienceToGo(general: Official): number {
  if (rankOf(general) >= MOST_LEVEL) return 0
  return EXPERIENCE_PER_LEVEL - (general.experience % EXPERIENCE_PER_LEVEL)
}

/** May this official retire at the turn of the year? */
export function nearRetiring(official: Official, turn: number): boolean {
  return ageOf(official, turn) >= RETIRING_AGE - 1
}

// ---------------------------------------------------------------------------
// Candidates
// ---------------------------------------------------------------------------

/** A whole number from 0 up to, but not including, `count`, from the game's luck. */
function roll(rng: RngState, count: number): number {
  return Math.floor((nextUint32(rng) / 4294967296) * count)
}

function pick<T>(rng: RngState, list: readonly T[]): T {
  return list[roll(rng, list.length)]
}

/** The family name of an official: what their subordinates go by. */
function familyOf(name: string): string {
  return name.split(' ').pop() ?? name
}

/**
 * A new person of a kind, with what they bring left to luck. `families` are
 * the family names the nation knows already: nobody new shares one, so that
 * "Marrowby's subordinate" names one general. The new name is added to them.
 */
function person(
  rng: RngState,
  id: number,
  kind: number,
  turn: number,
  ability: number,
  youngest: number,
  families: Set<string>,
): Official {
  const given = pick(rng, GIVEN_NAMES)
  let family = pick(rng, FAMILY_NAMES)
  for (let tries = 0; tries < 20 && families.has(family); tries++) family = pick(rng, FAMILY_NAMES)
  families.add(family)
  const name = `${given} ${family}`
  const age = youngest + roll(rng, OLDEST - youngest + 1)
  let specialty: number
  let trait = 0
  if (kind === OfficialKind.Inventor) {
    specialty = pick(rng, FIELDS_NOW)
    trait = pick(rng, [Quirk.Precise, Quirk.Sturdy, Quirk.Frugal])
  } else if (kind === OfficialKind.General) {
    specialty = pick(rng, GENERALS_NOW)
    trait = pick(rng, TACTICS_NOW)
  } else {
    specialty = pick(rng, PORTFOLIOS_NOW)
  }
  return { id, name, kind, born: yearOf(turn) - age, ability, specialty, trait, experience: 0, project: null }
}

const KINDS: readonly number[] = [OfficialKind.Inventor, OfficialKind.General, OfficialKind.Advocate]

/**
 * New candidates come forward for a nation, in place of any still waiting:
 * at least one of each kind. The next come three years on.
 */
export function freshCandidates(game: GameState, nation: number): GameState {
  const rng = { ...game.rng }
  let nextOfficial = game.nextOfficial ?? 0
  const candidates: Official[] = []
  const families = new Set(cabinetOf(game, nation).officials.map((one) => familyOf(one.name)))
  for (let k = 0; k < CANDIDATES; k++) {
    const kind = k < KINDS.length ? KINDS[k] : pick(rng, KINDS)
    const ability = 1 + roll(rng, MOST_CANDIDATE_ABILITY)
    candidates.push(person(rng, nextOfficial++, kind, game.turn, ability, YOUNGEST, families))
  }
  const cabinet = { ...cabinetOf(game, nation), candidates, refreshAt: game.turn + CANDIDATE_TURNS }
  return withCabinet({ ...game, rng, nextOfficial }, nation, cabinet)
}

/**
 * The cabinet a nation starts with: one inventor, one general and one
 * advocate, none of them brilliant and none of them young, and candidates
 * waiting.
 */
export function startCabinet(game: GameState, nation: number): GameState {
  const rng = { ...game.rng }
  let nextOfficial = game.nextOfficial ?? 0
  const families = new Set<string>()
  const officials = KINDS.map((kind) => person(rng, nextOfficial++, kind, game.turn, STARTING_ABILITY, 40, families))
  return freshCandidates(withCabinet({ ...game, rng, nextOfficial }, nation, { ...EMPTY_CABINET, officials }), nation)
}

/** Why a nation cannot hire this candidate, in a few words, or '' if it can. */
export function hireBar(game: GameState, nation: number, id: number): string {
  const cabinet = cabinetOf(game, nation)
  const candidate = cabinet.candidates.find((one) => one.id === id)
  if (!candidate) return 'no longer available'
  if (cabinet.officials.length >= SEATS) return 'no empty seat'
  if ((game.treasury[nation] ?? 0) < feeOf(candidate)) return 'not enough money'
  return ''
}

/** Hire a candidate: the fee is paid at once, and the salary from the next turn. Null, changing nothing, if the nation cannot. */
export function hire(game: GameState, nation: number, id: number): GameState | null {
  if (hireBar(game, nation, id) !== '') return null
  const cabinet = cabinetOf(game, nation)
  const candidate = cabinet.candidates.find((one) => one.id === id) as Official
  const paid = {
    ...game,
    treasury: game.treasury.map((money, owner) => (owner === nation ? money - feeOf(candidate) : money)),
  }
  return withCabinet(paid, nation, {
    ...cabinet,
    officials: [...cabinet.officials, candidate],
    candidates: cabinet.candidates.filter((one) => one.id !== id),
  })
}

/**
 * An official leaves the cabinet, for whatever reason. The units a general
 * led, in person or through subordinates, are left with no commander.
 */
export function leave(game: GameState, nation: number, id: number): GameState {
  const cabinet = cabinetOf(game, nation)
  if (!cabinet.officials.some((one) => one.id === id)) return game
  const units = game.units.map((unit) =>
    unit.owner === nation && unit.commander === id ? { ...unit, commander: -1, inPerson: false } : unit,
  )
  const orders = game.orders.map((order) =>
    order.nation === nation && order.commander === id ? { ...order, commander: -1, inPerson: false } : order,
  )
  return withCabinet({ ...game, units, orders }, nation, {
    ...cabinet,
    officials: cabinet.officials.filter((one) => one.id !== id),
  })
}

/** Dismiss an official to free the seat. */
export function dismiss(game: GameState, nation: number, id: number): GameState {
  return leave(game, nation, id)
}

// ---------------------------------------------------------------------------
// Inventors
// ---------------------------------------------------------------------------

/** Does the nation have this weapon or invention: from the start, or invented? */
export function has(cabinet: Cabinet, key: string): boolean {
  return (
    cabinet.invented.some((one) => one.key === key) ||
    startingWeapons().some((weapon) => weapon.key === key)
  )
}

/** What the nation's inventors could work on now: not yet invented, with what it needs already had. */
export function openInventions(game: GameState, nation: number): InventionDef[] {
  const cabinet = cabinetOf(game, nation)
  return INVENTIONS.filter(
    (invention) => !has(cabinet, invention.key) && (invention.needs === null || has(cabinet, invention.needs)),
  )
}

/** Put an inventor to work on an invention, or on nothing. Work already done on an invention is kept. */
export function setProject(game: GameState, nation: number, id: number, key: string | null): GameState {
  const cabinet = cabinetOf(game, nation)
  const inventor = cabinet.officials.find((one) => one.id === id)
  if (!inventor || inventor.kind !== OfficialKind.Inventor || inventor.project === key) return game
  if (key !== null && !openInventions(game, nation).some((invention) => invention.key === key)) return game
  return withCabinet(game, nation, {
    ...cabinet,
    officials: cabinet.officials.map((one) => (one.id === id ? { ...one, project: key } : one)),
  })
}

/** Does a nation hold a weapon it could study: in a depot or a market of its cities, or in the hands of a unit? */
export function holdsSample(game: GameState, nation: number, weapon: number): boolean {
  if (game.units.some((unit) => unit.owner === nation && unit.weapon === weapon)) return true
  const held = game.cities[nation] ?? []
  const among = (lots: readonly { weapon: number; count: number }[]): boolean =>
    lots.some((lot) => lot.weapon === weapon && lot.count > 0)
  return game.towns.some((town) => held.includes(town.hex) && (among(town.depot) || among(town.stock)))
}

/**
 * The work an invention takes a nation: half as much while it holds a
 * sample of the weapon, taken from an enemy or found in a city it took.
 */
export function workNeeded(game: GameState, nation: number, invention: InventionDef): number {
  const weapon = invention.weapon === null ? undefined : WEAPONS.find((one) => one.key === invention.weapon)
  if (!weapon || !holdsSample(game, nation, weapon.id)) return invention.work
  return Math.ceil((invention.work * SAMPLE_WORK_PERCENT) / 100)
}

/** The work one inventor does on an invention in a turn: their Ingenuity, doubled in their own field. */
export function workOf(inventor: Official, invention: InventionDef): number {
  return inventor.ability * (inventor.specialty === invention.field ? OWN_FIELD_TIMES : 1)
}

/** The inventors at work on an invention, the one who does the most first. */
function teamOn(cabinet: Cabinet, invention: InventionDef): Official[] {
  return cabinet.officials
    .filter((one) => one.kind === OfficialKind.Inventor && one.project === invention.key)
    .sort((a, b) => workOf(b, invention) - workOf(a, invention) || a.id - b.id)
}

/** The work done on an invention each turn: the lead inventor's in full, and a share of every helper's. */
export function workRate(cabinet: Cabinet, key: string): number {
  const invention = inventionDef(key)
  if (!invention) return 0
  return teamOn(cabinet, invention).reduce(
    (sum, inventor, place) => sum + (workOf(inventor, invention) * (place === 0 ? 100 : HELPER_PERCENT)) / 100,
    0,
  )
}

/** Turns until a nation finishes an invention at the present rate, or null with nobody at work on it. */
export function turnsLeft(game: GameState, nation: number, key: string): number | null {
  const cabinet = cabinetOf(game, nation)
  const invention = inventionDef(key)
  const rate = workRate(cabinet, key)
  if (!invention || rate <= 0) return null
  return Math.max(1, Math.ceil((workNeeded(game, nation, invention) - (cabinet.progress[key] ?? 0)) / rate))
}

/** The weapons a nation can buy for its land units: those every nation starts with, and those it has invented. */
export function weaponsOf(game: GameState, nation: number): WeaponDef[] {
  const cabinet = cabinetOf(game, nation)
  return WEAPONS.filter((weapon) => weapon.travel !== 'sea' && weapon.travel !== 'air' && has(cabinet, weapon.key))
}

/** The quirk a nation's design of a weapon carries: none for a weapon it started with. */
export function quirkFor(game: GameState, nation: number, weapon: number | null): number {
  if (weapon === null) return Quirk.None
  const key = WEAPONS[weapon]?.key
  return cabinetOf(game, nation).invented.find((one) => one.key === key)?.quirk ?? Quirk.None
}

/** Who designed a nation's version of a weapon, or '' for a weapon it started with. */
export function designerOf(game: GameState, nation: number, weapon: number | null): string {
  if (weapon === null) return ''
  const key = WEAPONS[weapon]?.key
  return cabinetOf(game, nation).invented.find((one) => one.key === key)?.by ?? ''
}

/** The newest weapon a nation has in the line that starts with the given weapon: the weapon itself if nothing follows it. */
export function newestOf(game: GameState, nation: number, key: string): WeaponDef {
  const cabinet = cabinetOf(game, nation)
  let weapon = weaponByKey(key)
  for (;;) {
    const next = WEAPONS.find((one) => one.needs === weapon.key && one.kind === weapon.kind && has(cabinet, one.key))
    if (!next) return weapon
    weapon = next
  }
}

// ---------------------------------------------------------------------------
// Advocates
// ---------------------------------------------------------------------------

/**
 * How much Skill a nation brings to a portfolio: its best advocate's in
 * full, and half of every other's.
 */
export function advocacy(game: GameState, nation: number, portfolio: number): number {
  const skills = cabinetOf(game, nation)
    .officials.filter((one) => one.kind === OfficialKind.Advocate && one.specialty === portfolio)
    .map((one) => one.ability)
    .sort((a, b) => b - a)
  return skills.reduce((sum, skill, place) => sum + (skill * (place === 0 ? 100 : SECOND_ADVOCATE_PERCENT)) / 100, 0)
}

/** What a portfolio gives a nation now: a percentage, or turns for Morale. */
export function advocateBonus(game: GameState, nation: number, portfolio: number): number {
  const points = advocacy(game, nation, portfolio)
  return points * (portfolio === Portfolio.Morale ? MORALE_TURNS_PER_POINT : ADVOCATE_PERCENT_PER_POINT)
}

/** How many turns a city a nation has taken stays unsettled. */
export function settlingTurns(game: GameState, nation: number): number {
  return Math.max(0, CAPTURE_UNREST_TURNS - Math.round(advocateBonus(game, nation, Portfolio.Morale)))
}

// ---------------------------------------------------------------------------
// Generals and the units they lead
// ---------------------------------------------------------------------------

/** The generals of a nation, in the order they were hired. */
export function generalsOf(game: GameState, nation: number): Official[] {
  return cabinetOf(game, nation).officials.filter((one) => one.kind === OfficialKind.General)
}

/** The general a unit is led by, in person or through a subordinate, or null. */
export function generalOf(game: GameState, unit: Unit): Official | null {
  if (unit.commander < 0) return null
  return generalsOf(game, unit.owner).find((one) => one.id === unit.commander) ?? null
}

/** "General Tova Marrowby", or "Marrowby's subordinate". */
export function commanderName(general: Official, inPerson: boolean): string {
  return inPerson ? `General ${general.name}` : `${familyOf(general.name)}'s subordinate`
}

/** What a unit's commander adds to a fight, in percent of its Attack and of its Defense. */
export interface Command {
  readonly general: Official
  readonly label: string
  readonly attackPercent: number
  readonly defensePercent: number
}

/**
 * What a unit's commander is worth to it at full strength: the bonus of the
 * general's type for each level, halved under a subordinate. Soldiers who
 * carry no weapon have no use for one.
 */
export function commandOf(game: GameState, unit: Unit): Command | null {
  const general = generalOf(game, unit)
  if (!general || unit.weapon === null) return null
  const type = GENERAL_TYPES[general.specialty]
  if (!type || type.leads !== 'land') return null
  const share = (rankOf(general) * (unit.inPerson ? 100 : SUBORDINATE_PERCENT)) / 100
  return {
    general,
    label: commanderName(general, unit.inPerson),
    attackPercent: type.attackPercent * share,
    defensePercent: type.defensePercent * share,
  }
}

/**
 * What a unit's commander adds to this fight. A commander given this turn
 * adds nothing until the nation's next turn. A Besieger counts only against
 * a city or fort (`siege`), a Raider only out of rough land (`rough`).
 */
export function commandIn(game: GameState, unit: Unit, siege: boolean, rough: boolean): Command | null {
  const command = commandOf(game, unit)
  if (!command || game.turn <= unit.commandSince) return null
  const when = GENERAL_TYPES[command.general.specialty].when
  if ((when === 'siege' && !siege) || (when === 'rough' && !rough)) return { ...command, attackPercent: 0 }
  return command
}

/** The unit a general leads in person, or null. */
export function ledInPerson(game: GameState, nation: number, general: number): Unit | null {
  return game.units.find((unit) => unit.owner === nation && unit.commander === general && unit.inPerson) ?? null
}

/** How many units a general leads, in person or through subordinates. */
export function ledBy(game: GameState, nation: number, general: number): number {
  return game.units.filter((unit) => unit.owner === nation && unit.commander === general).length
}

/** Is the general free to lead a new unit in person: leading none now, and promised to none that is mustering? */
export function freeToLead(game: GameState, nation: number, general: number): boolean {
  return (
    ledInPerson(game, nation, general) === null &&
    !game.orders.some((order) => order.nation === nation && order.commander === general && order.inPerson)
  )
}

/** Why a unit cannot be given this commander, or '' if it can. `general` is -1 for nobody. */
export function commandBar(game: GameState, unit: Unit, general: number): string {
  if (unit.weapon === null) return 'Settlers take no commander'
  if (general < 0) return ''
  const found = generalsOf(game, unit.owner).find((one) => one.id === general)
  if (!found) return 'no such general'
  if (GENERAL_TYPES[found.specialty]?.leads !== 'land') return 'leads no land units'
  return ''
}

/**
 * Give a unit a commander: a general in person, a general's subordinate, or
 * nobody (-1). The bonus starts with the nation's next turn. A general leads
 * one unit in person: the unit they led before is left to a subordinate.
 */
export function setCommander(game: GameState, unitId: number, general: number, inPerson: boolean): GameState {
  const unit = game.units.find((one) => one.id === unitId)
  if (!unit || commandBar(game, unit, general) !== '') return game
  const lead = general >= 0 && inPerson
  if (unit.commander === general && unit.inPerson === lead) return game
  const units = game.units.map((other) => {
    if (other.id === unitId) return { ...other, commander: general, inPerson: lead, commandSince: game.turn }
    if (lead && other.owner === unit.owner && other.commander === general && other.inPerson) return { ...other, inPerson: false }
    return other
  })
  return { ...game, units }
}

/** Every general of a nation gains the experience of a fight won. */
export function creditWin(game: GameState, nation: number): GameState {
  const cabinet = cabinetOf(game, nation)
  if (!cabinet.officials.some((one) => one.kind === OfficialKind.General)) return game
  return withCabinet(game, nation, {
    ...cabinet,
    officials: cabinet.officials.map((one) =>
      one.kind === OfficialKind.General ? { ...one, experience: one.experience + EXPERIENCE_PER_WIN } : one,
    ),
  })
}

/** May a nation raise this soldier type? Raiders need the Ambush tactic (id 0). */
export function canRaise(game: GameState, nation: number, soldier: number): boolean {
  return soldier !== Soldier.Raiders || cabinetOf(game, nation).tactics.includes(0)
}

export function hasTactic(game: GameState, nation: number, tactic: number): boolean {
  return cabinetOf(game, nation).tactics.includes(tactic)
}

// ---------------------------------------------------------------------------
// The start of a turn
// ---------------------------------------------------------------------------

/** Something that happened in a cabinet at the start of a turn. */
export type CabinetEvent =
  /** `units` is how many units are left with no commander. */
  | { readonly kind: 'retired'; readonly official: Official; readonly units: number }
  /** Left because the nation could not pay. */
  | { readonly kind: 'resigned'; readonly official: Official; readonly units: number }
  | { readonly kind: 'invented'; readonly key: string; readonly by: string; readonly quirk: number }
  | { readonly kind: 'tactic'; readonly tactic: number; readonly by: string }
  | { readonly kind: 'candidates' }

/**
 * A turn of a nation's cabinet: generals gain experience and develop their
 * tactics, inventors work, the old retire at the turn of the year, and new
 * candidates come forward when their time has come.
 */
export function runCabinet(before: GameState, nation: number): { game: GameState; events: CabinetEvent[] } {
  let game = before
  const events: CabinetEvent[] = []

  // Generals.
  let cabinet = cabinetOf(game, nation)
  const tactics = [...cabinet.tactics]
  const officials = cabinet.officials.map((one) => {
    if (one.kind !== OfficialKind.General) return one
    const general = { ...one, experience: one.experience + EXPERIENCE_PER_TURN }
    // At the top level the general's tactic becomes the nation's, for good.
    if (rankOf(general) >= MOST_LEVEL && !tactics.includes(general.trait)) {
      tactics.push(general.trait)
      events.push({ kind: 'tactic', tactic: general.trait, by: general.name })
    }
    return general
  })
  cabinet = { ...cabinet, officials, tactics }

  // Inventors.
  const progress: Record<string, number> = { ...cabinet.progress }
  const invented = [...cabinet.invented]
  const finished: string[] = []
  for (const invention of INVENTIONS) {
    const team = teamOn(cabinet, invention)
    if (team.length === 0) continue
    const done = (progress[invention.key] ?? 0) + workRate(cabinet, invention.key)
    if (done < workNeeded(game, nation, invention)) {
      progress[invention.key] = done
      continue
    }
    delete progress[invention.key]
    finished.push(invention.key)
    const quirk = invention.weapon === null ? Quirk.None : team[0].trait
    invented.push({ key: invention.key, by: team[0].name, quirk })
    events.push({ kind: 'invented', key: invention.key, by: team[0].name, quirk })
  }
  cabinet = {
    ...cabinet,
    progress,
    invented,
    officials: cabinet.officials.map((one) =>
      one.project !== null && finished.includes(one.project) ? { ...one, project: null } : one,
    ),
  }
  game = withCabinet(game, nation, cabinet)

  // Retirement, at the turn of the year.
  if (game.turn > 0 && game.turn % TURNS_PER_YEAR === 0) {
    const rng = { ...game.rng }
    const leaving: Official[] = []
    for (const one of cabinet.officials) {
      const age = ageOf(one, game.turn)
      if (age < RETIRING_AGE) continue
      if (roll(rng, 100) < (age - RETIRING_AGE + 1) * RETIRE_PERCENT_PER_YEAR) leaving.push(one)
    }
    game = { ...game, rng }
    for (const one of leaving) {
      events.push({ kind: 'retired', official: one, units: ledBy(game, nation, one.id) })
      game = leave(game, nation, one.id)
    }
  }

  // New candidates.
  if (game.turn >= cabinetOf(game, nation).refreshAt) {
    game = freshCandidates(game, nation)
    events.push({ kind: 'candidates' })
  }
  return { game, events }
}

/** The quirks an inventor candidate may come with, for the screen. */
export const INVENTOR_QUIRKS = QUIRKS.filter((quirk) => quirk.id !== Quirk.None)
