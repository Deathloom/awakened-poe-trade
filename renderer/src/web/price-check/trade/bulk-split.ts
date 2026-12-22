// Deathloom fork (22 Dec idea 6): bulk buy splitter. You need N of an item; the
// bulk sellers each sell it in lots (this many items for that much currency, up
// to their stock). Cheapest per item first, whole lots only, until N is reached:
// the total cost and one whisper per seller to copy. PoE1 and PoE2 bulk results
// (same shape). You send each whisper yourself; nothing is sent by the app.

export interface BulkOffer { id: string, ign: string, exchangeAmount: number, itemAmount: number, stock: number, isMine: boolean, accountStatus: 'offline' | 'online' | 'afk' }
export interface SplitLine { id: string, ign: string, lots: number, items: number, pay: number }
export interface SplitPlan { lines: SplitLine[], items: number, pay: number, short: number }

export function splitBuy (offers: readonly BulkOffer[], need: number): SplitPlan {
  const want = Math.max(0, Math.floor(need))
  const usable = offers
    .filter(o => !o.isMine && o.accountStatus !== 'offline' && o.itemAmount > 0 && o.exchangeAmount > 0 && o.stock >= o.itemAmount && o.ign)
    .sort((a, b) => a.exchangeAmount / a.itemAmount - b.exchangeAmount / b.itemAmount)
  const lines: SplitLine[] = []
  let got = 0
  let pay = 0
  for (const o of usable) {
    if (got >= want) break
    const maxLots = Math.floor(o.stock / o.itemAmount)
    const lots = Math.min(maxLots, Math.ceil((want - got) / o.itemAmount))
    if (lots <= 0) continue
    const items = lots * o.itemAmount
    const cost = lots * o.exchangeAmount
    lines.push({ id: o.id, ign: o.ign, lots, items, pay: cost })
    got += items
    pay += cost
  }
  return { lines, items: got, pay, short: Math.max(0, want - got) }
}

const CURRENCY_NAMES: Record<string, string> = { chaos: 'Chaos Orb', divine: 'Divine Orb', exalted: 'Exalted Orb' }

// The trade site's bulk whisper wording
export function bulkWhisper (l: SplitLine, item: string, currency: string, league: string): string {
  const cur = CURRENCY_NAMES[currency] ?? currency
  const amt = (n: number) => String(Math.round(n * 100) / 100)
  return `@${l.ign} Hi, I'd like to buy your ${amt(l.items)} ${item} for my ${amt(l.pay)} ${cur} in ${league}.`
}
