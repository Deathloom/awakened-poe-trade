// Deathloom fork: essence scan. Turns the text read off the screen (main/src/vision/
// TextReader.ts) into essences and prices them with the poe.ninja prices Orbhoarder
// already downloads. Pure logic, no Vue (tests/essence-scan.test.mjs).

export type Game = 'poe1' | 'poe2'

export interface EssenceRow {
  name: string
  count: number
  price?: number
  // one tier up (what a Remnant of Corruption upgrade could make it, PoE1)
  next?: { name: string, price?: number }
}

export interface EssenceScan {
  rows: EssenceRow[]
  // sum of the priced rows
  total: number
  // PoE1: the same essences one tier up (Deafening and specials stay)
  upgradedTotal?: number
  // PoE1: essences only a corruption makes, dearest first
  corruptOnly: Array<{ name: string, price: number }>
}

// lowest tier first
const POE1_TIERS = ['Whispering', 'Muttering', 'Weeping', 'Wailing', 'Screaming', 'Shrieking', 'Deafening']
const POE2_TIERS = ['Lesser', '', 'Greater', 'Perfect']
const POE1_CORRUPT_ONLY = /^(Essence of (Hysteria|Insanity|Horror|Delirium)|\w+ Essence of (Misery|Envy|Dread|Scorn))$/

const MIN_SCORE = 0.8

export function normText (s: string): string {
  return s.toLowerCase().replace(/[^a-z]+/g, ' ').trim()
}

export function levenshtein (a: string, b: string): number {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    prev = cur
  }
  return prev[b.length]
}

function similarity (a: string, b: string): number {
  const len = Math.max(a.length, b.length)
  return len ? 1 - levenshtein(a, b) / len : 0
}

// best essence name in one line of read text (the line may hold extra words around it)
export function matchLine (line: string, names: string[]): string | undefined {
  const text = normText(line)
  if (!text.includes('ess') && !text.includes('enc')) return undefined
  const words = text.split(' ')
  let best: string | undefined
  let bestScore = MIN_SCORE
  for (const name of names) {
    const target = normText(name)
    const n = target.split(' ').length
    for (let len = Math.max(1, n - 1); len <= n + 1; len++) {
      for (let start = 0; start + len <= words.length; start++) {
        const score = similarity(words.slice(start, start + len).join(' '), target)
        if (score > bestScore || (score === bestScore && best && name.length > best.length)) {
          best = name
          bestScore = score
        }
      }
      if (words.length < len) break
    }
  }
  return best
}

// regions: the lines read in each part of the screen. The same monster can show in
// more than one part, so a name counts as often as it shows in the best part.
export function matchEssences (regions: string[][], names: string[]): Array<{ name: string, count: number }> {
  const counts = new Map<string, number>()
  for (const lines of regions) {
    const here = new Map<string, number>()
    for (const line of lines) {
      const name = matchLine(line, names)
      if (name) here.set(name, (here.get(name) ?? 0) + 1)
    }
    for (const [name, n] of here) counts.set(name, Math.max(counts.get(name) ?? 0, n))
  }
  return [...counts].map(([name, count]) => ({ name, count }))
}

export function nextTier (name: string, game: Game): string | undefined {
  if (game === 'poe1') {
    const m = /^(\w+) (Essence of \w+)$/.exec(name)
    if (!m) return undefined
    const i = POE1_TIERS.indexOf(m[1])
    if (i < 0 || i >= POE1_TIERS.length - 1) return undefined
    return `${POE1_TIERS[i + 1]} ${m[2]}`
  }
  const m = /^(?:(Lesser|Greater|Perfect) )?(Essence of .+)$/.exec(name)
  if (!m) return undefined
  const i = POE2_TIERS.indexOf(m[1] ?? '')
  if (i < 0 || i >= POE2_TIERS.length - 1) return undefined
  const up = POE2_TIERS[i + 1]
  return up ? `${up} ${m[2]}` : m[2]
}

export function essenceScan (
  found: Array<{ name: string, count: number }>,
  priceOf: (name: string) => number | undefined,
  allNames: string[],
  game: Game
): EssenceScan {
  const rows: EssenceRow[] = found.map(({ name, count }) => {
    const up = nextTier(name, game)
    return {
      name,
      count,
      price: priceOf(name),
      next: up && allNames.includes(up) ? { name: up, price: priceOf(up) } : undefined
    }
  }).sort((a, b) => (b.price ?? 0) * b.count - (a.price ?? 0) * a.count)

  const total = rows.reduce((s, r) => s + (r.price ?? 0) * r.count, 0)
  const out: EssenceScan = { rows, total, corruptOnly: [] }
  if (game === 'poe1' && rows.length) {
    out.upgradedTotal = rows.reduce((s, r) => s + ((r.next ? r.next.price : r.price) ?? 0) * r.count, 0)
    out.corruptOnly = allNames
      .filter(n => POE1_CORRUPT_ONLY.test(n) && !/^(Whispering|Muttering|Weeping|Wailing|Screaming) /.test(n))
      .map(n => ({ name: n, price: priceOf(n) ?? 0 }))
      .filter(r => r.price > 0)
      .sort((a, b) => b.price - a.price)
  }
  return out
}
