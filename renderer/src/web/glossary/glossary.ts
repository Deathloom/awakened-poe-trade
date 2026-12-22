// Deathloom fork (idea 28): league terms explained on hover. A term in a guide line
// gets a dotted underline and a one-line meaning, in our own words from the
// Conquerors guides' sources. Pure (unit-tested in tests/glossary.test.mjs).

export interface GlossaryEntry {
  term: string
  // other spellings that mean the same (plurals are matched on their own)
  also?: string[]
  meaning: string
}

export const GLOSSARY: GlossaryEntry[] = [
  { term: 'Supplies', meaning: 'What castle buildings cost. You get them from war caches and overrun camps.' },
  { term: 'Forgemark', also: ['Greater Forgemark', 'Perfect Forgemark', 'Upgrading Forgemark'], meaning: 'Adds a modifier to an item. Greater ones give level 35 or higher, Perfect ones level 50 or higher.' },
  { term: 'Bloodmark', meaning: 'Adds one exclusive Bloodforged modifier to an item (one per item).' },
  { term: 'Bloodvial', meaning: 'Dropped by Sanguar bosses. Puts a Bloodforged modifier in place of a suffix you choose.' },
  { term: 'Jade', meaning: 'Karui building upgrades need it, and it comes in slowly at the start.' },
  { term: 'Commander', meaning: 'Takes your troops on Atlas runs and brings the loot back, without the gold.' },
  { term: 'Trading Post', meaning: 'Maraketh building. Five of them add 70% troop production between them.' },
  { term: 'Treasury', meaning: 'Use the commander\'s key on the enemy treasury before you leave a battle.' },
  { term: 'Waystone', meaning: 'The PoE2 map item. It opens a map on the Atlas.' },
  { term: 'Tablet', meaning: 'Atlas item that adds effects to maps. In a commander\'s loadout it steers the loot.' }
]

export type GlossaryPart = { text: string, meaning?: string, term?: string }

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// a word list for one regex, longest first so "Greater Forgemark" wins over "Forgemark"
function names (list: GlossaryEntry[]) {
  const out: Array<{ name: string, entry: GlossaryEntry }> = []
  for (const e of list) for (const n of [e.term, ...(e.also ?? [])]) out.push({ name: n, entry: e })
  return out.sort((a, b) => b.name.length - a.name.length)
}

// one regex per word list (a list is reused for every line, so build it once);
// ignoreCase (100 ideas #53): mod lines write "Energy Shield" where the Learn glossary has "Energy shield"
const compiled = new WeakMap<readonly GlossaryEntry[], { all: ReturnType<typeof names>, re: RegExp | null, ri: RegExp | null }>()
function compile (list: readonly GlossaryEntry[]) {
  let c = compiled.get(list)
  if (!c) {
    const all = names(list as GlossaryEntry[])
    const src = `\\b(${all.map(n => escape(n.name)).join('|')})(e?s)?\\b`
    c = { all, re: all.length ? new RegExp(src, 'g') : null, ri: all.length ? new RegExp(src, 'gi') : null }
    compiled.set(list, c)
  }
  return c
}

// splits a line into plain text and terms; each term is marked once per line
export function glossaryParts (text: string, list: readonly GlossaryEntry[] = GLOSSARY, opts: { ignoreCase?: boolean } = {}): GlossaryPart[] {
  const c = compile(list)
  const all = c.all
  const re = opts.ignoreCase ? c.ri : c.re
  if (!text || !re) return [{ text }]
  const parts: GlossaryPart[] = []
  const seen = new Set<string>()
  let last = 0
  for (const m of text.matchAll(re)) {
    const hit = opts.ignoreCase ? all.find(n => n.name.toLowerCase() === m[1].toLowerCase())! : all.find(n => n.name === m[1])!
    if (seen.has(hit.entry.term)) continue
    seen.add(hit.entry.term)
    if (m.index > last) parts.push({ text: text.slice(last, m.index) })
    parts.push({ text: m[0], meaning: hit.entry.meaning, term: hit.entry.term })
    last = m.index + m[0].length
  }
  if (last < text.length) parts.push({ text: text.slice(last) })
  return parts
}
