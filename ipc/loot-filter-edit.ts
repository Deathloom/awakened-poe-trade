// Deathloom fork (W8 / Vlad A1): in-game loot filter editor. Hotkey on an item →
// which rule of your filter catches it → hide it, give it another tier's look, undo.
// Idea from Vlad-Linnik/awakened-poe-trade-loot-filter and guybnd/woke-poe-trade
// (both MIT); written from scratch here, no code copied.
//
// Pure helpers shared by main (checks and writes the edits) and the renderer (reads
// your filter, finds the rule); unit-tested in tests/logic.test.mjs.
//
// Your own filter file is never changed: edits are Show/Hide blocks at the top of the
// add-on "<your filter> + Orbhoarder.filter" (ipc/loot-filter.ts), and the game uses
// the first block that matches, so they win over your filter's rules.

import { isSafeItemName } from './loot-filter'

export type FilterRarity = 'Normal' | 'Magic' | 'Rare' | 'Unique'
export const RARITIES: readonly FilterRarity[] = ['Normal', 'Magic', 'Rare', 'Unique']

export interface FilterCond {
  key: string
  // '' when the line has none (means "=")
  op: string
  values: string[]
}

export interface FilterBlock {
  // 1-based line of the Show / Hide line in its file
  line: number
  vis: 'Show' | 'Hide' | 'Minimal'
  conds: FilterCond[]
  // style lines as written ("SetFontSize 45"), comments dropped
  actions: string[]
  // ends with Continue: its style applies and the game keeps looking
  cont: boolean
  // NeverSink / FilterBlade tags on the Show line ("$type->currency $tier->t1")
  type?: string
  tier?: string
  // where it comes from: your filter, or Orbhoarder's own blocks at the top of the add-on
  origin: 'filter' | 'orbhoarder'
  // Orbhoarder's edit blocks: the edit's id (from the comment line above it)
  editId?: string
  // the rule's text without comments (fnv-1a, 8 hex): a rule edit finds its rule by it
  hash: string
  // a rule edit changed it (its id)
  ruleEditId?: string
}

// 32-bit FNV-1a, 8 hex digits
export function fnv1a (s: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

const OPS = new Set(['=', '==', '!', '!=', '<', '<=', '>', '>='])
export const ACTION_KEYS = new Set([
  'SetFontSize', 'SetTextColor', 'SetBorderColor', 'SetBackgroundColor',
  'PlayAlertSound', 'PlayAlertSoundPositional', 'CustomAlertSound', 'CustomAlertSoundOptional',
  'PlayEffect', 'MinimapIcon', 'DisableDropSound', 'EnableDropSound',
  'DisableDropSoundIfAlertSound', 'EnableDropSoundIfAlertSound'
])

// text before a # that is not inside quotes
function stripComment (line: string): { body: string, comment: string } {
  let q = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (c === '"') q = !q
    else if (c === '#' && !q) return { body: line.slice(0, i), comment: line.slice(i + 1) }
  }
  return { body: line, comment: '' }
}

function tokens (s: string): string[] {
  return s.match(/"[^"]*"|\S+/g) ?? []
}

const unq = (t: string) => t.length >= 2 && t.startsWith('"') && t.endsWith('"') ? t.slice(1, -1) : t

export function parseFilter (text: string, origin: FilterBlock['origin'] = 'filter'): FilterBlock[] {
  const out: FilterBlock[] = []
  let cur: FilterBlock | null = null
  let editId: string | undefined
  let norm: string[] = []
  const close = () => { if (cur) cur.hash = fnv1a(norm.join('\n')) }
  const lines = text.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const { body, comment } = stripComment(lines[i])
    const t = tokens(body.trim())
    if (t.length && (cur || ['Show', 'Hide', 'Minimal'].includes(t[0]))) {
      if (['Show', 'Hide', 'Minimal'].includes(t[0])) { close(); norm = [] }
      norm.push(t.join(' '))
    }
    if (!t.length) {
      const m = origin === 'orbhoarder' ? comment.match(/^ Orbhoarder edit: .*\[([a-z0-9-]{1,40})\]\s*$/) : null
      editId = m ? m[1] : (comment ? editId : undefined)
      continue
    }
    const head = t[0]
    if (head === 'Show' || head === 'Hide' || head === 'Minimal') {
      cur = { line: i + 1, vis: head, conds: [], actions: [], cont: false, origin, hash: '' }
      if (editId) { cur.editId = editId; editId = undefined }
      const type = comment.match(/\$type->(\S+)/)
      const tier = comment.match(/\$tier->(\S+)/)
      if (type) cur.type = type[1]
      if (tier) cur.tier = tier[1]
      out.push(cur)
      continue
    }
    if (!cur) continue
    if (head === 'Continue') { cur.cont = true; continue }
    if (ACTION_KEYS.has(head)) { cur.actions.push(t.join(' ')); continue }
    let op = ''
    let rest = t.slice(1)
    if (rest.length && OPS.has(rest[0])) {
      op = rest[0]; rest = rest.slice(1)
    } else if (rest.length) {
      const m = rest[0].match(/^(==|!=|<=|>=|<|>|=|!)(.+)$/)
      if (m) { op = m[1]; rest = [m[2], ...rest.slice(1)] }
    }
    cur.conds.push({ key: head, op, values: rest.map(unq) })
  }
  close()
  return out
}

// What the matcher knows about the hovered item (English names, as filters use them).
// Anything left undefined is "can't tell" and makes a rule a maybe.
export interface ItemFacts {
  cls?: string
  base: string
  rarity?: FilterRarity
  ilvl?: number
  quality?: number
  // sockets: count, biggest link group, colours per link group ("RGB")
  sockets?: number
  links?: number
  socketGroups?: string[]
  stack?: number
  gemLevel?: number
  mapTier?: number
  width?: number
  height?: number
  corrupted?: boolean
  identified?: boolean
  mirrored?: boolean
  fractured?: boolean
  synthesised?: boolean
  influences?: string[]
  replica?: boolean
  transfigured?: boolean
  memoryStrands?: number
  // currency, cards, gems …: no mods at all (mod rules can't catch it)
  noMods?: boolean
  // from Client.txt ("Generating level 83 area …") or typed by the player
  areaLevel?: number
}

export type Verdict = 'yes' | 'no' | 'maybe'

function cmpNum (op: string, have: number | undefined, values: string[]): Verdict {
  if (have === undefined) return 'maybe'
  const nums = values.map(Number)
  if (!nums.length || nums.some(n => !Number.isFinite(n))) return 'maybe'
  switch (op) {
    case '': case '=': case '==': return nums.includes(have) ? 'yes' : 'no'
    case '!': case '!=': return nums.includes(have) ? 'no' : 'yes'
    case '<': return have < nums[0] ? 'yes' : 'no'
    case '<=': return have <= nums[0] ? 'yes' : 'no'
    case '>': return have > nums[0] ? 'yes' : 'no'
    case '>=': return have >= nums[0] ? 'yes' : 'no'
  }
  return 'maybe'
}

function cmpText (op: string, have: string | undefined, values: string[]): Verdict {
  if (have === undefined) return 'maybe'
  const h = have.toLowerCase()
  const vs = values.map(v => v.toLowerCase())
  switch (op) {
    case '': case '=': return vs.some(v => h.includes(v)) ? 'yes' : 'no'
    case '==': return vs.includes(h) ? 'yes' : 'no'
    case '!': return vs.some(v => h.includes(v)) ? 'no' : 'yes'
    case '!=': return vs.includes(h) ? 'no' : 'yes'
  }
  return 'maybe'
}

function cmpBool (have: boolean | undefined, values: string[]): Verdict {
  if (have === undefined) return 'maybe'
  const want = (values[0] ?? '').toLowerCase()
  if (want !== 'true' && want !== 'false') return 'maybe'
  return have === (want === 'true') ? 'yes' : 'no'
}

function cmpRarity (op: string, have: FilterRarity | undefined, values: string[]): Verdict {
  if (have === undefined) return 'maybe'
  const h = RARITIES.indexOf(have)
  const vs = values.map(v => RARITIES.findIndex(r => r.toLowerCase() === v.toLowerCase()))
  if (!vs.length || vs.some(v => v < 0)) return 'maybe'
  switch (op) {
    case '': case '=': case '==': return vs.includes(h) ? 'yes' : 'no'
    case '!': case '!=': return vs.includes(h) ? 'no' : 'yes'
    case '<': return h < vs[0] ? 'yes' : 'no'
    case '<=': return h <= vs[0] ? 'yes' : 'no'
    case '>': return h > vs[0] ? 'yes' : 'no'
    case '>=': return h >= vs[0] ? 'yes' : 'no'
  }
  return 'maybe'
}

function cmpInfluence (op: string, have: string[] | undefined, values: string[]): Verdict {
  if (have === undefined) return 'maybe'
  const h = have.map(x => x.toLowerCase())
  const vs = values.map(v => v.toLowerCase())
  if (vs.includes('none')) {
    const none = h.length === 0
    return (op === '!' || op === '!=') ? (none ? 'no' : 'yes') : (none ? 'yes' : 'no')
  }
  const hit = op === '==' ? vs.every(v => h.includes(v)) : vs.some(v => h.includes(v))
  return (op === '!' || op === '!=') ? (hit ? 'no' : 'yes') : (hit ? 'yes' : 'no')
}

// "RGB", "5RRR" (at least 5 linked with three red), "6" — a link group that has them
function cmpSocketGroup (op: string, groups: string[] | undefined, values: string[]): Verdict {
  if (groups === undefined) return 'maybe'
  if (op !== '' && op !== '=' && op !== '>=') return 'maybe'
  let any = false
  for (const v of values) {
    const m = v.toUpperCase().match(/^(\d?)([RGBWAD]*)$/)
    if (!m) return 'maybe'
    const n = m[1] ? Number(m[1]) : 0
    const need = m[2]
    if (groups.some(g => g.length >= Math.max(n, need.length) && [...'RGBWAD'].every(c =>
      need.split(c).length <= g.split(c).length))) any = true
  }
  return any ? 'yes' : 'no'
}

export function evalCond (c: FilterCond, f: ItemFacts): Verdict {
  const { op, values } = c
  switch (c.key) {
    case 'Class': return cmpText(op, f.cls, values)
    case 'BaseType': return cmpText(op, f.base, values)
    case 'Rarity': return cmpRarity(op, f.rarity, values)
    case 'ItemLevel': return cmpNum(op, f.ilvl, values)
    case 'Quality': return cmpNum(op, f.quality ?? 0, values)
    case 'Sockets': return cmpNum(op, f.sockets, values)
    case 'LinkedSockets': return cmpNum(op, f.links, values)
    case 'SocketGroup': return cmpSocketGroup(op, f.socketGroups, values)
    case 'StackSize': return cmpNum(op, f.stack ?? 1, values)
    case 'GemLevel': return cmpNum(op, f.gemLevel, values)
    case 'MapTier': case 'WaystoneTier': return cmpNum(op, f.mapTier, values)
    case 'Width': return cmpNum(op, f.width, values)
    case 'Height': return cmpNum(op, f.height, values)
    case 'AreaLevel': return cmpNum(op, f.areaLevel, values)
    case 'Corrupted': return cmpBool(f.corrupted, values)
    case 'Identified': return cmpBool(f.identified, values)
    case 'Mirrored': return cmpBool(f.mirrored, values)
    case 'FracturedItem': return cmpBool(f.fractured, values)
    case 'SynthesisedItem': return cmpBool(f.synthesised, values)
    case 'Replica': return cmpBool(f.replica, values)
    case 'TransfiguredGem': return cmpBool(f.transfigured, values)
    case 'ShaperItem': return cmpBool(f.influences?.includes('Shaper'), values)
    case 'ElderItem': return cmpBool(f.influences?.includes('Elder'), values)
    case 'HasInfluence': return cmpInfluence(op, f.influences, values)
    case 'MemoryStrands': return cmpNum(op, f.memoryStrands ?? 0, values)
    case 'HasExplicitMod': case 'HasImplicitMod': case 'HasEnchantment': case 'AnyEnchantment':
      // an item without mods: a rule that wants at least one can't catch it
      if (f.noMods && (c.key === 'AnyEnchantment' ? cmpBool(false, values) === 'no' : !(/^(<|<=|!|!=)$/.test(op) || values[0] === '0'))) return 'no'
      return 'maybe'
  }
  // mods, enchantments, drop level, … : the copied item text doesn't say
  return 'maybe'
}

export function evalBlock (b: FilterBlock, f: ItemFacts): { verdict: Verdict, unknown: string[] } {
  let verdict: Verdict = 'yes'
  const unknown: string[] = []
  for (const c of b.conds) {
    const v = evalCond(c, f)
    if (v === 'no') return { verdict: 'no', unknown: [] }
    if (v === 'maybe') { verdict = 'maybe'; if (!unknown.includes(c.key)) unknown.push(c.key) }
  }
  return { verdict, unknown }
}

export interface MatchResult {
  // index of the first block that surely catches the item (null: none / only maybes)
  hit: number | null
  // earlier blocks that may catch it (depends on what the item text doesn't show), max 20
  maybe: Array<{ index: number, unknown: string[] }>
  // Continue blocks that surely applied their style before the hit
  styled: number[]
}

export function matchItem (blocks: FilterBlock[], f: ItemFacts): MatchResult {
  const res: MatchResult = { hit: null, maybe: [], styled: [] }
  for (let i = 0; i < blocks.length; i++) {
    const { verdict, unknown } = evalBlock(blocks[i], f)
    if (verdict === 'no') continue
    if (verdict === 'maybe') {
      if (res.maybe.length < 20) res.maybe.push({ index: i, unknown })
      continue
    }
    if (blocks[i].cont) { res.styled.push(i); continue }
    res.hit = i
    break
  }
  return res
}

// ---- look (for the preview) ----
export interface FilterLook {
  fontSize?: number
  text?: [number, number, number, number]
  border?: [number, number, number, number]
  background?: [number, number, number, number]
  icon?: { size: number, colour: string, shape: string }
  effect?: string
  sound?: boolean
}

// later lines win, as in the game (Continue blocks first, then the hit)
export function lookOf (actions: string[]): FilterLook {
  const look: FilterLook = {}
  const col = (t: string[]): [number, number, number, number] | undefined => {
    const n = t.slice(1, 5).map(Number)
    if (n.length < 3 || n.some(x => !Number.isFinite(x))) return undefined
    return [n[0], n[1], n[2], n[3] ?? 255]
  }
  for (const a of actions) {
    const t = a.split(/\s+/)
    switch (t[0]) {
      case 'SetFontSize': { const n = Number(t[1]); if (Number.isFinite(n)) look.fontSize = n; break }
      case 'SetTextColor': look.text = col(t) ?? look.text; break
      case 'SetBorderColor': look.border = col(t) ?? look.border; break
      case 'SetBackgroundColor': look.background = col(t) ?? look.background; break
      case 'MinimapIcon': if (Number(t[1]) >= 0 && t[2]) look.icon = { size: Number(t[1]), colour: t[2], shape: t[3] ?? 'Circle' }; else delete look.icon; break
      case 'PlayEffect': if (t[1] && t[1] !== 'None') look.effect = t[1]; else delete look.effect; break
      case 'PlayAlertSound': case 'PlayAlertSoundPositional': case 'CustomAlertSound': case 'CustomAlertSoundOptional': look.sound = true; break
    }
  }
  return look
}

// Other tiers of the same kind in your filter (NeverSink tags), to move an item to.
// One entry per tier, the first block of each, in file order.
export function sameTypeTiers (blocks: FilterBlock[], of: FilterBlock): Array<{ index: number, tier: string }> {
  if (!of.type) return []
  const seen = new Set<string>()
  const out: Array<{ index: number, tier: string }> = []
  blocks.forEach((b, index) => {
    if (b.origin !== 'filter' || b.cont || b.type !== of.type || !b.tier || seen.has(b.tier)) return
    seen.add(b.tier)
    out.push({ index, tier: b.tier })
  })
  return out.slice(0, 30)
}

// Looks for filters without tags
export const PRESET_LOOKS: Record<'top' | 'high' | 'mid' | 'low', { label: string, style: string[] }> = {
  top: {
    label: 'Top',
    style: ['SetFontSize 45', 'SetTextColor 255 0 0 255', 'SetBorderColor 255 0 0 255', 'SetBackgroundColor 255 255 255 255',
      'PlayAlertSound 6 300', 'PlayEffect Red', 'MinimapIcon 0 Red Star']
  },
  high: {
    label: 'High',
    style: ['SetFontSize 45', 'SetTextColor 255 255 255 255', 'SetBorderColor 255 255 255 255', 'SetBackgroundColor 240 90 35 255',
      'PlayAlertSound 1 300', 'PlayEffect Orange', 'MinimapIcon 1 Orange Diamond']
  },
  mid: {
    label: 'Mid',
    style: ['SetFontSize 40', 'SetTextColor 0 0 0 255', 'SetBorderColor 0 0 0 255', 'SetBackgroundColor 250 210 100 255',
      'PlayEffect Yellow Temp', 'MinimapIcon 2 Yellow Circle']
  },
  low: {
    label: 'Low',
    style: ['SetFontSize 32', 'SetBorderColor 120 120 120 200', 'SetBackgroundColor 30 30 30 200']
  }
}

// ---- edits (kept in this PC's storage, written into the add-on by main) ----
export const LF_EDITS_KEY = 'deathloom.loot-filter-edits.v1'
export const MAX_EDITS = 100
const MAX_STYLE_LINES = 14

export interface LfEdit {
  id: string
  at: string
  // Show with `style`, or Hide (style kept too: what Alt shows)
  show: boolean
  // which items: this base type, optionally only this rarity ('' for a rule edit)
  base: string
  rarity?: FilterRarity
  // part 2: a rule edit changes that rule of his filter (in the add-on's copy) instead:
  // its Show/Hide and its style lines. Found by its text (hash); `line` is where it was.
  rule?: { line: number, hash: string }
  style: string[]
  // shown in lists and written into a comment ("Hide", "Tier t2 (your filter)")
  label: string
}

// A style line we write: a known keyword with numbers / plain words, or a sound file
// name in quotes (no folders up, no drive letters, nothing that ends the line).
export function isSafeActionLine (line: unknown): line is string {
  // eslint-disable-next-line no-control-regex
  if (typeof line !== 'string' || line.length > 120 || /[\u0000-\u001f\u007f]/.test(line)) return false
  const t = tokens(line.trim())
  if (!t.length || !ACTION_KEYS.has(t[0])) return false
  return t.slice(1).every(x =>
    /^-?\d{1,3}$/.test(x) || /^[A-Za-z]{1,20}$/.test(x) ||
    (/^"[\p{L}\p{N} _.()\-/]{1,100}"$/u.test(x) && !x.includes('..')))
}

const LABEL_RE = /^[\p{L}\p{N} .,:'()+\->_/]{1,60}$/u

export function cleanEdit (v: unknown): LfEdit | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  if (typeof o.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(o.id)) return null
  let rule: LfEdit['rule']
  if (o.rule !== undefined) {
    const r = o.rule as Record<string, unknown> | null
    if (!r || typeof r !== 'object' || !Number.isInteger(r.line) || (r.line as number) < 1 || (r.line as number) > 1e7 ||
      typeof r.hash !== 'string' || !/^[0-9a-f]{8}$/.test(r.hash)) return null
    rule = { line: r.line as number, hash: r.hash }
    if (o.base !== '' && o.base !== undefined) return null
  } else if (!isSafeItemName(o.base)) return null
  if (o.rarity !== undefined && !RARITIES.includes(o.rarity as FilterRarity)) return null
  if (!Array.isArray(o.style) || o.style.length > MAX_STYLE_LINES || !o.style.every(isSafeActionLine)) return null
  const label = typeof o.label === 'string' && LABEL_RE.test(o.label) ? o.label : 'Edit'
  const at = typeof o.at === 'string' && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(o.at) ? o.at : new Date(0).toISOString()
  const e: LfEdit = { id: o.id, at, show: o.show !== false, base: rule ? '' : (o.base as string).trim(), style: (o.style as string[]).map(s => s.trim()), label }
  if (rule) e.rule = rule
  else if (o.rarity) e.rarity = o.rarity as FilterRarity
  return e
}

export function cleanEdits (v: unknown): LfEdit[] {
  if (!Array.isArray(v)) return []
  const out: LfEdit[] = []
  const ids = new Set<string>()
  for (const x of v.slice(-MAX_EDITS)) {
    const e = cleanEdit(x)
    if (e && !ids.has(e.id)) { ids.add(e.id); out.push(e) }
  }
  return out
}

export function parseLfEdits (raw: string | null): LfEdit[] {
  try { return cleanEdits(JSON.parse(raw ?? '[]')) } catch { return [] }
}

// a newer edit for the same items replaces the older one (so "undo" brings back the one before)
export function sameTarget (a: Pick<LfEdit, 'base' | 'rarity' | 'rule'>, b: Pick<LfEdit, 'base' | 'rarity' | 'rule'>): boolean {
  if (a.rule || b.rule) return a.rule?.hash === b.rule?.hash
  return a.base.toLowerCase() === b.base.toLowerCase() && (a.rarity ?? '') === (b.rarity ?? '')
}

// The blocks for the top of the add-on. Newest edit first (the game takes the first match).
export function editBlocks (edits: LfEdit[]): string[] {
  const lines: string[] = []
  const list = cleanEdits(edits).filter(e => !e.rule)
  if (!list.length) return lines
  lines.push('# ---- Orbhoarder edits (loot filter hotkey on an item), newest first ----')
  for (const e of [...list].reverse()) {
    lines.push(`# Orbhoarder edit: ${e.label} [${e.id}]`, e.show ? 'Show' : 'Hide')
    if (e.rarity) lines.push(`  Rarity == ${e.rarity}`)
    lines.push(`  BaseType == "${e.base}"`, ...e.style.map(s => `  ${s}`), '')
  }
  return lines
}

// A short line that says what the edit catches
export function editTarget (e: Pick<LfEdit, 'base' | 'rarity' | 'rule'>): string {
  if (e.rule) return `rule at line ${e.rule.line}`
  return e.rarity ? `${e.rarity} ${e.base}` : e.base
}

// ---- part 2: rule edits ----

// The rule a rule edit means: the one at its line if the text still matches, else the
// first with that text (the filter was updated and lines moved), else none.
function findRule (blocks: FilterBlock[], rule: { line: number, hash: string }): number {
  const at = blocks.findIndex(b => b.line === rule.line && b.hash === rule.hash)
  return at >= 0 ? at : blocks.findIndex(b => b.hash === rule.hash)
}

// His filter's blocks as the add-on has them (renderer, for the card). Newest edit wins.
export function applyRuleEditsToBlocks (blocks: FilterBlock[], edits: LfEdit[]): FilterBlock[] {
  const out = blocks.slice()
  for (const e of edits) {
    if (!e.rule) continue
    const i = findRule(blocks, e.rule)
    if (i < 0) continue
    out[i] = { ...out[i], vis: e.show ? 'Show' : 'Hide', actions: [...e.style], ruleEditId: e.id }
  }
  return out
}

// rule edits whose rule is no longer in the filter
export function missingRuleEdits (blocks: FilterBlock[], edits: LfEdit[]): LfEdit[] {
  return edits.filter(e => e.rule && findRule(blocks, e.rule) < 0)
}

// His filter's text with the rule edits applied (main, for the add-on's copy): the
// Show/Hide word swapped (its comment and tags kept), the style lines replaced, the
// conditions and Continue left as they are. Text without rule edits comes back as is.
export function applyRuleEdits (text: string, editsIn: LfEdit[]): { text: string, applied: number, missing: number } {
  const edits = cleanEdits(editsIn).filter(e => e.rule)
  if (!edits.length) return { text, applied: 0, missing: 0 }
  const blocks = parseFilter(text)
  const eol = text.includes('\r\n') ? '\r\n' : '\n'
  const lines = text.split(/\r?\n/)
  // newest edit per rule
  const byBlock = new Map<number, LfEdit>()
  let missing = 0
  for (const e of edits) {
    const i = findRule(blocks, e.rule!)
    if (i < 0) missing++
    else byBlock.set(i, e)
  }
  // bottom up, so line numbers above stay right
  for (const i of [...byBlock.keys()].sort((a, b) => b - a)) {
    const e = byBlock.get(i)!
    const start = blocks[i].line - 1
    const end = i + 1 < blocks.length ? blocks[i + 1].line - 1 : lines.length
    const body: string[] = []
    let indent = '    '
    let contAt = -1
    for (let j = start + 1; j < end; j++) {
      const raw = lines[j]
      const t = tokens(stripComment(raw).body.trim())
      if (t.length && ACTION_KEYS.has(t[0])) continue
      if (t.length) indent = raw.match(/^\s*/)![0] || indent
      if (t[0] === 'Continue' && contAt < 0) contAt = body.length
      body.push(raw)
    }
    // style goes after the last condition (before Continue and trailing blank / comment lines)
    let at = contAt >= 0 ? contAt : body.length
    if (contAt < 0) {
      while (at > 0 && !tokens(stripComment(body[at - 1]).body.trim()).length) at--
    }
    body.splice(at, 0, ...e.style.map(s => indent + s))
    const header = lines[start].replace(/^(\s*)(Show|Hide|Minimal)\b/, `$1${e.show ? 'Show' : 'Hide'}`)
    lines.splice(start, end - start, header, ...body)
  }
  return { text: lines.join(eol), applied: byBlock.size, missing }
}

// Item facts from the copied item text. `base` comes from the item data (English);
// Item Class only when the client is English (filters use English class names).
export function factsFromText (raw: string, base: string, english: boolean): Pick<ItemFacts, 'cls' | 'sockets' | 'links' | 'socketGroups'> {
  const out: Pick<ItemFacts, 'cls' | 'sockets' | 'links' | 'socketGroups'> = {}
  const lines = raw.split(/\r?\n/)
  if (english) {
    const m = lines[0]?.match(/^Item Class: (.+)$/)
    if (m) out.cls = m[1].trim()
  }
  const sock = lines.find(l => /^Sockets: /.test(l))
  if (sock) {
    const groups = sock.slice('Sockets: '.length).trim().split(/\s+/).map(g => g.split('-').join('').toUpperCase())
    out.socketGroups = groups.filter(g => /^[RGBWAD]+$/.test(g))
    out.sockets = out.socketGroups.reduce((n, g) => n + g.length, 0)
    out.links = out.socketGroups.reduce((n, g) => Math.max(n, g.length), 0)
  } else if (base) {
    out.sockets = 0; out.links = 0; out.socketGroups = []
  }
  return out
}
