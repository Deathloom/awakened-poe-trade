// Deathloom fork: character levels from Client.txt ("<name> (<class>) is now
// level N"). The overlay window records them (it runs as long as Orbhoarder
// does); the Orbhoarder window reads them for the levelling planner. Party
// members' level-ups show up too, so every name is kept and the player picks
// theirs (the most recent one by default). Nothing is sent anywhere.

import { Host } from '@/web/background/IPC'
import { AppConfig } from '@/web/Config'
import { gameKey } from '../game-storage'
import { parseLogLine, whisperOf } from './game-log'
import { applySessionLines, loadPlaySession, savePlaySession } from './play-session'
import { checkSessionReminder } from './session-reminder'
import { applyWhispers, loadSellers, saveSellers, type WhisperEvent } from './seller-memory'
import { afterReady } from './lazy-data'
import { loadPaceStore, savePaceStore, syncRuns } from './pace-log'
import { labOnArea, labOnIzaro, labOnTrialDone, isIzaroDefeat, type LabProgress } from './lab-helper'
import { applyBattleLines, loadBattles, saveBattles } from '../cheats/conquerors-battles'
import { loadState } from '../cheats/conquerors'
import { applyZoneLines, loadZoneDeaths, saveZoneDeaths } from './zone-deaths'
import { STEPS, loadRoute, loadCampaignStep, actFromAreaCode, findStep, onlyActive, isEndgameArea } from './campaign-route'

export interface CharLevel { name: string, cls: string, level: number, at: number }
// Campaign progress from Client.txt, per character: quest rewards received and
// bosses met. Quest hand-ins aren't in the log; a received passive / respec
// point ticks the nearest such quest on the guide's route.
export interface CharProgress extends LabProgress {
  // first level-up seen (2 = followed from the start, so the counts are complete)
  firstLevel: number
  passives: number
  respec: number
  // quest names (route) ticked by a received point
  quests: string[]
  // boss names (route kill lines) whose dialogue was seen
  bosses: string[]
  // /passives listed these quests (exact; replaces the ticks from received points)
  questsExact?: boolean
  // passives taken, by name (count; refunds subtract). Followed from level 2 = complete
  alloc?: Record<string, number>
  atlasPoints?: number
  deaths?: number
  deathsByAct?: Record<string, number>
  // time per act (ms between zone changes, gaps over 20 min not counted)
  actMs?: Record<string, number>
  // the game's own count from /passives, and how many allocations the log had counted then:
  // passives taken now = allocated + allocations since (exact, masteries included)
  passivesSnap?: { total: number, allocated: number, logCount: number }
  // campaign time (sum of actMs, acts 1-10) when the act was first entered: the act splits
  splits?: Record<string, number>
  kitava?: Array<'cruel' | 'merciless'>
  // has been in an atlas map (campaign done, for the guide)
  endgame?: boolean
  // Q8 pace log: PC time of the level 2 level-up, and the campaign time (ms)
  // each level was reached (only for characters followed from level 2)
  startAt?: number
  levelAt?: Record<string, number>
  // where the character was and since when (for the act timer)
  lastAct?: number
  lastAt?: number
}

// Not per character (nothing in the log says whose it is)
export interface SessionInfo {
  afk: boolean
  disconnects: number
  loadingSeconds: number
  loadingCount: number
}
// review 12 Dec 2026: per game (gameKey); listeners compare with gameKey(SESSION_KEY)
export const SESSION_KEY = 'deathloom.session.v1'
export function loadSession (): SessionInfo {
  try {
    const raw = JSON.parse(localStorage.getItem(gameKey(SESSION_KEY)) ?? 'null')
    if (raw && typeof raw === 'object') return { afk: !!raw.afk, disconnects: raw.disconnects || 0, loadingSeconds: raw.loadingSeconds || 0, loadingCount: raw.loadingCount || 0 }
  } catch {}
  return { afk: false, disconnects: 0, loadingSeconds: 0, loadingCount: 0 }
}
function saveSession (v: SessionInfo) {
  try { localStorage.setItem(gameKey(SESSION_KEY), JSON.stringify(v)) } catch {}
}
export interface CharLevels {
  chars: CharLevel[]
  // the player's pick; '' = most recent level-up
  selected: string
  // level typed in by the player for the selected character (null = from Client.txt)
  manual: { name: string, level: number } | null
  // quest passive points typed in (null = from the game log or the campaign guide)
  questPoints: number | null
  progress: Record<string, CharProgress>
  // Atlas passives taken, by name (count; refunds subtract). The atlas is the
  // account's, not a character's; only what's allocated while Orbhoarder runs
  atlas?: Record<string, number>
}

// review 12 Dec 2026: per game, so PoE1 and PoE2 characters don't mix (listeners
// compare with gameKey(CHAR_LEVELS_KEY))
export const CHAR_LEVELS_KEY = 'deathloom.char-levels.v1'
const MAX_CHARS = 20

export function loadCharLevels (): CharLevels {
  const empty: CharLevels = { chars: [], selected: '', manual: null, questPoints: null, progress: {} }
  try {
    const raw = JSON.parse(localStorage.getItem(gameKey(CHAR_LEVELS_KEY)) ?? 'null')
    if (!raw || !Array.isArray(raw.chars)) return empty
    return {
      chars: raw.chars.filter((c: Partial<CharLevel> | null) => typeof c?.name === 'string' && Number.isFinite(c.level)).slice(0, MAX_CHARS),
      selected: typeof raw.selected === 'string' ? raw.selected : '',
      manual: raw.manual && typeof raw.manual.name === 'string' && Number.isFinite(raw.manual.level) ? raw.manual : null,
      questPoints: Number.isFinite(raw.questPoints) ? raw.questPoints : null,
      progress: raw.progress && typeof raw.progress === 'object' ? raw.progress : {},
      atlas: raw.atlas && typeof raw.atlas === 'object' ? raw.atlas : undefined
    }
  } catch { return empty }
}

export function saveCharLevels (v: CharLevels) {
  try { localStorage.setItem(gameKey(CHAR_LEVELS_KEY), JSON.stringify(v)) } catch {}
  // Q8: fresh starts are kept as pace runs (outlive the 20-character list)
  try {
    const pace = loadPaceStore()
    const next = syncRuns(pace, v)
    if (next !== pace) savePaceStore(next)
  } catch {}
}

export function recordLevel (v: CharLevels, name: string, cls: string, level: number, at = Date.now()): CharLevels {
  const chars = [{ name, cls, level, at }, ...v.chars.filter(c => c.name !== name)]
    .sort((a, b) => b.at - a.at).slice(0, MAX_CHARS)
  // a real level-up replaces a level typed in for that character
  const manual = v.manual?.name === name ? null : v.manual
  // keep the store small: progress only for known characters
  const progress = Object.fromEntries(Object.entries(v.progress).filter(([key]) => !key || chars.some(c => c.name === key)))
  progress[name] ??= emptyProgress(level)
  return { ...v, chars, manual, progress }
}

// The character the planner follows and its level
export function currentChar (v: CharLevels): { name: string, cls: string, level: number, manual: boolean } | null {
  const ch = (v.selected && v.chars.find(c => c.name === v.selected)) || v.chars[0]
  const name = ch?.name ?? v.manual?.name ?? ''
  if (v.manual && v.manual.name === name) {
    return { name, cls: ch?.cls ?? '', level: v.manual.level, manual: true }
  }
  return ch ? { name: ch.name, cls: ch.cls, level: ch.level, manual: false } : null
}

function emptyProgress (firstLevel: number): CharProgress {
  return { firstLevel, passives: 0, respec: 0, quests: [], bosses: [] }
}

// Progress of the character the planner follows ('' before any level-up is seen)
export function progressOf (v: CharLevels, name: string | undefined): CharProgress | null {
  return v.progress[name ?? ''] ?? null
}

// A quest passive / respec point arrived: tick the first quest on the route up
// to a few steps past the guide's position that gives one and isn't ticked yet
// returns the points that quest gives (0: nothing to tick)
function tickQuest (p: CharProgress, kind: 'passive' | 'respec', guideIndex: number): number {
  const end = Math.min(STEPS.length, guideIndex + 4)
  for (let i = 0; i < end; i++) {
    if (!onlyActive(STEPS[i].only)) continue
    for (const t of STEPS[i].tasks) {
      if (!onlyActive(t.only)) continue
      for (const part of t.parts) {
        if (typeof part === 'string' || part.k !== 'quest') continue
        const name = String(part.v)
        const gives = kind === 'passive' ? (part.passive ?? 0) > 0 : (part.respec ?? 0) > 0 && !part.passive
        if (gives && !p.quests.includes(name)) {
          p.quests.push(name)
          return kind === 'passive' ? part.passive ?? 1 : part.respec ?? 2
        }
      }
    }
  }
  return 0
}

// "Brutus, the Warden: …" -> route kill "Brutus, Lord Incarcerator" near the guide's position
function tickBoss (p: CharProgress, speaker: string, guideIndex: number) {
  const key = speaker.split(',')[0].trim().toLowerCase()
  if (key.length < 4) return
  for (let i = Math.max(0, guideIndex - 2); i < Math.min(STEPS.length, guideIndex + 5); i++) {
    for (const t of STEPS[i].tasks) {
      for (const part of t.parts) {
        if (typeof part === 'string' || (part.k !== 'kill' && part.k !== 'arena')) continue
        const name = String(part.v)
        if (name.toLowerCase().startsWith(key) && !p.bosses.includes(name)) {
          p.bosses.push(name)
          if (p.bosses.length > 80) p.bosses.shift()
          return
        }
      }
    }
  }
}

const ACT_GAP_MS = 20 * 60 * 1000
// /passives list being read (its lines can arrive in more than one batch)
let passivesList: string[] | null = null

// "2026/11/14 10:18:03 …" (local time of the PC)
function lineTime (line: string): number | null {
  const m = line.match(/^(\d{4})\/(\d\d)\/(\d\d) (\d\d):(\d\d):(\d\d)/)
  if (!m) return null
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime()
}

// Rebuild every character's progress from the whole Client.txt (button in the
// levelling planner): replays the lines with a guide position per character,
// so counts and ticks are complete for characters made since the log started.
export function rebuildFromLog (current: CharLevels, lines: string[], lang: string): CharLevels {
  let v: CharLevels = { ...current, chars: [], progress: {} }
  const guide = new Map<string, number>()
  let act: number | null = null
  for (const line of lines) {
    const ev = parseLogLine(line, lang)
    if (ev?.type === 'level' && ev.level <= 2) guide.set(ev.char, 0)
    const name = currentChar(v)?.name ?? ''
    if (ev?.type === 'area') act = actFromAreaCode(ev.code)
    if (ev?.type === 'zone') {
      const j = findStep(ev.name, guide.get(name) ?? 0, act)
      if (j >= 0) guide.set(name, j)
    }
    v = applyLogLines(v, [line], lang, guide.get(name) ?? 0) ?? v
  }
  // keep the player's own choices
  // atlas kept as it was: the whole log spans leagues, and a new league's empty
  // atlas leaves no line in it
  return { ...v, selected: current.selected, manual: current.manual, questPoints: current.questPoints, atlas: current.atlas }
}

// campaign time so far: time in acts 1-10
export function campaignMs (p: Pick<CharProgress, 'actMs'>): number {
  return Object.entries(p.actMs ?? {}).filter(([a]) => Number(a) >= 1 && Number(a) <= 10).reduce((n, [, ms]) => n + ms, 0)
}

// Client.txt lines -> updated store (null: nothing changed)
export function applyLogLines (start: CharLevels, lines: string[], lang: string, guideIndex = loadCampaignStep(), session?: SessionInfo, now = Date.now()): CharLevels | null {
  let v: CharLevels | null = null
  const prog = () => {
    v ??= { ...start, progress: { ...start.progress } }
    const name = currentChar(v)?.name ?? ''
    const p = v.progress[name] = { ...(v.progress[name] ?? emptyProgress(name ? 99 : 1)) }
    return p
  }
  for (const line of lines) {
    const ev = parseLogLine(line, lang)
    if (!ev) continue
    const ts = lineTime(line) ?? now
    // /passives: the quest lines follow the header; anything else ends the list
    if (passivesList && ev.type !== 'passiveFrom') {
      const p = prog()
      p.quests = passivesList
      p.questsExact = true
      passivesList = null
    }
    if (ev.type === 'level') {
      // a lower level than we have for this name: the character was deleted and
      // made again with the same name. Its old progress would make the new run
      // share the old one's start, splits and level times, so start afresh.
      const base = v ?? start
      const known = base.chars.find(c => c.name === ev.char)
      if (known && known.level > ev.level && base.progress[ev.char]) {
        const progress = Object.fromEntries(Object.entries(base.progress).filter(([k]) => k !== ev.char))
        v = { ...base, progress }
      }
      v = recordLevel(v ?? start, ev.char, ev.cls, ev.level)
      // Q8 pace log: campaign time at each level, for characters followed from level 2
      const lp = v.progress[ev.char]
      if (lp && lp.firstLevel <= 2 && !lp.endgame && ev.level <= 100) {
        const live = lp.lastAct && lp.lastAct <= 10 && lp.lastAt && ts > lp.lastAt && ts - lp.lastAt < ACT_GAP_MS ? ts - lp.lastAt : 0
        v.progress[ev.char] = {
          ...lp,
          startAt: lp.startAt ?? (ev.level === 2 ? ts : undefined),
          levelAt: { ...lp.levelAt, [ev.level]: lp.levelAt?.[ev.level] ?? campaignMs(lp) + live }
        }
      }
    } else if (ev.type === 'passivesTotal') {
      const p = prog()
      p.passivesSnap = { total: ev.total, allocated: ev.allocated, logCount: Object.values(p.alloc ?? {}).reduce((n, c) => n + c, 0) }
    } else if (ev.type === 'passivesList') {
      passivesList = []
      prog().passives = ev.total
    } else if (ev.type === 'passiveFrom') {
      if (passivesList) passivesList.push(ev.quest)
    } else if (ev.type === 'passiveAlloc') {
      if (ev.atlas) {
        v ??= { ...start, progress: { ...start.progress } }
        const atlas = { ...(v.atlas ?? {}) }
        atlas[ev.name] = Math.max(0, (atlas[ev.name] ?? 0) + (ev.on ? 1 : -1))
        v.atlas = atlas
        continue
      }
      const p = prog()
      const alloc = { ...(p.alloc ?? {}) }
      alloc[ev.name] = Math.max(0, (alloc[ev.name] ?? 0) + (ev.on ? 1 : -1))
      p.alloc = alloc
    } else if (ev.type === 'death') {
      // only our character's deaths (party members die too)
      const cur = currentChar(v ?? start)?.name
      if (cur && ev.char !== cur) continue
      const p = prog()
      p.deaths = (p.deaths ?? 0) + 1
      if (p.lastAct) p.deathsByAct = { ...p.deathsByAct, [p.lastAct]: (p.deathsByAct?.[p.lastAct] ?? 0) + 1 }
    } else if (ev.type === 'kitava') {
      const p = prog()
      if (!p.kitava?.includes(ev.which)) p.kitava = [...(p.kitava ?? []), ev.which]
    } else if (ev.type === 'atlasPoint') {
      const p = prog()
      p.atlasPoints = (p.atlasPoints ?? 0) + ev.count
    } else if (ev.type === 'area') {
      // act timer: time between zone changes goes to the act you were in
      const act = actFromAreaCode(ev.code)
      const p = prog()
      if (p.lastAct && p.lastAt && ts - p.lastAt < ACT_GAP_MS && ts > p.lastAt) {
        p.actMs = { ...p.actMs, [p.lastAct]: (p.actMs?.[p.lastAct] ?? 0) + (ts - p.lastAt) }
      }
      // first time in this act: its split is the campaign time so far
      if (act && act >= 1 && act <= 10 && p.splits?.[act] == null) {
        p.splits = { ...p.splits, [act]: campaignMs(p) }
      }
      if (isEndgameArea(ev.code)) p.endgame = true
      // Labyrinth helper (Q7): trial zone / lab you're in
      labOnArea(p, ev.code, ev.level, ts)
      p.lastAct = act ?? undefined
      p.lastAt = ts
    } else if (ev.type === 'trialDone') {
      const cur = v ?? start
      const p0 = cur.progress[currentChar(cur)?.name ?? '']
      // only touch the store when it ticks something (else nothing to save)
      if (p0?.lastArea && labOnTrialDone({ ...p0 })) labOnTrialDone(prog())
    } else if (session && ev.type === 'afk') {
      session.afk = ev.on
    } else if (session && ev.type === 'disconnect') {
      session.disconnects++
    } else if (session && ev.type === 'loading') {
      session.loadingSeconds += ev.seconds
      session.loadingCount++
    } else if (ev.type === 'questPoint' || ev.type === 'speech') {
      const p = prog()
      if (ev.type === 'questPoint') {
        if (ev.kind === 'passive') p.passives += ev.count
        else p.respec += ev.count
        // single respec points come from elsewhere; quests give 2
        if (ev.kind === 'respec' && ev.count < 2) continue
        // one quest can give 2 points (An End to Hunger; respec quests give 2)
        let left = ev.count
        while (left > 0) {
          const got = tickQuest(p, ev.kind, guideIndex)
          if (!got) break
          left -= got
        }
      } else {
        if (isIzaroDefeat(ev.speaker, ev.text)) labOnIzaro(p, ts)
        tickBoss(p, ev.speaker, guideIndex)
      }
    }
  }
  // the list may continue in the next batch of lines: store what we have so far
  if (passivesList) {
    const p = prog()
    p.quests = [...passivesList]
    p.questsExact = true
  }
  return v
}

// Called once in the overlay window. The campaign route is loaded on first
// need (F4): log lines wait for it (in order), so quest and boss ticks and the
// guide position use the route. If it can't be loaded, levels etc. still count.
export function startLevelRecorder () {
  const recordNow = (e: { lines: string[] }) => {
    const session = loadSession()
    const before = JSON.stringify(session)
    const v = applyLogLines(loadCharLevels(), e.lines, AppConfig().language, loadCampaignStep(), session)
    if (v) saveCharLevels(v)
    if (JSON.stringify(session) !== before) saveSession(session)
    const levels = v ?? loadCharLevels()
    const play = applySessionLines(loadPlaySession(), e.lines, AppConfig().language, currentChar(levels)?.name ?? '')
    if (play) savePlaySession(play)
    // 22 Dec ideas #15: optional break reminder
    checkSessionReminder(() => play ?? loadPlaySession())
    // 22 Dec ideas #5: buy whispers you sent, and whether the seller wrote back
    const wEvents: WhisperEvent[] = []
    for (const line of e.lines) {
      const w = whisperOf(line)
      if (!w) continue
      const at = lineTime(line) ?? Date.now()
      if (w.direction === 'from') { wEvents.push({ kind: 'reply', char: w.char, at }); continue }
      const ev = parseLogLine(line, AppConfig().language)
      if (ev?.type === 'trade' && ev.direction === 'to') wEvents.push({ kind: 'ask', char: ev.char, item: ev.item, at })
    }
    if (wEvents.length) {
      const sellers = applyWhispers(loadSellers(), wEvents)
      if (sellers) saveSellers(sellers)
    }
    // where you die, per league (backlog items 16 and 20)
    const zones = applyZoneLines(loadZoneDeaths(), e.lines, AppConfig().language, currentChar(levels)?.name ?? '', AppConfig().leagueId ?? '')
    if (zones) saveZoneDeaths(zones)
    // PoE2 Conquerors battles (backlog item 1)
    const battles = applyBattleLines(loadBattles(), e.lines, AppConfig().language, Date.now(), loadState().faction)
    if (battles) saveBattles(battles)
  }
  const record = afterReady(loadRoute(), recordNow)
  Host.onEvent('MAIN->CLIENT::game-log', record)
  // lines written while Orbhoarder was closed (an update or restart): levels,
  // passives and atlas allocations made meanwhile still count
  Host.onEvent('MAIN->CLIENT::game-log-catchup', record)
  Host.sendEvent({ name: 'CLIENT->MAIN::game-log-catchup', payload: {} })
}
