// Deathloom fork (Content value, 3 Dec 2026): Inscribed Ultimatum (PoE1).
// 1. Read an Inscribed Ultimatum's clipboard text: sacrifice, reward, area level,
//    tier (its "more Monster Life" line) and encounter modifiers.
// 2. Value it with poe.ninja: reward minus sacrifice ("Doubles sacrificed Currency /
//    Divination Cards" count the doubled stack in full), Worth it / Skip.
// 3. Flag encounter modifiers that are risky for the active build (keyword rules,
//    same BuildModFlag shape as the map check).
// 4. The Content value list for Ultimatum (rows by tier, from public guides).
// English client text only (the reward / sacrifice lines aren't in our client strings
// for other languages yet). Pure logic, unit-tested in tests/content-value.test.mjs.
import type { ContentDef } from './content-value'
import type { BuildTraits, BuildModFlag } from '../map-check/build-map-rules'

export type UltimatumRewardKind = 'currency' | 'cards' | 'mirror' | 'unique'

export interface InscribedUltimatum {
  areaLevel?: number
  // "Mirrorable, Rare Item" → rare: true, no name
  sacrifice: { name: string, qty: number, rare?: true } | null
  reward: { kind: UltimatumRewardKind, name?: string } | null
  // % more Monster Life on the inscription (0 / 30 / 70 / 120 / 200): its reward tier
  monsterLife?: number
  mods: string[]
}

const SEP = '--------'
const SKIP_LINE = /^(Item Class|Rarity|Item Level|Area Level|Requires Sacrifice|Reward|Challenge|Note|Corrupted|Unmodifiable|Mirrored)\b|^(Can be used|Right click|Place (it|into)|Travel to|Use (this|at|in))/i
const MONSTER_LINE = /\b(more|increased) Monster (Life|Damage)\b/i

export function isInscribedUltimatum (rawText: string): boolean {
  return /^Inscribed Ultimatum\s*$/m.test(rawText) && /^Requires Sacrifice: /m.test(rawText)
}

export function parseInscribedUltimatum (rawText: string): InscribedUltimatum | null {
  if (!isInscribedUltimatum(rawText)) return null
  const lines = rawText.split(/\r?\n/).map(l => l.trim())
  const out: InscribedUltimatum = { sacrifice: null, reward: null, mods: [] }
  let section = 0
  let seenProps = false
  for (const line of lines) {
    if (!line) continue
    if (line === SEP) { section++; continue }
    let m: RegExpMatchArray | null
    if ((m = line.match(/^Area Level: (\d+)/))) { out.areaLevel = Number(m[1]); seenProps = true; continue }
    if ((m = line.match(/^Requires Sacrifice: (.+?)(?:\s*\(?\s*x\s*(\d+)\s*\)?)?$/))) {
      const name = m[1].trim()
      out.sacrifice = /rare item/i.test(name) ? { name, qty: 1, rare: true } : { name, qty: m[2] ? Number(m[2]) : 1 }
      seenProps = true
      continue
    }
    if ((m = line.match(/^Reward: (.+)$/))) {
      const r = m[1].trim()
      out.reward = /^Doubles sacrificed Currency/i.test(r)
        ? { kind: 'currency' }
        : /^Doubles sacrificed Divination Cards/i.test(r)
          ? { kind: 'cards' }
          : /mirrored copy/i.test(r)
            ? { kind: 'mirror' }
            : { kind: 'unique', name: r }
      seenProps = true
      continue
    }
    if ((m = line.match(/(\d+)% more Monster Life/i))) { out.monsterLife = Number(m[1]); continue }
    // encounter modifiers: lines after the properties that aren't properties / hints
    if (!seenProps || section === 0 || SKIP_LINE.test(line) || MONSTER_LINE.test(line) || line.includes(': ')) continue
    if (line === 'Inscribed Ultimatum') continue
    out.mods.push(line)
  }
  return out
}

export interface UltimatumPrice {
  ns: string
  name: string
  chaos: number
  url?: string
}

export interface UltimatumValue {
  // chaos; null = can't be priced here
  reward: number | null
  sacrifice: number | null
  profit: number | null
  verdict: 'worth' | 'skip' | 'check'
  // shown under the numbers
  rewardText: string
  sacrificeText: string
  note?: string
}

function cheapest (name: string, items: readonly UltimatumPrice[]): UltimatumPrice | null {
  let best: UltimatumPrice | null = null
  for (const it of items) if (it.name === name && (!best || it.chaos < best.chaos)) best = it
  return best
}

export function valueInscribedUltimatum (u: InscribedUltimatum, items: readonly UltimatumPrice[]): UltimatumValue {
  const s = u.sacrifice
  const r = u.reward
  const sacText = s ? (s.rare ? 'a mirrorable rare item' : `${s.name} x${s.qty}`) : '?'
  if (!s || !r) return { reward: null, sacrifice: null, profit: null, verdict: 'check', rewardText: '?', sacrificeText: sacText, note: "Couldn't read the reward or sacrifice line." }

  if (r.kind === 'mirror') {
    return {
      reward: null,
      sacrifice: null,
      profit: null,
      verdict: 'check',
      rewardText: 'your rare + a mirrored copy',
      sacrificeText: sacText,
      note: 'Worth it if you have a good rare to copy: you get it back plus a copy (both mirrored, no more crafting). Price that rare to see the gain.'
    }
  }

  const sp = s.rare ? null : cheapest(s.name, items)
  const sacrifice = sp ? sp.chaos * s.qty : null
  let reward: number | null
  let rewardText: string
  if (r.kind === 'unique') {
    const rp = cheapest(r.name!, items)
    reward = rp ? rp.chaos : null
    rewardText = r.name!
  } else {
    // doubled stack: you get 2 × what you put in, so the reward counts in full
    reward = sacrifice == null ? null : sacrifice * 2
    rewardText = `${s.name} x${s.qty * 2} (doubled)`
  }
  const profit = reward == null || sacrifice == null ? null : reward - sacrifice
  const missing = [sp ? null : s.name, reward == null && r.kind === 'unique' ? r.name : null].filter(Boolean)
  return {
    reward,
    sacrifice,
    profit,
    verdict: profit == null ? 'check' : profit > 0 ? 'worth' : 'skip',
    rewardText,
    sacrificeText: sacText,
    note: missing.length ? `No poe.ninja price for ${missing.join(' and ')}.` : undefined
  }
}

// Encounter modifiers vs the active build. Keyword rules: GGG renames tiers (I, II, III…)
// but keeps the words, so the word decides. general = dangerous for every build.
interface ModRule { re: RegExp, reason: string, danger: (t: BuildTraits | null) => boolean, general?: true }
const MOD_RULES: ModRule[] = [
  { re: /\bRuin\b/i, reason: 'Ruin: 7 stacks fails the trial', danger: () => true, general: true },
  { re: /Limited Arena|Shrinking|Choking Miasma/i, reason: 'the arena shrinks / damaging cloud: you must keep moving', danger: () => true, general: true },
  { re: /Flask|Drought/i, reason: 'flasks weakened: hard if you lean on flasks for life or uptime', danger: t => !t || !t.regen },
  { re: /Lessened Reach|Area of Effect|Radius/i, reason: 'less area: melee and area skills clear slower', danger: t => !!t && (t.melee || t.spell) },
  { re: /Cooldown|Lethargy/i, reason: 'slower cooldowns: your build uses cooldown skills', danger: t => !!t && t.cooldown },
  { re: /Charges?\b/i, reason: 'charges drained: your build uses charges', danger: t => !!t && t.charges },
  { re: /Buffs? Expire|Aura/i, reason: 'buffs / auras weakened', danger: t => !!t && t.auras >= 2 },
  { re: /Leech|Life Recovery|Regeneration|Bloodletting/i, reason: 'less recovery: your build recovers by leech / regen', danger: t => !!t && (t.leech || t.regen) },
  { re: /Curse|Hex/i, reason: 'curses: you are not curse immune', danger: t => !t || !t.curseImmune },
  { re: /Resistant|Prismatic|Elemental/i, reason: 'elemental monsters / resists: hits your elemental damage', danger: t => !!t && t.elemental },
  { re: /Physical|Armou?r/i, reason: 'physical: hits your physical damage', danger: t => !!t && t.physical },
  { re: /Chaos/i, reason: 'chaos damage', danger: t => !!t && (t.res.chaos ?? 0) < 0 },
  { re: /Totem/i, reason: 'monster totems: kill them first', danger: () => true, general: true },
  { re: /Deadly|Overwhelming|Precise|Escalating/i, reason: 'monsters hit harder over time', danger: () => true, general: true }
]

export function ultimatumModFlag (mod: string, traits: BuildTraits | null): BuildModFlag | null {
  const rule = MOD_RULES.find(r => r.re.test(mod))
  if (!rule) return null
  const flag: BuildModFlag = { danger: rule.danger(traits), reason: rule.reason }
  if (rule.general) flag.general = true
  return flag
}

const MOBA = 'https://mobalytics.gg/poe/guides/emiracles-ultimatum-guide'
const POEDB = 'https://poedb.tw/us/Inscribed_Ultimatum'

const SAC_UNIQUE = 'the item named on the inscription (price check it for the exact gain)'
const tierHow = (pct: number, extra: string) =>
  `Inscribed Ultimatum with ${pct}% more Monster Life (shown on it). ${extra}`

export const ULTIMATUM_CONTENT: ContentDef = {
  id: 'ultimatum',
  name: 'Inscribed Ultimatums',
  game: 'poe1',
  summary: 'An Inscribed Ultimatum is a trial you run from the Map Device: put in the sacrifice it names, survive the rounds, get its reward (a doubled stack, a unique or a mirrored copy). Fail and the sacrifice is gone.',
  farm: [
    'Run Ultimatum encounters in maps (Ultimatum Threads on the map, Ultimatum atlas nodes) and take the Inscribed Ultimatum when it is offered as a reward.',
    "The inscription's tier is its \"more Monster Life\" line: 0% (mostly worthless), 30%, 70%, 120%, 200% (best). Higher tiers come from higher area level maps; harder trial, bigger reward.",
    'Vendor 5 inscriptions of the same tier for 1 random one of that tier. Never mix tiers.',
    'Get the sacrifice before you open it: currency and cards from the Currency Exchange, uniques from trade. Price check the inscription (Ctrl+D) for its own reward minus sacrifice and build-risky modifiers.',
    'Open it at the Map Device: its modifiers stack each round. Ruin at 7 stacks fails the trial and you lose the sacrifice.'
  ],
  sources: [
    { label: 'Ultimatum guide (emiracles, 3.30)', url: MOBA },
    { label: 'Inscribed Ultimatum tiers (poedb)', url: POEDB }
  ],
  updated: '2026-12-03',
  hint: 'Click a row for how to get it; price check an inscription for its exact gain.',
  rows: [
    { id: 'mirror', label: 'Mirror a rare', tier: '200%', reward: [], cost: [], rewardNote: 'your rare + a mirrored copy', costNote: 'a mirrorable rare item', kind: 'rare', howTo: tierHow(200, 'Reward "Item and Mirrored Copy": sacrifice your best rare, get it back plus a copy. Worth as much as that rare sells for.') },
    { id: 'mageblood', label: 'Mageblood', tier: '200%', reward: [{ name: 'Mageblood', qty: 1 }], cost: [], costNote: SAC_UNIQUE, kind: 'unique', howTo: tierHow(200, 'Top tier unique reward; the sacrifice is named on the inscription.') },
    { id: 'headhunter', label: 'Headhunter', tier: '200%', reward: [{ name: 'Headhunter', qty: 1 }], cost: [], costNote: SAC_UNIQUE, kind: 'unique', howTo: tierHow(200, 'Top tier unique reward (poedb tier list).') },
    { id: 'unrequited', label: 'Double Unrequited Love cards', tier: '200%', reward: [{ name: 'Unrequited Love', qty: 2 }], cost: [{ name: 'Unrequited Love', qty: 1 }], kind: 'card', howTo: tierHow(200, 'Reward "Doubles sacrificed Divination Cards": per card put in. Cards from the Currency Exchange.') },
    { id: 'div8', label: 'Double 8 Divine Orbs', tier: '120%', reward: [{ name: 'Divine Orb', qty: 16 }], cost: [{ name: 'Divine Orb', qty: 8 }], kind: 'currency', howTo: tierHow(120, 'Reward "Doubles sacrificed Currency" with Divine Orb x8 (guide). Have the 8 divines before you open it.') },
    { id: 'ralakesh', label: "Ralakesh's Impatience", tier: '120%', reward: [{ name: "Ralakesh's Impatience", qty: 1 }], cost: [], costNote: SAC_UNIQUE, kind: 'unique', howTo: tierHow(120, 'Tier 1 unique reward.') },
    { id: 'nurse', label: 'Double The Nurse cards', tier: '120%', reward: [{ name: 'The Nurse', qty: 2 }], cost: [{ name: 'The Nurse', qty: 1 }], kind: 'card', howTo: tierHow(120, 'Reward "Doubles sacrificed Divination Cards": per card put in.') },
    { id: 'div4', label: 'Double 4 Divine Orbs', tier: '70%', reward: [{ name: 'Divine Orb', qty: 8 }], cost: [{ name: 'Divine Orb', qty: 4 }], kind: 'currency', howTo: tierHow(70, 'Reward "Doubles sacrificed Currency" with Divine Orb x4 (guide).') },
    { id: 'covenant', label: 'The Covenant', tier: '70%', reward: [{ name: 'The Covenant', qty: 1 }], cost: [], costNote: SAC_UNIQUE, kind: 'unique', howTo: tierHow(70, 'Tier 2 unique reward.') },
    { id: 'stormshroud', label: 'Stormshroud', tier: '70%', reward: [{ name: 'Stormshroud', qty: 1 }], cost: [], costNote: SAC_UNIQUE, kind: 'unique', howTo: tierHow(70, 'Tier 2 unique reward.') },
    { id: 'bloodnotch', label: 'Bloodnotch', tier: '70%', reward: [{ name: 'Bloodnotch', qty: 1 }], cost: [], costNote: SAC_UNIQUE, kind: 'unique', howTo: tierHow(70, 'Tier 2 unique reward.') },
    { id: 'div1', label: 'Double 1 Divine Orb', tier: '30%', reward: [{ name: 'Divine Orb', qty: 2 }], cost: [{ name: 'Divine Orb', qty: 1 }], kind: 'currency', howTo: tierHow(30, 'Reward "Doubles sacrificed Currency" with Divine Orb x1 (guide). Easiest trial.') },
    { id: 'patient', label: 'Double The Patient cards', tier: '30%', reward: [{ name: 'The Patient', qty: 2 }], cost: [{ name: 'The Patient', qty: 1 }], kind: 'card', howTo: tierHow(30, 'Reward "Doubles sacrificed Divination Cards": per card put in.') }
  ]
}
