// Deathloom fork (100 ideas #32–#35, #37, #39, #42, #43, #45): build checks from
// Path of Building's own numbers for the active build (the saved PlayerStat values,
// the enabled gems and the flasks' mods; build-xml.ts buildMapProfile). Each check
// says one thing to look at, or nothing when it's fine. Rules of thumb, not GGG data.
// Pure (tested in tests/build-checks.test.mjs).
import type { BuildMapProfile } from '@ipc/types'

export type CheckTone = 'good' | 'warn' | 'bad'
export interface BuildCheck { id: string, label: string, tone: CheckTone, text: string }

const DMG = ['Physical', 'Fire', 'Cold', 'Lightning', 'Chaos'] as const
const RES = ['Fire', 'Cold', 'Lightning'] as const

// #32 (PoE1): what a flask can fix, by words in its mods
const FLASK_FIXES: Array<{ id: string, label: string, re: RegExp, suffix: string }> = [
  { id: 'bleed', label: 'bleeding', re: /bleed|corrupted blood/i, suffix: 'of Staunching' },
  { id: 'freeze', label: 'freeze', re: /freez|chill/i, suffix: 'of Heat' },
  { id: 'ignite', label: 'ignite', re: /ignit|burning/i, suffix: 'of Dousing' },
  { id: 'curse', label: 'curses', re: /curse/i, suffix: 'of Warding' }
]
export function flaskGaps (flasks: BuildMapProfile['flasks']): Array<{ label: string, suffix: string }> {
  if (!flasks?.length) return []
  const text = flasks.flatMap(f => f.mods).join('\n')
  return FLASK_FIXES.filter(f => !f.re.test(text)).map(f => ({ label: f.label, suffix: f.suffix }))
}

// #46 (PoE2): charms against freeze, stun and ignite, by base type
const CHARM_FIXES: Array<{ label: string, re: RegExp, charm: string }> = [
  { label: 'freeze', re: /thawing/i, charm: 'Thawing Charm' },
  { label: 'stun', re: /stone/i, charm: 'Stone Charm' },
  { label: 'ignite', re: /dousing/i, charm: 'Dousing Charm' }
]
export function charmGaps (charms: readonly string[] | undefined): Array<{ label: string, charm: string }> {
  const all = (charms ?? []).join('\n')
  return CHARM_FIXES.filter(c => !c.re.test(all)).map(c => ({ label: c.label, charm: c.charm }))
}

// #33: gems under level 20 or quality 20 (gems that stop lower are left out), lowest first
const LOW_MAX = /^(Enlighten|Empower|Enhance|Awakened |Portal|Brand Recall|Detonate Mines)/
export function gemGaps (gems: BuildMapProfile['gemLevels'], game: 'poe1' | 'poe2'): Array<{ name: string, level: number, quality: number }> {
  return (gems ?? [])
    .filter(g => !LOW_MAX.test(g.name))
    .map(g => ({ name: g.name, level: g.level ?? 1, quality: g.quality ?? 0 }))
    .filter(g => g.level < 20 || (game === 'poe1' && g.quality < 20))
    .sort((a, b) => a.level - b.level || a.quality - b.quality)
}

// #39: curses and exposure the build applies (gems, or item mods)
const CURSES = /^(Despair|Elemental Weakness|Enfeeble|Flammability|Frostbite|Conductivity|Punishment|Temporal Chains|Vulnerability|Hypothermia|Assassin's Mark|Poacher's Mark|Sniper's Mark|Warlord's Mark|Blasphemy|Hextouch|Curse On Hit|Bane|Doom Blast|Ritual of Power)/i
export function curseCheck (p: Pick<BuildMapProfile, 'gems' | 'itemMods'>): boolean {
  return p.gems.some(g => CURSES.test(g) || /exposure/i.test(g)) || p.itemMods.some(m => /curse|exposure/i.test(m))
}
export const CURSE_OPTIONS = 'Physical: Vulnerability. Fire: Flammability. Cold: Frostbite. Lightning: Conductivity. Chaos: Despair. Or Elemental Weakness for any element.'

export function maxHits (stats: Record<string, number | undefined>): Array<{ type: string, value: number }> {
  return DMG.flatMap(t => { const v = stats[`${t}MaximumHitTaken`]; return typeof v === 'number' && v > 0 ? [{ type: t, value: v }] : [] })
}

// #42: the class the game log shows against the build's class or ascendancy
export function wrongBuild (playing: string | null | undefined, p: Pick<BuildMapProfile, 'className' | 'ascendancy'>): boolean {
  const cls = (playing ?? '').trim().toLowerCase()
  if (!cls || (!p.className && !p.ascendancy)) return false
  return ![p.className, p.ascendancy].some(c => c && c.toLowerCase() === cls)
}

const fmt = (n: number) => n >= 10_000 ? `${Math.round(n / 1000)}k` : String(Math.round(n))

export function buildChecks (p: BuildMapProfile, game: 'poe1' | 'poe2', playing?: string | null): BuildCheck[] {
  const s = p.stats
  const out: BuildCheck[] = []
  // resistances (#37 needs them, and #45 says how much overcap there is)
  const resLow = RES.filter(t => (s[`${t}Resist`] ?? 75) < 75)
  const over = RES.map(t => ({ t, v: s[`${t}ResistOverCap`] ?? 0 }))
  const minOver = Math.min(...over.map(o => o.v))
  if (resLow.length) out.push({ id: 'res', label: 'Resistances', tone: 'bad', text: `${resLow.join(', ')} under 75%.` })
  else out.push({ id: 'res', label: 'Resistances', tone: 'good', text: `Capped. Overcap: ${over.map(o => `${o.t} ${Math.round(o.v)}%`).join(', ')}${minOver < 10 ? '. Little room for curses or map mods that lower them' : ''}.` })
  // #34 hit chance (attacks only: spells always hit)
  const hit = s.HitChance
  if (typeof hit === 'number' && hit > 0 && hit < 100) {
    out.push({ id: 'hit', label: 'Hit chance', tone: hit < 90 ? 'warn' : 'good', text: hit < 90 ? `${Math.round(hit)}%: more accuracy (gear, tree or a Precision aura) gets it to 90% or more.` : `${Math.round(hit)}%.` })
  }
  // #35 mana: unreserved mana against what the main skill costs (PoE1)
  const unres = s.ManaUnreserved
  const cost = s.ManaCost
  if (game === 'poe1' && typeof unres === 'number' && typeof cost === 'number' && cost > 0) {
    out.push({ id: 'mana', label: 'Mana', tone: unres < cost ? 'bad' : 'good', text: unres < cost ? `${fmt(unres)} unreserved mana, but one use costs ${fmt(cost)}: reserve less or lower the cost.` : `${fmt(unres)} unreserved, one use costs ${fmt(cost)}.` })
  }
  // #43 max hit by type
  const hits = maxHits(s)
  if (hits.length) {
    const low = hits.reduce((a, b) => b.value < a.value ? b : a)
    out.push({ id: 'maxhit', label: 'Biggest hit you survive', tone: low.value < 4000 ? 'warn' : 'good', text: `${hits.map(h => `${h.type} ${fmt(h.value)}`).join(', ')}. Weakest: ${low.type}.` })
  }
  // #32 flasks (PoE1)
  if (game === 'poe1' && p.flasks?.length) {
    const gaps = flaskGaps(p.flasks)
    out.push({ id: 'flasks', label: 'Flasks', tone: gaps.length ? 'warn' : 'good', text: gaps.length ? `Nothing removes ${gaps.map(g => g.label).join(', ')}. Flask suffixes: ${gaps.map(g => `${g.label} ${g.suffix}`).join(', ')} (or immunity from your tree or gear).` : 'Bleeding, freeze, ignite and curses are covered.' })
  }
  // #46 charms (PoE2)
  if (game === 'poe2' && p.charms != null) {
    const gaps = charmGaps(p.charms)
    out.push({ id: 'charms', label: 'Charms', tone: gaps.length ? 'warn' : 'good', text: !p.charms.length ? `No charms in the build. A ${CHARM_FIXES.map(c => c.charm).join(', ')} answer freeze, stun and ignite.` : gaps.length ? `Nothing for ${gaps.map(g => g.label).join(', ')}: ${gaps.map(g => g.charm).join(', ')} would cover it.` : 'Freeze, stun and ignite are covered.' })
  }
  // #39 curse or exposure
  if (p.gems.length) {
    const has = curseCheck(p)
    out.push({ id: 'curse', label: 'Curse or exposure', tone: has ? 'good' : 'warn', text: has ? 'The build applies one.' : `None found in your gems or item mods. ${CURSE_OPTIONS}` })
  }
  // #33 gem levels
  if (p.gemLevels?.length) {
    const g = gemGaps(p.gemLevels, game)
    out.push({ id: 'gems', label: 'Gem levels', tone: g.length ? 'warn' : 'good', text: g.length ? `${g.length} under ${game === 'poe1' ? '20/20' : 'level 20'}: ${g.slice(0, 5).map(x => game === 'poe1' ? `${x.name} ${x.level}/${x.quality}` : `${x.name} ${x.level}`).join(', ')}${g.length > 5 ? ', …' : ''}.` : `All at ${game === 'poe1' ? '20/20' : 'level 20'} or their highest.` })
  }
  // #42 the character you play isn't this build's class
  if (wrongBuild(playing, p)) out.push({ id: 'class', label: 'Active build', tone: 'bad', text: `You play a ${playing}, but this build is a ${p.ascendancy || p.className}. Switch build in Build → Gear, gems and tree.` })
  return out
}

// #37: one line for the Dashboard: life or energy shield, then the worst check
export function healthLine (checks: BuildCheck[], stats: Record<string, number | undefined>): { text: string, tone: CheckTone } {
  const life = stats.Life ?? 0
  const es = stats.EnergyShield ?? 0
  const pool = es > life ? `${fmt(es)} ES` : `${fmt(life)} life`
  const bad = checks.filter(c => c.tone === 'bad')
  const warn = checks.filter(c => c.tone === 'warn')
  const tone: CheckTone = bad.length ? 'bad' : warn.length ? 'warn' : 'good'
  const worst = [...bad, ...warn].map(c => c.label.toLowerCase())
  return { tone, text: worst.length ? `${pool} · look at: ${worst.slice(0, 3).join(', ')}` : `${pool} · all checks fine` }
}
