// Deathloom fork (B4, 3 Dec 2026): poe.ninja unique prices for Path of Building's
// unique list. Each time Orbhoarder has fresh poe.ninja prices it hands main a small
// text file, which main writes next to the PoB window (runtime\orbhoarder-unique-prices.txt,
// PoE1 PoB and PoB-PoE2 each get their own game's). The PoB forks read it in the
// Items tab unique list: price after the name, "Sort by poe.ninja price", a tooltip line.
// Only poe.ninja prices; PoB itself never goes online for this. Pure: unit-tested.

export interface UniqueListing {
  ns: string
  name: string
  variant?: string
  chaos: number
}

export interface UniquePriceFileInfo {
  game: 'poe1' | 'poe2'
  league: string
  // divine price in the file's unit (chaos for PoE1, exalted for PoE2)
  divRate: number | undefined
  now: number
}

export const POB_PRICE_FILE_HEADER = '#orbhoarder-unique-prices v1'
const MAX_LINES = 5000

function clean (s: string): string {
  return s.replace(/[\t\r\n]+/g, ' ').trim()
}

function round (n: number): number {
  return n >= 100 ? Math.round(n) : Math.round(n * 10) / 10
}

// one line per unique: cheapest and dearest version (linked 5L/6L versions left
// out: PoB's list shows the item, not its sockets)
export function uniquePriceFile (items: UniqueListing[], info: UniquePriceFileInfo): string {
  const byName = new Map<string, { min: number, max: number }>()
  for (const it of items) {
    if (it.ns !== 'UNIQUE' || !it.name || !(it.chaos > 0) || !Number.isFinite(it.chaos)) continue
    if (it.variant && /\b[56]L\b/.test(it.variant)) continue
    const name = clean(it.name)
    const cur = byName.get(name)
    if (!cur) byName.set(name, { min: it.chaos, max: it.chaos })
    else {
      cur.min = Math.min(cur.min, it.chaos)
      cur.max = Math.max(cur.max, it.chaos)
    }
  }
  const unit = info.game === 'poe2' ? 'ex' : 'c'
  const lines = [[
    POB_PRICE_FILE_HEADER,
    info.game,
    clean(info.league),
    unit,
    String(info.divRate && info.divRate > 0 ? round(info.divRate) : 0),
    String(Math.floor(info.now / 1000))
  ].join('\t')]
  const names = [...byName.keys()].sort()
  for (const name of names.slice(0, MAX_LINES)) {
    const p = byName.get(name)!
    lines.push(`${name}\t${round(p.min)}\t${round(p.max)}`)
  }
  return lines.join('\n') + '\n'
}
