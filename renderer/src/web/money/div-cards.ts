// Deathloom fork (Codex tools 2/3, backlog N8 + W5): divination card facts and flips.
// Card stack sizes and rewards come from public/data/div-cards.json
// (tools/gen-div-cards.mjs); card and reward prices from the poe.ninja list the app
// already downloads. A full set costs stack × card price; the reward is priced when
// it names one thing poe.ninja lists (a unique, a currency stack…). Rewards with
// extra conditions (corrupted, item level, links…) get an "about" price, random
// rewards ("Weapon", "Six-Link Body Armour") none.
// Idea credit: the Codex "Cards" tab of Vlad-Linnik/awakened-poe-trade-loot-filter (MIT);
// our own rewrite with prices. Pure logic, tested in tests/div-cards.test.mjs.

export interface CardFile {
  league: string
  updated: string
  // [name, stack size, reward text]
  cards: Array<[string, number, string]>
}

export interface PricedItem {
  ns: string
  name: string
  variant?: string
  chaos: number
  url?: string
}

export interface Reward {
  count: number
  name: string
  // "Corrupted", "Item Level: 100", "Quality: +20%"…
  extras: string[]
}

export interface RewardPrice {
  chaos: number
  // false: the reward has conditions the poe.ninja price doesn't know about
  exact: boolean
  url?: string
}

export interface CardRow {
  name: string
  stack: number
  reward: string
  card: number | null
  set: number | null
  value: RewardPrice | null
  // reward value - full set cost
  profit: number | null
  url?: string
}

/** Validates the loaded file; bad rows are dropped. */
export function readCardFile (raw: unknown): CardFile {
  const out: CardFile = { league: '', updated: '', cards: [] }
  if (!raw || typeof raw !== 'object') return out
  const r = raw as Record<string, unknown>
  out.league = typeof r.league === 'string' ? r.league.slice(0, 60) : ''
  out.updated = typeof r.updated === 'string' ? r.updated.slice(0, 20) : ''
  if (Array.isArray(r.cards)) {
    for (const c of r.cards) {
      if (Array.isArray(c) && typeof c[0] === 'string' && Number.isInteger(c[1]) && c[1] > 0 && typeof c[2] === 'string') {
        out.cards.push([c[0], c[1], c[2]])
      }
    }
  }
  return out
}

/** "20x Orb of Chance · Corrupted" → 20, "Orb of Chance", ["Corrupted"] */
export function parseReward (text: string): Reward {
  const [first = '', ...extras] = text.split(' · ').map(s => s.trim()).filter(Boolean)
  const m = /^(\d+)x\s+(.+)$/.exec(first)
  return m
    ? { count: Number(m[1]), name: m[2], extras }
    : { count: 1, name: first, extras }
}

/** Price index by name: the plain entry (no variant) wins, else the cheapest variant. */
export function priceIndex (items: Iterable<PricedItem>): Map<string, PricedItem> {
  const out = new Map<string, PricedItem>()
  for (const it of items) {
    if (it.ns === 'DIVINATION_CARD' || !Number.isFinite(it.chaos)) continue
    const have = out.get(it.name)
    if (!have ||
      (have.variant && !it.variant) ||
      (!!have.variant === !!it.variant && it.chaos < have.chaos)) {
      out.set(it.name, it)
    }
  }
  return out
}

export function rewardPrice (reward: Reward, index: Map<string, PricedItem>): RewardPrice | null {
  if (reward.name === 'Chaos Orb') return { chaos: reward.count, exact: true }
  // gems ("Level 21 Vaal Cold Snap") need a level/quality variant: not priced
  if (/^Level \d+ /.test(reward.name)) return null
  const it = index.get(reward.name)
  if (!it) return null
  return { chaos: it.chaos * reward.count, exact: reward.extras.length === 0 && !it.variant, url: it.url }
}

export function cardRows (file: CardFile, items: PricedItem[]): CardRow[] {
  const cards = new Map<string, PricedItem>()
  for (const it of items) {
    if (it.ns === 'DIVINATION_CARD' && !it.variant) cards.set(it.name, it)
  }
  const index = priceIndex(items)
  return file.cards.map(([name, stack, reward]) => {
    const priced = cards.get(name)
    const card = priced ? priced.chaos : null
    const set = card != null ? card * stack : null
    const value = rewardPrice(parseReward(reward), index)
    return {
      name,
      stack,
      reward,
      card,
      set,
      value,
      profit: set != null && value ? value.chaos - set : null,
      url: priced?.url
    }
  })
}

export type CardSort = 'profit' | 'card' | 'set' | 'name'

export function sortRows (rows: CardRow[], by: CardSort): CardRow[] {
  const key = (r: CardRow): number => by === 'profit' ? (r.profit ?? -Infinity) : by === 'card' ? (r.card ?? -Infinity) : (r.set ?? -Infinity)
  return [...rows].sort((a, b) => by === 'name' ? a.name.localeCompare(b.name) : (key(b) - key(a)) || a.name.localeCompare(b.name))
}

/** Search by card name or reward text, case-insensitive; every word must match. */
export function filterRows (rows: CardRow[], query: string): CardRow[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return rows
  return rows.filter(r => {
    const hay = `${r.name} ${r.reward}`.toLowerCase()
    return words.every(w => hay.includes(w))
  })
}
