// Deathloom fork (NeverSink tiers): how valuable NeverSink's loot filter thinks an item
// is, so the price check can say "worth picking up" even without a poe.ninja price.
// NeverSink's filters (https://github.com/NeverSinkDev/NeverSink-Filter and
// https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2) are MIT, (c) NeverSink:
// the notice ships in renderer/public/data/NEVERSINK-LICENSE.txt and is credited in the
// app. Only the tier lists are read (which base / card / currency is in which tier);
// nothing of the filter's styles is kept.
//
// Pure (no Electron, no fetch): used by main (daily refresh), by
// tools/gen-neversink-tiers.mjs (the bundled copy) and by the price check (lookup).
// Tested in tests/neversink-tiers.test.mjs.

export type NsGame = 'poe1' | 'poe2'
export type NsCategory = 'unique' | 'base' | 'currency' | 'divination' | 'fragment'
// 1 top … 5 lowest
export type NsGrade = 1 | 2 | 3 | 4 | 5

// [grade, NeverSink's tier name, lowest item level (bases only), 1 = "some uniques on
// this base are valuable" (NeverSink's multi tiers)]
export type NsEntry = [NsGrade, string, number?, 1?]

export interface NsTable {
  v: 1
  game: NsGame
  // the filter's VERSION line, e.g. "8.21.2"
  version: string
  source: string
  cats: Record<NsCategory, Record<string, NsEntry[]>>
}

export const NS_FILTER_URL: Record<NsGame, string> = {
  poe1: 'https://raw.githubusercontent.com/NeverSinkDev/NeverSink-Filter/master/NeverSink%27s%20filter%20-%200-SOFT.filter',
  poe2: 'https://raw.githubusercontent.com/NeverSinkDev/NeverSink-Filter-for-PoE2/main/NeverSink%27s%20filter%202%20-%200-SOFT.filter'
}

// Which of NeverSink's "$type->… $tier->…" blocks count, and their grade. Tiers not
// listed (special cases such as 6-links, synthesised or fractured items, stacks) are
// left out: the price check can't always tell those apart.
const GRADES: Record<string, { cat: NsCategory, tiers: Record<string, NsGrade>, multi?: string[] }> = {
  uniques: {
    cat: 'unique',
    tiers: { t1: 1, t2: 2, multispecialhigh: 2, multispecial: 3, t3: 4, t3boss: 4, hideable: 5, hideable2: 5 },
    multi: ['multispecialhigh', 'multispecial']
  },
  divination: { cat: 'divination', tiers: { t1: 1, t2: 2, t3: 3, t4c: 4, t4: 4, t5c: 5, t5: 5 } },
  fragments: { cat: 'fragment', tiers: { t1: 1, t2: 2, t3: 3, t4: 4, t5: 5 } },
  currency: {
    cat: 'currency',
    tiers: {
      // PoE1
      t1exalted: 1, t2divine: 2, t3annul: 3, t4chaos: 3, t5alchemy: 4, t6chrom: 4,
      t7chance: 5, t8trans: 5, t9armour: 5, tportal: 5, twisdom: 5, scrollfragments: 5,
      // PoE2
      s: 1, a: 2, b: 3, c: 3, d: 4, e: 4, supplymagic: 5, supplieslow: 5, exhide: 5
    }
  },
  exoticbases: {
    cat: 'base',
    tiers: {
      // PoE1
      t1: 1, t2: 2, t3: 3, t4: 3, t5: 4, v86: 2, v85: 2, v84: 2, v83: 2,
      // PoE2
      superexoticbases: 1, kalandrabases: 2, pseudocrafts1: 2, pseudocrafts2: 3, commonexoticbaseshigh: 3, commonexoticbases: 4
    }
  },
  'crafting->generalgear': {
    cat: 'base',
    tiers: {}
  }
}
// PoE1 crafting bases: t1_86 … t3_83 (best base at item level 86+ …)
function craftingGrade (tier: string): NsGrade | undefined {
  const m = /^t([123])_\d\d$/.exec(tier)
  return m ? (Number(m[1]) + 1) as NsGrade : undefined
}

// conditions a block may have and still count (the rest make it a special case)
const PLAIN = /^(Rarity|Class|BaseType|ItemLevel >=|Mirrored False|Corrupted False)(\s|$)/

export function emptyTable (game: NsGame, version = '', source = NS_FILTER_URL[game]): NsTable {
  return { v: 1, game, version, source, cats: { unique: {}, base: {}, currency: {}, divination: {}, fragment: {} } }
}

export function filterVersion (text: string): string {
  return /^#\s*VERSION:\s*(\S+)/m.exec(text.slice(0, 4000))?.[1] ?? ''
}

export function parseNeverSink (text: string, game: NsGame): NsTable {
  const table = emptyTable(game, filterVersion(text))
  // a block: "Show # … $type->uniques $tier->t1 …" and its indented lines
  for (const block of text.split(/\r?\n(?=\S)/)) {
    const head = /^(Show|Hide) #[^\n]*?\$type->(\S+) \$tier->(\S+)/.exec(block)
    if (!head) continue
    const kind = GRADES[head[2]]
    if (!kind) continue
    const tier = head[3]
    const grade = kind.tiers[tier] ?? (head[2] === 'crafting->generalgear' ? craftingGrade(tier) : undefined)
    if (!grade) continue
    const lines = block.split(/\r?\n/).slice(1).map(l => l.trim()).filter(l => l && !l.startsWith('#') && /^[A-Z]/.test(l))
    const conds = lines.filter(l => !/^(Set|Play|MinimapIcon|CustomAlertSound|DisableDropSound|EnableDropSound|Continue)/.test(l))
    if (conds.some(l => !PLAIN.test(l))) continue
    const bt = conds.find(l => l.startsWith('BaseType'))
    if (!bt) continue
    const names = [...bt.matchAll(/"([^"]+)"/g)].map(m => m[1])
    const ilvl = Number(/^ItemLevel >= (\d+)/m.exec(conds.join('\n'))?.[1]) || undefined
    const entry: NsEntry = [grade, tier]
    if (ilvl) entry[2] = ilvl
    if (kind.multi?.includes(tier)) entry[3] = 1
    const cat = table.cats[kind.cat]
    for (const name of names) {
      // first block wins in the game, so keep the filter's order
      const list = cat[name] ?? (cat[name] = [])
      if (list.length < 4) list.push([...entry] as NsEntry)
    }
  }
  return table
}

// a table read back from disk or the network: the shape we wrote
export function isNsTable (x: unknown, game?: NsGame): x is NsTable {
  const t = x as NsTable
  return !!t && typeof t === 'object' && t.v === 1 &&
    (t.game === 'poe1' || t.game === 'poe2') && (!game || t.game === game) &&
    typeof t.version === 'string' && !!t.cats && typeof t.cats === 'object' &&
    ['unique', 'base', 'currency', 'divination', 'fragment'].every(c => t.cats[c as NsCategory] && typeof t.cats[c as NsCategory] === 'object')
}

// enough tiers that the filter wasn't cut off or reshaped
export function looksComplete (t: NsTable): boolean {
  return Object.keys(t.cats.unique).length >= 50 && Object.keys(t.cats.currency).length >= 10
}

export interface NsItem {
  unique: boolean
  // base type (uniques: their base); cards / currency: their name
  base?: string
  category: 'gear' | 'currency' | 'divination' | 'fragment' | 'other'
  ilvl?: number
  rarity?: string
}

export interface NsHint {
  grade: NsGrade
  tier: string
  text: string
  worth: 'yes' | 'maybe' | 'no'
  multi: boolean
}

const GRADE_TEXT: Record<NsGrade, string> = { 1: 'top tier', 2: 'high tier', 3: 'mid tier', 4: 'low tier', 5: 'lowest tier' }

export function lookupNs (t: NsTable | null, item: NsItem): NsHint | null {
  if (!t || !item.base) return null
  let cat: NsCategory | undefined
  if (item.unique) cat = 'unique'
  else if (item.category === 'gear') cat = 'base'
  else if (item.category === 'currency') cat = 'currency'
  else if (item.category === 'divination') cat = 'divination'
  else if (item.category === 'fragment') cat = 'fragment'
  if (!cat) return null
  let list = t.cats[cat][item.base] ??
    // PoE2 "Runemastered X" / "Runeforged X" bases are X for the filter
    (cat === 'base' || cat === 'unique' ? t.cats[cat][item.base.replace(/^(?:Runemastered|Runeforged) /, '')] : undefined)
  // fragments, splinters, scarabs … look like currency to the price check
  if (!list && cat === 'currency') list = t.cats.fragment[item.base]
  if (!list?.length) return null
  // bases: the first block whose item level the item reaches (unknown level: the
  // blocks that need none)
  const e = list.find(e => e[2] === undefined || (item.ilvl !== undefined && item.ilvl >= e[2]))
  if (!e) return null
  const [grade, tier, ilvl, multi] = e
  const worth = grade <= 2 ? 'yes' : grade === 3 ? 'maybe' : 'no'
  const advice = worth === 'yes' ? 'worth picking up' : worth === 'maybe' ? 'maybe worth picking up' : 'usually not worth picking up'
  let what: string
  if (cat === 'unique') {
    what = multi
      ? `unique base: ${GRADE_TEXT[grade]}, some uniques on this base are valuable`
      : `unique base: ${GRADE_TEXT[grade]}`
  } else if (cat === 'base') {
    what = ilvl ? `crafting base: ${GRADE_TEXT[grade]} at item level ${ilvl}+` : `base: ${GRADE_TEXT[grade]}`
  } else {
    what = GRADE_TEXT[grade]
  }
  return { grade, tier, text: `${what[0].toUpperCase()}${what.slice(1)}, ${advice}`, worth, multi: multi === 1 }
}
