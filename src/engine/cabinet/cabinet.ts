/**
 * The general staff: a nation's seats, and the generals who fill them
 * (PLAN.md, sections 0.3 and 3.9).
 *
 * - Candidates come forward every few years. Hiring one costs a fee and
 *   then a salary every turn; both rise with the general's level.
 * - A general gains experience every turn and with every fight the nation
 *   wins. At level 5 the general's tactic becomes the nation's for good. A
 *   general leads one unit in person, and any number through subordinates.
 * - From their mid-fifties generals retire, a few each year.
 *
 * Like the rest of the engine, nothing here changes a game in place.
 */

import {
  CANDIDATE_TURNS,
  CANDIDATES,
  EXPERIENCE_PER_LEVEL,
  EXPERIENCE_PER_TURN,
  EXPERIENCE_PER_WIN,
  FAMILY_NAMES,
  FEE_PER_POINT,
  GENERAL_TYPES,
  GENERALS_NOW,
  GIVEN_NAMES,
  MOST_CANDIDATE_ABILITY,
  MOST_LEVEL,
  OLDEST,
  RETIRE_PERCENT_PER_YEAR,
  RETIRING_AGE,
  SALARY_PER_POINT,
  SEATS,
  SUBORDINATE_PERCENT,
  Tactic,
  TACTICS_NOW,
  TURNS_PER_YEAR,
  YOUNGEST,
} from '../../data/cabinet.ts'
import { Soldier } from '../../data/soldiers.ts'
import { nextUint32 } from '../core/rng.ts'
import type { RngState } from '../core/rng.ts'
import type { GameState } from '../game/game.ts'
import { unitWeapon } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'

/** One general: a candidate waiting to be hired, or one in a seat. */
export interface Official {
  readonly id: number
  readonly name: string
  /** The year they were born, counted from the first turn as year 0. */
  readonly born: number
  /** From 1 to 5: the level the general was hired at. */
  readonly ability: number
  /** The general's type (see GENERAL_TYPES). */
  readonly specialty: number
  /** The tactic the general will develop (see TACTICS). */
  readonly trait: number
  /** Experience gained in office. */
  readonly experience: number
}

export interface Cabinet {
  /** The generals in office, in the order they were hired. Never more than there are seats. */
  readonly officials: readonly Official[]
  /** The candidates who can be hired now. */
  readonly candidates: readonly Official[]
  /** The turn new candidates come forward. */
  readonly refreshAt: number
  /** The tactics its generals have developed (see TACTICS). */
  readonly tactics: readonly number[]
}

export const EMPTY_CABINET: Cabinet = { officials: [], candidates: [], refreshAt: 0, tactics: [] }

export function cabinetOf(game: GameState, nation: number): Cabinet {
  return game.cabinets?.[nation] ?? EMPTY_CABINET
}

function withCabinet(game: GameState, nation: number, cabinet: Cabinet): GameState {
  const cabinets = game.nations.map((_, owner) => (owner === nation ? cabinet : cabinetOf(game, owner)))
  return { ...game, cabinets }
}

/** The year a turn falls in: four turns to a year, counted from 0. Only ages are reckoned in years. */
export function yearOf(turn: number): number {
  return Math.floor(turn / TURNS_PER_YEAR)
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

/** May this official retire soon? */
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
 * A new general, with what they bring left to luck. `families` are the
 * family names the nation knows already: nobody new shares one, so that
 * "Marrowby's subordinate" names one general. The new name is added to them.
 */
function person(rng: RngState, id: number, turn: number, ability: number, families: Set<string>): Official {
  const given = pick(rng, GIVEN_NAMES)
  let family = pick(rng, FAMILY_NAMES)
  for (let tries = 0; tries < 20 && families.has(family); tries++) family = pick(rng, FAMILY_NAMES)
  families.add(family)
  const age = YOUNGEST + roll(rng, OLDEST - YOUNGEST + 1)
  const specialty = pick(rng, GENERALS_NOW)
  const trait = pick(rng, TACTICS_NOW)
  return { id, name: `${given} ${family}`, born: yearOf(turn) - age, ability, specialty, trait, experience: 0 }
}

/** New candidates come forward for a nation, in place of any still waiting. The next come three years on. */
export function freshCandidates(game: GameState, nation: number): GameState {
  const rng = { ...game.rng }
  let nextOfficial = game.nextOfficial ?? 0
  const candidates: Official[] = []
  const families = new Set(cabinetOf(game, nation).officials.map((one) => familyOf(one.name)))
  for (let k = 0; k < CANDIDATES; k++) {
    const ability = 1 + roll(rng, MOST_CANDIDATE_ABILITY)
    candidates.push(person(rng, nextOfficial++, game.turn, ability, families))
  }
  const cabinet = { ...cabinetOf(game, nation), candidates, refreshAt: game.turn + CANDIDATE_TURNS }
  return withCabinet({ ...game, rng, nextOfficial }, nation, cabinet)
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
 * A general leaves the staff, for whatever reason. The units a general
 * led, in person or through subordinates, are left with no commander.
 */
export function leave(game: GameState, nation: number, id: number): GameState {
  const cabinet = cabinetOf(game, nation)
  if (!cabinet.officials.some((one) => one.id === id)) return game
  const units = game.units.map((unit) =>
    unit.owner === nation && unit.commander === id ? { ...unit, commander: -1, inPerson: false } : unit,
  )
  return withCabinet({ ...game, units }, nation, {
    ...cabinet,
    officials: cabinet.officials.filter((one) => one.id !== id),
  })
}

/** Dismiss a general to free the seat. */
export function dismiss(game: GameState, nation: number, id: number): GameState {
  return leave(game, nation, id)
}

// ---------------------------------------------------------------------------
// Generals and the units they lead
// ---------------------------------------------------------------------------

/** The generals of a nation, in the order they were hired. */
export function generalsOf(game: GameState, nation: number): Official[] {
  return [...cabinetOf(game, nation).officials]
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

/** What kind of general leads a unit: an admiral leads ships, the others lead soldiers on land. */
export function ledAs(unit: Unit): 'land' | 'ships' | 'aircraft' {
  const travel = unitWeapon(unit)?.travel
  return travel === 'sea' ? 'ships' : travel === 'air' ? 'aircraft' : 'land'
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
  if (!type || type.leads !== ledAs(unit)) return null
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

/** Is the general free to lead a new unit in person: leading none now? */
export function freeToLead(game: GameState, nation: number, general: number): boolean {
  return ledInPerson(game, nation, general) === null
}

/** Why a unit cannot be given this commander, or '' if it can. `general` is -1 for nobody. */
export function commandBar(game: GameState, unit: Unit, general: number): string {
  if (unit.weapon === null) return 'Settlers take no commander'
  if (general < 0) return ''
  const found = generalsOf(game, unit.owner).find((one) => one.id === general)
  if (!found) return 'no such general'
  const leads = GENERAL_TYPES[found.specialty]?.leads
  if (leads !== ledAs(unit)) return leads === 'ships' ? 'an admiral leads only ships' : ledAs(unit) === 'ships' ? 'only an admiral leads a ship' : 'leads no such units'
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
  if (cabinet.officials.length === 0) return game
  return withCabinet(game, nation, {
    ...cabinet,
    officials: cabinet.officials.map((one) => ({ ...one, experience: one.experience + EXPERIENCE_PER_WIN })),
  })
}

/** Does a nation's staff let it raise this soldier type? Raiders need the Ambush tactic. */
export function canRaise(game: GameState, nation: number, soldier: number): boolean {
  return soldier !== Soldier.Raiders || cabinetOf(game, nation).tactics.includes(Tactic.Ambush)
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
  | { readonly kind: 'tactic'; readonly tactic: number; readonly by: string }
  | { readonly kind: 'candidates' }

/**
 * A turn of a nation's staff: generals gain experience and develop their
 * tactics, the old retire at the turn of the year, and new candidates come
 * forward when their time has come.
 */
export function runCabinet(before: GameState, nation: number): { game: GameState; events: CabinetEvent[] } {
  let game = before
  const events: CabinetEvent[] = []

  // Generals.
  let cabinet = cabinetOf(game, nation)
  const tactics = [...cabinet.tactics]
  const officials = cabinet.officials.map((one) => {
    const general = { ...one, experience: one.experience + EXPERIENCE_PER_TURN }
    // At the top level the general's tactic becomes the nation's, for good.
    if (rankOf(general) >= MOST_LEVEL && !tactics.includes(general.trait)) {
      tactics.push(general.trait)
      events.push({ kind: 'tactic', tactic: general.trait, by: general.name })
    }
    return general
  })
  cabinet = { ...cabinet, officials, tactics }

  game = withCabinet(game, nation, cabinet)

  // Retirement, every fourth turn.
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
