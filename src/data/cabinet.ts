/**
 * The War Cabinet: the officials a nation hires, and what each kind does
 * (PLAN.md, sections 3.8 to 3.10).
 *
 * Every official has one ability, from 1 to 5. For an inventor it is
 * Ingenuity, for an advocate Skill, and for a general the level they are
 * hired at. The fee to hire and the salary both rise with it.
 *
 * This is a data table. Values are starting points to be tuned by playtesting.
 */

import type { WeaponKind } from './weapons.ts'

/** The seats in a cabinet. */
export const SEATS = 10

export const OfficialKind = {
  Inventor: 0,
  General: 1,
  Advocate: 2,
} as const

export type OfficialKindId = (typeof OfficialKind)[keyof typeof OfficialKind]

export const OFFICIAL_KINDS: readonly { readonly id: OfficialKindId; readonly name: string; readonly ability: string }[] = [
  { id: OfficialKind.Inventor, name: 'Inventor', ability: 'Ingenuity' },
  { id: OfficialKind.General, name: 'General', ability: 'Level' },
  { id: OfficialKind.Advocate, name: 'Advocate', ability: 'Skill' },
]

/** The best an official can be. */
export const MOST_ABILITY = 5
/** What it costs to hire an official, for each point of ability. */
export const FEE_PER_POINT = 25
/** What an official is paid each turn, for each point of ability. */
export const SALARY_PER_POINT = 2

/** How many candidates wait to be hired, and how many turns pass before new ones come (three years). */
export const CANDIDATES = 5
export const CANDIDATE_TURNS = 12
/** The best ability a candidate comes with. Generals rise further in office. */
export const MOST_CANDIDATE_ABILITY = 4
/** The ability of the three officials a nation starts with. */
export const STARTING_ABILITY = 1
/** An official is a year older every this many turns: ages are the only years left in the game. */
export const TURNS_PER_YEAR = 4
/** Candidates are this old, in years. */
export const YOUNGEST = 30
export const OLDEST = 50
/** From this age an official may retire, at the turn of each year. */
export const RETIRING_AGE = 55
/** The chance to retire in a year, in percent, for each year of age from the retiring age on: 4% at 55, 24% at 60, 44% at 65. */
export const RETIRE_PERCENT_PER_YEAR = 4

// ---------------------------------------------------------------------------
// Generals
// ---------------------------------------------------------------------------

export const GeneralType = {
  Attacker: 0,
  Defender: 1,
  AllRounder: 2,
  Besieger: 3,
  Raider: 4,
  Admiral: 5,
  AirMarshal: 6,
} as const

/** When a general's bonus counts: always, attacking a city or fort, or attacking out of rough land. */
export type BonusWhen = 'always' | 'siege' | 'rough'

export interface GeneralTypeDef {
  readonly id: number
  readonly name: string
  readonly leads: 'land' | 'ships' | 'aircraft'
  /** Attack and Defense the general gives the unit they lead, in percent for each level. */
  readonly attackPercent: number
  readonly defensePercent: number
  readonly when: BonusWhen
  /** The bonus in words. */
  readonly text: string
}

export const GENERAL_TYPES: readonly GeneralTypeDef[] = [
  { id: GeneralType.Attacker, name: 'Attacker', leads: 'land', attackPercent: 10, defensePercent: 0, when: 'always', text: 'Attack +10% per level' },
  { id: GeneralType.Defender, name: 'Defender', leads: 'land', attackPercent: 0, defensePercent: 10, when: 'always', text: 'Defense +10% per level' },
  { id: GeneralType.AllRounder, name: 'All-rounder', leads: 'land', attackPercent: 5, defensePercent: 5, when: 'always', text: 'Attack and Defense +5% per level' },
  { id: GeneralType.Besieger, name: 'Besieger', leads: 'land', attackPercent: 15, defensePercent: 0, when: 'siege', text: 'Attack +15% per level against a city or fort' },
  { id: GeneralType.Raider, name: 'Raider', leads: 'land', attackPercent: 15, defensePercent: 0, when: 'rough', text: 'Attack +15% per level when attacking out of forest, jungle, hills or mountain' },
  { id: GeneralType.Admiral, name: 'Admiral', leads: 'ships', attackPercent: 5, defensePercent: 5, when: 'always', text: 'Ships: Attack and Defense +5% per level' },
  { id: GeneralType.AirMarshal, name: 'Air marshal', leads: 'aircraft', attackPercent: 5, defensePercent: 5, when: 'always', text: 'Aircraft: Attack and Defense +5% per level' },
]

/** The types that come forward as candidates now. Admirals and air marshals wait for ships and aircraft. */
export const GENERALS_NOW: readonly number[] = [
  GeneralType.Attacker,
  GeneralType.Defender,
  GeneralType.AllRounder,
  GeneralType.Besieger,
  GeneralType.Raider,
]

/** The highest level a general reaches. At it, the general develops their tactic. */
export const MOST_LEVEL = 5
/** Experience a general gains each turn in office, and for each fight the nation wins. */
export const EXPERIENCE_PER_TURN = 1
export const EXPERIENCE_PER_WIN = 5
/** Experience that makes one level. */
export const EXPERIENCE_PER_LEVEL = 60
/** A subordinate gives this share of the general's bonus, in percent. */
export const SUBORDINATE_PERCENT = 50
/** The chance, in percent, that a general escapes when the unit they lead in person is destroyed. */
export const ESCAPE_PERCENT = 50

// ---------------------------------------------------------------------------
// Tactics
// ---------------------------------------------------------------------------

export const Tactic = {
  Ambush: 0,
  WoodsCover: 1,
  MountainTracks: 2,
  RouteBombing: 3,
  SuicideAttack: 4,
  RiverCrossing: 5,
  Landing: 6,
  DeepTrenches: 7,
  Breakthrough: 8,
  WolfPack: 9,
  LongRangeFlight: 10,
  HomeGuard: 11,
} as const

export interface TacticDef {
  readonly id: number
  readonly name: string
  /** What the nation gains, in words. */
  readonly gain: string
  /** Does the game have what the tactic acts on yet? Only these come with candidates. */
  readonly ready: boolean
}

export const TACTICS: readonly TacticDef[] = [
  { id: Tactic.Ambush, name: 'Ambush', gain: 'Raiders can be raised: their Attack is doubled when they attack out of forest, jungle, hills or mountain', ready: true },
  { id: Tactic.WoodsCover, name: 'Woods cover', gain: 'Your units defending in forest or jungle get +50% instead of +25%', ready: true },
  { id: Tactic.MountainTracks, name: 'Mountain tracks', gain: 'Tracked vehicles can enter mountains', ready: false },
  { id: Tactic.RouteBombing, name: 'Route bombing', gain: 'An aircraft can spend an attack to wreck the road or railroad in a hex', ready: false },
  { id: Tactic.SuicideAttack, name: 'Suicide attack', gain: 'An aircraft may attack at double Attack and is destroyed whatever the result', ready: false },
  { id: Tactic.RiverCrossing, name: 'River crossing', gain: 'A defender gets no bonus for being attacked by you across a river', ready: true },
  { id: Tactic.Landing, name: 'Landing', gain: 'A defender gets no bonus for being attacked out of a ship', ready: false },
  { id: Tactic.DeepTrenches, name: 'Deep trenches', gain: 'Your dug-in units defend at +100% instead of +50%', ready: true },
  { id: Tactic.Breakthrough, name: 'Breakthrough', gain: 'A vehicle that wins a fight may move and attack once more that turn', ready: false },
  { id: Tactic.WolfPack, name: 'Wolf pack', gain: 'Submarines get 1 extra attack before returning to port', ready: false },
  { id: Tactic.LongRangeFlight, name: 'Long-range flight', gain: 'Aircraft get +2 Movement', ready: false },
  { id: Tactic.HomeGuard, name: 'Home guard', gain: 'Your Militia defend at double Defense inside your own cities', ready: true },
]

export const TACTICS_NOW: readonly number[] = TACTICS.filter((tactic) => tactic.ready).map((tactic) => tactic.id)

/** What the tactics that act on a fight are worth, in percent. */
export const WOODS_COVER_PERCENT = 50
export const DEEP_TRENCHES_PERCENT = 100
export const HOME_GUARD_PERCENT = 100
export const AMBUSH_PERCENT = 100

// ---------------------------------------------------------------------------
// Inventors
// ---------------------------------------------------------------------------

export const Field = {
  SmallArms: 0,
  Artillery: 1,
  Engineering: 2,
  Ships: 3,
  Aircraft: 4,
} as const

export interface FieldDef {
  readonly id: number
  readonly name: string
  /** The kinds of weapon that belong to it. */
  readonly kinds: readonly WeaponKind[]
}

export const FIELDS: readonly FieldDef[] = [
  { id: Field.SmallArms, name: 'Hand weapons and horse gear', kinds: ['hand', 'horse'] },
  { id: Field.Artillery, name: 'Artillery', kinds: ['artillery'] },
  { id: Field.Engineering, name: 'Vehicles and engineering', kinds: ['vehicle'] },
  { id: Field.Ships, name: 'Ships', kinds: ['ship'] },
  { id: Field.Aircraft, name: 'Aircraft', kinds: ['aircraft'] },
]

/**
 * The fields candidates come from now. Engineers wait for the military
 * railway and the first vehicles, shipwrights for ships and aircraft
 * designers for aircraft.
 */
export const FIELDS_NOW: readonly number[] = [Field.SmallArms, Field.Artillery]

/** An inventor does this many times the work on an invention in their own field. */
export const OWN_FIELD_TIMES = 2
/** A second inventor on the same invention adds this share of their work, in percent. */
export const HELPER_PERCENT = 60

export const Quirk = {
  None: 0,
  Precise: 1,
  Sturdy: 2,
  Frugal: 3,
} as const

export interface QuirkDef {
  readonly id: number
  readonly name: string
  /** What every weapon this inventor designs gets, in percent. */
  readonly attackPercent: number
  readonly defensePercent: number
  readonly pricePercent: number
  readonly text: string
}

export const QUIRKS: readonly QuirkDef[] = [
  { id: Quirk.None, name: '', attackPercent: 0, defensePercent: 0, pricePercent: 0, text: '' },
  { id: Quirk.Precise, name: 'Precise', attackPercent: 10, defensePercent: 0, pricePercent: 0, text: 'Attack +10%' },
  { id: Quirk.Sturdy, name: 'Sturdy', attackPercent: 0, defensePercent: 10, pricePercent: 0, text: 'Defense +10%' },
  { id: Quirk.Frugal, name: 'Frugal', attackPercent: 0, defensePercent: 0, pricePercent: -15, text: 'Price −15%' },
]

export function quirkDef(id: number): QuirkDef {
  return QUIRKS[id] ?? QUIRKS[Quirk.None]
}

/** Something an inventor can invent: a weapon, or one of the few inventions that are not weapons. */
export interface InventionDef {
  readonly key: string
  readonly name: string
  /** The key of the weapon it gives, or null for an invention that is not a weapon. */
  readonly weapon: string | null
  /** The key of the weapon or invention that must be had first, or null. */
  readonly needs: string | null
  readonly field: number
  /** The work it takes: an inventor of Ingenuity 2 in their own field does 4 a turn. */
  readonly work: number
  /** What it does, for an invention that is not a weapon. */
  readonly text: string
}

/**
 * What can be invented so far: the weapons of the second era. The military
 * railway comes with railroads laid by Settlers (milestone 8).
 */
export const INVENTIONS: readonly InventionDef[] = [
  { key: 'rifled-musket', name: 'Rifled musket', weapon: 'rifled-musket', needs: 'musket', field: Field.SmallArms, work: 40, text: '' },
  { key: 'breech-loading-rifle', name: 'Breech-loading rifle', weapon: 'breech-loading-rifle', needs: 'rifled-musket', field: Field.SmallArms, work: 60, text: '' },
  { key: 'carbine-and-revolver', name: 'Carbine and revolver', weapon: 'carbine-and-revolver', needs: 'sabre-and-lance', field: Field.SmallArms, work: 40, text: '' },
  { key: 'rifled-cannon', name: 'Rifled cannon', weapon: 'rifled-cannon', needs: 'field-gun', field: Field.Artillery, work: 50, text: '' },
]

export function inventionDef(key: string): InventionDef | undefined {
  return INVENTIONS.find((invention) => invention.key === key)
}

// ---------------------------------------------------------------------------
// Advocates
// ---------------------------------------------------------------------------

export const Portfolio = {
  Treasury: 0,
  Recruiting: 1,
  Supply: 2,
  Morale: 3,
  Trade: 4,
  Diplomacy: 5,
  Intelligence: 6,
} as const

export interface PortfolioDef {
  readonly id: number
  readonly name: string
  /** The nation-wide bonus, in words, with # standing for the figure. */
  readonly text: string
  /** Does the game have what it acts on yet? Only these come with candidates. */
  readonly ready: boolean
}

export const PORTFOLIOS: readonly PortfolioDef[] = [
  { id: Portfolio.Treasury, name: 'Treasury', text: 'Every city pays #% more tax', ready: true },
  { id: Portfolio.Recruiting, name: 'Recruiting', text: 'Soldiers cost #% less', ready: true },
  { id: Portfolio.Supply, name: 'Supply', text: 'Units cost #% less upkeep', ready: true },
  { id: Portfolio.Morale, name: 'Morale', text: 'A city you take settles # turns sooner', ready: true },
  { id: Portfolio.Trade, name: 'Trade', text: 'Weapons cost #% less', ready: true },
  { id: Portfolio.Diplomacy, name: 'Diplomacy', text: 'Rivals reckon themselves #% weaker beside you', ready: true },
  { id: Portfolio.Intelligence, name: 'Intelligence', text: 'See enemy units and cabinets', ready: false },
]

export const PORTFOLIOS_NOW: readonly number[] = PORTFOLIOS.filter((one) => one.ready).map((one) => one.id)

/** What each point of an advocate's Skill is worth: percent for Treasury, Recruiting, Supply, Trade and Diplomacy, turns for Morale. */
export const ADVOCATE_PERCENT_PER_POINT = 4
export const MORALE_TURNS_PER_POINT = 3
/** A second advocate with the same portfolio adds this share of their Skill, in percent. */
export const SECOND_ADVOCATE_PERCENT = 50

// ---------------------------------------------------------------------------
// Names
// ---------------------------------------------------------------------------

/** Given names and family names for officials. All invented. */
export const GIVEN_NAMES: readonly string[] = [
  'Aldis', 'Bram', 'Corin', 'Dessa', 'Edrik', 'Fenna', 'Garth', 'Halla', 'Ivo', 'Jorun',
  'Kasimir', 'Lene', 'Marek', 'Nessa', 'Odo', 'Petra', 'Quill', 'Runa', 'Stellan', 'Tova',
  'Ulrik', 'Vesna', 'Wim', 'Ysolde', 'Zarek', 'Anselm', 'Brita', 'Cael', 'Dagny', 'Emeric',
]

export const FAMILY_NAMES: readonly string[] = [
  'Ardwell', 'Brannock', 'Castellan', 'Dorvik', 'Eskild', 'Farrow', 'Grenmark', 'Holvar', 'Istrand', 'Jesper',
  'Kaldane', 'Lorvin', 'Marrowby', 'Nordane', 'Ostrel', 'Pellam', 'Quarrin', 'Rothmar', 'Selwick', 'Tarnow',
  'Ulvang', 'Varrin', 'Westmark', 'Yarrow', 'Zellin', 'Ashgrove', 'Birkel', 'Corvane', 'Dunmere', 'Elstrom',
]
