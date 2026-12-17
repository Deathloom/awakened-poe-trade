// Deathloom fork (B2): PoE2 quick prices from poe.ninja.
//
// poe.ninja has no single "dense" list for PoE2 like it has for PoE1. Its own site
// loads one list per category from two public endpoints:
//   /poe2/api/economy/exchange/current/overview?league=…&type=Currency   (currency exchange)
//   /poe2/api/economy/stash/current/item/overview?league=…&type=UniqueWeapons (stash listings)
// Values are in Divine Orbs (`primaryValue`); `core.rates` gives exalted/chaos per divine.
//
// This file turns those lists into the line format the Exiled Exchange 2 price code
// searches (`{"name":…,"variant":…,"primaryValue":…, … ,"sparkline":{…}}`), so the
// ported price-check panels work unchanged. Pure logic, tested in tests/poe2-prices.test.mjs.

export interface NinjaCategory {
  // poe.ninja API type
  type: string
  // currency exchange list or stash listings list
  cx: boolean
  // namespace in the PoE2 item data (ITEM / GEM / UNIQUE)
  ns: 'ITEM' | 'GEM' | 'UNIQUE'
  // poe.ninja page slug, for "open on poe.ninja" links
  url: string
  // how the unique's base is matched (see getDetailsId.ts forUniqueItem)
  variant?: 'base' | 'none' | 'Relic'
}

// checked against poe.ninja's PoE2 economy pages, 28 Nov 2026 (0.5.5)
export const NINJA_CATEGORIES: NinjaCategory[] = [
  { type: 'Currency', cx: true, ns: 'ITEM', url: 'currency' },
  { type: 'Fragments', cx: true, ns: 'ITEM', url: 'fragments' },
  { type: 'Abyss', cx: true, ns: 'ITEM', url: 'abyssal-bones' },
  { type: 'UncutGems', cx: true, ns: 'ITEM', url: 'uncut-gems' },
  { type: 'LineageSupportGems', cx: true, ns: 'GEM', url: 'lineage-support-gems' },
  { type: 'Essences', cx: true, ns: 'ITEM', url: 'essences' },
  { type: 'SoulCores', cx: true, ns: 'ITEM', url: 'soul-cores' },
  { type: 'Idols', cx: true, ns: 'ITEM', url: 'idols' },
  { type: 'Runes', cx: true, ns: 'ITEM', url: 'runes' },
  { type: 'Ritual', cx: true, ns: 'ITEM', url: 'omens' },
  { type: 'Expedition', cx: true, ns: 'ITEM', url: 'expedition' },
  { type: 'Delirium', cx: true, ns: 'ITEM', url: 'liquid-emotions' },
  { type: 'Breach', cx: true, ns: 'ITEM', url: 'breach-catalyst' },
  { type: 'Verisium', cx: true, ns: 'ITEM', url: 'verisium' },
  // Conquerors of Wraeclast (1.0): Forgemarks and Bloodmarks, per poe.ninja's API docs (17 Dec 2026); page slug unchecked
  { type: 'Forgemarks', cx: true, ns: 'ITEM', url: 'forgemarks' },
  { type: 'UniqueWeapons', cx: false, ns: 'UNIQUE', url: 'unique-weapons', variant: 'base' },
  { type: 'UniqueArmours', cx: false, ns: 'UNIQUE', url: 'unique-armours', variant: 'base' },
  { type: 'UniqueAccessories', cx: false, ns: 'UNIQUE', url: 'unique-accessories', variant: 'base' },
  { type: 'UniqueFlasks', cx: false, ns: 'UNIQUE', url: 'unique-flasks', variant: 'none' },
  { type: 'UniqueCharms', cx: false, ns: 'UNIQUE', url: 'unique-charms', variant: 'base' },
  { type: 'UniqueJewels', cx: false, ns: 'UNIQUE', url: 'unique-jewels', variant: 'base' },
  { type: 'UniqueSanctumRelics', cx: false, ns: 'UNIQUE', url: 'unique-relics', variant: 'Relic' },
  { type: 'UniqueTablets', cx: false, ns: 'UNIQUE', url: 'unique-tablets', variant: 'base' }
]

export function ninjaListPath (category: NinjaCategory, league: string): string {
  const endpoint = category.cx ? 'exchange/current/overview' : 'stash/current/item/overview'
  return `poe.ninja/poe2/api/economy/${endpoint}?league=${encodeURIComponent(league)}&type=${category.type}`
}

export interface PriceDbEntry {
  ns: string
  cx: boolean
  url: string
  lines: string
}

interface Sparkline { totalChange?: number, data?: Array<number | null> }

interface ExchangeList {
  core?: { rates?: Record<string, number>, primary?: string }
  items?: Array<{ id: string, name: string, detailsId?: string }>
  lines?: Array<{
    id: string
    primaryValue: number
    volumePrimaryValue?: number
    maxVolumeCurrency?: string
    maxVolumeRate?: number
    sparkline?: Sparkline
  }>
}

interface StashList {
  core?: { rates?: Record<string, number>, primary?: string }
  lines?: Array<{
    name: string
    baseType?: string
    detailsId: string
    primaryValue: number
    listingCount?: number
    corrupted?: boolean
    sparkLine?: Sparkline
  }>
}

function sparkline (s: Sparkline | undefined) {
  return {
    totalChange: typeof s?.totalChange === 'number' ? s.totalChange : 0,
    data: Array.isArray(s?.data) ? s!.data.map(v => typeof v === 'number' ? v : null) : []
  }
}

const isPrice = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0

// Key order matters: the price code finds an item by the text
// `{"name":"…","variant":"…","primaryValue":` and reads up to the closing `}}`
// of `sparkline`, which therefore has to come last.
export function toDbEntry (category: NinjaCategory, json: unknown): PriceDbEntry | null {
  if (!json || typeof json !== 'object') return null
  const out: string[] = []

  if (category.cx) {
    const list = json as ExchangeList
    const names = new Map((list.items ?? []).map(i => [i.id, i]))
    for (const line of list.lines ?? []) {
      const item = names.get(line.id)
      if (!item?.name || !isPrice(line.primaryValue)) continue
      out.push(JSON.stringify({
        name: item.name,
        variant: undefined,
        primaryValue: line.primaryValue,
        detailsId: item.detailsId ?? line.id,
        id: line.id,
        volumePrimaryValue: isPrice(line.volumePrimaryValue) ? line.volumePrimaryValue : 0,
        maxVolumeCurrency: line.maxVolumeCurrency ?? '',
        maxVolumeRate: isPrice(line.maxVolumeRate) ? line.maxVolumeRate : 0,
        sparkline: sparkline(line.sparkline)
      }))
    }
  } else {
    const list = json as StashList
    // several lines can share name + base (corrupted, low-listing outliers):
    // the most-listed uncorrupted one comes first, so it is the one found
    const lines = (list.lines ?? [])
      .filter(l => l.name && isPrice(l.primaryValue))
      .sort((a, b) => (Number(a.corrupted ?? false) - Number(b.corrupted ?? false)) ||
        ((b.listingCount ?? 0) - (a.listingCount ?? 0)))
    for (const line of lines) {
      const variant = category.variant === 'base'
        ? line.baseType
        : category.variant === 'Relic' ? 'Relic' : undefined
      out.push(JSON.stringify({
        name: line.name,
        variant,
        primaryValue: line.primaryValue,
        detailsId: line.detailsId,
        listingCount: line.listingCount ?? 0,
        sparkline: sparkline(line.sparkLine)
      }))
    }
  }
  if (!out.length) return null
  return { ns: category.ns, cx: category.cx, url: category.url, lines: out.join(',') }
}

// exalted or chaos per divine, from any list's `core` block
export function coreRate (json: unknown, core: 'exalted' | 'chaos'): number | undefined {
  const c = (json as ExchangeList | null)?.core
  if (!c || c.primary !== 'divine') return undefined
  const rate = c.rates?.[core]
  return isPrice(rate) && rate > 0 ? rate : undefined
}

// Deathloom fork (PoE2 parity P2): the Market tools (overview, watchlist, sell /
// buy / bulk lists, farming) work on one flat list priced in the "core" currency.
// For PoE2 that is the Exalted Orb (the chaos-like small unit there). poe.ninja's
// PoE2 values are in divines, so each price is divines × exalted-per-divine and the
// 7-day line is moved into exalted terms with the Exalted Orb's own line.
export interface Poe2Listing {
  name: string
  variant?: string
  // price in exalted orbs (the field is called chaos so the PoE1 tools take it as is)
  chaos: number
  // % change against 7 days ago, per day (last = 7-day change), in exalted terms
  graph: Array<number | null>
  ns: string
  // poe.ninja page slug
  category: string
  // poe.ninja API type (price alerts)
  type: string
  detailsId: string
}

interface DbLine { name: string, variant?: string, primaryValue: number, detailsId: string, sparkline: { data: Array<number | null> } }

export function dbLines (entry: PriceDbEntry): DbLine[] {
  try {
    const v = JSON.parse(`[${entry.lines}]`)
    return Array.isArray(v) ? v : []
  } catch { return [] }
}

// Exalted Orb's line in a currency list (divine terms), for exaltedGraph
export function exaltedLine (entry: PriceDbEntry | null): Array<number | null> {
  if (!entry) return []
  return dbLines(entry).find(l => l.name === 'Exalted Orb')?.sparkline.data ?? []
}

// An item's % line in divines → in exalted: (1 + g) / (1 + e) − 1 per day, lined up at
// the end (both lines end today). Days the exalted line lacks keep the divine value.
export function exaltedGraph (g: Array<number | null>, ex: Array<number | null>): Array<number | null> {
  const off = ex.length - g.length
  return g.map((v, i) => {
    const e = ex[i + off]
    if (v == null || typeof e !== 'number' || e <= -100) return v
    return Math.round(((1 + v / 100) / (1 + e / 100) - 1) * 100 * 100) / 100
  })
}

export function toListings (category: NinjaCategory, entry: PriceDbEntry | null, exPerDiv: number, exLine: Array<number | null>): Poe2Listing[] {
  if (!entry || !(exPerDiv > 0)) return []
  const seen = new Set<string>()
  const out: Poe2Listing[] = []
  for (const l of dbLines(entry)) {
    // first line per name + variant wins (toDbEntry sorts the best one first)
    const key = `${l.name}|${l.variant ?? ''}`
    if (seen.has(key) || !isPrice(l.primaryValue)) continue
    seen.add(key)
    out.push({
      name: l.name,
      variant: l.variant,
      chaos: l.primaryValue * exPerDiv,
      graph: exaltedGraph(l.sparkline?.data ?? [], exLine),
      ns: category.ns,
      category: category.url,
      type: category.type,
      detailsId: l.detailsId
    })
  }
  return out
}

// poe.ninja PoE2 league slug: "Forbidden Rites" → "forbiddenrites", "HC Forbidden Rites" → "forbiddenriteshc"
export function ninjaLeagueSlug (league: string): string {
  if (league === 'Standard') return 'standard'
  if (league === 'Hardcore') return 'hardcore'
  const s = league.toLowerCase().replaceAll(' ', '')
  return s.startsWith('hc') ? s.slice(2) + 'hc' : s
}
