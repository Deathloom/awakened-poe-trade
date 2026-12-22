// Deathloom fork: friends' league goal board (PoE1 and PoE2). The group agrees on
// goals for the league ("Reach level 90", "Earn 50 divines", "Kill a pinnacle boss");
// each player ticks off their own progress by hand (nothing is read from the game,
// no GGG endpoints). Progress travels two ways, both opt-in: the build-sharing group
// file (goals.txt, like the race card) or a share string pasted in chat.
// Pure (tested in tests/goal-board.test.mjs): no Vue, no storage.

export type GoalGame = 'poe1' | 'poe2'

export interface Goal {
  id: string
  text: string
  // 1 = done / not done; more = a count (divines, levels, bosses)
  target: number
}

export interface GoalBoard {
  goals: Goal[]
  // your own progress per goal id
  mine: Record<string, number>
  // friends' progress from pasted share strings, by player name
  pasted: Record<string, { at: number, progress: Record<string, number> }>
}

// what goes in the group file / share string
export interface GoalShare {
  game: GoalGame
  league: string
  player: string
  goals: Goal[]
  progress: Record<string, number>
  at: number
}

export const MAX_GOALS = 30
export const MAX_TEXT = 80
export const MAX_TARGET = 1_000_000
const MAX_PLAYERS = 30
export const SHARE_PREFIX = 'OHGOALS1:'

export const GOAL_IDEAS: Record<GoalGame, Array<{ text: string, target: number }>> = {
  poe1: [
    { text: 'Finish the campaign', target: 1 },
    { text: 'Reach level 90', target: 1 },
    { text: 'Get all 8 ascendancy points', target: 8 },
    { text: 'Complete the atlas', target: 1 },
    { text: 'Earn divines', target: 50 },
    { text: 'Kill a pinnacle boss', target: 1 },
    { text: 'Get a 6-link', target: 1 },
    { text: 'Find your first Divine Orb', target: 1 }
  ],
  poe2: [
    { text: 'Finish the campaign', target: 1 },
    { text: 'Reach level 90', target: 1 },
    { text: 'Get all 8 ascendancy points', target: 8 },
    { text: 'Reach the endgame', target: 1 },
    { text: 'Earn divines', target: 50 },
    { text: 'Kill a pinnacle boss', target: 1 },
    { text: 'Find your first Divine Orb', target: 1 }
  ]
}

// 100 ideas #66: whole sets of goals in one click (the same text as the ideas, so
// friends who pick the same set track the same goals)
export interface GoalSet { name: string, hint: string, goals: Array<{ text: string, target: number }> }
export const GOAL_SETS: Record<GoalGame, GoalSet[]> = {
  poe1: [
    { name: 'League start', hint: 'The first days: campaign, first Divine Orb, level 90', goals: [{ text: 'Finish the campaign', target: 1 }, { text: 'Find your first Divine Orb', target: 1 }, { text: 'Get all 8 ascendancy points', target: 8 }, { text: 'Reach level 90', target: 1 }] },
    { name: 'Endgame', hint: 'Atlas and bosses', goals: [{ text: 'Complete the atlas', target: 1 }, { text: 'Kill a pinnacle boss', target: 1 }, { text: 'Get a 6-link', target: 1 }] },
    { name: 'Rich', hint: 'Currency goals', goals: [{ text: 'Find your first Divine Orb', target: 1 }, { text: 'Earn divines', target: 50 }] }
  ],
  poe2: [
    { name: 'League start', hint: 'The first days: campaign, first Divine Orb, level 90', goals: [{ text: 'Finish the campaign', target: 1 }, { text: 'Find your first Divine Orb', target: 1 }, { text: 'Get all 8 ascendancy points', target: 8 }, { text: 'Reach level 90', target: 1 }] },
    { name: 'Endgame', hint: 'Atlas and bosses', goals: [{ text: 'Reach the endgame', target: 1 }, { text: 'Kill a pinnacle boss', target: 1 }] },
    { name: 'Rich', hint: 'Currency goals', goals: [{ text: 'Find your first Divine Orb', target: 1 }, { text: 'Earn divines', target: 50 }] }
  ]
}

// eslint-disable-next-line no-control-regex
const str = (v: unknown, max: number) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : ''
const count = (v: unknown, max: number) => typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(max, Math.floor(v)) : 0
const ID_RE = /^[a-z0-9-]{1,40}$/

// the same goal written by different friends gets the same id
export function goalId (text: string, target: number): string {
  const slug = str(text, MAX_TEXT).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32) || 'goal'
  return target > 1 ? `${slug}-${target}`.slice(0, 40) : slug
}

export function makeGoal (text: string, target: number): Goal | null {
  const t = str(text, MAX_TEXT)
  if (!t) return null
  const n = Math.max(1, count(target, MAX_TARGET))
  return { id: goalId(t, n), text: t, target: n }
}

export function readGoals (v: unknown): Goal[] {
  if (!Array.isArray(v)) return []
  const out: Goal[] = []
  const seen = new Set<string>()
  for (const g of v.slice(0, MAX_GOALS * 2)) {
    if (!g || typeof g !== 'object') continue
    const rec = g as Record<string, unknown>
    const made = makeGoal(rec.text as string, rec.target as number)
    if (!made) continue
    const id = typeof rec.id === 'string' && ID_RE.test(rec.id) ? rec.id : made.id
    if (seen.has(id)) continue
    seen.add(id)
    out.push({ ...made, id })
    if (out.length >= MAX_GOALS) break
  }
  return out
}

export function readProgress (v: unknown, goals: Goal[]): Record<string, number> {
  const out: Record<string, number> = {}
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out
  for (const g of goals) {
    const n = count((v as Record<string, unknown>)[g.id], g.target)
    if (n) out[g.id] = n
  }
  return out
}

export function emptyBoard (): GoalBoard {
  return { goals: [], mine: {}, pasted: {} }
}

export function readBoard (v: unknown): GoalBoard {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return emptyBoard()
  const rec = v as Record<string, unknown>
  const goals = readGoals(rec.goals)
  const pasted: GoalBoard['pasted'] = {}
  if (rec.pasted && typeof rec.pasted === 'object' && !Array.isArray(rec.pasted)) {
    for (const [name, p] of Object.entries(rec.pasted as Record<string, unknown>).slice(0, MAX_PLAYERS)) {
      const player = str(name, 40)
      if (!player || !p || typeof p !== 'object') continue
      const pr = p as Record<string, unknown>
      pasted[player] = { at: count(pr.at, Number.MAX_SAFE_INTEGER), progress: readProgress(pr.progress, goals) }
    }
  }
  return { goals, mine: readProgress(rec.mine, goals), pasted }
}

// ---- editing (each returns a new board) --------------------------------------

export function addGoal (b: GoalBoard, text: string, target: number): GoalBoard {
  const g = makeGoal(text, target)
  if (!g || b.goals.length >= MAX_GOALS || b.goals.some(x => x.id === g.id)) return b
  return { ...b, goals: [...b.goals, g] }
}

// 100 ideas #66: adds a set's goals you don't have yet (up to the limit)
export function addGoalSet (b: GoalBoard, set: GoalSet): GoalBoard {
  let next = b
  for (const g of set.goals) next = addGoal(next, g.text, g.target)
  return next
}
// how many of a set's goals are not on the board yet
export function setMissing (b: GoalBoard, set: GoalSet): number {
  return set.goals.filter(g => { const m = makeGoal(g.text, g.target); return m && !b.goals.some(x => x.id === m.id) }).length
}

export function removeGoal (b: GoalBoard, id: string): GoalBoard {
  const strip = (p: Record<string, number>) => Object.fromEntries(Object.entries(p).filter(([k]) => k !== id))
  return {
    goals: b.goals.filter(g => g.id !== id),
    mine: strip(b.mine),
    pasted: Object.fromEntries(Object.entries(b.pasted).map(([k, v]) => [k, { ...v, progress: strip(v.progress) }]))
  }
}

export function setProgress (b: GoalBoard, id: string, value: number): GoalBoard {
  const g = b.goals.find(x => x.id === id)
  if (!g) return b
  const n = Math.max(0, Math.min(g.target, Math.floor(Number.isFinite(value) ? value : 0)))
  const mine = Object.fromEntries(Object.entries(b.mine).filter(([k]) => k !== id))
  if (n) mine[id] = n
  return { ...b, mine }
}

export function forgetPlayer (b: GoalBoard, player: string): GoalBoard {
  return { ...b, pasted: Object.fromEntries(Object.entries(b.pasted).filter(([k]) => k !== player)) }
}

// ---- sharing -------------------------------------------------------------------

export function shareOf (b: GoalBoard, game: GoalGame, league: string, player: string, at: number): GoalShare {
  return { game, league: str(league, 60), player: str(player, 40), goals: b.goals, progress: b.mine, at }
}

// one line, safe to paste in game chat, Discord or a message
export function encodeShare (s: GoalShare): string {
  const json = JSON.stringify(s)
  const b64 = btoa(String.fromCharCode(...new TextEncoder().encode(json)))
  return SHARE_PREFIX + b64
}

export function readShare (d: unknown): GoalShare | null {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null
  const rec = d as Record<string, unknown>
  const goals = readGoals(rec.goals)
  if (!goals.length) return null
  return {
    game: rec.game === 'poe2' ? 'poe2' : 'poe1',
    league: str(rec.league, 60),
    player: str(rec.player, 40),
    goals,
    progress: readProgress(rec.progress, goals),
    at: count(rec.at, Number.MAX_SAFE_INTEGER)
  }
}

export function decodeShare (text: string): GoalShare | null {
  const i = text.indexOf(SHARE_PREFIX)
  if (i < 0) return null
  const m = /^[A-Za-z0-9+/=]{1,40000}/.exec(text.slice(i + SHARE_PREFIX.length))
  if (!m) return null
  try {
    const bin = atob(m[0])
    const bytes = Uint8Array.from(bin, c => c.charCodeAt(0))
    return readShare(JSON.parse(new TextDecoder().decode(bytes)))
  } catch { return null }
}

// adds the friend's goals you don't have yet (up to the limit) and keeps their progress
export function importShare (b: GoalBoard, s: GoalShare, fallbackName: string): { board: GoalBoard, added: number, player: string } {
  let goals = b.goals
  let added = 0
  for (const g of s.goals) {
    if (goals.length >= MAX_GOALS) break
    if (goals.some(x => x.id === g.id)) continue
    goals = [...goals, g]
    added++
  }
  const player = s.player || fallbackName
  const pasted = { ...b.pasted, [player]: { at: s.at, progress: readProgress(s.progress, goals) } }
  return { board: { ...b, goals, pasted }, added, player }
}

// ---- the board -----------------------------------------------------------------

export interface PlayerProgress { player: string, own: boolean, value: number, at: number, source: 'you' | 'group' | 'pasted' }
export interface GoalRow extends Goal {
  players: PlayerProgress[]
  // players who finished it / everyone with this goal on their board
  done: number
  total: number
}

// your goals, each with everyone's progress; group files win over pasted strings
// for the same player (newer data). Friends' goals you don't track are listed apart.
export function goalTable (
  b: GoalBoard,
  shares: Array<GoalShare & { own: boolean }>,
  game: GoalGame,
  league: string,
  now: number
): { rows: GoalRow[], others: Array<Goal & { players: string[] }> } {
  const sameLeague = (l: string) => !league || !l || l === league
  const friends = new Map<string, { goals: Goal[], progress: Record<string, number>, at: number, source: 'group' | 'pasted' }>()
  for (const [player, p] of Object.entries(b.pasted)) {
    friends.set(player.toLowerCase(), { goals: b.goals, progress: p.progress, at: p.at, source: 'pasted' })
  }
  for (const s of shares) {
    if (s.own || s.game !== game || !sameLeague(s.league) || !s.player) continue
    const key = s.player.toLowerCase()
    const old = friends.get(key)
    if (old && old.at > s.at) continue
    friends.set(key, { goals: s.goals, progress: s.progress, at: s.at, source: 'group' })
  }
  const names = new Map<string, string>()
  for (const p of Object.keys(b.pasted)) names.set(p.toLowerCase(), p)
  for (const s of shares) if (!s.own && s.player) names.set(s.player.toLowerCase(), s.player)

  const rows: GoalRow[] = b.goals.map(g => {
    const players: PlayerProgress[] = [{ player: 'You', own: true, value: b.mine[g.id] ?? 0, at: now, source: 'you' }]
    for (const [key, f] of friends) {
      if (f.source === 'group' && !f.goals.some(x => x.id === g.id)) continue
      players.push({ player: names.get(key) ?? key, own: false, value: Math.min(g.target, f.progress[g.id] ?? 0), at: f.at, source: f.source })
    }
    players.sort((a, c) => Number(c.own) - Number(a.own) || c.value - a.value || a.player.localeCompare(c.player))
    return { ...g, players, done: players.filter(p => p.value >= g.target).length, total: players.length }
  })

  const mineIds = new Set(b.goals.map(g => g.id))
  const otherMap = new Map<string, Goal & { players: string[] }>()
  for (const [key, f] of friends) {
    if (f.source !== 'group') continue
    for (const g of f.goals) {
      if (mineIds.has(g.id)) continue
      const o = otherMap.get(g.id) ?? { ...g, players: [] }
      o.players.push(names.get(key) ?? key)
      otherMap.set(g.id, o)
    }
  }
  const others = [...otherMap.values()].sort((a, c) => c.players.length - a.players.length || a.text.localeCompare(c.text))
  return { rows, others }
}

export function pct (value: number, target: number): number {
  return target > 0 ? Math.round(Math.min(1, value / target) * 100) : 0
}
