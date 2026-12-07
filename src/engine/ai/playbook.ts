/**
 * The numbers a nation the computer plays decides by, in one table: its
 * playbook. There is one for each difficulty level: the first is how the
 * rivals played in version 1.0, and the other four were found by tournament
 * (tools/train.ts, and trained.ts for what it found). A game can also give
 * a nation a playbook of its own (`GameState.playbooks`), which is how the
 * trainer sets two tables against each other in one game.
 *
 * The numbers for the sea and the air are not here yet: they stay where
 * they are used (navy.ts, air.ts).
 */

import { PEACE_TURNS, PERSONALITIES, personalityDef, TALK_TURNS, TRIBUTE_AT, WAR_CHANCE_PERCENT } from '../../data/nations.ts'
import type { PersonalityDef } from '../../data/nations.ts'
import type { GameState } from '../game/game.ts'
import { TRAINED_PLAYBOOKS } from './trained.ts'

/** What a playbook says for one personality. */
export interface Mind {
  /** How strong it must be, in percent of the other nation's strength, to be sure it wants war. */
  readonly warAt: number
  /** The units it keeps in each of its cities. */
  readonly garrison: number
  /** It always attacks at this chance to win or better. */
  readonly fairChance: number
  /** The share of its Trade it puts into science, in percent; the rest is tax. */
  readonly science: number
}

export interface Playbook {
  /** Armed units it keeps for the field for each city, over those it keeps in each; this many besides; and this many more for each city while at war. */
  readonly fieldPerCity: number
  readonly fieldBesides: number
  readonly fieldAtWar: number
  /** Settlers look for a place to found a city no further off than this. */
  readonly siteReach: number
  /** A site must be at least this good: the sum of the land on it and around it. */
  readonly siteWorth: number
  /** It keeps one unit of Settlers for every this many cities, and one besides. */
  readonly settlersEvery: number
  /** A city must have this many citizens before it sends out Settlers. */
  readonly settlersFrom: number
  /** It keeps this much back when it buys, hires or re-arms. */
  readonly reserve: number
  /** With this much money put by, it keeps one unit more than its tax pays for. */
  readonly savingsPerUnit: number
  /** For every this much money beyond what it keeps in hand, it takes on 1 more a turn in the keep of buildings than its income pays for. */
  readonly savingsPerUpkeep: number
  /** It keeps this much in hand before its savings count toward the keep of buildings. */
  readonly inHand: number
  /** It buys no more orders than this in one turn. */
  readonly mostBought: number
  /**
   * Of the units it raises for the field, one in every this many is Rangers
   * with the hand weapon that attacks best, in place of what its shopping
   * list names. 0: it raises none. Left out: `RANGERS_EVERY`.
   */
  readonly rangersEvery?: number
  /**
   * True, the way of the first trained levels: Defenders are raised for the
   * field wherever the shopping list says `guard`, and a city wants any
   * units in it, not Defenders. Left out: Defenders are raised to hold
   * cities and nothing else, and a city held by other soldiers orders
   * Defenders to relieve them. Kept so that the two can be set against each
   * other.
   */
  readonly mixed?: boolean
  /**
   * Defenders in its field army: this many in a hundred of the armed land
   * units it has outside its cities may be Defenders, raised for the field
   * or spared by a city. Left out: none.
   */
  readonly fieldGuards?: number
  /** A city that sees an enemy unit within `GUARD_SIGHT` hexes (guard.ts) wants this many more Defenders. Left out: no more. */
  readonly guardNear?: number
  /** A city that sees none wants this many fewer, though never fewer than one. Left out: no fewer. */
  readonly guardQuiet?: number
  /**
   * How much farther from where it is going, in Movement, a land unit
   * would stop so as not to stand with others of its nation outside a
   * city: a stack in the open falls together. Left out: it does not mind.
   */
  readonly stackShy?: number
  /**
   * Its Settlers keep this many hexes from the enemy units it sees: nearer
   * than that they make for the nearest city of their nation, and they
   * found no city on a site that near one. Left out: they take no notice.
   */
  readonly settlersShy?: number
  /** How many units stay to guard the city the army started from. */
  readonly homeGuards: number
  /** Caravans it keeps on the road at once, and has in work: this many, or one for every so many cities if that is more. */
  readonly mostCaravans: number
  readonly citiesPerCaravan: number
  /** How much more a republic or a democracy must bring in to be worth a revolution, in percent. */
  readonly revolutionGain: number
  /** This strong beside another nation, in percent, it will have peace with it only for a price. */
  readonly tributeAt: number
  /** It does not talk to the same nation again sooner than this many turns. */
  readonly talkTurns: number
  /** It keeps a peace at least this many turns. */
  readonly peaceTurns: number
  /** Sure that it wants war, it goes to war this often a turn, in percent. */
  readonly warChance: number
  /** For each personality, by its id. */
  readonly minds: readonly Mind[]
  /**
   * How its soldiers and warships decide to attack. Left out, by the chance
   * to win alone (`attackWill`, and `fairChance` above). True, by what the
   * fight is worth: see `worthOf` in skirmishAi.ts.
   */
  readonly byValue?: boolean
  /**
   * How much readier its soldiers and warships are to attack a stack, in
   * percent: the chance at which they always attack (`fairChance`) is this
   * much less for each unit more that would fall with the defender. Left
   * out, no readier. A stack in a city or a fort does not count: only the
   * defender falls there.
   */
  readonly boldAtStack?: number
  /** How much readier they are to attack a city, in percent, the same way. Left out, no readier. */
  readonly boldAtCity?: number
  /**
   * How many turns it remembers a unit of another nation it has lost sight
   * of, and what it saw in a city (picture.ts). Left out, it keeps no
   * picture of the others at all.
   */
  readonly memoryTurns?: number
  /**
   * It chooses one city to go for, and keeps to it this many turns before
   * it chooses again. Left out, each of its units makes for the city
   * nearest itself. Needs `memoryTurns`.
   */
  readonly objectiveTurns?: number
  /**
   * True, each of its units chooses for itself which city to make for, by
   * the same weighing as an objective (`aimScore` in picture.ts) from where
   * the unit stands, in place of the city nearest it. Needs `memoryTurns`,
   * and is for a playbook with no `objectiveTurns`.
   */
  readonly unitAim?: boolean
  /**
   * It masses before it attacks its objective: its units gather short of
   * the city until their Attack together is this much, in percent, of the
   * Defense it knows of there. Left out, they attack as they come up. Needs
   * `objectiveTurns`.
   */
  readonly massRatio?: number
  /** It gathers no longer than this many turns before it attacks regardless. Left out, 10. */
  readonly massWait?: number
  /** How much readier its units are to attack the objective once the assault is on, in percent, as `boldAtCity`. Left out, no readier. */
  readonly assaultBold?: number
  /**
   * It reacts to a threat: a city of its own with enemy units near wants
   * Defense in it of this much, in percent, of the Attack that threatens
   * it, and gets it from the units there, the field units near, and what
   * it builds and buys (picture.ts). Left out, it does not react. Needs
   * `memoryTurns`.
   */
  readonly reactRatio?: number
  /** An alarm stands this many turns after it last saw the threat. Left out, 5. */
  readonly alarmTurns?: number
  /**
   * The key of a weapon it makes for before anything else, such as
   * `rifle`. Until it can raise Infantry armed with it, it works only
   * toward the discoveries that lead there, with as much of its Trade in
   * science as its government allows. From then on every land unit it
   * orders is Infantry with that weapon, and its soldiers are rearmed with
   * it (economy.ts). Left out, it has no such aim.
   */
  readonly rush?: string
  /** The key of the soldier type it arms with that weapon. Left out: Infantry for a hand weapon, Gunners for artillery, Cavalry for horses and vehicles. */
  readonly rushSoldier?: string
  /**
   * Several things to make for, one after another, each `weapon` or
   * `soldier:weapon` by their keys, such as `cavalry:lance`. It works
   * toward the first it cannot yet raise as `rush` says, and orders the
   * last in the list that it can. In place of `rush`. A goal with `city=`
   * before it, such as `city=guards:pike`, is raised only to hold its
   * cities; the others are for the field, and hold cities until then.
   */
  readonly goals?: readonly string[]
  /**
   * Numbers that change with the turn: from each stage's turn on, what it
   * names replaces what the playbook, and the stages before it, say.
   */
  readonly stages?: readonly Stage[]
}

export interface Stage {
  readonly from: number
  readonly change: Partial<Omit<Playbook, 'stages'>>
}

/** One unit in every this many that a nation raises for the field is Rangers, unless its playbook says otherwise. */
export const RANGERS_EVERY = 10

/** However bold a playbook makes it, the chance at which a unit always attacks is never less than this share of its personality's. */
export const LEAST_FAIR_PERCENT = 25

/** How the rivals played in version 1.0. */
export const DEFAULT_PLAYBOOK: Playbook = {
  fieldPerCity: 1,
  fieldBesides: 2,
  fieldAtWar: 1,
  siteReach: 8,
  siteWorth: 6,
  settlersEvery: 4,
  settlersFrom: 3,
  reserve: 40,
  savingsPerUnit: 25,
  savingsPerUpkeep: 50,
  inHand: 100,
  mostBought: 4,
  homeGuards: 2,
  mostCaravans: 2,
  citiesPerCaravan: 3,
  revolutionGain: 10,
  tributeAt: TRIBUTE_AT,
  talkTurns: TALK_TURNS,
  peaceTurns: PEACE_TURNS,
  warChance: WAR_CHANCE_PERCENT,
  minds: PERSONALITIES.map((one) => ({
    warAt: one.warAt,
    garrison: one.garrison,
    fairChance: one.fairChance,
    science: one.rates.science,
  })),
}

/** The playbook of each difficulty level, the easiest first. */
export const LEVEL_PLAYBOOKS: readonly Playbook[] = [DEFAULT_PLAYBOOK, ...TRAINED_PLAYBOOKS]

/** The playbook a nation plays by: its own if the game gives it one, or else that of the difficulty level. */
export function playbookOf(game: GameState, nation: number): Playbook {
  const book = game.playbooks?.[nation] ?? LEVEL_PLAYBOOKS[game.difficulty] ?? DEFAULT_PLAYBOOK
  return book.stages ? stagedAt(book, game.turn) : book
}

const STAGED = new WeakMap<Playbook, { from: number; book: Playbook }[]>()

/** A playbook with stages, as it stands on a turn. Each stage is worked out once, so the same table comes back every time. */
function stagedAt(book: Playbook, turn: number): Playbook {
  let list = STAGED.get(book)
  if (!list) {
    list = []
    let now: Playbook = { ...book, stages: undefined }
    for (const stage of [...(book.stages ?? [])].sort((a, b) => a.from - b.from)) {
      now = { ...now, ...stage.change }
      list.push({ from: stage.from, book: now })
    }
    list.unshift({ from: -Infinity, book: { ...book, stages: undefined } })
    STAGED.set(book, list)
  }
  let at = 0
  while (at + 1 < list.length && list[at + 1].from <= turn) at++
  return list[at].book
}

const minded = new WeakMap<Playbook, PersonalityDef[]>()

/** A nation's personality, with the numbers its playbook gives it. */
export function personalityOf(game: GameState, nation: number): PersonalityDef {
  const def = personalityDef(game.nations[nation]?.personality ?? -1)
  const book = playbookOf(game, nation)
  if (book === DEFAULT_PLAYBOOK) return def
  let list = minded.get(book)
  if (!list) {
    list = PERSONALITIES.map((one) => {
      const mind = book.minds[one.id]
      if (!mind) return one
      return {
        ...one,
        warAt: mind.warAt,
        garrison: mind.garrison,
        fairChance: mind.fairChance,
        rates: { tax: 100 - mind.science, science: mind.science, luxury: 0 },
      }
    })
    minded.set(book, list)
  }
  return list[def.id] ?? def
}
