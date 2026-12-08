/**
 * The playbooks of the five difficulty levels as they were from version 1.0
 * until the levels became mixes of players (PLAN.md, section 0.6): the 1.0
 * table and the four tables of the first tournament. The game no longer
 * uses them; the tools keep them as opponents to measure against, under
 * their old names: `2` to `5`, and `marshal` for the last.
 */

import { DEFAULT_PLAYBOOK } from '../src/engine/ai/playbook.ts'
import type { Playbook } from '../src/engine/ai/playbook.ts'

const FIRST_TOURNAMENT: readonly Playbook[] = [
  {
    "fieldPerCity": 1,
    "fieldBesides": 2,
    "fieldAtWar": 1,
    "siteReach": 9,
    "siteWorth": 5,
    "settlersEvery": 3,
    "settlersFrom": 3,
    "reserve": 67,
    "savingsPerUnit": 20,
    "savingsPerUpkeep": 40,
    "inHand": 66,
    "mostBought": 4,
    "homeGuards": 2,
    "mostCaravans": 2,
    "citiesPerCaravan": 3,
    "revolutionGain": 10,
    "tributeAt": 121,
    "talkTurns": 10,
    "peaceTurns": 17,
    "warChance": 13,
    "minds": [
      {
        "warAt": 98,
        "garrison": 1,
        "fairChance": 0.428,
        "science": 40
      },
      {
        "warAt": 126,
        "garrison": 2,
        "fairChance": 0.585,
        "science": 60
      },
      {
        "warAt": 112,
        "garrison": 1,
        "fairChance": 0.491,
        "science": 50
      },
      {
        "warAt": 147,
        "garrison": 1,
        "fairChance": 0.525,
        "science": 70
      }
    ]
  },
  {
    "fieldPerCity": 1,
    "fieldBesides": 1,
    "fieldAtWar": 2,
    "siteReach": 10,
    "siteWorth": 5,
    "settlersEvery": 3,
    "settlersFrom": 3,
    "reserve": 80,
    "savingsPerUnit": 18,
    "savingsPerUpkeep": 34,
    "inHand": 50,
    "mostBought": 3,
    "homeGuards": 2,
    "mostCaravans": 2,
    "citiesPerCaravan": 3,
    "revolutionGain": 11,
    "tributeAt": 126,
    "talkTurns": 10,
    "peaceTurns": 17,
    "warChance": 15,
    "minds": [
      {
        "warAt": 97,
        "garrison": 1,
        "fairChance": 0.442,
        "science": 40
      },
      {
        "warAt": 109,
        "garrison": 2,
        "fairChance": 0.578,
        "science": 70
      },
      {
        "warAt": 103,
        "garrison": 1,
        "fairChance": 0.486,
        "science": 50
      },
      {
        "warAt": 156,
        "garrison": 1,
        "fairChance": 0.537,
        "science": 70
      }
    ]
  },
  {
    "fieldPerCity": 1,
    "fieldBesides": 1,
    "fieldAtWar": 2,
    "siteReach": 10,
    "siteWorth": 5,
    "settlersEvery": 3,
    "settlersFrom": 2,
    "reserve": 94,
    "savingsPerUnit": 15,
    "savingsPerUpkeep": 29,
    "inHand": 33,
    "mostBought": 3,
    "homeGuards": 1,
    "mostCaravans": 2,
    "citiesPerCaravan": 3,
    "revolutionGain": 11,
    "tributeAt": 132,
    "talkTurns": 11,
    "peaceTurns": 17,
    "warChance": 17,
    "minds": [
      {
        "warAt": 96,
        "garrison": 1,
        "fairChance": 0.456,
        "science": 40
      },
      {
        "warAt": 92,
        "garrison": 1,
        "fairChance": 0.571,
        "science": 70
      },
      {
        "warAt": 94,
        "garrison": 2,
        "fairChance": 0.482,
        "science": 50
      },
      {
        "warAt": 165,
        "garrison": 1,
        "fairChance": 0.549,
        "science": 70
      }
    ]
  },
  {
    "fieldPerCity": 1,
    "fieldBesides": 1,
    "fieldAtWar": 2,
    "siteReach": 11,
    "siteWorth": 4,
    "settlersEvery": 2,
    "settlersFrom": 2,
    "reserve": 107,
    "savingsPerUnit": 13,
    "savingsPerUpkeep": 24,
    "inHand": 16,
    "mostBought": 3,
    "homeGuards": 1,
    "mostCaravans": 1,
    "citiesPerCaravan": 3,
    "revolutionGain": 11,
    "tributeAt": 137,
    "talkTurns": 12,
    "peaceTurns": 18,
    "warChance": 19,
    "minds": [
      {
        "warAt": 95,
        "garrison": 1,
        "fairChance": 0.47,
        "science": 40
      },
      {
        "warAt": 75,
        "garrison": 1,
        "fairChance": 0.564,
        "science": 80
      },
      {
        "warAt": 85,
        "garrison": 2,
        "fairChance": 0.477,
        "science": 60
      },
      {
        "warAt": 174,
        "garrison": 1,
        "fairChance": 0.562,
        "science": 80
      }
    ]
  }
]

/** The old playbook of each level, the easiest first. */
export const LEVEL_PLAYBOOKS: readonly Playbook[] = [DEFAULT_PLAYBOOK, ...FIRST_TOURNAMENT]
