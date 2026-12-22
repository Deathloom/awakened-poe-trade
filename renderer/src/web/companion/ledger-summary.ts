// Deathloom fork (100 ideas #5, #12): the ledger summed up two ways, both in the game's
// base currency (chaos in PoE1, exalted in PoE2) at today's poe.ninja rates:
// - by week (Monday to Sunday, your PC's time) and league, newest first;
// - by kind of item (currency, uniques, gems, divination cards, maps, other), the kind
//   taken from which poe.ninja list knows the item's name.
// Pure (tested in tests/ledger-summary.test.mjs); the panel passes the lookups in.
import type { TradeEntry } from './ledger'

export interface LedgerSum { sold: number, bought: number, net: number, trades: number, unpriced: number }
export interface LedgerWeek extends LedgerSum { week: string, start: number, league: string }
export type LedgerKind = 'currency' | 'unique' | 'gem' | 'card' | 'map' | 'other'
export interface LedgerKindRow extends LedgerSum { kind: LedgerKind, label: string }

export const KIND_LABELS: Record<LedgerKind, string> = {
  currency: 'Currency and fragments',
  unique: 'Uniques',
  gem: 'Gems',
  card: 'Divination cards',
  map: 'Maps',
  other: 'Other items'
}

const empty = (): LedgerSum => ({ sold: 0, bought: 0, net: 0, trades: 0, unpriced: 0 })
function add (s: LedgerSum, e: TradeEntry, value: number | undefined) {
  s.trades++
  if (value == null || !Number.isFinite(value)) { s.unpriced++; return }
  if (e.direction === 'from') s.sold += value
  else s.bought += value
  s.net = s.sold - s.bought
}

// Monday 00:00 (local time) of the week `at` falls in
export function weekStart (at: number): number {
  const d = new Date(at)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d.getTime()
}

export function weekLabel (start: number): string {
  const d = new Date(start)
  return `Week of ${d.getDate()} ${d.toLocaleString('en-GB', { month: 'short' })}`
}

export function ledgerByWeek (list: readonly TradeEntry[], valueOf: (e: TradeEntry) => number | undefined): LedgerWeek[] {
  const by = new Map<string, LedgerWeek>()
  for (const e of list) {
    if (!(e.at > 0)) continue
    const start = weekStart(e.at)
    const key = `${start}|${e.league}`
    const row = by.get(key) ?? { ...empty(), week: weekLabel(start), start, league: e.league }
    add(row, e, valueOf(e))
    by.set(key, row)
  }
  return [...by.values()].sort((a, b) => b.start - a.start || a.league.localeCompare(b.league))
}

// poe.ninja overview type ("Currency", "UniqueWeapon", "SkillGem", …) -> kind
export function kindOfType (type: string | undefined): LedgerKind {
  if (!type) return 'other'
  if (type.startsWith('Unique')) return 'unique'
  if (type.endsWith('Gem')) return 'gem'
  if (type === 'DivinationCard') return 'card'
  if (/Map$/.test(type)) return 'map'
  if (['Currency', 'Fragment', 'Scarab', 'Essence', 'Fossil', 'Oil', 'Resonator', 'DeliriumOrb', 'Catalyst', 'Omen', 'Tattoo', 'Incubator', 'Vial', 'Artifact', 'Invitation', 'Rune', 'SoulCore', 'Breach', 'Ritual', 'Expedition', 'Delirium', 'Abyss', 'Idol', 'UncutGem', 'LineageSupportGem'].includes(type)) return 'currency'
  return 'other'
}

export function ledgerByKind (list: readonly TradeEntry[], kindOf: (e: TradeEntry) => LedgerKind, valueOf: (e: TradeEntry) => number | undefined): LedgerKindRow[] {
  const by = new Map<LedgerKind, LedgerKindRow>()
  for (const e of list) {
    const kind = kindOf(e)
    const row = by.get(kind) ?? { ...empty(), kind, label: KIND_LABELS[kind] }
    add(row, e, valueOf(e))
    by.set(kind, row)
  }
  return [...by.values()].sort((a, b) => b.net - a.net || b.trades - a.trades)
}
