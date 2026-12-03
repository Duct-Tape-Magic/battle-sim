/**
 * The raw material for city names.
 *
 * Every name is invented: a root joined to an ending. Each part of the world
 * draws on one style, so its cities sound as if they belong together. Some
 * endings are kept for cities by the sea, on a river, on high ground or in
 * the woods.
 */

export interface NameStyle {
  readonly key: string
  readonly roots: readonly string[]
  /** Endings that suit any city. */
  readonly tails: readonly string[]
  readonly coast: readonly string[]
  readonly river: readonly string[]
  readonly high: readonly string[]
  readonly woods: readonly string[]
  /** A word put in front of the odd harbour town, or '' for none. */
  readonly portWord: string
  /** A vowel slipped in where a root and an ending would pile up too many consonants. */
  readonly link: string
}

export const NAME_STYLES: readonly NameStyle[] = [
  {
    key: 'north',
    roots: [
      'Bren', 'Skal', 'Thorn', 'Varg', 'Hald', 'Kjor', 'Ulv', 'Grend', 'Stav', 'Dorn',
      'Fjal', 'Hegg', 'Ryn', 'Tjor', 'Vald', 'Eik', 'Mjol', 'Lod', 'Ask', 'Rold',
    ],
    tails: ['holm', 'gard', 'stad', 'mark', 'heim', 'by', 'dal', 'lund'],
    coast: ['vik', 'havn', 'sund', 'nes'],
    river: ['fors', 'os', 'elv'],
    high: ['berg', 'fjell', 'tind'],
    woods: ['skog', 'lund'],
    portWord: '',
    link: 'e',
  },
  {
    key: 'west',
    roots: [
      'Ald', 'Bex', 'Carn', 'Dray', 'Elm', 'Fen', 'Garr', 'Hesk', 'Kel', 'Lyd',
      'Mor', 'Nev', 'Orr', 'Pell', 'Quen', 'Rud', 'Sel', 'Tam', 'Wyn', 'Thax',
    ],
    tails: ['ton', 'wick', 'ham', 'stead', 'bury', 'worth', 'ley', 'field'],
    coast: ['mouth', 'haven', 'quay', 'cliff'],
    river: ['ford', 'bridge', 'bourne', 'mere'],
    high: ['hill', 'crest', 'tor', 'down'],
    woods: ['wood', 'hurst', 'shaw'],
    portWord: 'Port',
    link: 'e',
  },
  {
    key: 'south',
    roots: [
      'Alv', 'Brez', 'Cald', 'Dom', 'Esk', 'Fal', 'Gav', 'Lorz', 'Maz', 'Nav',
      'Oss', 'Pelz', 'Quar', 'Riz', 'Suv', 'Tarr', 'Velm', 'Vend', 'Zar', 'Tev',
    ],
    tails: ['ona', 'ara', 'enza', 'eto', 'issa', 'ano', 'ella', 'ura'],
    coast: ['amare', 'isola', 'arena'],
    river: ['aponte', 'ariva'],
    high: ['amonte', 'arocca', 'alta'],
    woods: ['aselva', 'osco'],
    portWord: 'Porto',
    link: 'a',
  },
  {
    key: 'east',
    roots: [
      'Bral', 'Drav', 'Gorn', 'Kazh', 'Lubn', 'Mirn', 'Nev', 'Pelv', 'Radz', 'Stol',
      'Tarn', 'Volk', 'Zhel', 'Yarn', 'Krev', 'Smel', 'Velk', 'Dobr', 'Chev', 'Orl',
    ],
    tails: ['ov', 'ovo', 'insk', 'grad', 'itsa', 'ava', 'nik', 'ets'],
    coast: ['omorsk', 'oport'],
    river: ['omost', 'obrod'],
    high: ['ogora', 'overkh'],
    woods: ['oles', 'obor'],
    portWord: '',
    link: 'o',
  },
  {
    key: 'steppe',
    roots: [
      'Ash', 'Bal', 'Dar', 'Fah', 'Ghaz', 'Hak', 'Jal', 'Kar', 'Mash', 'Nah',
      'Qal', 'Rash', 'Sam', 'Tab', 'Zah', 'Yaz', 'Sul', 'Khor', 'Azr', 'Mur',
    ],
    tails: ['abad', 'an', 'ar', 'iya', 'un', 'esh', 'ir', 'ud'],
    coast: [],
    river: ['ab'],
    high: ['kuh', 'tepe'],
    woods: [],
    portWord: 'Bandar',
    link: 'a',
  },
  {
    key: 'isles',
    roots: [
      'Aen', 'Brae', 'Cael', 'Dru', 'Eil', 'Fion', 'Gwen', 'Mael', 'Nuad', 'Oran',
      'Rhud', 'Tir', 'Ual', 'Lir', 'Sgar', 'Conn', 'Derw', 'Ith', 'Morv', 'Penn',
    ],
    tails: ['more', 'ach', 'ane', 'och', 'wyn', 'ard', 'ell', 'in'],
    coast: ['mor', 'ness'],
    river: ['glas', 'dwr'],
    high: ['ben', 'craig'],
    woods: ['coed'],
    portWord: '',
    link: 'a',
  },
]
