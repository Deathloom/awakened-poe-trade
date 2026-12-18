// Deathloom fork (13 Dec 2026, Gerhard's "build them all"): PoE2 Conquerors of Wraeclast
// helper. Pure logic over public/data/poe2/conquerors.json (built from the game data by
// tools/gen-conquerors.mjs). The counter maths only uses rules the game states in its own
// troop property text (e.g. "Deals 100% more Damage to Beasts"); placement effects
// (adjacent, aligned, in front) and anything the data doesn't label are left out and
// said so in the app.

export type Sure = 'game' | 'checked' | 'inferred' | 'unknown'

export interface CqFaction { i: number, id: string, name: string, town: string | null, description: string | null, castle: boolean }
export interface CqTag { i: number, id: string, name: string }
export interface CqProperty { i: number, id: string, name: string, text: string | null, tag: number | null, element: 'fire' | 'cold' | 'lightning' | null }
export interface CqTroop {
  i: number
  id: string
  name: string
  description: string | null
  faction: number
  veterancy: string | null
  power: number
  life: number | null
  damage: number | null
  tags: number[]
  // 0 fire, 1 cold, 2 lightning, 3 physical
  resist: number[]
  vuln: number[]
  props: number[]
  from: number | null
  bastionGold: number | null
  atlasGold: number | null
  jade: number | null
}
export interface CqBattle { i: number, id: string, name: string, description: string | null, chapter: number | null, step: number | null, enemies: Array<{ troop: number, n: number, front: boolean, wave: number }> }
export interface CqBuilding { i: number, id: string, name: string, faction: number, troop: number | null, description: string | null, cost: number, requires: number | null, alsoLinked: number[], resource: number | null, stats: Array<{ id: string, value: number | null }> }
export interface CqCommander { i: number, name: string, title: string | null, army: string | null }
export interface CqCurrency { i: number, name: string, kind: 'forgemark' | 'upgrading' | 'bloodmark', group: string | null, itemClasses: string[], numbers: number[], order: number }
export interface CqData {
  v: number
  patch: string
  schemaCreatedAt: number
  fields: Record<string, Sure>
  factions: CqFaction[]
  tags: CqTag[]
  resistances: string[]
  properties: CqProperty[]
  troops: CqTroop[]
  advantages: Array<[number, number]>
  battles: CqBattle[]
  buildings: CqBuilding[]
  commanders: CqCommander[]
  currencies: CqCurrency[]
  // idea 4 (17 Dec 2026): what changed at the last patch, written by tools/conquerors-diff.mjs
  changes?: CqChanges
}

export interface CqChange { kind: 'troop' | 'building' | 'summary', name: string, what: string, from?: number | null, to?: number | null, ratio?: number }
export interface CqChanges { from: string | null, to: string | null, total: number, list: CqChange[] }

// one line per change, in the same words as the data job's pull request
export function changeLine (c: CqChange): string {
  if (c.kind === 'summary') return `${c.what}: ${c.ratio === 0.5 ? 'halved' : c.ratio === 2 ? 'doubled' : `× ${c.ratio ?? '?'}`} for ${c.name}`
  if (c.from === undefined) return `${c.name}: ${c.what}`
  const fmt = (v: number | null | undefined) => v == null ? 'none' : String(v)
  return `${c.name}: ${c.what} ${fmt(c.from)} → ${fmt(c.to)}`
}
export function changesOf (d: CqData): CqChanges | null {
  const c = d.changes
  if (!c || !Array.isArray(c.list) || !c.list.length || c.to !== d.patch) return null
  return { ...c, list: c.list.filter(x => x && typeof x.name === 'string' && typeof x.what === 'string') }
}

export const DATA_PATH = 'data/poe2/conquerors.json'

// the shape guard: a file that doesn't look like ours is not used
export function isCqData (x: unknown): x is CqData {
  const d = x as CqData
  if (!(d != null && d.v === 1 && Array.isArray(d.troops) && Array.isArray(d.properties) && Array.isArray(d.tags) &&
    Array.isArray(d.battles) && Array.isArray(d.buildings) && Array.isArray(d.factions) && Array.isArray(d.currencies))) return false
  // a refreshed copy must hold real numbers where the scores need them, or it's ignored
  const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v)
  return d.troops.length > 0 && d.troops.every(t => t != null && typeof t.name === 'string' && num(t.power) &&
    (t.life == null || num(t.life)) && (t.damage == null || num(t.damage)) &&
    Array.isArray(t.tags) && Array.isArray(t.props) && Array.isArray(t.resist) && Array.isArray(t.vuln)) &&
    d.buildings.every(b => b != null && typeof b.name === 'string' && num(b.cost))
}

const RANGED_TAG = 0
const ELEMENTS = ['fire', 'cold', 'lightning', 'physical'] as const
export type Element = typeof ELEMENTS[number]

function hasProp (d: CqData, t: CqTroop, id: string) {
  return t.props.some(p => d.properties[p]?.id === id)
}

export function troopElement (d: CqData, t: CqTroop): Element {
  for (const p of t.props) {
    const e = d.properties[p]?.element
    if (e) return e
  }
  return 'physical'
}

export function hitsPerAttack (d: CqData, t: CqTroop) {
  return hasProp(d, t, 'HitsTwice') ? 2 : 1
}

export interface Hit { mult: number, notes: string[] }

// how much of its damage `att` deals to `def`, by the property texts:
// effective against a tag ×2, element vs vulnerable ×2 / resistant ×0.5,
// Blocks Ranged 75% less from ranged, Sturdy 50% less physical, Intangible 90% less
// physical, Immunity to Unholy Magic vs Unholy Magic ×0.
export function hitMultiplier (d: CqData, att: CqTroop, def: CqTroop): Hit {
  let mult = 1
  const notes: string[] = []
  for (const p of att.props) {
    const prop = d.properties[p]
    if (prop?.id.startsWith('Effective') && prop.tag != null && def.tags.includes(prop.tag)) {
      mult *= 2
      notes.push(prop.name)
    }
  }
  const el = troopElement(d, att)
  const ei = ELEMENTS.indexOf(el)
  if (el !== 'physical') {
    if (def.vuln.includes(ei)) { mult *= 2; notes.push(`${cap(el)} vs vulnerable`) }
    if (def.resist.includes(ei)) { mult *= 0.5; notes.push(`${cap(el)} vs resistant`) }
  } else {
    if (hasProp(d, def, 'Intangible')) { mult *= 0.1; notes.push('Intangible target') } else if (hasProp(d, def, 'Sturdy')) { mult *= 0.5; notes.push('Sturdy target') }
    if (def.vuln.includes(3)) notes.push('target weak to Physical (size not stated)')
    if (def.resist.includes(3)) notes.push('target resists Physical (size not stated)')
  }
  if (att.tags.includes(RANGED_TAG) && hasProp(d, def, 'BlocksRanged')) { mult *= 0.25; notes.push('target blocks ranged') }
  if (hasProp(d, att, 'UnholyMagic') && hasProp(d, def, 'ImmunityUndeadMagic')) { mult = 0; notes.push('target immune to Unholy Magic') }
  return { mult, notes }
}

function cap (s: string) { return s.charAt(0).toUpperCase() + s.slice(1) }

export interface Matchup {
  out: Hit
  in: Hit
  // how much faster `a` kills `b` than `b` kills `a`, one on one (>1 = a wins)
  ratio: number | null
  // the game's own advantage list says a beats b (direction inferred)
  listed: boolean
}

export function matchup (d: CqData, a: CqTroop, b: CqTroop): Matchup {
  const out = hitMultiplier(d, a, b)
  const inn = hitMultiplier(d, b, a)
  let ratio: number | null = null
  if (a.damage != null && b.damage != null && a.life && b.life) {
    const aKills = (a.damage * hitsPerAttack(d, a) * out.mult) / b.life
    const bKills = (b.damage * hitsPerAttack(d, b) * inn.mult) / a.life
    ratio = bKills === 0 ? (aKills === 0 ? 1 : Infinity) : aKills / bKills
  }
  const listed = d.advantages.some(([x, y]) => sameTroop(d, x, a) && sameTroop(d, y, b))
  return { out, in: inn, ratio, listed }
}

// veterancy rows (Regular / Veteran / Elite) share a name; the advantage list uses one of them
function sameTroop (d: CqData, i: number, t: CqTroop) {
  return d.troops[i]?.name === t.name
}

// one row per troop name (the Regular row, or the first)
export function distinctTroops (d: CqData): CqTroop[] {
  const by = new Map<string, CqTroop>()
  for (const t of d.troops) {
    const had = by.get(t.name)
    if (!had || (had.veterancy !== 'Regular' && t.veterancy === 'Regular')) by.set(t.name, t)
  }
  return [...by.values()]
}

export function variantsOf (d: CqData, t: CqTroop) {
  return d.troops.filter(x => x.name === t.name)
}

export interface Advice { troop: CqTroop, score: number, wins: number, of: number, listed: number, notes: string[] }

// rank candidate troops against an enemy line-up: geometric mean of the ratios (each
// enemy row counts once; what its number means isn't labelled). perPower: compare the
// same Army Power on both sides (ratio × enemy power / own power), so a 40-power troop
// isn't ranked first just for being big. That scaling is Orbhoarder's estimate, not GGG's.
export function counterAdvice (d: CqData, enemies: number[], candidates: CqTroop[], perPower = true): Advice[] {
  const foes = enemies.map(i => d.troops[i]).filter((t): t is CqTroop => t != null)
  if (!foes.length) return []
  const out: Advice[] = []
  for (const c of candidates) {
    let logSum = 0
    let n = 0
    let wins = 0
    let listed = 0
    const notes = new Set<string>()
    for (const f of foes) {
      const m = matchup(d, c, f)
      if (m.ratio == null || Number.isNaN(m.ratio)) continue
      // can't hurt it (immune) or can't be hurt: count as a heavy loss or win, not a skip
      if (m.ratio === Infinity) { logSum += Math.log(100); n++; wins++; continue }
      if (m.ratio <= 0) { logSum += Math.log(0.01); n++; for (const x of m.out.notes) notes.add(x); continue }
      const r = perPower ? m.ratio * Math.max(1, f.power) / Math.max(1, c.power) : m.ratio
      logSum += Math.log(r)
      n++
      if (r > 1) wins++
      if (m.listed) listed++
      for (const x of m.out.notes) notes.add(x)
    }
    if (!n) continue
    out.push({ troop: c, score: Math.exp(logSum / n), wins, of: foes.length, listed, notes: [...notes] })
  }
  return out.sort((a, b) => b.score - a.score || a.troop.power - b.troop.power)
}

export interface FactionRow {
  faction: CqFaction
  troops: number
  elements: Element[]
  effectiveAgainst: string[]
  bestLifePerPower: CqTroop | null
  bestDamagePerPower: CqTroop | null
  buildings: number
  buildCost: number
  // campaign battles where the faction's best troop wins one on one against the line-up
  battlesCountered: number
  battles: number
  // geometric mean over the campaign battles of the faction's best counter score
  avgBest: number
}

export function factionRows (d: CqData): FactionRow[] {
  const all = distinctTroops(d)
  return d.factions.filter(f => f.i !== 0 && all.some(t => t.faction === f.i)).map(f => {
    const own = all.filter(t => t.faction === f.i)
    const per = (t: CqTroop, v: number | null) => (v ?? 0) / Math.max(1, t.power)
    const best = (k: 'life' | 'damage') => own.reduce<CqTroop | null>((b, t) => (t[k] != null && (!b || per(t, t[k]) > per(b, b[k]))) ? t : b, null)
    const elements = [...new Set(own.map(t => troopElement(d, t)))]
    const eff = new Set<string>()
    for (const t of own) for (const p of t.props) { const pr = d.properties[p]; if (pr?.id.startsWith('Effective') && pr.tag != null) eff.add(d.tags[pr.tag]?.name ?? '') }
    const bl = d.buildings.filter(b => b.faction === f.i)
    let countered = 0
    let logSum = 0
    let n = 0
    for (const b of d.battles) {
      const adv = counterAdvice(d, b.enemies.map(e => e.troop), own)
      if (!adv[0]) continue
      if (adv[0].score > 1) countered++
      logSum += Math.log(adv[0].score)
      n++
    }
    return {
      faction: f,
      troops: own.length,
      elements,
      effectiveAgainst: [...eff].filter(Boolean),
      bestLifePerPower: best('life'),
      bestDamagePerPower: best('damage'),
      buildings: bl.length,
      buildCost: bl.reduce((s, b) => s + b.cost, 0),
      battlesCountered: countered,
      battles: d.battles.length,
      avgBest: n ? Math.exp(logSum / n) : 0
    }
  })
}

// castle planner: a picked building pulls in the chain it needs (I -> II -> III)
export function withRequirements (d: CqData, picked: Iterable<number>): number[] {
  const out = new Set<number>()
  const add = (i: number, depth = 0) => {
    if (out.has(i) || depth > 50) return
    const b = d.buildings[i]
    if (!b) return
    if (b.requires != null) add(b.requires, depth + 1)
    out.add(i)
  }
  for (const i of picked) add(i)
  return [...out]
}

export interface PlanStep { building: CqBuilding, auto: boolean, linkedMissing: CqBuilding[] }

export function buildOrder (d: CqData, picked: Iterable<number>): { steps: PlanStep[], total: number } {
  const pickedSet = new Set(picked)
  const ids = withRequirements(d, pickedSet)
  const set = new Set(ids)
  // requirements come before what needs them (withRequirements already adds them first),
  // then cheaper first among independent ones
  const placed: number[] = []
  const rest = [...ids].sort((a, b) => d.buildings[a].cost - d.buildings[b].cost)
  let guard = 0
  while (rest.length && guard++ < 1000) {
    const k = rest.findIndex(i => { const r = d.buildings[i].requires; return r == null || placed.includes(r) })
    placed.push(rest.splice(k < 0 ? 0 : k, 1)[0])
  }
  const steps = placed.map(i => {
    const b = d.buildings[i]
    return { building: b, auto: !pickedSet.has(i), linkedMissing: b.alsoLinked.filter(x => !set.has(x)).map(x => d.buildings[x]).filter(Boolean) }
  })
  return { steps, total: steps.reduce((s, x) => s + x.building.cost, 0) }
}

export function currenciesFor (d: CqData, itemClass: string) {
  return d.currencies.filter(c => c.itemClasses.includes(itemClass)).sort((a, b) => a.order - b.order)
}

export function itemClassList (d: CqData) {
  return [...new Set(d.currencies.flatMap(c => c.itemClasses))].sort()
}

// saved state (this PC only; PoE2-only feature, so no per-game key)
export const STATE_KEY = 'deathloom.conquerors.v1'
export interface CqState {
  faction: number | null
  plan: number[]
  built: number[]
  commanders: Record<string, { beaten: number, note: string }>
  stash: Record<string, number>
}

export function emptyState (): CqState {
  return { faction: null, plan: [], built: [], commanders: {}, stash: {} }
}

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

export function parseState (raw: string | null): CqState {
  const s = emptyState()
  try {
    const x = JSON.parse(raw ?? 'null')
    if (!x || typeof x !== 'object') return s
    if (Number.isInteger(x.faction)) s.faction = x.faction
    const ints = (a: unknown) => Array.isArray(a) ? a.filter(n => Number.isInteger(n) && n >= 0 && n < 10000) : []
    s.plan = ints(x.plan)
    s.built = ints(x.built)
    if (x.commanders && typeof x.commanders === 'object') {
      for (const [k, v] of Object.entries(x.commanders as Record<string, { beaten?: unknown, note?: unknown } | null>)) {
        if (k.length > 60 || UNSAFE_KEYS.has(k) || !v || typeof v !== 'object') continue
        s.commanders[k] = { beaten: Math.max(0, Math.min(9999, Math.floor(Number(v.beaten) || 0))), note: String(v.note ?? '').slice(0, 300) }
      }
    }
    if (x.stash && typeof x.stash === 'object') {
      for (const [k, v] of Object.entries(x.stash as Record<string, unknown>)) {
        if (k.length > 80 || UNSAFE_KEYS.has(k)) continue
        const n = Math.floor(Number(v))
        if (Number.isFinite(n) && n > 0) s.stash[k] = Math.min(99999, n)
      }
    }
  } catch {}
  return s
}

export function loadState (): CqState {
  try { return parseState(localStorage.getItem(STATE_KEY)) } catch { return emptyState() }
}

export function saveState (s: CqState) {
  try { localStorage.setItem(STATE_KEY, JSON.stringify(s)) } catch {}
}

export function fmtRatio (r: number) {
  if (!Number.isFinite(r)) return '∞'
  return r >= 10 ? r.toFixed(0) : r.toFixed(1)
}

// Deathloom fork (17 Dec 2026): patch 1.0.0c (16 Dec) changed things our older game data
// can't show, so the helper says so for data older than '1.0.0.5'. Checked on 17 Dec:
// the 1.0.0.5 tables halve troop gold, so 1.0.0.5 is 1.0.0c. Its troop table still gives
// Veteran and Elite rows the Regular troop's Army Power, and it holds no currency names.
export const PATCH_C_DATA = '1.0.0.5'
export function patchCompare (a: string, b: string): number {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = (pa[i] || 0) - (pb[i] || 0)
    if (x) return x
  }
  return 0
}
export function staleNotes (d: CqData): string[] {
  if (!/^\d+(\.\d+)*$/.test(d.patch) || patchCompare(d.patch, PATCH_C_DATA) >= 0) return []
  const notes = ['Endgame troop gold is now half the Atlas cost shown', 'the Sanguar crafting currencies were renamed (Sanguar Resin, Thread and Oil)']
  // Veteran and Elite rows still carry the Regular troop's Army Power in the old tables
  const same = d.troops.some(t => t.veterancy === 'Veteran' && d.troops.some(r => r.veterancy === 'Regular' && r.name === t.name && r.power === t.power))
  if (same) notes.splice(1, 0, 'Veteran troops have 50% and Elite troops 100% more Army Power than shown')
  return notes
}
