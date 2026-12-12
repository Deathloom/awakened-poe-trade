import { Host } from '@/web/background/IPC'
import { AppConfig, Config } from '@/web/Config'
import { ParsedItem, parseClipboard } from '@/parser'
import { poe1DataReady, withPoe1Data } from '@/assets/data'
import { poedbUrl, refNameFromText, wikiUrl, itemNameFromText } from '@ipc/check-route'

const POEDB_LANGS: Record<Config['language'], string> = {
  'en': 'us',
  'ru': 'ru',
  'cmn-Hant': 'tw',
  'ko': 'kr'
}

export function registerActions () {
  Host.onEvent('MAIN->CLIENT::item-text', function onItemText (e) {
    if (!['open-wiki', 'open-craft-of-exile', 'open-poedb', 'search-similar'].includes(e.target)) return
    // review item 8: the PoE1 item data may still be loading (first item after a switch from PoE2)
    if (AppConfig().game !== 'poe2' && !poe1DataReady()) { withPoe1Data(() => onItemText(e)); return }
    // Deathloom fork (hotkey consolidation): PoE2 items (and anything the PoE1 parser
    // can't read) still open by the name in the copied text
    const parsed = AppConfig().game === 'poe2' ? null : parseClipboard(e.clipboard).unwrapOr(null)

    if (e.target === 'open-wiki') {
      openWikiText(e.clipboard, parsed)
    } else if (e.target === 'open-craft-of-exile') {
      if (parsed) openCoE(parsed)
    } else if (e.target === 'open-poedb') {
      openPoedbText(e.clipboard, parsed)
    } else if (e.target === 'search-similar') {
      findSimilarText(e.clipboard, parsed)
    }
  })
}

function game () {
  return AppConfig().game === 'poe2' ? 'poe2' : 'poe1'
}

export function openWiki (item: ParsedItem) {
  window.open(wikiUrl(game(), item.info.refName))
}
export function openPoedb (item: ParsedItem) {
  window.open(poedbUrl(game(), POEDB_LANGS[AppConfig().language], item.info.refName))
}
export function openCoE (item: ParsedItem) {
  const encodedClipboard = encodeURIComponent(item.rawText)
  window.open(`https://craftofexile.com/?game=poe1&eimport=${encodedClipboard}`)
}

export function findSimilarItems (item: ParsedItem) {
  stashSearchName(item.info.name)
}

function stashSearchName (name: string) {
  Host.sendEvent({
    name: 'CLIENT->MAIN::user-action',
    payload: { action: 'stash-search', text: JSON.stringify(name) }
  })
}

// by the parsed item when there is one, else by the name in the copied text
export function openWikiText (text: string, item: ParsedItem | null) {
  if (item) return openWiki(item)
  const ref = refNameFromText(text)
  if (ref) window.open(wikiUrl(game(), ref))
}
export function openPoedbText (text: string, item: ParsedItem | null) {
  if (item) return openPoedb(item)
  const ref = refNameFromText(text)
  if (ref) window.open(poedbUrl(game(), POEDB_LANGS[AppConfig().language], ref))
}
export function findSimilarText (text: string, item: ParsedItem | null) {
  if (item) return findSimilarItems(item)
  const n = itemNameFromText(text)
  if (n) stashSearchName(n.name)
}
