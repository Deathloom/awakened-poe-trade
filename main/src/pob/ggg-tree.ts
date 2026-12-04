// Deathloom fork (Gerhard 4 Dec 2026): GGG's official tree data exports
// (pathofexile.com/developer/docs/data): skilltree-export (PoE1 passive tree),
// poe2-skilltree-export (PoE2 passive tree) and atlastree-export (PoE1 Atlas
// tree; GGG publishes no PoE2 atlas data). Only data.json is read: never the
// art in those repos. Pure: turns data.json into the layouts the tree views
// draw (unit-tested in tests/ggg-tree.test.mjs). Tree data (c) Grinding Gear
// Games; Orbhoarder isn't affiliated with or endorsed by Grinding Gear Games.

import type { PobTreeMapLayout, PobTreeMapNode } from '../../../ipc/types'

export type GggTreeKind = 'poe1' | 'poe2' | 'atlas'

export const GGG_TREE_URLS: Record<GggTreeKind, string> = {
  poe1: 'https://raw.githubusercontent.com/grindinggear/skilltree-export/master/data.json',
  poe2: 'https://raw.githubusercontent.com/grindinggear/poe2-skilltree-export/master/data.json',
  atlas: 'https://raw.githubusercontent.com/grindinggear/atlastree-export/master/data.json'
}

// PoE1 / Atlas orbits with 16 and 40 nodes aren't evenly spaced (GGG's
// skilltree-export README, 3.17.0); same tables as PoB and tools/gen-atlas-tree.py
const A16 = [0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330]
const A40 = [0, 10, 20, 30, 40, 45, 50, 60, 70, 80, 90, 100, 110, 120, 130, 135, 140, 150, 160, 170,
  180, 190, 200, 210, 220, 225, 230, 240, 250, 260, 270, 280, 290, 300, 310, 315, 320, 330, 340, 350]
// PoE2's data.json has no constants block (values as in PoB-PoE2's tree data)
const POE2_RADII = [0, 82, 162, 335, 493, 662, 846, 251, 1080, 1322]

type Raw = Record<string, any>

function angle (perOrbit: number, index: number): number {
  const deg = perOrbit === 16 ? A16[index] : perOrbit === 40 ? A40[index] : undefined
  return deg != null ? deg * Math.PI / 180 : 2 * Math.PI * index / perOrbit
}

function statLines (stats: unknown): string[] {
  if (!Array.isArray(stats)) return []
  return stats.flatMap(s => String(s).split('\n')).map(s => s.trim()).filter(Boolean)
}

function check (data: unknown): Raw {
  const d = data as Raw
  if (!d || typeof d !== 'object' || !d.nodes || typeof d.nodes !== 'object' || !d.groups || typeof d.groups !== 'object') {
    throw new Error('not a GGG tree export')
  }
  return d
}

function position (d: Raw, v: Raw, radii: number[], perOrbit: number[] | undefined): [number, number] | null {
  if (typeof v.x === 'number' && typeof v.y === 'number') return [v.x, v.y]
  const g = d.groups[String(v.group)]
  const o = Number(v.orbit ?? 0)
  const r = radii[o]
  const c = perOrbit?.[o]
  if (!g || typeof g.x !== 'number' || r == null || !c) return null
  const a = angle(c, Number(v.orbitIndex ?? 0))
  return [g.x + Math.sin(a) * r, g.y - Math.cos(a) * r]
}

// The passive tree in the same shape PoB's ImpactServer treeMap sends (and with
// the same nodes left out: proxies, blighted (Blight anoint-only) nodes, nodes
// without a group). Node kinds as there: 0 normal, 1 notable, 2 keystone,
// 3 mastery, 4 jewel socket, 5 class start, 6 ascendancy start.
export function passiveLayout (data: unknown, game: 'poe1' | 'poe2'): PobTreeMapLayout {
  const d = check(data)
  const radii: number[] = Array.isArray(d.constants?.orbitRadii) ? d.constants.orbitRadii : (game === 'poe2' ? POE2_RADII : [])
  const perOrbit: number[] | undefined = Array.isArray(d.constants?.skillsPerOrbit) ? d.constants.skillsPerOrbit : undefined
  // PoE2 names ascendancies by id (Witch1); PoB uses the name (Infernalist)
  const ascNames = new Map<string, string>()
  for (const c of Array.isArray(d.classes) ? d.classes : []) {
    for (const a of Array.isArray(c?.ascendancies) ? c.ascendancies : []) {
      if (a?.id && a?.name) ascNames.set(String(a.id), String(a.name))
    }
  }
  const ascOf = (v: Raw): string | false =>
    typeof v.ascendancyName === 'string' ? v.ascendancyName : (typeof v.ascendancyId === 'string' ? (ascNames.get(v.ascendancyId) ?? false) : false)
  const kindOf = (v: Raw): number =>
    v.classStartIndex != null ? 5 : v.isAscendancyStart ? 6 : v.isMastery ? 3 : v.isJewelSocket ? 4 : v.isKeystone ? 2 : v.isNotable ? 1 : 0
  const usable = (key: string, v: Raw | undefined): v is Raw => {
    if (!v || key === 'root' || v.skill == null || v.group == null || v.isProxy || v.isBlighted) return false
    const id = Number(v.skill)
    const g = d.groups[String(v.group)]
    return Number.isInteger(id) && id > 0 && id < 65536 && g != null && !g.isProxy
  }

  const nodes: PobTreeMapNode[] = []
  const groups: Record<string, [number, number]> = {}
  for (const [key, v] of Object.entries(d.nodes as Record<string, Raw>)) {
    if (!usable(key, v)) continue
    const p = position(d, v, radii, perOrbit)
    if (!p) continue
    const g = d.groups[String(v.group)]
    groups[String(v.group)] = [Math.round(g.x), Math.round(g.y)]
    nodes.push([Number(v.skill), Math.round(p[0]), Math.round(p[1]), kindOf(v), Number(v.group), Number(v.orbit ?? 0),
      String(v.name ?? ''), ascOf(v), statLines(v.stats)])
  }
  nodes.sort((a, b) => a[0] - b[0])

  const links: Array<[number, number]> = []
  const seen = new Set<string>()
  for (const [key, v] of Object.entries(d.nodes as Record<string, Raw>)) {
    if (!usable(key, v)) continue
    for (const to of Array.isArray(v.out) ? v.out : []) {
      const w = d.nodes[String(to)] as Raw | undefined
      if (!usable(String(to), w)) continue
      const a = Number(v.skill); const b = Number(w.skill)
      const pair = a < b ? `${a},${b}` : `${b},${a}`
      if (seen.has(pair)) continue
      seen.add(pair)
      if (kindOf(v) === 5 || kindOf(w) === 5 || v.isMastery || w.isMastery || ascOf(v) !== ascOf(w)) continue
      links.push([a, b])
    }
  }
  return { nodes, groups, links, orbitRadii: radii }
}

export interface GggAtlasLayout {
  version: string
  nodes: Array<[number, number, number, number, number, number, string, false, string[]]>
  groups: Record<string, [number, number]>
  orbitRadii: number[]
  links: Array<[number, number]>
  arcs: Array<[number, number, number, number]>
  variants: Record<string, Array<[number, string[]]>>
  points: number | null
}

// The Atlas tree, same output as tools/gen-atlas-tree.py (renderer/src/web/atlas/atlas-tree.json)
export function atlasLayout (data: unknown, version: string): GggAtlasLayout {
  const d = check(data)
  const radii: number[] = d.constants?.orbitRadii ?? []
  const perOrbit: number[] = d.constants?.skillsPerOrbit ?? []
  const all = d.nodes as Record<string, Raw>
  const starts = new Set<number>((all.root?.out ?? []).map((x: unknown) => Number(x)))
  const nodes: GggAtlasLayout['nodes'] = []
  const used = new Set<string>()
  const variants: GggAtlasLayout['variants'] = {}
  for (const [key, v] of Object.entries(all)) {
    if (key === 'root' || v?.skill == null) continue
    const sid = Number(v.skill)
    const p = position(d, v, radii, perOrbit)
    if (!p) continue
    const kind = starts.has(sid) ? 5 : v.isKeystone ? 2 : v.isMastery ? 3 : v.isNotable ? 1 : 0
    nodes.push([sid, Math.round(p[0]), Math.round(p[1]), kind, Number(v.group), Number(v.orbit ?? 0), String(v.name ?? ''), false, statLines(v.stats)])
    used.add(String(v.group))
    if (Array.isArray(v.variantEffects) && v.variantEffects.length) {
      variants[String(sid)] = v.variantEffects.map((e: Raw) => [Number(e.effect), statLines(e.stats)] as [number, string[]])
    }
  }
  nodes.sort((a, b) => a[0] - b[0])
  const links: GggAtlasLayout['links'] = []
  const arcs: GggAtlasLayout['arcs'] = []
  const seen = new Set<string>()
  for (const [key, v] of Object.entries(all)) {
    if (key === 'root' || v?.skill == null) continue
    const a = Number(v.skill)
    const special = new Map<string, Raw>()
    for (const c of Array.isArray(v.connections) ? v.connections : []) {
      if ((c?.orbit ?? 0) !== 0) special.set(String(c.to), c)
    }
    for (const to of Array.isArray(v.out) ? v.out : []) {
      const w = all[String(to)]
      if (!w || w.skill == null) continue
      const b = Number(w.skill)
      const pair = a < b ? `${a},${b}` : `${b},${a}`
      if (seen.has(pair)) continue
      seen.add(pair)
      // masteries are art labels, never linked
      if (w.isMastery || v.isMastery) continue
      const c = special.get(String(to))
      if (c) arcs.push([a, b, Math.round(c.orbitX), Math.round(c.orbitY)])
      else links.push([a, b])
    }
  }
  const groups: GggAtlasLayout['groups'] = {}
  for (const k of [...used].sort((x, y) => Number(x) - Number(y))) {
    const g = d.groups[k]
    if (g) groups[k] = [Math.round(g.x), Math.round(g.y)]
  }
  const points = d.points?.totalPoints
  return { version, nodes, groups, orbitRadii: radii, links, arcs, variants, points: typeof points === 'number' ? points : null }
}

// Use GGG's passive tree layout only when it has every node the build (and the
// live character) allocate; otherwise PoB's own layout for the build's version.
export function layoutCovers (layout: PobTreeMapLayout, ...idLists: Array<number[] | undefined>): boolean {
  const ids = new Set(layout.nodes.map(n => n[0]))
  return idLists.every(list => (list ?? []).every(id => id >= 65536 || ids.has(id)))
}

// PoB's src/GameVersions.lua: the newest tree version it knows (latestTreeVersion
// is the last entry of treeVersionList)
export function latestPobTreeVersion (lua: string): string | null {
  const m = /treeVersionList\s*=\s*\{([^}]*)\}/.exec(lua)
  if (!m) return null
  const all = [...m[1].matchAll(/"([^"]+)"/g)].map(x => x[1])
  return all.length ? all[all.length - 1] : null
}
