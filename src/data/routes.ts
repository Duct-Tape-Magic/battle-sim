/**
 * Roads and railroads and their rules.
 *
 * A route runs from the middle of one hex to the middle of the next. This is
 * a data table: values are starting points to be tuned by playtesting.
 */

import type { MobilityClass } from './terrain.ts'

export const Route = {
  None: 0,
  Road: 1,
  Railroad: 2,
} as const

export type RouteId = (typeof Route)[keyof typeof Route]

export interface RouteDef {
  readonly id: RouteId
  readonly key: string
  readonly name: string
  /** The first year anyone can lay one. */
  readonly since: number
  /**
   * Movement points to follow it into the next hex, whatever the land is
   * like, per mobility class.
   */
  readonly moveCost: Readonly<Record<MobilityClass, number>>
  /**
   * How hard it is to lay across each terrain (index = terrain id), in turns
   * of work for one unit of engineers. 0 means it cannot be laid there.
   */
  readonly workByTerrain: readonly number[]
  /** Extra work to carry it onto a hex a river runs through. */
  readonly bridgeWork: number
  readonly notes: string
}

/** What a step along a road costs any unit, in Movement points: a third, as in Civ 1. */
export const ROAD_STEP = 1 / 3

//                     Ocean Coast Grass Forest Jungle Hills Mountain Desert Wetland Tundra Snow Plains
const ROAD_WORK = [0, 0, 1, 1.8, 3, 2.2, 7, 1.3, 3.2, 1.4, 3.5, 1]
const RAIL_WORK = [0, 0, 1, 1.6, 3.5, 3, 12, 1.2, 3.5, 1.5, 4, 1]

export const ROUTES: readonly RouteDef[] = [
  {
    id: Route.None,
    key: 'none',
    name: 'No route',
    since: 0,
    moveCost: { foot: 0, mounted: 0, wheeled: 0, tracked: 0 },
    workByTerrain: [],
    bridgeWork: 0,
    notes: '',
  },
  {
    id: Route.Road,
    key: 'road',
    name: 'Road',
    since: 1800,
    moveCost: { foot: ROAD_STEP, mounted: ROAD_STEP, wheeled: ROAD_STEP, tracked: ROAD_STEP },
    workByTerrain: ROAD_WORK,
    bridgeWork: 1.5,
    notes:
      'A third of a Movement point to move along, whatever the land and whatever moves. ' +
      'Lets wheeled vehicles through jungle and wetland.',
  },
  {
    id: Route.Railroad,
    key: 'railroad',
    name: 'Railroad',
    since: 1830,
    moveCost: { foot: 0.1, mounted: 0.1, wheeled: 0.1, tracked: 0.1 },
    workByTerrain: RAIL_WORK,
    bridgeWork: 2,
    notes:
      'A tenth of a Movement point to move along, whatever the land. Settlers lay it over a road. ' +
      'A worked hex with a railroad gives half as much Food, Production and Trade again, each rounded down.',
  },
]

/** The key of the discovery a nation needs before its Settlers can lay a railroad. */
export const RAILROAD_DISCOVERY = 'railroad'

/** Turns it takes Settlers to lay a railroad over the road on a hex. */
export const RAIL_TURNS = 4

export function routeDef(id: number): RouteDef {
  const def = ROUTES[id]
  if (!def) throw new Error(`Unknown route id ${id}`)
  return def
}
