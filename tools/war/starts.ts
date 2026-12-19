/**
 * What each nation's start is worth, world by world, beside how its nation did in recorded games.
 * Use: node tools/war/starts.ts <recorded name> [worlds]
 */
import { readFileSync, readdirSync } from 'node:fs'
import { groundOf } from '../../src/engine/game/game.ts'
import { siteWorth, startSites } from '../../src/engine/game/start.ts'
import { emptyDevelopment } from '../../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../../src/engine/map/generator.ts'
import { forEachWithin } from '../../src/engine/hex/regions.ts'

declare const process: { readonly argv: readonly string[] }
const [name = 'land4'] = process.argv.slice(2)
interface Row { g: number; winner: number | null; gone: number[]; marks: Record<string, ({ cities: number } | null)[]> }
const rows: Row[] = []
for (const file of readdirSync('day-13')) if (file.startsWith(`${name}-`) && file.endsWith('.json')) rows.push(...(JSON.parse(readFileSync(`experiments/day-13/${file}`, 'utf8')) as Row[]))
const buckets = new Map<string, { n: number; cities: number; one: number; won: number; dead: number }>()
const better = new Map<string, number>()
for (const row of rows) {
  const world = row.g >> 1
  const map = generateMap(mapSettings(`duel-${world}`, 'small' as never))
  const ground = groundOf(map, emptyDevelopment(map))
  const sites = startSites(ground, 4)
  sites.forEach((hex, nation) => {
    const worth = siteWorth(ground, hex)
    let best = worth
    let bestAt = 0
    forEachWithin(ground.neighbors, hex, 3, (other, distance) => {
      const w = siteWorth(ground, other)
      if (w > best) { best = w; bestAt = distance }
    })
    const key = worth < 8 ? 'under 8' : worth < 11 ? '8-11' : worth < 14 ? '11-14' : worth < 17 ? '14-17' : '17+'
    const mark = row.marks['100']?.[nation]
    const b = buckets.get(key) ?? { n: 0, cities: 0, one: 0, won: 0, dead: 0 }
    b.n++
    b.cities += mark?.cities ?? 0
    if ((mark?.cities ?? 0) <= 1) b.one++
    if (row.winner === nation) b.won++
    if (row.gone[nation] >= 0 && row.gone[nation] < 200) b.dead++
    buckets.set(key, b)
    const gain = best - worth
    const k2 = gain <= 0 ? 'none better within 3' : gain < 3 ? 'better by under 3' : gain < 6 ? 'better by 3-6' : 'better by 6+'
    better.set(k2, (better.get(k2) ?? 0) + 1)
    void bestAt
  })
}
for (const key of ['under 8', '8-11', '11-14', '14-17', '17+']) {
  const b = buckets.get(key)
  if (b) console.log(`start worth ${key}: ${b.n} nations | cities at turn 100: ${(b.cities / b.n).toFixed(1)} | one city or none at 100: ${Math.round((100 * b.one) / b.n)}% | dead by 200: ${Math.round((100 * b.dead) / b.n)}% | won ${Math.round((100 * b.won) / b.n)}%`)
}
console.log([...better.entries()].map(([k, v]) => `${k}: ${v}`).join(' | '))
