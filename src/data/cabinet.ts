/**
 * The general staff: the generals a nation hires, and what each does
 * (PLAN.md, sections 0.3 and 3.9).
 *
 * A general has a level, from 1 to 5. The fee to hire and the salary both
 * rise with it. Science has taken the place of inventors, and buildings
 * the place of advocates.
 *
 * This is a data table. Values are starting points to be tuned by playtesting.
 */

/** The seats on a nation's staff. */
export const SEATS = 4

/** The best a general can be. */
export const MOST_ABILITY = 5
/** What it costs to hire a general, for each level. */
export const FEE_PER_POINT = 20
/** What a general is paid each turn, for each level. */
export const SALARY_PER_POINT = 1

/** How many candidates wait to be hired, and how many turns pass before new ones come. */
export const CANDIDATES = 3
export const CANDIDATE_TURNS = 12
/** The best level a candidate comes with. Generals rise further in office. */
export const MOST_CANDIDATE_ABILITY = 3

/** A general is a year older every this many turns: ages are the only years in the game. */
export const TURNS_PER_YEAR = 4
/** Candidates are this old, in years. */
export const YOUNGEST = 30
export const OLDEST = 50
/** From this age a general may retire, at the turn of each year. */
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

/** The types that come forward as candidates now. Air marshals wait for aircraft. */
export const GENERALS_NOW: readonly number[] = [
  GeneralType.Attacker,
  GeneralType.Defender,
  GeneralType.AllRounder,
  GeneralType.Besieger,
  GeneralType.Raider,
  GeneralType.Admiral,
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
