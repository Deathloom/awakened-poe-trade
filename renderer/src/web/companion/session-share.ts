// Deathloom fork (backlog #42, 11 Dec 2026): the session as a few lines of text to
// paste in Discord (maps, profit, deaths, levels, best map, counted drops). Built
// only from what the Session panel already has (Client.txt and what you typed in).
// No Vue or DOM (tested in Node).
import type { MapRun, SessionSummary } from './play-session'

export interface ShareInput {
  summary: SessionSummary
  game: 'poe1' | 'poe2'
  // the panel's own formatters (divine / chaos or exalted, h:mm:ss)
  money: (chaos: number) => string
  dur: (ms: number) => string
  // current session only
  maps?: MapRun[]
  drops?: Record<string, number>
  // false: leave character names out
  names?: boolean
}

const DISCORD_MAX = 1900

function clock (at: number) {
  const d = new Date(at)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
function day (at: number) {
  return new Date(at).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}
// Discord markdown characters in names typed or read from the log are escaped
// (Zap_Lord stays Zap_Lord), and @ gets a zero-width space so it can't ping anyone
function plain (s: string) {
  return s.trim().replace(/[*_`~|>\\]/g, (c) => `\\${c}`).replace(/@/g, '@​')
}

export function sessionShareText (i: ShareInput): string {
  const s = i.summary
  const lines: string[] = []
  const mapWord = i.game === 'poe2' ? 'Waystones' : 'Maps'
  lines.push(`**Orbhoarder session** (${i.game === 'poe2' ? 'PoE2' : 'PoE1'}): ${day(s.start)}, ${clock(s.start)}–${clock(s.end)} (${i.dur(Math.max(0, s.end - s.start))})`)
  const first = [`${mapWord}: ${s.maps}${s.maps ? ` (avg ${i.dur(s.mapMs / s.maps)})` : ''}`, `Deaths: ${s.deaths}`]
  if (s.trades) first.push(`Trades: ${s.trades}`)
  lines.push(first.join(', '))
  if (s.loot) {
    const net = s.loot - s.cost
    const perHour = s.mapMs > 5 * 60_000 ? `, ${i.money(net / (s.mapMs / 3_600_000))}/h` : ''
    lines.push(`Profit: ${i.money(net)}${perHour}${s.cost ? ` (loot ${i.money(s.loot)}, costs ${i.money(s.cost)})` : ''}`)
  }
  const best = (i.maps ?? []).filter(m => (m.loot ?? 0) > 0).sort((a, b) => (b.loot ?? 0) - (a.loot ?? 0))[0]
  if (best) lines.push(`Best ${i.game === 'poe2' ? 'waystone' : 'map'}: ${plain(best.name)} (${i.money(best.loot ?? 0)})`)
  if (s.levels.length) {
    lines.push('Levels: ' + s.levels.map(l => i.names === false ? `${l.from} → ${l.to}` : `${plain(l.char)} ${l.from} → ${l.to}`).join(', '))
  }
  const drops = Object.entries(i.drops ?? {}).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 6)
  if (drops.length) lines.push('Drops: ' + drops.map(([n, c]) => `${plain(n)} ×${c}`).join(', '))
  if (s.topZone) lines.push(`Most time: ${plain(s.topZone.name)} (${i.dur(s.topZone.ms)})`)
  if (s.mechanics.length) lines.push('Content: ' + s.mechanics.slice(0, 6).map(([m, n]) => `${plain(m)} ×${n}`).join(', '))
  let text = lines.join('\n')
  if (text.length > DISCORD_MAX) {
    // cut at a space or line end, never inside an escape or an emoji
    let cut = text.lastIndexOf(' ', DISCORD_MAX - 1)
    cut = Math.max(cut, text.lastIndexOf('\n', DISCORD_MAX - 1))
    if (cut < DISCORD_MAX / 2) cut = DISCORD_MAX - 1
    let out = text.slice(0, cut)
    while (out.endsWith('\\') || /[\ud800-\udbff]$/.test(out)) out = out.slice(0, -1)
    text = out.trimEnd() + '…'
  }
  return text
}
