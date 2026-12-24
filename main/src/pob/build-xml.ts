// Deathloom fork (idea 6): read a Path of Building build file (.xml) without
// running PoB, for "Compare builds". Read-only, tolerant: anything it can't
// read is left out. Pure (no fs), so it's unit-tested in tests/.

import type { BuildMapProfile, PobBuildSummary, PobSetSelection, PobTreeJewel } from '../../../ipc/types'

const ENTITIES: Record<string, string> = { quot: '"', amp: '&', lt: '<', gt: '>', apos: "'" }

export function decodeXml (s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|quot|amp|lt|gt|apos);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''
    }
    return ENTITIES[e.toLowerCase()] ?? m
  })
}

function attrs (tag: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const m of tag.matchAll(/([A-Za-z_][\w.-]*)\s*=\s*("([^"]*)"|'([^']*)')/g)) {
    out[m[1]] = decodeXml(m[3] ?? m[4] ?? '')
  }
  return out
}

// first <name ...>...</name> (or self-closing) block
function block (xml: string, name: string): { attrs: Record<string, string>, body: string } | null {
  const re = new RegExp(`<${name}(\\s[^>]*?)?(/>|>([\\s\\S]*?)</${name}>)`)
  const m = re.exec(xml)
  return m ? { attrs: attrs(m[1] ?? ''), body: m[3] ?? '' } : null
}

function blocks (xml: string, name: string): Array<{ attrs: Record<string, string>, body: string }> {
  const re = new RegExp(`<${name}(\\s[^>]*?)?(/>|>([\\s\\S]*?)</${name}>)`, 'g')
  return [...xml.matchAll(re)].map(m => ({ attrs: attrs(m[1] ?? ''), body: m[3] ?? '' }))
}

// item header / property lines PoB writes ("Item Level: 84", "Corrupted", …)
const META = /^[A-Za-z][\w ']*:\s*\S/
const FLAGS = /^(Shaper|Elder|Crusader|Redeemer|Hunter|Warlord|Synthesised|Fractured|Searing Exarch|Eater of Worlds) Item$|^(Corrupted|Mirrored|Split|Unidentified|Foulborn)$/i

export interface ParsedItemText { rarity: string, name: string, base: string, mods: string[], sockets?: string }

export function parseItemText (text: string): ParsedItemText {
  const lines = decodeXml(text).split(/\r?\n/).map(l => l.trim()).filter(Boolean)
  let rarity = ''
  const r = lines.findIndex(l => /^Rarity:/i.test(l))
  if (r >= 0) rarity = lines[r].replace(/^Rarity:\s*/i, '').trim()
  const rest = r >= 0 ? lines.slice(r + 1) : lines
  const named = /^(rare|unique|relic)$/i.test(rarity)
  const name = rest[0] ?? ''
  const base = named ? (rest[1] ?? '') : name
  const mods: string[] = []
  // Deathloom fork: sockets for the Gems tab ("Sockets: R-G-B B")
  const sockets = lines.find(l => /^Sockets:/i.test(l))?.replace(/^Sockets:\s*/i, '').trim() || undefined
  for (const l of rest.slice(named ? 2 : 1)) {
    if (META.test(l) || FLAGS.test(l)) continue
    // PoB tags: {crafted}{range:0.5}{variant:1,2}{tags:...}
    const t = l.replace(/\{[^}]*\}/g, '').trim()
    if (t && !mods.includes(t)) mods.push(t)
  }
  return { rarity: rarity ? rarity[0].toUpperCase() + rarity.slice(1).toLowerCase() : '', name, base, mods, ...(sockets ? { sockets } : {}) }
}

const MAX_ITEMS = 60
const MAX_GROUPS = 60

export function parseBuildXml (xml: string, sel: PobSetSelection = {}): PobBuildSummary {
  // PathOfBuilding2: PoB-PoE2's files (same layout)
  if (!/<PathOfBuilding2?[\s>]/.test(xml)) throw new Error('Not a Path of Building build file')
  const b = block(xml, 'Build')
  const stats: Record<string, number> = {}
  for (const s of blocks(b?.body ?? '', 'PlayerStat')) {
    const v = Number(s.attrs.value)
    if (s.attrs.stat && Number.isFinite(v)) stats[s.attrs.stat] = v
  }

  // Gems: active skill set (older builds: skills straight under <Skills>)
  const skillsEl = block(xml, 'Skills')
  let skillTitle: string | undefined
  let skillXml = skillsEl?.body ?? ''
  const sets = blocks(skillXml, 'SkillSet')
  if (sets.length) {
    const want = sel.skillSet != null ? String(sel.skillSet) : (skillsEl?.attrs.activeSkillSet ?? '1')
    const chosen = sets.find(s => s.attrs.id === want) ?? sets[0]
    skillXml = chosen.body
    skillTitle = chosen.attrs.title || undefined
  }
  const groups: PobBuildSummary['groups'] = []
  for (const sk of blocks(skillXml, 'Skill').slice(0, MAX_GROUPS)) {
    const gems = blocks(sk.body, 'Gem').map(g => ({
      name: g.attrs.nameSpec || g.attrs.skillId || '',
      level: Number(g.attrs.level) || undefined,
      quality: Number(g.attrs.quality) || undefined,
      enabled: g.attrs.enabled !== 'false'
    })).filter(g => g.name)
    if (!gems.length) continue
    groups.push({ label: sk.attrs.label || undefined, slot: sk.attrs.slot || undefined, enabled: sk.attrs.enabled !== 'false', gems })
  }
  const mainIdx = Number(b?.attrs.mainSocketGroup) - 1
  const mainGroup = groups[mainIdx]

  // Tree: active spec
  const treeEl = block(xml, 'Tree')
  const specs = blocks(treeEl?.body ?? '', 'Spec')
  const spec = specs[(sel.spec ?? (Number(treeEl?.attrs.activeSpec) || 1)) - 1] ?? specs[0]
  const nodes = (spec?.attrs.nodes ?? '').split(',').map(n => Number(n)).filter(n => Number.isInteger(n) && n > 0)
  const masteries: Record<string, string> = {}
  for (const m of (spec?.attrs.masteryEffects ?? '').matchAll(/\{(\d+),(\d+)\}/g)) masteries[m[1]] = m[2]

  // Items: active item set's slots
  const itemsEl = block(xml, 'Items')
  const itemText = new Map<string, string>()
  for (const it of blocks(itemsEl?.body ?? '', 'Item')) {
    if (it.attrs.id) itemText.set(it.attrs.id, it.body.replace(/<ModRange[^>]*\/>/g, ''))
  }
  const itemSets = blocks(itemsEl?.body ?? '', 'ItemSet')
  const wantSet = sel.itemSet != null ? String(sel.itemSet) : itemsEl?.attrs.activeItemSet
  const set = itemSets.find(s => s.attrs.id === wantSet) ?? itemSets[0]
  const slotEls = set ? blocks(set.body, 'Slot') : blocks(itemsEl?.body ?? '', 'Slot')
  const items: PobBuildSummary['items'] = []
  for (const s of slotEls) {
    const text = itemText.get(s.attrs.itemId ?? '')
    if (!s.attrs.name || !text || s.attrs.itemId === '0') continue
    items.push({ slot: s.attrs.name, ...parseItemText(text) })
    if (items.length >= MAX_ITEMS) break
  }

  // Deathloom fork (backlog #14): Configuration tab resistance penalty (active config set)
  const configEl = block(xml, 'Config')
  const cfgSets = blocks(configEl?.body ?? '', 'ConfigSet')
  const cfgBody = cfgSets.length ? (cfgSets.find(c => c.attrs.id === configEl?.attrs.activeConfigSet) ?? cfgSets[0]).body : (configEl?.body ?? '')
  const penaltyEl = blocks(cfgBody, 'Input').find(i => i.attrs.name === 'resistancePenalty')
  const penalty = penaltyEl ? Number(penaltyEl.attrs.number) : NaN
  const resPenalty = Number.isFinite(penalty) && penalty <= 0 && penalty >= -100 ? penalty : undefined

  return {
    className: b?.attrs.className || undefined,
    ascendancy: b?.attrs.ascendClassName && b.attrs.ascendClassName !== 'None' ? b.attrs.ascendClassName : undefined,
    level: Number(b?.attrs.level) || undefined,
    mainSkill: mainGroup?.gems.find(g => g.enabled)?.name,
    stats,
    groups,
    items,
    tree: {
      version: spec?.attrs.treeVersion || undefined,
      nodes,
      masteries,
      title: spec?.attrs.title || undefined,
      classId: spec?.attrs.classId != null ? Number(spec.attrs.classId) : undefined,
      ascendClassId: spec?.attrs.ascendClassId != null ? Number(spec.attrs.ascendClassId) : undefined
    },
    ...(resPenalty != null ? { resPenalty } : {}),
    sets: { spec: spec?.attrs.title || undefined, itemSet: set?.attrs.title || undefined, skillSet: skillTitle }
  }
}

const MAX_JEWELS = 40
const idList = (s: string | undefined) => (s ?? '').split(',').map(n => Number(n)).filter(n => Number.isInteger(n) && n > 0)
const specNodes = (sp: { attrs: Record<string, string> }) => new Set(idList(sp.attrs.nodes))

// the build's passive tree (Spec) that the tree map shows: the active one, or with
// allocIds (what PoB reports for the loadout picked) the one that matches them best
function pickSpec (xml: string, allocIds?: number[]): { attrs: Record<string, string>, body: string } | null {
  const treeEl = block(xml, 'Tree')
  const specs = blocks(treeEl?.body ?? '', 'Spec')
  if (!specs.length) return null
  let spec = specs[(Number(treeEl?.attrs.activeSpec) || 1) - 1] ?? specs[0]
  if (allocIds?.length) {
    let best = -1
    for (const sp of specs) {
      const set = specNodes(sp)
      let same = 0
      for (const id of allocIds) if (set.has(id)) same++
      const score = same * 2 - set.size // overlap, ties to the closest size
      if (score > best || (score === best && sp === spec)) { best = score; spec = sp }
    }
  }
  return spec
}

// Deathloom fork (backlog #36, PoE2): passives that only work with one weapon set.
// PoB-PoE2 saves them as <WeaponSet1 nodes="…"/> and <WeaponSet2 …/> inside the Spec;
// every other allocated passive works with both. Ids not in the Spec's nodes are dropped.
export function treeWeaponSets (xml: string, allocIds?: number[]): { set1: number[], set2: number[] } {
  const spec = pickSpec(xml, allocIds)
  if (!spec) return { set1: [], set2: [] }
  const taken = specNodes(spec)
  const ids = (n: 1 | 2) => [...new Set(blocks(spec.body, `WeaponSet${n}`).flatMap(b => idList(b.attrs.nodes)))]
    .filter(id => taken.has(id)).sort((a, b) => a - b)
  const set1 = ids(1)
  const one = new Set(set1)
  return { set1, set2: ids(2).filter(id => !one.has(id)) }
}

// Deathloom fork (Gerhard 1 Dec): jewels in the tree's sockets, for the tree map.
// Jewels in sockets the spec hasn't taken are left out.
export function treeJewels (xml: string, allocIds?: number[]): PobTreeJewel[] {
  const spec = pickSpec(xml, allocIds)
  if (!spec) return []
  const taken = specNodes(spec)
  const itemText = new Map<string, string>()
  for (const it of blocks(block(xml, 'Items')?.body ?? '', 'Item')) {
    if (it.attrs.id) itemText.set(it.attrs.id, it.body.replace(/<ModRange[^>]*\/>/g, ''))
  }
  const out: PobTreeJewel[] = []
  for (const s of blocks(spec.body, 'Socket')) {
    const node = Number(s.attrs.nodeId)
    const text = itemText.get(s.attrs.itemId ?? '')
    if (!Number.isInteger(node) || node <= 0 || !text || s.attrs.itemId === '0') continue
    // sockets on cluster jewels (ids >= 65536) aren't in the nodes list
    if (node < 65536 && !taken.has(node)) continue
    const it = parseItemText(text)
    out.push({
      node,
      name: it.name || it.base || 'Jewel',
      base: it.base,
      rarity: it.rarity,
      mods: it.mods.slice(0, 12),
      cluster: /cluster jewel/i.test(it.base)
    })
    if (out.length >= MAX_JEWELS) break
  }
  return out.sort((a, b) => a.node - b.node)
}

// Deathloom fork (Q4): the part of a build the map check uses (build-aware map
// mod warnings). Caps everything: friends' builds are someone else's data.
const MAX_PROFILE_GEMS = 80
const MAX_PROFILE_NODES = 400
const MAX_PROFILE_MODS = 20
export function buildMapProfile (sum: PobBuildSummary): BuildMapProfile {
  const stats: Record<string, number> = {}
  for (const [k, v] of Object.entries(sum.stats)) {
    if (/^[A-Za-z]{1,60}$/.test(k) && Number.isFinite(v)) stats[k] = v
  }
  const enabledGems = (g: PobBuildSummary['groups'][number]) => g.enabled ? g.gems.filter(x => x.enabled).map(x => x.name.slice(0, 80)) : []
  // the group parseBuildXml took the main skill from
  const main = sum.mainSkill ? sum.groups.find(g => g.gems.some(x => x.enabled && x.name === sum.mainSkill)) : undefined
  const gems: string[] = []
  for (const g of sum.groups) {
    for (const n of enabledGems(g)) if (!gems.includes(n) && gems.length < MAX_PROFILE_GEMS) gems.push(n)
  }
  const itemMods: string[] = []
  for (const it of sum.items) {
    for (const m of it.mods) {
      if (/curse|exposure/i.test(m) && itemMods.length < MAX_PROFILE_MODS) itemMods.push(m.slice(0, 120))
    }
  }
  return {
    mainSkill: sum.mainSkill?.slice(0, 80),
    stats,
    mainGems: main ? enabledGems(main) : (sum.mainSkill ? [sum.mainSkill.slice(0, 80)] : []),
    gems,
    itemMods,
    className: sum.className?.slice(0, 40),
    ascendancy: sum.ascendancy?.slice(0, 40),
    treeNodes: sum.tree.nodes.filter(n => Number.isInteger(n)).slice(0, MAX_PROFILE_NODES),
    ...(sum.resPenalty != null ? { resPenalty: sum.resPenalty } : {}),
    // 100 ideas #32, #33
    flasks: sum.items.filter(it => /^Flask \d$/.test(it.slot)).slice(0, 5).map(it => ({ name: (it.name || it.base).slice(0, 80), mods: it.mods.slice(0, 10).map(m => m.slice(0, 120)) })),
    // 100 ideas #46 (PoE2): the charms' base types
    charms: sum.items.filter(it => /^Charm \d$/.test(it.slot)).slice(0, 3).map(it => (it.base || it.name).slice(0, 80)),
    gemLevels: sum.groups.filter(g => g.enabled).flatMap(g => g.gems.filter(x => x.enabled)).slice(0, MAX_PROFILE_GEMS)
      .map(x => ({ name: x.name.slice(0, 80), ...(x.level ? { level: x.level } : {}), ...(x.quality != null ? { quality: x.quality } : {}) }))
  }
}

