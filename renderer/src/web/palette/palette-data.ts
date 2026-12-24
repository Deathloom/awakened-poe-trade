// Deathloom fork (22 Dec ideas, #34): "search everything". With 3 or more letters
// typed, Jump to anything also finds your own data: trades in the ledger, farming
// strategies, map notes and recent alerts, each opening the tab it lives on. Pure
// (tested in tests/palette-data.test.mjs); the palette reads the stores when opened.
import type { PaletteEntry } from './palette-index'

export interface PaletteDataSource {
  trades: Array<{ item: string, char: string, price: string, direction: 'from' | 'to', at: number }>
  strategies: Array<{ name: string, maps: number }>
  mapNotes: Array<{ map: string, text: string }>
  alerts: Array<{ text: string, at: number }>
  // 100 ideas #54: game words from Learn → Glossary (opens the Glossary at the word)
  glossary?: Array<{ term: string, meaning: string, also?: string[] }>
}

export const DATA_MIN_QUERY = 3
const MAX_PER_KIND = 5

function hit (q: string[], ...fields: string[]): boolean {
  const hay = fields.join(' ').toLowerCase()
  return q.every(w => hay.includes(w))
}

function day (at: number): string {
  return Number.isFinite(at) && at > 0 ? new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : ''
}

export function dataEntries (src: PaletteDataSource, query: string): PaletteEntry[] {
  const q = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (q.join('').length < DATA_MIN_QUERY) return []
  const out: PaletteEntry[] = []
  const take = <T>(list: T[], match: (x: T) => boolean, make: (x: T) => PaletteEntry) => {
    let n = 0
    for (const x of list) {
      if (n >= MAX_PER_KIND) break
      if (match(x)) { out.push(make(x)); n++ }
    }
  }
  take([...src.trades].sort((a, b) => b.at - a.at), t => hit(q, t.item, t.char), t => ({
    go: 'trade/whispers',
    kind: 'data',
    label: t.item,
    path: `Your ledger: ${t.direction === 'from' ? 'sold to' : 'bought from'} ${t.char}${day(t.at) ? `, ${day(t.at)}` : ''}`,
    hint: t.price,
    words: ''
  }))
  take(src.strategies, s => hit(q, s.name), s => ({
    go: 'mapping/farm', kind: 'data', label: s.name, path: 'Your farming strategy', hint: `${s.maps} map${s.maps === 1 ? '' : 's'} in the Farming log`, words: ''
  }))
  take(src.mapNotes, n => hit(q, n.map, n.text), n => ({
    go: 'mapping/session', kind: 'data', label: n.map, path: 'Your map note', hint: n.text, words: ''
  }))
  take(src.glossary ?? [], g => hit(q, g.term, ...(g.also ?? [])), g => ({
    go: 'learn/glossary', kind: 'data', label: g.term, path: 'Glossary (game word)', hint: g.meaning, words: ''
  }))
  take([...src.alerts].sort((a, b) => b.at - a.at), a => hit(q, a.text), a => ({
    go: 'do/alerts', kind: 'data', label: a.text, path: `Recent alert${day(a.at) ? `, ${day(a.at)}` : ''}`, hint: '', words: ''
  }))
  return out
}
