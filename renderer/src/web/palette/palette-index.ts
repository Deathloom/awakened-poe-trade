// Deathloom fork (4 Dec 2026): Ctrl+K "jump to anything". One list of every place
// you can jump to: window tabs and sub-tabs (desktop/tabs.ts), the tools Help lists
// (help/help-index.ts) and the settings pages (passed in, their names are i18n).
// The same list in the Orbhoarder window and over the game, PoE1 and PoE2; tools
// and tabs of modules switched off in the Switchboard are left out.
// Pure (no Vue, no Config): unit-tested in tests/palette.test.mjs.
import type { Game } from '@ipc/game'
import { POE1_ONLY_VIEWS } from '@ipc/game'
import { VIEWS, subTabsFor } from '../desktop/tabs'
import { TAB_HELP, TOOL_HELP, helpText } from '../help/help-index'
import type { ModuleId } from '../settings/modules'

export const DEFAULT_PALETTE_KEY = 'Ctrl + K'

export type PaletteKind = 'tab' | 'tool' | 'setting'

export interface PaletteEntry {
  // where it goes: 'view', 'view/sub', 'settings/<page>' or 'tool/<id>' (Help on that tool)
  go: string
  kind: PaletteKind
  label: string
  // where it is ('Mapping → Loot split', 'Over the game')
  path: string
  // how to use it, or what it is (one line)
  hint: string
  // more words that find it (help text, settings keywords)
  words: string
}

export interface PaletteSettingsPage { id: string, label: string, keywords: string }

// top tabs that belong to a Switchboard module (others always on)
const VIEW_MODULE: Record<string, ModuleId> = {
  levelling: 'levelling',
  build: 'build',
  mapping: 'mapping',
  market: 'trade',
  profit: 'trade',
  trade: 'trade',
  friends: 'friends'
}

// tools that belong to a Switchboard module (Help's TOOL_HELP ids)
const TOOL_MODULE: Record<string, ModuleId> = {
  'price-check': 'price',
  'instant-card': 'price',
  'listing-quality': 'price',
  'mod-tiers': 'price',
  'drop-info': 'price',
  'unid-gamble': 'price',
  'divine-font': 'price',
  'map-check': 'price',
  'map-scan': 'scan',
  'essence-scan': 'scan',
  'loot-filter-editor': 'filter',
  'tree-overlay': 'build'
}

export function moduleOfGo (go: string): ModuleId | null {
  const [top, sub] = go.split('/')
  if (top === 'tool') return TOOL_MODULE[sub] ?? null
  return VIEW_MODULE[top] ?? null
}

function plain (html: string): string {
  return html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()
}

function firstSentence (s: string): string {
  const t = plain(s)
  const m = /^(.{20,140}?[.:])\s/.exec(t + ' ')
  return m ? m[1] : (t.length > 140 ? t.slice(0, 139) + '…' : t)
}

// settings page named in a tool's "how" ('Settings → Tools → Save diagnostics…')
function settingsPageOf (how: string | undefined, pages: readonly PaletteSettingsPage[]): string | null {
  const m = /Settings → ([^→]+?)(?: →|$)/.exec(how ?? '')
  if (!m) return null
  const name = m[1].trim().toLowerCase()
  return pages.find(p => p.id === name || p.label.toLowerCase() === name)?.id ?? null
}

export function buildPalette (game: Game, modulesOff: readonly string[] | undefined, settingsPages: readonly PaletteSettingsPage[]): PaletteEntry[] {
  const off = new Set(modulesOff ?? [])
  const out: PaletteEntry[] = []
  const viewLabel = new Map<string, string>(VIEWS.map(v => [v.key, v.label]))

  for (const v of VIEWS) {
    if (game === 'poe2' && POE1_ONLY_VIEWS.has(v.key)) continue
    const help = TAB_HELP[v.key]
    out.push({ go: v.key, kind: 'tab', label: v.label, path: 'Tab', hint: v.title, words: help ? plain(helpText(help, game)) : '' })
    if (v.key === 'settings' || v.key === 'overview') continue
    for (const s of subTabsFor(v.key, game)) {
      const sh = TAB_HELP[`${v.key}/${s.id}`]
      const text = sh ? helpText(sh, game) : (s.title ?? '')
      out.push({ go: `${v.key}/${s.id}`, kind: 'tab', label: s.label, path: `${v.label} → ${s.label}`, hint: s.title ?? firstSentence(text), words: plain(text) })
    }
  }

  for (const tool of TOOL_HELP) {
    if (game === 'poe2' && tool.poe1Only) continue
    let go: string
    let path: string
    if (tool.where === 'game') {
      go = `tool/${tool.id}`
      path = 'Over the game'
    } else if (tool.where === 'settings') {
      const page = settingsPageOf(tool.how, settingsPages)
      go = page ? `settings/${page}` : 'settings'
      path = tool.how ?? 'Settings'
    } else {
      go = tool.where
      const [top, sub] = tool.where.split('/')
      const subLabel = sub ? subTabsFor(top, game).find(s => s.id === sub)?.label : undefined
      // a sub-tab hidden in this game: the tool isn't there either
      if (sub && !subLabel) continue
      path = [viewLabel.get(top) ?? top, subLabel].filter(Boolean).join(' → ')
    }
    const text = helpText(tool, game)
    out.push({ go, kind: 'tool', label: tool.name, path, hint: tool.how ?? firstSentence(text), words: plain(text) })
  }

  for (const p of settingsPages) {
    out.push({ go: `settings/${p.id}`, kind: 'setting', label: p.label, path: `Settings → ${p.label}`, hint: '', words: p.keywords })
  }

  return out.filter(e => {
    const m = moduleOfGo(e.go)
    return m === null || !off.has(m)
  })
}

// ---- search ----

function initials (s: string): string {
  return s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map(w => w[0]).join('')
}

// how well one typed word fits; 0 = not at all
function wordScore (w: string, e: PaletteEntry): number {
  const label = e.label.toLowerCase()
  if (label === w) return 120
  if (label.startsWith(w)) return 100
  if (label.split(/[^a-z0-9']+/).some(x => x.startsWith(w))) return 70
  if (w.length >= 2 && initials(e.label).startsWith(w)) return 60
  if (label.includes(w)) return 45
  if (e.path.toLowerCase().includes(w)) return 25
  if (e.hint.toLowerCase().includes(w)) return 12
  if (e.words.toLowerCase().includes(w)) return 6
  return 0
}

const KIND_BONUS: Record<PaletteKind, number> = { tab: 3, tool: 2, setting: 1 }

// entries that have every typed word, best first; empty query: as listed
export function searchPalette (entries: readonly PaletteEntry[], query: string, limit = 50): PaletteEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return entries.slice(0, limit)
  const scored: Array<{ e: PaletteEntry, s: number, i: number }> = []
  entries.forEach((e, i) => {
    let s = 0
    for (const w of words) {
      const ws = wordScore(w, e)
      if (!ws) return
      s += ws
    }
    scored.push({ e, s: s + KIND_BONUS[e.kind], i })
  })
  scored.sort((a, b) => b.s - a.s || a.i - b.i)
  return scored.slice(0, limit).map(x => x.e)
}

// ---- recent picks (shown first with an empty query) ----

export function pushRecent (recent: readonly string[], go: string, max = 6): string[] {
  return [go, ...recent.filter(g => g !== go)].slice(0, max)
}

export function withRecentFirst (entries: readonly PaletteEntry[], recent: readonly string[]): PaletteEntry[] {
  const byGo = new Map<string, PaletteEntry>()
  for (const e of entries) if (!byGo.has(e.go)) byGo.set(e.go, e)
  const first = recent.map(g => byGo.get(g)).filter((e): e is PaletteEntry => e != null)
  const seen = new Set(first)
  return [...first, ...entries.filter(e => !seen.has(e))]
}

// ---- where a pick goes in the Orbhoarder window ----

export interface PaletteRoute {
  view: string
  sub?: string
  settingsPage?: string
  // Help entry to scroll to ('tool:<id>')
  helpKey?: string
}

export function routeOf (go: string): PaletteRoute | null {
  if (!/^[a-z]+(\/[a-z0-9-]+)?$/.test(go)) return null
  const [top, sub] = go.split('/')
  if (top === 'tool') return sub ? { view: 'reference', sub: 'help', helpKey: `tool:${sub}` } : null
  if (top === 'settings') return sub ? { view: 'settings', settingsPage: sub } : { view: 'settings' }
  if (!VIEWS.some(v => v.key === top)) return null
  return sub ? { view: top, sub } : { view: top }
}

// does a keydown match a hotkey string in the hotkeyToString format ('Ctrl + Shift + K')?
export function keyMatches (hotkey: string | null | undefined, e: { code: string, ctrlKey: boolean, shiftKey: boolean, altKey: boolean }): boolean {
  if (!hotkey) return false
  const parts = hotkey.split(' + ')
  const key = parts[parts.length - 1]
  const code = e.code.startsWith('Key') ? e.code.slice(3) : e.code.startsWith('Digit') ? e.code.slice(5) : e.code
  return code === key &&
    e.ctrlKey === parts.includes('Ctrl') &&
    e.shiftKey === parts.includes('Shift') &&
    e.altKey === parts.includes('Alt')
}

// another hotkey in the settings with the same key (the jump-to key then gives way)
export function hotkeyClash (config: unknown, key: string | null | undefined): boolean {
  if (!key) return false
  const seen = new Set<unknown>()
  const walk = (v: unknown): boolean => {
    if (v == null || typeof v !== 'object' || seen.has(v)) return false
    seen.add(v)
    const o = v as Record<string, unknown>
    // the Check key is a held modifier + a key ('Ctrl' + 'D')
    if (typeof o.hotkeyHold === 'string' && typeof o.hotkey === 'string' && `${o.hotkeyHold} + ${o.hotkey}` === key) return true
    for (const [k, x] of Object.entries(o)) {
      if (k === 'paletteKey') continue
      if (typeof x === 'string' && x === key && /(key|hotkey|shortcut)$/i.test(k)) return true
      if (typeof x === 'object' && walk(x)) return true
    }
    return false
  }
  return walk(config)
}
