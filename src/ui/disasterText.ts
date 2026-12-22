/** A natural disaster in words, for the news of the turn. */

import { buildingDef, Building } from '../data/buildings.ts'
import type { DisasterEvent } from '../engine/city/disasters.ts'
import type { News } from './NewsCard.tsx'

/** What each is called where a building has kept it out. */
const CALLED: Readonly<Record<DisasterEvent['disaster'], string>> = {
  famine: 'a famine',
  plague: 'a plague',
  fire: 'a fire',
  flood: 'a flood',
  earthquake: 'an earthquake',
  pirates: 'pirates',
}

function list(parts: readonly string[]): string {
  return parts.length < 2 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}

export function disasterNews(event: DisasterEvent, city: string): News {
  const { disaster } = event
  if (event.stopped !== '') {
    const by = event.stopped.startsWith('The ') ? event.stopped : `The ${event.stopped}`
    return { text: `${by} kept ${CALLED[disaster]} out of ${city}.`, good: true }
  }
  const people = event.citizens === 1 ? '1 citizen' : `${event.citizens} citizens`
  const built = event.building < 0 ? '' : event.building === Building.Fortress ? 'a part of its Fortress' : `its ${buildingDef(event.building).name}`
  const lost = list([
    ...(event.citizens > 0 ? [people] : []),
    ...(event.food > 0 ? ['its stored Food'] : []),
    ...(built !== '' ? [built] : []),
    ...(event.production > 0 ? [`${event.production} stored Production`] : []),
    ...(event.money > 0 ? [`${event.money} money`] : []),
  ])
  const what: Readonly<Record<DisasterEvent['disaster'], string>> = {
    famine: `Famine in ${city}: it lost ${lost}.`,
    plague: `Plague in ${city}: it lost ${lost}.`,
    fire: `Fire in ${city}: it lost ${lost}.`,
    flood: `The river flooded ${city}: it lost ${lost}.`,
    earthquake: `An earthquake shook ${city}: it lost ${lost}.`,
    pirates: `Pirates raided ${city}: they took ${lost}.`,
  }
  return { text: what[disaster], good: false }
}
