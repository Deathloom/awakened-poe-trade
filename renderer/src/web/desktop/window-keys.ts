// Deathloom fork (100 ideas #70, #84): keys inside the Orbhoarder window. Ctrl+1–9 picks
// a sub-tab of the open tab, Ctrl+Tab / Ctrl+Shift+Tab the next or previous one, and ?
// shows this list. Pure (tests/window-keys.test.mjs).

export interface KeyLike { key: string, code: string, ctrlKey: boolean, shiftKey: boolean, altKey: boolean, metaKey?: boolean }

// the sub-tab a key picks, or null (ids: the sub-tabs shown, in order; cur: the open one)
export function subForKey (ids: readonly string[], cur: string | undefined, e: KeyLike): string | null {
  if (!ids.length || !e.ctrlKey || e.altKey || e.metaKey) return null
  const m = /^Digit([1-9])$/.exec(e.code)
  if (m && !e.shiftKey) return ids[Number(m[1]) - 1] ?? null
  if (e.key === 'Tab') {
    const i = Math.max(0, ids.indexOf(cur ?? ids[0]))
    const n = ids.length
    return ids[(i + (e.shiftKey ? n - 1 : 1)) % n]
  }
  return null
}

// ? (Shift+/ on most keyboards) while not typing in a field
export function isHelpKey (e: KeyLike, typing: boolean): boolean {
  return !typing && e.key === '?' && !e.ctrlKey && !e.altKey && !e.metaKey
}

export function isTypingTarget (el: { tagName?: string, isContentEditable?: boolean, type?: string } | null | undefined): boolean {
  if (!el) return false
  if (el.isContentEditable) return true
  const tag = (el.tagName ?? '').toUpperCase()
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true
  return tag === 'INPUT' && !['checkbox', 'radio', 'button', 'range'].includes((el.type ?? 'text').toLowerCase())
}

export function windowKeys (paletteKey: string | null): Array<{ keys: string, what: string }> {
  return [
    { keys: paletteKey || 'no key set', what: 'Jump to anything: any tab, tool, setting or game word' },
    { keys: 'Ctrl + 1 … 9', what: 'Pick a sub-tab of the open tab' },
    { keys: 'Ctrl + Tab', what: 'Next sub-tab (Shift for the one before)' },
    { keys: 'Esc', what: 'Close a menu, a tour or this list' },
    { keys: '?', what: 'Show these keys' }
  ]
}

// 100 ideas #76: a view sent to window 2 ("Open in window 2") is for window 2 only;
// every other view (hotkeys, Help, Lab) is for window 1
export function viewForThisWindow (target: 2 | undefined, isWindow2: boolean): boolean {
  return (target === 2) === isWindow2
}
