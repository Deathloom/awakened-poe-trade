// Deathloom fork (UI review 13 Dec 2026): first-time hints. One short tip the first time
// a tab, sub-tab or button with an easy-to-miss feature shows; each shows once, and only
// one at a time (the next waits until the shown one is dismissed or its place goes away).
// "Seen" flags live in localStorage under one prefix; resetHints() brings them all back
// (Help → Show tips again, Ctrl+K "Show tips again").
// Pure (no Vue, no Config): unit-tested in tests/hints.test.mjs. FirstTimeHint.vue draws them.
import type { Game } from '@ipc/game'

export const HINT_PREFIX = 'deathloom.hint-seen.'

// text: both games; poe1 / poe2: that game's own text (null: no hint in that game).
// target: the data-tour key the hint points at (else the place that asks for it).
// {paletteKey}, {overlayKey}, {priceKey} and {sheetKey} become the user's own keys.
export interface HintDef { text: string, poe1?: string | null, poe2?: string | null, target?: string }

export const HINTS: Readonly<Record<string, HintDef>> = {
  // the Orbhoarder window's top bar
  'palette': { text: 'Press {paletteKey} (or click here) to jump to any tab, tool or setting by typing a few letters.' },
  'help-here': { text: 'This ? opens Help for the tab you are on.' },
  // each main tab, the first time it opens
  'tab:overview': { text: 'Pick the Levelling, Mapping or Trader layout here. Edit layout adds, moves and resizes panels.', target: 'layout' },
  'tab:levelling': { text: 'The guide moves on by itself as you enter zones. Tick Level-up card over the game for a short card when you level up.', target: 'level-ping' },
  'tab:mapping': {
    text: 'Over the game, press {priceKey} twice on a map: its mods in your colours, and the ones dangerous for your build.',
    poe2: 'Over the game, press {priceKey} twice on a waystone: the mods dangerous for your build, and what your log says it earns.'
  },
  'tab:build': { text: 'To keep Gear, gems and tree or the Tree map over the game while you play, switch it on under In game in Settings → Panels and layouts → Where panels show.' },
  'tab:craft': {
    text: "A gear row's ⋯ menu on the Build tab has Craft it: it opens that item here with a step-by-step plan.",
    poe2: 'The PoE2 simulator follows PoE2 rules: no Alteration, a Chaos Orb swaps one mod, and desecration.'
  },
  'tab:market': {
    text: 'Press the star next to an item in All prices (on the right) or next to its poe.ninja price in a price check to watch it here. The bell on a row sets a price alert.',
    poe2: 'Press the star next to an item in All prices (on the right) to watch it here. The bell on a row sets a price alert.'
  },
  // layout review 22 Dec 2026 (step 4): Profit's tools went to Mapping and Market
  'sub:mapping/advisor': { text: 'Moved here from Profit. Start run sets Farming to that strategy, so your maps count towards it.' },
  'sub:market/counter': { text: 'Moved here from Profit: your stash counts at today\'s prices.' },
  'sub:trade/bulk': { text: 'Moved here from Market: it makes a trade message, so it lives with trading.' },
  'tab:trade': { text: 'A trade whisper opens Whispers and ledger over the game by itself. To keep it in view, switch it on under In game in Settings → Panels and layouts → Where panels show.' },
  'tab:friends': { text: "Sign in under Build sharing (Discord or GitHub) to see your group's builds, board posts and league race." },
  'sub:market/ninja': { text: 'poe.ninja was its own tab. Sign in to poe.ninja on its own page here. Orbhoarder never sees the page or your login.' },
  // layout review 22 Dec 2026: a one-time note on each moved place
  'tab:league': {
    text: 'Moved here: the cheat sheets (Mechanics) and This league from Reference, and Content value (Rewards) from Profit. Cheat sheets still pop up over the game when you enter a matching zone.',
    poe2: 'Moved here: the Conquerors helper (This league) and cheat sheets (Mechanics) from Reference, and Content value (Rewards) from Profit. The trials sheet still pops up over the game when you enter a trial.'
  },
  'tab:learn': { text: 'Learn was Reference: the recipes moved to Levelling, Recent alerts to the bell on the top bar, the cheat sheets to League.' },
  'tab:settings': { text: 'Hotkeys → Hold to show all hotkeys: pick a key, then hold it over the game for a card of every hotkey you set.' },
  // sub-tabs with a feature that is easy to miss
  'sub:build/build': { text: "Tree over the game: open the passive tree in game (P), then pick it in the overlay menu ({overlayKey}) to see your next passives on the game's own tree." },
  'sub:mapping/session': {
    text: 'To keep the map timer in view while you play, switch This session on under In game in Settings → Panels and layouts → Where panels show.',
    poe2: 'To keep the waystone timer in view while you play, switch This session on under In game in Settings → Panels and layouts → Where panels show.'
  },
  'sub:levelling/trials': { text: 'Trials tick by themselves from the game log; your run checklist sits next to the layouts.', poe2: 'The ascendancy trials sheet also pops up over the game when you enter a trial.' },
  'sub:trade/search': { text: "Whisper uses GGG's own buy message. Instant buyout listings open in Trade site." },
  'sub:learn/help': { text: 'Show tips again (top of this page) brings back these first-time tips.' },
  // the overlay menu (Shift+Space)
  'overlay-menu': { text: 'The window button opens the Orbhoarder window. Hold {sheetKey} over the game for a card of every hotkey.', target: 'open-window' }
}

export function hintFor (id: string, game: Game | undefined): { text: string, target?: string } | null {
  const h = HINTS[id]
  if (!h) return null
  const own = game === 'poe2' ? h.poe2 : h.poe1
  const text = own === undefined ? h.text : own
  return text ? { text, target: h.target } : null
}

// {paletteKey} → the user's key ('' or missing: the words in `none`)
export function fillKeys (text: string, keys: Readonly<Record<string, string | null | undefined>>, none = 'a key you set in Settings → Hotkeys'): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => k in keys ? (keys[k] || none) : m)
}

// ---- seen flags ----

function store (): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null }
}

export function hintSeen (id: string): boolean {
  try { return store()?.getItem(HINT_PREFIX + id) === '1' } catch { return true }
}

export function markHintSeen (id: string): void {
  try { store()?.setItem(HINT_PREFIX + id, '1') } catch {}
}

// ---- one at a time ----

let current: string | null = null
const waiting: string[] = []
const listeners = new Set<() => void>()
function notify () { for (const fn of [...listeners]) fn() }

export function currentHint (): string | null { return current }

export function onHintChange (fn: () => void): () => void {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

function next () {
  current = null
  while (waiting.length) {
    const id = waiting.shift()!
    if (!hintSeen(id)) { current = id; return }
  }
}

// a place with a hint is on screen: show it now, or after the one showing
export function wantHint (id: string): void {
  if (hintSeen(id) || current === id || waiting.includes(id)) return
  if (current == null) current = id
  else waiting.push(id)
  notify()
}

// the place went away (tab switched, closed). seen: it was on screen, so it counts as shown
export function dropHint (id: string, seen = false): void {
  if (seen) markHintSeen(id)
  const i = waiting.indexOf(id)
  if (i >= 0) waiting.splice(i, 1)
  if (current === id) next()
  notify()
}

export function dismissHint (id: string): void {
  dropHint(id, true)
}

// Show tips again: every hint can show once more
export function resetHints (): void {
  const s = store()
  if (s) {
    const keys: string[] = []
    for (let i = 0; i < s.length; i++) {
      const k = s.key(i)
      if (k?.startsWith(HINT_PREFIX)) keys.push(k)
    }
    for (const k of keys) { try { s.removeItem(k) } catch {} }
  }
  notify()
}

// the tour already showed these (its steps cover them)
export const TOUR_COVERS: readonly string[] = ['palette', 'help-here', 'tab:overview']
export function markHintsSeen (ids: readonly string[]): void {
  for (const id of ids) markHintSeen(id)
  if (current && hintSeen(current)) next()
  notify()
}
