// Deathloom fork (30 Dec 2026, ideas A1–A8): milestones earned in the app, and opt-in posts
// in the Discord server's #milestones channel. Sharing is OFF until the player turns it on,
// each milestone has its own tick, and only the milestone key, the game, the league and
// (if ticked) the class and a name the player typed leave this PC. Character names, account
// names, wealth and Client.txt lines never do. The login service keeps the same allowlist
// (worker/src/v2/milestones.js). Pure: tested in tests/milestones-app.test.mjs.

export type MilestoneGame = 'poe1' | 'poe2'

export interface MilestoneDef {
  key: string
  label: string
  // undefined = both games
  game?: MilestoneGame
  // a Discord role the player can claim with /claim
  role?: string
}

export const MILESTONE_DEFS: readonly MilestoneDef[] = [
  { key: 'level-50', label: 'Level 50' },
  { key: 'level-75', label: 'Level 75' },
  { key: 'level-90', label: 'Level 90' },
  { key: 'level-95', label: 'Level 95' },
  { key: 'level-100', label: 'Level 100', role: 'Level 100 club' },
  { key: 'campaign-done', label: 'Campaign finished' },
  { key: 'maps-100', label: '100 maps this league' },
  { key: 'maps-500', label: '500 maps this league' },
  { key: 'maps-1000', label: '1,000 maps this league', role: '1,000 maps club' },
  { key: 'battles-10', label: '10 Conquerors battles', game: 'poe2' },
  { key: 'battles-50', label: '50 Conquerors battles', game: 'poe2' },
  { key: 'tester', label: 'Using a test build' }
]

export const MILESTONES_KEY = 'deathloom.milestones.v1'
// a pace run is tagged with the game and league in use only while it is moving (updated this recently)
export const LIVE_MS = 15 * 60 * 1000

export interface MilestoneSettings {
  // off by default (A2)
  share: boolean
  // ask: each new one waits for a Post press; auto: posted when earned (A3)
  mode: 'ask' | 'auto'
  // per-milestone ticks (all on once sharing is on, untick any)
  off: string[]
  // shown instead of "A player" ('' = anonymous)
  name: string
  // the player typed or cleared the name themselves, so the Discord name no longer fills it
  nameSet: boolean
  showClass: boolean
  // idea A4: a Share to #drops button on price checks worth at least dropsMin divine (off)
  drops: boolean
  dropsMin: number
}

export interface EarnedMilestone {
  key: string
  game: MilestoneGame
  league: string
  cls?: string
  at: number
}

export interface MilestoneStore {
  settings: MilestoneSettings
  earned: EarnedMilestone[]
  // key|game|league already sent (or dismissed)
  sent: string[]
  // the last role claim code the service gave (shown until used)
  claim?: { code: string, role: string, at: number }
  // pace run id -> "game|league" it was played in (code review 30 Dec: pace runs keep no game or
  // league, so a run is tagged when it moves while that game and league are the ones picked)
  runTags: Record<string, string>
}

export const DEFAULT_SETTINGS: MilestoneSettings = { share: false, mode: 'ask', off: [], name: '', nameSet: false, showClass: false, drops: false, dropsMin: 5 }

export const milestoneId = (m: Pick<EarnedMilestone, 'key' | 'game' | 'league'>) => `${m.key}|${m.game}|${m.league}`

export function defFor (key: string): MilestoneDef | undefined {
  return MILESTONE_DEFS.find(d => d.key === key)
}

/* eslint-disable @typescript-eslint/no-explicit-any -- untrusted stored value, every field checked below */
export function parseMilestoneStore (text: string | null): MilestoneStore {
  let v: any = null
  try { v = text ? JSON.parse(text) : null } catch { v = null }
  const s = v?.settings ?? {}
  const settings: MilestoneSettings = {
    share: s.share === true,
    mode: s.mode === 'auto' ? 'auto' : 'ask',
    off: Array.isArray(s.off) ? s.off.filter((k: unknown) => typeof k === 'string' && defFor(k)).slice(0, 50) : [],
    name: typeof s.name === 'string' ? s.name.slice(0, 32) : '',
    // a name saved before 30 Dec counts as typed
    nameSet: s.nameSet === true || (typeof s.name === 'string' && s.name.trim() !== ''),
    showClass: s.showClass === true,
    drops: s.drops === true,
    dropsMin: typeof s.dropsMin === 'number' && s.dropsMin >= 1 && s.dropsMin <= 1000 ? s.dropsMin : 5
  }
  const earned: EarnedMilestone[] = Array.isArray(v?.earned)
    ? v.earned.filter((e: any) => e && defFor(e.key) && (e.game === 'poe1' || e.game === 'poe2') && typeof e.league === 'string' && typeof e.at === 'number')
        .map((e: any) => ({ key: e.key, game: e.game, league: e.league.slice(0, 40), cls: typeof e.cls === 'string' ? e.cls.slice(0, 30) : undefined, at: e.at }))
        .slice(-300)
    : []
  const sent: string[] = Array.isArray(v?.sent) ? v.sent.filter((k: unknown) => typeof k === 'string').slice(-500) : []
  const c = v?.claim
  const claim = c && typeof c.code === 'string' && typeof c.role === 'string' && typeof c.at === 'number' ? { code: c.code, role: c.role, at: c.at } : undefined
  const runTags: Record<string, string> = {}
  if (v?.runTags && typeof v.runTags === 'object' && !Array.isArray(v.runTags)) {
    for (const [k, t] of Object.entries(v.runTags).slice(-200)) if (typeof t === 'string' && /^poe[12]\|/.test(t)) runTags[k.slice(0, 100)] = t.slice(0, 50)
  }
  return { settings, earned, sent, claim, runTags }
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export interface MilestoneInputs {
  game: MilestoneGame
  league: string
  now: number
  // pace runs (PoE1 and PoE2 share one list; only runs tagged with this game and league count)
  runs: Array<{ id: string, level: number, cls: string, endgame: boolean, updatedAt: number }>
  runTags: Record<string, string>
  // farming runs (map runs) with their league
  farmRuns: Array<{ league?: string, at: number }>
  // Conquerors battles (PoE2)
  battles: Array<{ start: number }>
  version: string
}

// What is earned now for this game and league (A1). Each key at most once.
export function milestonesNow (i: MilestoneInputs): Array<{ key: string, cls?: string }> {
  const out: Array<{ key: string, cls?: string }> = []
  if (!i.league) return out
  const recent = i.runs.filter(r => i.runTags[r.id] === `${i.game}|${i.league}`)
  for (const lv of [50, 75, 90, 95, 100]) {
    const r = recent.find(x => x.level >= lv)
    if (r) out.push({ key: `level-${lv}`, cls: r.cls || undefined })
  }
  const done = recent.find(r => r.endgame)
  if (done) out.push({ key: 'campaign-done', cls: done.cls || undefined })
  const maps = i.farmRuns.filter(r => r.league === i.league).length
  for (const n of [100, 500, 1000]) if (maps >= n) out.push({ key: `maps-${n}` })
  if (i.game === 'poe2') {
    const b = i.battles.filter(x => i.now - x.start <= 120 * 24 * 60 * 60 * 1000).length
    for (const n of [10, 50]) if (b >= n) out.push({ key: `battles-${n}` })
  }
  if (/-beta\.\d+$/.test(i.version)) out.push({ key: 'tester' })
  return out
}

// Tag runs that are moving now with the game and league in use (a run keeps its first tag).
export function tagRuns (tags: Record<string, string>, runs: ReadonlyArray<{ id: string, updatedAt: number }>, game: MilestoneGame, league: string, now: number): Record<string, string> {
  if (!league) return tags
  const add = runs.filter(r => !(r.id in tags) && now - r.updatedAt <= LIVE_MS)
  if (!add.length) return tags
  const next = { ...tags }
  for (const r of add) next[r.id] = `${game}|${league}`
  const keys = Object.keys(next)
  return keys.length > 200 ? Object.fromEntries(keys.slice(-200).map(k => [k, next[k]])) : next
}

// Add what is new to the store's earned list (no change when nothing is new).
export function recordEarned (store: MilestoneStore, found: Array<{ key: string, cls?: string }>, game: MilestoneGame, league: string, now: number): MilestoneStore {
  const have = new Set(store.earned.map(milestoneId))
  const add = found
    .filter(f => !have.has(milestoneId({ key: f.key, game, league })))
    .map(f => ({ key: f.key, game, league, cls: f.cls, at: now }))
  return add.length ? { ...store, earned: [...store.earned, ...add].slice(-300) } : store
}

// Earned, not yet sent, and ticked: what a Post press (or auto mode) would send.
export function waitingToPost (store: MilestoneStore): EarnedMilestone[] {
  if (!store.settings.share) return []
  const sent = new Set(store.sent)
  return store.earned.filter(e => !sent.has(milestoneId(e)) && !store.settings.off.includes(e.key))
}

// What leaves this PC for one milestone (A4): shown as the preview too.
export function milestonePayload (m: EarnedMilestone, s: MilestoneSettings, role: boolean) {
  return {
    key: m.key,
    game: m.game,
    league: m.league,
    cls: s.showClass && m.cls ? m.cls : undefined,
    name: s.name.trim() || undefined,
    role: role && !!defFor(m.key)?.role
  }
}

// The line #milestones would show (mirrors milestoneLine in the login service).
export function previewLine (m: EarnedMilestone, s: MilestoneSettings): string {
  const d = defFor(m.key)
  const p = milestonePayload(m, s, false)
  const who = p.name ? p.name : 'A player'
  const text = (d?.label ?? m.key).replace(/^Level (\d+)$/, 'reached level $1')
  return `${who}${p.cls ? ` (${p.cls})` : ''}: ${text} · ${m.game === 'poe2' ? 'PoE2' : 'PoE1'}, ${m.league}`
}

export function markSent (store: MilestoneStore, m: EarnedMilestone): MilestoneStore {
  const id = milestoneId(m)
  return store.sent.includes(id) ? store : { ...store, sent: [...store.sent, id].slice(-500) }
}

// ---- idea A4: Share to #drops ---------------------------------------------------------------
// the value band a post shows (never the exact price); null under 1 divine
export function dropBand (divs: number | undefined): '1-5' | '5-20' | '20-100' | '100+' | null {
  if (divs == null || !(divs >= 1)) return null
  return divs < 5 ? '1-5' : divs < 20 ? '5-20' : divs < 100 ? '20-100' : '100+'
}

// the button shows only with sharing on, drops on, a name poe.ninja can know and enough value
export function canShareDrop (s: MilestoneSettings, name: string | undefined, divs: number | undefined): boolean {
  return s.share && s.drops && !!name && /^[A-Za-z0-9 ',-]{2,60}$/.test(name) && divs != null && divs >= Math.max(1, s.dropsMin)
}

// 30 Dec 2026 (Gerhard's idea): "Post as" starts as the Discord name from the sign-in, until the
// player types or clears it. Returns the new settings, or null when nothing changes.
export function nameFromDiscord (s: MilestoneSettings, discordName: string | undefined): MilestoneSettings | null {
  if (s.nameSet || !discordName || !/^[A-Za-z0-9 -]{1,32}$/.test(discordName) || s.name === discordName) return null
  return { ...s, name: discordName }
}
