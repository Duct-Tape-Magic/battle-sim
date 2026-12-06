/**
 * The manual: how to play, a chapter to a subject. The Help window shows
 * it. The first chapter is the guide a new player is shown once.
 *
 * It is written from the rules as they are built (PLAN.md, section 0.6).
 * Numbers that the rules keep in one place are read from there.
 */

import { DIFFICULTIES } from '../data/nations.ts'
import { END_TURN, START_TREASURY, WINS_PER_PROMOTION } from '../data/economy.ts'
import { REVOLUTION_TURNS } from '../data/governments.ts'
import { RAIL_TURNS } from '../data/routes.ts'
import { HANGAR } from '../data/weapons.ts'
import { STACK_LIMIT } from '../engine/game/game.ts'

/** A stretch of a chapter: a paragraph, a list of points, or numbered steps. */
export type Block =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'points'; readonly points: readonly string[] }
  | { readonly kind: 'steps'; readonly steps: readonly string[] }

export interface Chapter {
  readonly key: string
  readonly title: string
  readonly blocks: readonly Block[]
}

const text = (line: string): Block => ({ kind: 'text', text: line })
const points = (...list: string[]): Block => ({ kind: 'points', points: list })
const steps = (...list: string[]): Block => ({ kind: 'steps', steps: list })

export const MANUAL: readonly Chapter[] = [
  {
    key: 'first',
    title: 'Your first turns',
    blocks: [
      text(
        `You lead a nation from its first city to the present day, in ${END_TURN} turns. You start with one unit of Settlers, ${START_TREASURY} in money and an empty world. Here is a good way to begin.`,
      ),
      steps(
        'Click your Settlers and press Found a city. They stand on good land already. This city is your capital.',
        'The city window opens. Under Build a unit, order Militia with clubs: a city with nobody in it can be walked into.',
        'Press End turn (or Enter). The Science window comes up: choose Farming or Bronze working to work toward.',
        'When the Militia are ready, change the order to Settlers. They need a city of 2 citizens and take one with them.',
        'Found a second city a few hexes away, on grassland or beside a river or the sea. Keep doing this: more cities mean more of everything.',
        'Set a unit of Settlers to Auto in a city. They build roads, farmland and mines on its land by themselves.',
        'When your cities grow and people turn unhappy, build a Temple, or move a little of your Trade to Luxury with the arrows in the top bar.',
        'Sooner or later a rival walks up and speaks. Peace lets you grow. War lets you take cities, if your army is the better one.',
      ),
      text(
        'Everything on the screen explains itself when you click it: a hex, a unit, a city. This window stays under Help in the top bar (or press H).',
      ),
    ],
  },
  {
    key: 'winning',
    title: 'Winning',
    blocks: [
      points(
        'You win the moment you hold four cities in every five in the world.',
        'You win if you are the only nation left.',
        `Otherwise the game ends when turn ${END_TURN} ends, and the highest score wins: 10 for a city, 1 for a citizen, 1 for a unit, 5 for a discovery, 10 for a tactic and 20 for a wonder.`,
        'You are out of the game when you lose your last city.',
      ),
      text('The Nations window (R) shows every nation you have met, its score and how you stand with it.'),
    ],
  },
  {
    key: 'map',
    title: 'The map and the controls',
    blocks: [
      points(
        'Move the map with a two-finger swipe, the scroll wheel, the arrow keys or W A S D. On a touch screen, drag it. Click or drag on the small map to jump.',
        'Click a hex to see what it is. Click a hex with your units to select one; click it again for the next unit there.',
        'With a unit selected, the hexes it can reach have a green dot. Click one to go there. An enemy it can attack is ringed in red: click it to attack.',
        'To move in with your own units, or to board a ship, right-click the hex (press and hold on a touch screen).',
        'Click a city of yours to open its window.',
        'You see only the land you have explored and the units your own units and cities can see.',
      ),
      text('Keys: Enter ends the turn. L opens Science, C the Generals, R the Nations, V the Government and wonders, U the Units, H this Help. G shows the grid, N the city names, M turns the sound on or off. Esc closes a window.'),
    ],
  },
  {
    key: 'cities',
    title: 'Cities',
    blocks: [
      text('Each citizen works one hex within two hexes of the city. A hex gives Food, Production and Trade, by its land and by what Settlers have built on it. The city hex itself is worked for nothing.'),
      points(
        'Food feeds the citizens, 2 each. What is left over fills the store, and a full store adds a citizen. A city needs a Waterworks to grow past 10.',
        'Production goes into the one thing the city is building: a unit, a building or a wonder.',
        'Trade is split into tax (money), science and Luxury by the three rates in the top bar. The rates are for the whole nation.',
      ),
      text('A city builds the same unit again and again until you change the order. After a building or a wonder it waits for a new order and stores its Production meanwhile.'),
      text('Buy finishes the order for money, and it is ready next turn: 3 money for each Production still missing on a unit, 2 on a building, 4 on a wonder, and double if nothing has gone in yet.'),
      text('In the city window, click a hex of the land to put a citizen on it or take one off. A citizen off the land entertains, collects tax or studies. Leave Auto ticked and the city sees to this itself.'),
    ],
  },
  {
    key: 'mood',
    title: 'Happy and unhappy citizens',
    blocks: [
      text('The first 4 citizens of a city are content and the rest are unhappy. If a city has more unhappy citizens than happy ones it is in disorder: it makes no Production and no Trade until that is put right.'),
      points(
        'Every 2 Luxury make one content citizen happy, or one unhappy citizen content.',
        'A Temple calms 2 citizens, a Theater 3 and a Stadium 4.',
        'Each armed unit in the city calms one, up to 3 (not in a republic or a democracy).',
        'An entertainer makes 2 Luxury and is not unhappy.',
        'Some wonders make citizens content in every city.',
      ),
    ],
  },
  {
    key: 'money',
    title: 'Money',
    blocks: [
      text('Tax comes in. The keep of your buildings (1 to 3 each a turn), of your units and of your generals goes out. The top bar shows your money and what it gains or loses a turn.'),
      text('Each city keeps a few units for nothing, by your government; every unit beyond that costs 1 a turn. If you cannot pay, you lose what you are paying for: first your newest unit beyond the free ones, then a general, then a building.'),
    ],
  },
  {
    key: 'science',
    title: 'Science',
    blocks: [
      text('The science of all your cities adds up toward one discovery you have chosen in the Science window (L). Each discovery needs one or two earlier ones and costs more than the one before.'),
      text('There are 66 discoveries in six ages, from Farming to Computers. A discovery brings weapons, kinds of soldiers, buildings, wonders, governments or things Settlers can build. The window says what each one brings and what it leads to.'),
      text('Libraries and Universities raise a city\'s science. So do citizens set to study.'),
    ],
  },
  {
    key: 'units',
    title: 'Units',
    blocks: [
      text('A unit is soldiers plus a weapon. A city builds it for the Production cost of the two together. The Units window (U) shows every kind of soldier and every weapon with its numbers.'),
      points(
        'Attack and Defense come from the weapon, changed a little by the soldiers who carry it. Movement is how far it goes in a turn.',
        'A unit is raised as Conscripts (80% of its numbers), as Regulars (100%) in a city with a Barracks and as Veterans (120%) in a city with an Academy.',
        `Every ${WINS_PER_PROMOTION} fights it wins, a unit goes up a level, as far as Elite (140%).`,
        'A unit standing in a city of yours can be re-armed with a newer weapon for money. It keeps its soldiers, its training and its wins.',
        'Armored cars and tanks must stand in a city of yours again within so many turns, or they are lost: their card counts the turns.',
        `Up to ${STACK_LIMIT} land units share a hex.`,
      ),
      text('Settlers, caravans and envoys carry no weapon and cannot fight.'),
    ],
  },
  {
    key: 'fights',
    title: 'Fights',
    blocks: [
      text('A fight is one roll. The attacker wins with a chance of its Attack divided by its Attack plus the defender\'s Defense, and the loser is destroyed. Nobody is worn down and nobody retreats. The report shows the numbers and what went into them.'),
      points(
        'The defender is the unit on the hex with the best Defense.',
        'The land helps the defender: forest, hills and mountains most. So does a river between the two, a fort, a Fortress in a city, and being dug in (a unit that has not moved digs in).',
        'If the defender is destroyed, every unit on its hex is destroyed with it, unless the hex is a city or a fort: there only the defender is lost.',
        'A unit may not step from one hex beside an enemy unit straight to another hex beside one.',
        'Walk into a city with nobody in it and it is yours.',
        'A howitzer takes no notice of forts and Fortresses.',
      ),
    ],
  },
  {
    key: 'settlers',
    title: 'What Settlers build',
    blocks: [
      points(
        'A city, on land at least a few hexes from any other city.',
        'A road: units move along it at half cost or better, and on grassland and desert it adds 1 Trade.',
        'Farmland on grassland or desert (with Farming): 1 more Food.',
        'A lumber camp in forest (with Bronze working): 1 more Production.',
        'A mine in hills or mountains (with Mining): 2 more Production.',
        'A fort (with Masonry): units in it defend better and are not lost together.',
        `A railroad over a road (with The railroad), in ${RAIL_TURNS} turns, starting from a city or from a railroad on the next hex. Moving along it costs almost nothing, and a hex that gives Production gives 1 more.`,
      ),
      text('Tick Auto on a unit of Settlers in a city and they improve that city\'s land by themselves. An enemy unit can wreck what stands on a hex.'),
    ],
  },
  {
    key: 'ships',
    title: 'Ships',
    blocks: [
      text('Sailors crew ships, and a ship is built in a city beside the water. A ship keeps to the water and may put in at a city of yours. A galley keeps to the coast.'),
      points(
        'Some ships carry land units. Right-click a ship beside your unit to go aboard. When the ship sails, those aboard go with it, and they step off onto the land beside it.',
        'A ship attacks a ship beside it, or the land units on a shore hex beside it. When a ship is sunk, everything on its hex goes down with it.',
        'A submarine attacks ships only, and is seen only from the next hex. A destroyer\'s Attack is doubled against one.',
        'A Harbor gives a city 1 more Food from every water hex it works.',
      ),
    ],
  },
  {
    key: 'aircraft',
    title: 'Aircraft',
    blocks: [
      text(`Aircrew fly aircraft. An aircraft does not move over the map: it is based in a city of yours or on an aircraft carrier, ${HANGAR} to a base. Once a turn it flies as far as its card says and does one of three things.`),
      points(
        'It attacks an enemy you can see, ringed in red. It is the same one roll as any fight, and afterwards the aircraft is back at its base, unless it was shot down.',
        'It bombs a city of a nation you are at war with (the buttons on its card). It fights the city\'s best defender. A win takes one citizen from the city, and a city with one citizen is gone from the map.',
        'It lands at another base of yours, ringed in green: right-click it.',
      ),
      points(
        'An anti-aircraft gun defends three times as well against an aircraft.',
        'A fighter\'s Attack and Defense are doubled against another aircraft. A fighter based near a hex that is attacked from the air comes up to meet the attacker, if it defends better than anything on the hex.',
        'An aircraft carrier takes its aircraft where it goes. If it is sunk they are lost.',
      ),
    ],
  },
  {
    key: 'government',
    title: 'Governments and wonders',
    blocks: [
      text(`You start as a chiefdom. Kingdom, Republic, Democracy and Party state come with discoveries. Each sets how high a rate may go, how many units a city keeps for nothing, and how your people take a war. Changing takes a revolution of ${REVOLUTION_TURNS} turns. The Government window (V) lists them all.`),
      text('A wonder is built once in the whole world, by the first nation to finish it, and gives its owner one strong effect. Whoever holds the city holds the wonder. The same window lists the 18 wonders and who has them.'),
    ],
  },
  {
    key: 'trade',
    title: 'Caravans and envoys',
    blocks: [
      points(
        'A caravan (with Trade) helps build a wonder in a city of yours, or opens a trade route between the city that built it and another at least 6 hexes away. A route gives both cities Trade every turn, more if it goes abroad.',
        'An envoy (with Writing), beside a city of another nation, opens an embassy (the Nations window then shows that nation\'s figures), steals a discovery, or stirs the city into disorder for money.',
      ),
      text('Both are used up by what they do.'),
    ],
  },
  {
    key: 'nations',
    title: 'War and peace',
    blocks: [
      text('You meet a nation when your units or cities come beside theirs. Its ruler speaks to you, and you can speak to it from the Nations window (R).'),
      points(
        'At peace, neither of you may attack the other, walk into the other\'s cities or wreck the other\'s land.',
        'Either of you may declare war again. A strong nation may ask a price for peace.',
      ),
    ],
  },
  {
    key: 'generals',
    title: 'Generals',
    blocks: [
      text('The Generals window (C) has four seats. You hire a general from the candidates for money and pay a salary every turn. A general raises the Attack and Defense of the units under them, and more as they gain levels from fights won.'),
      points(
        'An admiral leads ships and nothing else. An air marshal leads aircraft.',
        'Generals develop tactics over time, such as fighting from ambush or digging deeper trenches. Each is a lasting bonus for your nation.',
        'A general serves for a number of turns and then retires.',
      ),
    ],
  },
  {
    key: 'levels',
    title: 'Difficulty, worlds and saves',
    blocks: [
      text(`New world lets you choose your nation, how many rivals you face, the size of the world and the difficulty: ${DIFFICULTIES.map((one) => one.name).join(', ')}. On the lower levels the rivals earn less and pay more; on the higher ones the other way round.`),
      text('A world is made from its seed: the same seed and size always give the same world. The page address holds both, so a link opens the same world.'),
      text('The game saves itself at the start of every turn, in this browser, and carries on from there when you come back. The Game button saves under a name, loads, and saves to a file you can keep or move to another device.'),
    ],
  },
]

/** The version of the game, as the Help window shows it. */
export const VERSION = '1.0'

/** The chapter a new player is shown first. */
export const FIRST_CHAPTER = MANUAL[0].key
