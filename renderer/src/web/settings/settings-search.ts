// Deathloom fork (wave R3): plain-text search over the settings pages. Pure
// (unit-tested in tests/app-review.test.mjs).

// The words a page shows: its template's text and labels, and the English text
// of the i18n keys it uses (t('…')), lower-case.
export function pageText (src: string, translate: (key: string) => string = k => k): string {
  const m = /<template>([\s\S]*)<\/template>/.exec(src)
  const tpl = m ? m[1] : ''
  const parts: string[] = []
  // label-like attributes
  for (const a of tpl.matchAll(/\b(?:title|placeholder|label)="([^"]*)"/g)) parts.push(a[1])
  // i18n keys anywhere in the file
  for (const k of src.matchAll(/\bt\(\s*'([^']+)'/g)) parts.push(translate(k[1]))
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
const MOVED_PAGES: Record<string, string> = { item: 'hotkeys' }
export function movedSettingsPage (id: string): string {
  return Object.hasOwn(MOVED_PAGES, id) ? MOVED_PAGES[id] : id
}
