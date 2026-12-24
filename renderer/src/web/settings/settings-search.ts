// Deathloom fork (wave R3): plain-text search over the settings pages. Pure
// (unit-tested in tests/settings-search.test.mjs).

// The words a page shows: its template's text and labels, the English text of the
// i18n keys it uses (t('…'), also the page's own ':key' short form), the quoted words
// inside {{ … }} (a label that depends on the game) and label / title / help strings
// in its script (hotkey rows, cards), lower-case.
// UI review 13 Dec 2026: {{ }} text and ':' keys were dropped, so labels like
// "Item info" or "Language" could not be found.
export function pageText (src: string, translate: (key: string) => string = k => k): string {
  const m = /<template>([\s\S]*)<\/template>/.exec(src)
  const tpl = m ? m[1] : ''
  // the namespace of useI18nNs('…'): t(':language') is t('settings.language')
  const ns = /useI18nNs\(\s*'([^']+)'/.exec(src)?.[1]
  const parts: string[] = []
  // label-like attributes
  for (const a of tpl.matchAll(/\b(?:title|placeholder|label|aria-label)="([^"]*)"/g)) parts.push(a[1])
  // i18n keys anywhere in the file
  for (const k of src.matchAll(/\bt\(\s*'([^']+)'/g)) {
    const key = k[1].startsWith(':') ? (ns ? `${ns}.${k[1].slice(1)}` : k[1].slice(1)) : k[1]
    parts.push(translate(key))
  }
  // words in quotes inside {{ … }} (not variable names)
  for (const e of tpl.matchAll(/\{\{([\s\S]*?)\}\}/g)) {
    for (const q of e[1].matchAll(/'([^'{}]*)'|`([^`{}$]*)`/g)) {
      const w = q[1] ?? q[2] ?? ''
      if (/[a-z]{2}/i.test(w) && !w.startsWith(':') && !/^[a-z0-9_]+(\.[a-z0-9_]+)+$/i.test(w)) parts.push(w)
    }
  }
  // label / title / help strings in the script (rows built in code)
  const script = src.replace(/<template>[\s\S]*<\/template>/, ' ')
  for (const a of script.matchAll(/\b(?:label|title|help|hint)\s*:\s*(?:'([^']*)'|"([^"]*)")/g)) parts.push(a[1] ?? a[2] ?? '')
  // the text between tags, without {{ … }} expressions and comments
  parts.push(tpl.replace(/<!--[\s\S]*?-->/g, ' ').replace(/\{\{[\s\S]*?\}\}/g, ' ').replace(/<[^>]*>/g, ' '))
  return parts.join(' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').toLowerCase()
}

// every word of the query is somewhere in the page (name, keywords or text);
// returns a short snippet around the first word found in the text, or '' when
// only the name or keywords matched; null = no match
export function pageMatches (query: string, name: string, keywords: string, text: string): string | null {
  const words = query.toLowerCase().split(/\s+/).filter(w => w.length > 0)
  if (!words.length) return ''
  const hay = `${name} ${keywords} ${text}`.toLowerCase()
  if (!words.every(w => hay.includes(w))) return null
  const i = text.indexOf(words[0])
  if (i < 0) return ''
  const start = Math.max(0, text.lastIndexOf(' ', Math.max(0, i - 20)))
  const end = Math.min(text.length, i + words[0].length + 40)
  return `${start > 0 ? '…' : ''}${text.slice(start, end).trim()}${end < text.length ? '…' : ''}`
}

// review 12 Dec 2026: settings pages that went away → where their settings are now
// (Settings → Item info only had the item info keys, which Hotkeys has too). Saved
// places and Jump to anything links to an old page open the new one.
// layout review 22 Dec 2026: Tab usage stats is part of Your data, Key press log of Troubleshooting
const MOVED_PAGES: Record<string, string> = { item: 'hotkeys', usage: 'data', debug: 'tools' }
export function movedSettingsPage (id: string): string {
  return Object.hasOwn(MOVED_PAGES, id) ? MOVED_PAGES[id] : id
}
