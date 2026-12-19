/**
 * The two trained players: the medium one and the hard one. With the 1.0
 * table (the easy one) they are the rivals of every difficulty level.
 * Written by tools/install-levels.ts: do not change it by hand.
 *
 * The medium one is experiments/night-3/levels/level-3.json, the hard one experiments/night-3/levels/level-5.json.
 * Stand-ins until the day's training is over.
 */

import type { Playbook } from './playbook.ts'

export const TRAINED_PLAYERS: readonly Playbook[] = [
  {
    "fieldPerCity": 0,
    "fieldBesides": 1,
    "fieldAtWar": 1,
    "siteReach": 10,
    "siteWorth": 6,
    "settlersEvery": 3,
    "settlersFrom": 2,
    "reserve": 63,
    "savingsPerUnit": 15,
    "savingsPerUpkeep": 26,
    "inHand": 30,
    "mostBought": 4,
    "homeGuards": 1,
    "mostCaravans": 1,
    "citiesPerCaravan": 3,
    "revolutionGain": 12,
    "tributeAt": 132,
    "talkTurns": 12,
    "peaceTurns": 19,
    "warChance": 6,
    "minds": [
      {
        "warAt": 112,
        "garrison": 1,
        "fairChance": 0.478,
        "science": 40
      },
      {
        "warAt": 105,
        "garrison": 1,
        "fairChance": 0.643,
        "science": 70
      },
      {
        "warAt": 115,
        "garrison": 1,
        "fairChance": 0.431,
        "science": 50
      },
      {
        "warAt": 169,
        "garrison": 1,
        "fairChance": 0.543,
        "science": 50
      }
    ],
    "fieldGuards": 3,
    "guardNear": 0,
    "guardQuiet": 1,
    "stackShy": 0.157,
    "settlersShy": 1
  },
  {
    "fieldPerCity": 0,
    "fieldBesides": 1,
    "fieldAtWar": 1,
    "siteReach": 11,
    "siteWorth": 6,
    "settlersEvery": 3,
    "settlersFrom": 2,
    "reserve": 73,
    "savingsPerUnit": 10,
    "savingsPerUpkeep": 16,
    "inHand": 0,
    "mostBought": 4,
    "homeGuards": 1,
    "mostCaravans": 1,
    "citiesPerCaravan": 3,
    "revolutionGain": 13,
    "tributeAt": 141,
    "talkTurns": 14,
    "peaceTurns": 20,
    "warChance": 4,
    "minds": [
      {
        "warAt": 117,
        "garrison": 1,
        "fairChance": 0.512,
        "science": 40
      },
      {
        "warAt": 82,
        "garrison": 1,
        "fairChance": 0.662,
        "science": 80
      },
      {
        "warAt": 108,
        "garrison": 1,
        "fairChance": 0.402,
        "science": 60
      },
      {
        "warAt": 185,
        "garrison": 1,
        "fairChance": 0.562,
        "science": 50
      }
    ],
    "goals": [
      "horse-and-javelin",
      "lance",
      "rifle",
      "tank"
    ],
    "fieldGuards": 4,
    "guardNear": 0,
    "guardQuiet": 1,
    "stackShy": 0.224,
    "settlersShy": 1
  }
]
