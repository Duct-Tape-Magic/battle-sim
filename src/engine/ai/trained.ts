/**
 * The playbooks of difficulty levels 2 to 5, found by tournament (tools/train.ts).
 * Written by tools/install-levels.ts from training/result.json: do not change it by hand.
 *
 * The run: 76 generations, 62288 games. Each table's score against the 1.0 playbook
 * on worlds never used in training, where 0.5 is even:
 *   level 2: 0.576 (40% of the way to the final table)
 *   level 3: 0.632 (60% of the way to the final table)
 *   level 4: 0.725 (80% of the way to the final table)
 *   level 5: 0.797 (100% of the way to the final table)
 */

import type { Playbook } from './playbook.ts'

export const TRAINED_PLAYBOOKS: readonly Playbook[] = [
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

/** What each of them scored against the 1.0 playbook. */
export const TRAINED_SCORES: readonly number[] = [0.576,0.632,0.725,0.797]
