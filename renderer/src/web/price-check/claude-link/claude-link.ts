// Deathloom fork (backlog W17): "Copy for Claude". Opt-in (Settings → Price check,
// off by default). Builds a plain text block with the checked item, the trade
// search summary and link, and this session's earlier checks, for the player to
// paste into Claude. Nothing is sent anywhere by Orbhoarder: it only goes to the
// clipboard after a preview. Pure logic, no imports (tested in tests/claude-link.test.mjs).

export interface ClaudeTrade {
  matched: number
  inexact?: boolean
  // already formatted ("40c", "1.2 div")
  low?: string
  mid?: string
  high?: string
  // liquidity chip label (backlog #28)
  liquidity?: string
}

export interface ClaudeCheck {
  name: string
  // item text as the game copied it
  itemText: string
  trade: ClaudeTrade | null
  link: string | null
  at: number
}

export const MAX_RECENT = 5
export const MAX_ITEM_TEXT = 3000
export const MAX_LINK = 1500
export const MAX_TEXT = 8000

// Item text without control characters, capped. Lines that only the game's own
// clipboard adds for the player (none hold account data) are kept as they are.
export function cleanItemText (text: string): string {
  // eslint-disable-next-line no-control-regex
  const s = text.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim()
  return s.length > MAX_ITEM_TEXT ? s.slice(0, MAX_ITEM_TEXT) + '\n[cut]' : s
}

// Only trade-site search links, and not overly long ones (a ?q= link can be huge)
export function cleanLink (link: string | null | undefined): string | null {
  if (!link || link.length > MAX_LINK) return null
  return /^https:\/\/([a-z]{2,3}\.)?pathofexile\.(com|tw)\/trade2?\/(search|exchange)\//.test(link) ? link : null
}

export function tradeLine (t: ClaudeTrade | null): string | null {
  if (!t || !(t.matched >= 0)) return null
  const parts = [`${t.matched}${t.inexact ? '+' : ''} listings match`]
  if (t.low && t.mid && t.high) parts.push(`cheapest ${t.low}, middle ${t.mid}, dearest ${t.high} (from the cheapest loaded listings, likely bait left out)`)
  if (t.liquidity) parts.push(t.liquidity)
  return parts.join('; ')
}

// Earlier checks: newest first, the same item once, capped
export function pushRecent (list: readonly ClaudeCheck[], check: ClaudeCheck): ClaudeCheck[] {
  return [check, ...list.filter(c => c.name !== check.name || c.itemText !== check.itemText)].slice(0, MAX_RECENT)
}

export function claudeText (o: {
  game: 'poe1' | 'poe2'
  league: string | undefined
  current: ClaudeCheck
  recent: readonly ClaudeCheck[]
  includeRecent: boolean
}): string {
  const game = o.game === 'poe2' ? 'Path of Exile 2' : 'Path of Exile'
  const lines: string[] = [
    `${game} item check, copied from Orbhoarder${o.league ? ` (league ${o.league})` : ''}.`,
    '',
    'Item (as the game copied it):',
    '"""',
    cleanItemText(o.current.itemText),
    '"""'
  ]
  const trade = tradeLine(o.current.trade)
  if (trade) lines.push('', `Trade site: ${trade}.`)
  const link = cleanLink(o.current.link)
  if (link) lines.push(`Trade search: ${link}`)
  const earlier = o.includeRecent
    ? o.recent.filter(c => c.name !== o.current.name || c.itemText !== o.current.itemText)
    : []
  if (earlier.length) {
    lines.push('', 'My earlier checks this session:')
    for (const c of earlier) {
      const t = tradeLine(c.trade)
      lines.push(`- ${c.name.replace(/\s+/g, ' ').slice(0, 100)}${t ? `: ${t}` : ''}`)
    }
  }
  const text = lines.join('\n')
  return text.length > MAX_TEXT ? text.slice(0, MAX_TEXT) : text
}

// "Doom Loop Ruby Ring": the name lines after Rarity, up to the first separator
export function itemName (text: string): string {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const at = lines.findIndex(l => /^Rarity: /.test(l))
  const out: string[] = []
  for (const l of lines.slice(at + 1)) {
    if (l.startsWith('--------')) break
    if (l.trim()) out.push(l.trim())
  }
  return (out.join(' ') || 'Item').slice(0, 100)
}
