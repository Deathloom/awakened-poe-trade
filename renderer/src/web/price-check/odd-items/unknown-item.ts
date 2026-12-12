// Deathloom fork (W6 rest, 3 Dec; idea from guybnd/woke-poe-trade, MIT; own rewrite):
// an item Orbhoarder's data doesn't know yet (new league uniques, new bases before
// a data refresh) can still be searched on the trade site by its name and base, as
// read from the copied text. User-triggered only. Pure logic.

export interface UnknownItemQuery {
  // what the box shows
  label: string
  rarity: string
  query: { name?: string, type?: string, term?: string }
}

// "Rarity: Unique" plus the one or two name lines after it (any client language
// keeps "Rarity:" first in English only, so other languages fall back to term search)
export function unknownItemQuery (rawText: string): UnknownItemQuery | null {
  const head = rawText.split(/\r?\n--------\r?\n/)[0]?.split(/\r?\n/).map(l => l.trim()).filter(Boolean) ?? []
  const at = head.findIndex(l => /^Rarity: /.test(l))
  if (at < 0) {
    // not English: the last two lines of the first block are still name / base
    const names = head.slice(-2)
    if (!names.length) return null
    return { label: names.join(' '), rarity: '', query: { term: names[names.length - 1] } }
  }
  const rarity = head[at].slice('Rarity: '.length)
  const names = head.slice(at + 1, at + 3)
  if (!names.length) return null
  const [first, second] = names
  switch (rarity) {
    case 'Unique':
      return second
        ? { label: `${first}, ${second}`, rarity, query: { name: first, type: second } }
        : { label: first, rarity, query: { name: first } }
    case 'Rare':
      return second
        ? { label: second, rarity, query: { type: second } }
        : { label: first, rarity, query: { term: first } }
    case 'Magic':
      // affixes are part of the name: let the trade site's search bar match it
      return { label: first, rarity, query: { term: first } }
    default:
      return { label: first, rarity, query: { type: first } }
  }
}

export function unknownItemTradeUrl (endpoint: string, league: string, q: UnknownItemQuery['query']): string {
  const body = { query: { status: { option: 'online' }, ...q }, sort: { price: 'asc' } }
  return `https://${endpoint}/trade/search/${encodeURIComponent(league)}?q=${encodeURIComponent(JSON.stringify(body))}`
}
