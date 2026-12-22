// Deathloom fork (backlog #6, 11 Dec 2026): what each hotkey does, for the card
// shown over the game while the "show all hotkeys" key is held. Built from the
// same list main registers (getConfigForHost), so it shows exactly what works.
// Only type imports (the tests run it in Node).
import type { ShortcutAction } from '@ipc/types'

export interface SheetLine { key: string, what: string, group: 'Items' | 'Panels' | 'Chat and stash' | 'Overlay' }

const TARGETS: Record<string, string> = {
  'price-check': 'Check the hovered item (price, map or essence)',
  'item-check': 'Item info card',
  'open-wiki': 'Open the item on the wiki',
  'open-craft-of-exile': 'Open the item in Craft of Exile',
  'open-poedb': 'Open the item on poedb',
  'search-similar': 'Find similar items in your stash',
  'loot-filter': 'Loot filter rule for the item',
  'board-post': 'Post the item to the Trade board',
  'value-bag': 'Add the item to the value bag',
  'delve-grid': 'Delve grid',
  // UI review 13 Dec 2026: the panels' one name (panel-names.ts)
  'pob-gear': 'Gear, gems and tree',
  'campaign-guide': 'Levelling guide',
  'open-pob': 'Open Path of Building',
  'tree-overlay': 'Your build\'s tree over the game',
  'conquerors-card': 'Conquerors card',
  // 22 Dec ideas #38
  'hide-cards': 'Hide or show all cards over the game',
  'market-search': 'Market search',
  'trade-board': 'Trade board',
  'trade-companion': 'Whispers and ledger',
  'command-palette': 'Jump to anything',
  'scan': 'Scan: map or waystone mods, or essences',
  'heist-gems': 'Scan Heist gems'
}

function short (text: string, max = 28) {
  const t = text.replace(/\s+/g, ' ').trim()
  return t.length > max ? t.slice(0, max - 1) + '…' : t
}

export function sheetLine (a: ShortcutAction, panelName: (panel: string) => string | undefined): SheetLine | null {
  const key = a.shortcut
  const act = a.action
  switch (act.type) {
    case 'toggle-overlay': return { key, what: 'Open or close the overlay', group: 'Overlay' }
    case 'clicks-back': return { key, what: 'Give every click back to the game', group: 'Overlay' }
    case 'test-only': return null
    case 'paste-in-chat': return { key, what: `${act.send ? 'Send' : 'Type'} "${short(act.text)}" in chat`, group: 'Chat and stash' }
    case 'stash-search': return { key, what: `Stash search "${short(act.text)}"`, group: 'Chat and stash' }
    case 'ocr-text': return { key, what: TARGETS[act.target] ?? 'Scan', group: 'Items' }
    case 'copy-item': {
      const what = TARGETS[act.target] ?? act.target
      if (act.target === 'price-check') return { key, what: act.focusOverlay === false ? 'Check the hovered item while the keys are held' : 'Check the hovered item (stays open)', group: 'Items' }
      return { key, what, group: 'Items' }
    }
    case 'trigger-event': {
      if (act.target.startsWith('panel:')) {
        const p = act.target.slice('panel:'.length)
        return { key, what: panelName(p) ?? p, group: 'Panels' }
      }
      const what = TARGETS[act.target]
      if (!what) return null
      return { key, what, group: act.target === 'command-palette' || act.target === 'hide-cards' ? 'Overlay' : 'Panels' }
    }
  }
  return null
}

const ORDER: SheetLine['group'][] = ['Items', 'Panels', 'Overlay', 'Chat and stash']

export function hotkeySheet (actions: ShortcutAction[], panelName: (panel: string) => string | undefined): Array<{ group: SheetLine['group'], lines: SheetLine[] }> {
  const seen = new Set<string>()
  const lines: SheetLine[] = []
  for (const a of actions) {
    if (!a.shortcut?.trim()) continue
    const l = sheetLine(a, panelName)
    if (!l || seen.has(`${l.key}|${l.what}`)) continue
    seen.add(`${l.key}|${l.what}`)
    lines.push(l)
  }
  return ORDER.map(group => ({ group, lines: lines.filter(l => l.group === group) })).filter(g => g.lines.length)
}

// keys that can be held for the card: no modifiers, not the game's usual keys.
// F5 and F9 left out (12 Dec 2026): they are the default /hideout and /exit chat keys.
export const SHEET_KEYS = ['F1', 'F2', 'F3', 'F4', 'F6', 'F7', 'F8', 'F10', 'F11', 'F12', 'Backquote', 'ScrollLock']

// A saved key the picker no longer offers (F5 / F9) that a chat command also uses
// goes back to the picker's default (off); any other saved key is kept.
export function sheetKeyAfterClash (key: string | null | undefined, chatKeys: ReadonlyArray<string | null | undefined>): string | null | undefined {
  if (!key || SHEET_KEYS.includes(key)) return key
  return chatKeys.includes(key) ? null : key
}
