// Deathloom fork: drop sources from the community wikis for Content value and Advisor →
// Mechanic drops. Uniques come from wiki-drops.json (also the price check drop line),
// everything else with a restricted source (div cards, currency, fragments) and the
// Harvest craft costs from wiki-content.json. Both are refreshed by the app once a day
// (main/src/WikiData.ts), bundled copy as fallback; built by tools/wiki-data.mjs.
// Text is the wiki's, CC BY-NC-SA 3.0: wherever it shows, WIKI_CREDIT shows too.
// Pure apart from loadWikiSources (tested in tests/wiki-content.test.mjs).
import { loadWikiDrops, readWikiFile, type Game, type WikiDrops } from './drop-info'

export interface HarvestCraft {
  // effect text; lifeforce cost: w Wild, v Vivid, p Primal, s Sacred
  e: string
  w?: number
  v?: number
  p?: number
  s?: number
}

export interface WikiContent {
  v: number
  source: string
  licence: string
  // c: item class; t: where it drops (the wiki's text, shortened)
  drops: Record<string, { c: string, t: string }>
  harvest?: HarvestCraft[]
}

export interface WikiSources {
  game: Game
  drops: WikiDrops | null
  content: WikiContent | null
}

export const WIKI_CREDIT = 'Drop sources: Path of Exile community wiki (CC BY-NC-SA 3.0), refreshed daily'
export const WIKI_LICENCE_URL = 'https://creativecommons.org/licenses/by-nc-sa/3.0/'

// where an item drops, by the wiki (null: not a restricted drop, or not on the wiki)
export function wikiSourceOf (w: WikiSources | null, name: string): string | null {
  if (!w) return null
  const c = w.content?.drops[name]
  if (c?.t) return c.t
  const u = w.drops?.uniques[name]
  if (u && (u.r || u.d) && u.t) return u.d ? `No longer drops: ${u.t}` : u.t
  return null
}

// The text a match is looked for in: without the item's own name ("Expedition's End
// can be obtained in Heist…") and without the atlas "Nightmare of <boss>" fights, which
// share names with league bosses (Nightmare of Uhtred is a Citadel boss).
function probe (name: string, text: string): string {
  return text.split(name).join('').replace(/Nightmare of \w+/g, '')
}

// names (uniques and other items) whose wiki drop text matches
export function wikiItemsMatching (w: WikiSources | null, re: RegExp, filter: { uniques?: boolean, classes?: string[] | true } = {}): Array<{ name: string, text: string, unique: boolean }> {
  const out: Array<{ name: string, text: string, unique: boolean }> = []
  if (!w) return out
  if (filter.uniques !== false) {
    for (const [name, u] of Object.entries(w.drops?.uniques ?? {})) {
      if (u.r && !u.d && u.t && re.test(probe(name, u.t))) out.push({ name, text: u.t, unique: true })
    }
  }
  if (filter.classes) {
    for (const [name, c] of Object.entries(w.content?.drops ?? {})) {
      if ((filter.classes === true || filter.classes.includes(c.c)) && re.test(probe(name, c.t))) out.push({ name, text: c.t, unique: false })
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name))
}

// the first Harvest craft whose effect matches, with its cost
export function harvestCraft (w: WikiSources | null, re: RegExp): HarvestCraft | null {
  return w?.content?.harvest?.find(h => re.test(h.e)) ?? null
}

const loads = new Map<Game, Promise<WikiSources>>()

export function loadWikiSources (game: Game): Promise<WikiSources> {
  let job = loads.get(game)
  if (!job) {
    const mine: Promise<WikiSources> = Promise.all([
      loadWikiDrops(game),
      readWikiFile<WikiContent>(game, 'wiki-content.json', d => typeof d.drops === 'object')
    ]).then(([drops, content]) => {
      if ((!drops || !content) && loads.get(game) === mine) loads.delete(game)
      return { game, drops, content }
    })
    job = mine
    loads.set(game, job)
  }
  return job
}
