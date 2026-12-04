// Deathloom fork (W4): the drop line in the price check. Where a unique comes from (a
// boss, a league mechanic, no longer drops) or the area level a base starts dropping at.
// Data: the app's daily copy from the wiki (main/src/WikiData.ts), else the bundled
// public/data/[poe2/]wiki-drops.json built by tools/gen-wiki-drops.mjs, from the
// community wikis (CC BY-NC-SA 3.0, credited on the line).
// Pure apart from the fetches (tested in tests/drop-info.test.mjs).

export type Game = 'poe1' | 'poe2'

export interface WikiDrops {
  v: number
  source: string
  licence: string
  // l: area level it starts dropping at; r: drops only from a restricted source;
  // d: no longer drops; t: the wiki's drop text (shortened)
  uniques: Record<string, { l?: number, r?: 1, d?: 1, t?: string }>
  bases: Record<string, { l: number, d?: 1 }>
}

export interface DropLine {
  text: string
  // full wiki text for the hover
  detail?: string
  tone: 'restricted' | 'gone' | 'plain'
  // wiki page of the unique or base
  wiki: string
}

const WIKI: Record<Game, string> = {
  poe1: 'https://www.poewiki.net/wiki/',
  poe2: 'https://www.poe2wiki.net/wiki/'
}
const SHORT = 90

export function wikiUrl (game: Game, name: string): string {
  return WIKI[game] + encodeURIComponent(name.replace(/ /g, '_')).replace(/%2F/g, '/')
}

// "Drops from Oshabi, Avatar of the Grove. Also ..." -> first sentence, at most SHORT chars.
export function shortText (t: string): string {
  const first = t.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? t
  return first.length > SHORT ? first.slice(0, SHORT - 1).replace(/\s+\S*$/, '') + '…' : first
}

// PoE2 "Runemastered X" / "Runeforged X" bases drop as X.
function baseEntry (data: WikiDrops, base?: string) {
  if (!base) return undefined
  return data.bases[base] ?? data.bases[base.replace(/^(?:Runemastered|Runeforged) /, '')]
}

export function dropLine (
  data: WikiDrops | null,
  game: Game,
  item: { unique: boolean, name?: string, base?: string }
): DropLine | null {
  if (!data) return null
  if (item.unique) {
    const e = item.name ? data.uniques[item.name] : undefined
    if (!e) return null
    const wiki = wikiUrl(game, item.name!)
    if (e.d) {
      return { text: e.t ? `No longer drops: ${shortText(e.t)}` : 'No longer drops', detail: e.t, tone: 'gone', wiki }
    }
    if (e.r) {
      return {
        text: e.t ? shortText(e.t) : 'Restricted drop (the wiki does not say where)',
        detail: e.t,
        tone: 'restricted',
        wiki
      }
    }
    // The wiki gives most uniques no level of their own: they drop where their base does.
    const level = e.l ?? baseEntry(data, item.base)?.l
    return { text: level ? `World drop from area level ${level}` : 'World drop', tone: 'plain', wiki }
  }
  const b = baseEntry(data, item.base)
  if (!b) return null
  const wiki = wikiUrl(game, item.base!)
  return b.d
    ? { text: `Base no longer drops (legacy, was area level ${b.l})`, tone: 'gone', wiki }
    : { text: `Base drops from area level ${b.l}`, tone: 'plain', wiki }
}

// The app's own copy, refreshed from the wiki once a day (main/src/WikiData.ts), else
// the copy bundled with the app. A failed read is tried again next time.
export async function readWikiFile<T> (game: Game, file: string, valid: (d: Record<string, unknown>) => boolean): Promise<T | null> {
  const bundled = `${import.meta.env.BASE_URL}data/${game === 'poe2' ? 'poe2/' : ''}${file}`
  for (const url of [`/wiki-data/${game}/${file}`, bundled]) {
    try {
      const r = await fetch(url)
      if (!r.ok) continue
      const d = await r.json()
      if (d && valid(d)) return d as T
    } catch {}
  }
  return null
}

const loads = new Map<Game, Promise<WikiDrops | null>>()

export function loadWikiDrops (game: Game): Promise<WikiDrops | null> {
  let job = loads.get(game)
  if (!job) {
    const mine: Promise<WikiDrops | null> = readWikiFile<WikiDrops>(game, 'wiki-drops.json', d => typeof d.uniques === 'object' && typeof d.bases === 'object')
      .then(d => { if (!d && loads.get(game) === mine) loads.delete(game); return d })
    job = mine
    loads.set(game, job)
  }
  return job
}
