/**
 * The War Cabinet put into words: who an official is, what they do, and the
 * news of a cabinet at the start of a turn.
 *
 * Kept apart from the screen so the wording can be tested by itself.
 */

import {
  FIELDS,
  GENERAL_TYPES,
  inventionDef,
  MORALE_TURNS_PER_POINT,
  ADVOCATE_PERCENT_PER_POINT,
  MOST_LEVEL,
  OFFICIAL_KINDS,
  OfficialKind,
  Portfolio,
  PORTFOLIOS,
  quirkDef,
  SUBORDINATE_PERCENT,
  TACTICS,
} from '../data/cabinet.ts'
import {
  ageOf,
  commanderName,
  commandOf,
  experienceToGo,
  freeToLead,
  generalsOf,
  rankOf,
} from '../engine/cabinet/cabinet.ts'
import type { CabinetEvent, Official } from '../engine/cabinet/cabinet.ts'
import type { GameState } from '../engine/game/game.ts'
import type { Unit } from '../engine/units/unit.ts'
import type { News } from './BattleReportCard.tsx'
import { trim } from './battleText.ts'

/** "Inventor", "General", "Advocate". */
export function kindName(kind: number): string {
  return OFFICIAL_KINDS[kind]?.name ?? 'Official'
}

/** What an official is, in a few words: "Artillery · Ingenuity 3", "Attacker · Level 2", "Treasury · Skill 4". */
export function specialtyText(official: Official): string {
  if (official.kind === OfficialKind.Inventor) return `${FIELDS[official.specialty]?.name ?? ''} · Ingenuity ${official.ability}`
  if (official.kind === OfficialKind.General) return `${GENERAL_TYPES[official.specialty]?.name ?? ''} · Level ${rankOf(official)}`
  return `${PORTFOLIOS[official.specialty]?.name ?? ''} · Skill ${official.ability}`
}

/** What an official does for the nation, in a sentence or two. */
export function doesText(official: Official): string {
  if (official.kind === OfficialKind.Inventor) {
    const quirk = quirkDef(official.trait)
    return `Twice as fast on inventions of this field. ${quirk.name} designs: ${quirk.text} on every weapon they invent.`
  }
  if (official.kind === OfficialKind.General) {
    const type = GENERAL_TYPES[official.specialty]
    const tactic = TACTICS[official.trait]
    const rank = rankOf(official)
    const rise =
      rank >= MOST_LEVEL ? '' : ` ${experienceToGo(official)} experience to level ${rank + 1}.`
    return `${type?.text ?? ''} for the unit they lead, half through a subordinate. Develops ${tactic?.name ?? 'a tactic'} at level ${MOST_LEVEL}.${rise}`
  }
  const portfolio = PORTFOLIOS[official.specialty]
  const figure = official.ability * (official.specialty === Portfolio.Morale ? MORALE_TURNS_PER_POINT : ADVOCATE_PERCENT_PER_POINT)
  return `${(portfolio?.text ?? '').replace('#', String(figure))}.`
}

/** One way a unit can be commanded, as a choice in a list. */
export interface CommandChoice {
  /** 'none', 'p12' for general 12 in person, 's12' for that general's subordinate. */
  readonly value: string
  readonly label: string
  readonly general: number
  readonly inPerson: boolean
  /** The general cannot lead it in person: they lead another unit. Choosing it anyway moves them. */
  readonly busy: boolean
}

export function commandValue(general: number, inPerson: boolean): string {
  return general < 0 ? 'none' : `${inPerson ? 'p' : 's'}${general}`
}

/**
 * The commanders a nation can give a unit: nobody, and each of its generals
 * in person or through a subordinate. `unit` is the unit that is choosing, if
 * it is in the field already.
 */
export function commandChoices(game: GameState, nation: number, unit?: Unit): CommandChoice[] {
  const choices: CommandChoice[] = [{ value: 'none', label: 'No commander', general: -1, inPerson: false, busy: false }]
  for (const general of generalsOf(game, nation)) {
    const type = GENERAL_TYPES[general.specialty]
    if (!type || type.leads !== 'land') continue
    const rank = rankOf(general)
    const bonus = (share: number): string => {
      const parts: string[] = []
      if (type.attackPercent > 0) parts.push(`Attack +${trim((type.attackPercent * rank * share) / 100)}%`)
      if (type.defensePercent > 0) parts.push(`Defense +${trim((type.defensePercent * rank * share) / 100)}%`)
      const when = type.when === 'siege' ? ' against a city or fort' : type.when === 'rough' ? ' out of rough land' : ''
      return `${parts.join(', ')}${when}`
    }
    const leadsThis = unit !== undefined && unit.commander === general.id && unit.inPerson
    const busy = !leadsThis && !freeToLead(game, nation, general.id)
    choices.push({
      value: commandValue(general.id, true),
      label: `${commanderName(general, true)}: ${bonus(100)}${busy ? ' (leaves the unit they lead now)' : ''}`,
      general: general.id,
      inPerson: true,
      busy,
    })
    choices.push({
      value: commandValue(general.id, false),
      label: `${commanderName(general, false)}: ${bonus(SUBORDINATE_PERCENT)}`,
      general: general.id,
      inPerson: false,
      busy: false,
    })
  }
  return choices
}

/** What a unit's card says about its commander, or '' for a unit with none. */
export function commandLine(game: GameState, unit: Unit): string {
  const command = commandOf(game, unit)
  if (!command) return ''
  const type = GENERAL_TYPES[command.general.specialty]
  const parts: string[] = []
  if (command.attackPercent > 0) parts.push(`Attack +${trim(command.attackPercent)}%`)
  if (command.defensePercent > 0) parts.push(`Defense +${trim(command.defensePercent)}%`)
  const when = type.when === 'siege' ? ' against a city or fort' : type.when === 'rough' ? ' out of rough land' : ''
  const waiting = game.turn <= unit.commandSince ? ', from next turn' : ''
  return `Led by ${command.label}: ${parts.join(', ')}${when}${waiting}`
}

/** What happened in the player's cabinet as a turn began, in words. */
export function cabinetNews(event: CabinetEvent, turn: number): News {
  switch (event.kind) {
    case 'retired':
    case 'resigned': {
      const who = `${kindName(event.official.kind)} ${event.official.name}`
      const left = event.units === 0 ? '' : ` ${event.units === 1 ? '1 unit is' : `${event.units} units are`} left with no commander.`
      const why =
        event.kind === 'retired'
          ? `has retired at ${ageOf(event.official, turn)}.`
          : 'resigned: there was no money for the salary.'
      return { text: `${who} ${why}${left}`, good: false }
    }
    case 'invented': {
      const invention = inventionDef(event.key)
      const quirk = quirkDef(event.quirk)
      const stamp = quirk.name === '' ? '' : ` It is ${quirk.name}: ${quirk.text}.`
      return {
        text: `${event.by} finished the ${(invention?.name ?? 'invention').toLowerCase()}. Your cities can buy it now.${stamp} ${event.by} needs a new project.`,
        good: true,
      }
    }
    case 'tactic': {
      const tactic = TACTICS[event.tactic]
      return { text: `General ${event.by} developed ${tactic?.name ?? 'a tactic'}: ${tactic?.gain ?? ''}.`, good: true }
    }
    case 'candidates':
      return { text: 'New candidates have come forward for your cabinet.', good: true }
  }
}
