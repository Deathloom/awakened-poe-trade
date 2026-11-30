// Deathloom fork (W12, 30 Nov 2026): build-linked jewel finders in Build progress.
// Megalomaniac (cluster notables that suit the build), Watcher's Eye (mods for the
// auras the build runs) and a Forbidden Flame + Flesh pair (an ascendancy notable of
// the build's class). Each one only opens or runs a trade search when you click.
// Idea from guybnd/woke-poe-trade (MIT, (c) Alexander Drozdov); written anew here.
// Pure logic: no app imports, so the tests load it on its own.

export interface FinderStat { ref: string, id: string }
export interface BuildFacts {
  mainGems: string[]
  gems: string[]
  stats?: Record<string, number>
}

// ---- Watcher's Eye (PoE1) ----
export const WE_AURAS = [
  'Anger', 'Clarity', 'Determination', 'Discipline', 'Grace', 'Haste', 'Hatred', 'Malevolence',
  'Precision', 'Pride', 'Purity of Elements', 'Purity of Fire', 'Purity of Ice', 'Purity of Lightning',
  'Vitality', 'Wrath', 'Zealotry'
] as const

export function buildAuras (gems: string[]): string[] {
  const have = new Set(gems.map(g => g.replace(/^Vaal /, '').trim()))
  return WE_AURAS.filter(a => have.has(a))
}

const WE_LINE = new RegExp(`while affected by (${[...WE_AURAS].sort((a, b) => b.length - a.length).join('|')})\\b`)
export function auraOfMod (ref: string): string | null {
  const m = WE_LINE.exec(ref)
  return m ? m[1] : null
}

// mods for these auras, grouped by aura, one row per trade stat
export function watcherMods (stats: Iterable<FinderStat>, auras: string[]): Map<string, FinderStat[]> {
  const want = new Set(auras)
  const out = new Map<string, FinderStat[]>(auras.map(a => [a, []]))
  const seen = new Set<string>()
  for (const s of stats) {
    const a = auraOfMod(s.ref)
    if (!a || !want.has(a) || seen.has(s.id)) continue
    seen.add(s.id)
    out.get(a)!.push(s)
  }
  for (const list of out.values()) list.sort((x, y) => x.ref.localeCompare(y.ref))
  return out
}

// ---- Megalomaniac (PoE1: cluster notables; PoE2: any notable, names only) ----
interface Tag { id: string, gem?: RegExp, line: RegExp }
// gem names -> what the build does; notable lines -> what the notable helps
const TAGS: Tag[] = [
  { id: 'Fire', gem: /fire|flame|burn|ignite|infernal|incinerat|magma|molten|volcanic|cremation|scorch|immolat|searing|blazing|combustion|flameblast|armageddon/i, line: /\bfire\b|ignite|burning/ },
  { id: 'Cold', gem: /cold|\bice\b|frost|freez|glacial|winter|arctic|hypotherm|vortex|chill|cold snap|eye of winter/i, line: /\bcold\b|freez|chill/ },
  { id: 'Lightning', gem: /lightning|shock|spark|\barc\b|storm|crackling|galvanic|conductiv|thunder|voltaxic/i, line: /lightning|shock/ },
  { id: 'Chaos', gem: /chaos|poison|blight|essence drain|contagion|\bbane\b|toxic|wither|vile|caustic|despair|soulrend|dark pact|forbidden rite/i, line: /\bchaos\b|poison|wither/ },
  { id: 'Physical', gem: /physical|bleed|impale|brutality|\bmaim|boneshatter|lacerate|rage vortex/i, line: /physical damage(?! taken)|bleed|impale/ },
  { id: 'Minion', gem: /raise|summon|animate|golem|spectre|zombie|skeleton|minion|carrion|dominat|absolution|sentinel|holy relic/i, line: /minion/ },
  { id: 'Spell', gem: /spell|unleash|arcane surge|controlled destruction|intensify|archmage|elemental focus|cast while|cast on/i, line: /\bspell/ },
  { id: 'Attack', gem: /multistrike|melee|\battack|onslaught|ruthless|brutality|close combat|fist of war|ancestral call|barrage|mirage archer/i, line: /\battack|melee/ },
  { id: 'Projectile', gem: /arrow|\bbow\b|barrage|tornado shot|ice shot|projectile|pierce|\bchain\b|\bfork\b|volley|ballista|kinetic|power siphon/i, line: /projectile|\bbows?\b|arrow/ },
  { id: 'Totem', gem: /totem|ballista/i, line: /totem/ },
  { id: 'Trap', gem: /trap/i, line: /\btraps?\b/ },
  { id: 'Mine', gem: /\bmines?\b|minefield|blastchain|high-impact/i, line: /\bmines?\b/ },
  { id: 'Brand', gem: /brand/i, line: /\bbrands?\b/ },
  { id: 'Damage over Time', gem: /righteous fire|essence drain|contagion|\bbane\b|blight|caustic|scorching ray|death aura|soulrend|wither|poison|bleed|ignite|toxic rain|swift affliction|burning/i, line: /damage over time|poison|bleed|ignite|burning/ },
  { id: 'Critical', gem: /critical|assassin's mark|power charge on crit/i, line: /critical/ },
  { id: 'Aura', gem: new RegExp(`^(${WE_AURAS.join('|')}|Arctic Armour|Defiance Banner|Dread Banner|War Banner|Herald of [A-Za-z ]+)$`, 'i'), line: /\baura|reservation|reserved/ },
  { id: 'Curse', gem: /curse|\bmark\b|punishment|vulnerability|flammability|frostbite|conductivity|despair|elemental weakness|enfeeble|temporal chains|hextouch|blasphemy|bane/i, line: /\bcurse|\bhex/ },
  { id: 'Warcry', gem: /warcry|\bshout\b|\bcry\b|battlemage's cry|ancestral cry|enduring cry|rallying cry|seismic cry|infernal cry|intimidating cry|general's cry/i, line: /warcr/ },
  { id: 'Life', line: /maximum life|life regen|life recover|life leech|leech/ },
  { id: 'Energy Shield', line: /energy shield/ }
]
const ELEMENTS = ['Fire', 'Cold', 'Lightning']
const MINION_LINE = /minion/

export interface BuildTags { all: Set<string>, main: Set<string> }
export function buildTags (b: BuildFacts): BuildTags {
  const all = new Set<string>()
  const main = new Set<string>()
  for (const t of TAGS) {
    if (!t.gem) continue
    if (b.mainGems.some(g => t.gem!.test(g))) { main.add(t.id); all.add(t.id) } else if (b.gems.some(g => t.gem!.test(g))) all.add(t.id)
  }
  const s = b.stats ?? {}
  if ((s.MinionTotalDPS ?? 0) > 0 && (s.MinionTotalDPS ?? 0) >= (s.TotalDPS ?? 0)) { all.add('Minion'); main.add('Minion') }
  if ((s.TotalDotDPS ?? 0) > (s.TotalDPS ?? 0)) { all.add('Damage over Time'); main.add('Damage over Time') }
  const es = s.EnergyShield ?? 0
  const life = s.Life ?? 0
  all.add(es > life ? 'Energy Shield' : 'Life')
  return { all, main }
}

export interface NotableMatch { name: string, stats: string[], score: number, tags: string[] }

// how well a notable's lines fit the build's tags (main skill counts double)
export function scoreNotable (name: string, stats: string[], tags: BuildTags): NotableMatch {
  const hit = new Set<string>()
  const minionBuild = tags.main.has('Minion')
  for (const raw of stats) {
    const line = raw.toLowerCase()
    const forMinions = MINION_LINE.test(line)
    if (forMinions && !minionBuild) continue
    for (const t of TAGS) {
      if (t.id === 'Minion' && !minionBuild) continue
      if (t.line.test(line)) hit.add(t.id)
    }
    if (/elemental damage/.test(line) && ELEMENTS.some(e => tags.all.has(e))) hit.add('Elemental')
  }
  let score = 0
  const matched: string[] = []
  for (const id of hit) {
    if (id === 'Elemental') { score += ELEMENTS.some(e => tags.main.has(e)) ? 2 : 1; matched.push(id); continue }
    if (!tags.all.has(id)) continue
    score += tags.main.has(id) ? 2 : 1
    matched.push(id)
  }
  return { name, stats, score, tags: matched }
}

export function rankNotables (pool: Record<string, string[]>, tags: BuildTags, limit = 15): NotableMatch[] {
  return Object.entries(pool)
    .map(([name, stats]) => scoreNotable(name, stats, tags))
    .filter(m => m.score > 0)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, limit)
}

// ---- Forbidden Flame / Flesh (PoE1) ----
export type ForbiddenData = Record<string, Record<string, string[]>>
export interface ForbiddenGroup { ascendancy: string, own: boolean, notables: string[] }

// the build's class's ascendancy notables, its own ascendancy first; notables the
// build already has (allocated node ids) are left out
export function forbiddenChoices (data: ForbiddenData, className: string | undefined, ascendancy: string | undefined, allocated: (name: string) => boolean = () => false): ForbiddenGroup[] {
  let cls = className && data[className] ? className : undefined
  if (!cls && ascendancy) cls = Object.keys(data).find(c => ascendancy in data[c])
  if (!cls) return []
  return Object.entries(data[cls])
    .map(([asc, list]) => ({ ascendancy: asc, own: asc === ascendancy, notables: list.filter(n => !allocated(n)) }))
    .sort((a, b) => Number(b.own) - Number(a.own) || a.ascendancy.localeCompare(b.ascendancy))
}

// the mod on Forbidden Flame names Flesh and the other way round
export function forbiddenRef (notable: string, jewel: 'Flame' | 'Flesh'): string {
  return `Allocates ${notable} if you have the matching modifier on Forbidden ${jewel === 'Flame' ? 'Flesh' : 'Flame'}`
}

// ---- trade queries (online, cheapest first) ----
export interface StatPick { id: string, option?: number }
// "explicit.stat_123|456" (option stats) -> id + option
export function splitTradeId (raw: string): StatPick {
  const [id, opt] = raw.split('|')
  return opt != null && /^\d+$/.test(opt) ? { id, option: Number(opt) } : { id }
}

export function uniqueQuery (name: string, type: string, picks: StatPick[], need = picks.length): unknown {
  const filters = picks.map(p => p.option != null ? { id: p.id, value: { option: p.option }, disabled: false } : { id: p.id, disabled: false })
  const group = need >= picks.length
    ? { type: 'and', filters }
    : { type: 'count', value: { min: Math.max(1, need) }, filters }
  return {
    query: { status: { option: 'online' }, name, type, stats: [group] },
    sort: { price: 'asc' }
  }
}

export const MEGALO = { poe1: { name: 'Megalomaniac', type: 'Medium Cluster Jewel' }, poe2: { name: 'Megalomaniac', type: 'Diamond' } } as const
export const WATCHERS_EYE = { name: "Watcher's Eye", type: 'Prismatic Jewel' } as const
export const FORBIDDEN = { Flame: { name: 'Forbidden Flame', type: 'Crimson Jewel' }, Flesh: { name: 'Forbidden Flesh', type: 'Cobalt Jewel' } } as const
// a Megalomaniac rolls 3 notables
export const MEGALO_SLOTS = 3
