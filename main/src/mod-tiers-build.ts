// Deathloom fork (W3, mod tier detail + spawn weights): turns RePoE's export of the
// game files (mods.json + base_items.json, https://github.com/repoe-fork, MIT,
// (c) 2016 brather1ng; game data (c) Grinding Gear Games) into the small file the
// price check reads when you hover a mod. Pure: used by tools/gen-mod-tiers.mjs
// (bundled copy) and by ModTierUpdater (refreshed copy after a game patch).
//
// Output:
//   types:   mod type names (the "family" a ladder is made of)
//   mods:    [affix name, 0 prefix / 1 suffix, type index, required level, text]
//   classes: per distinct set of rollable mods, the mod indices
//   weights: per class, the spawn weight of each of its mods (same order).
//            Left out when the export has no real weights (PoE2 only has 0/1).
//   bases:   base name -> class index

export interface RepoeMod {
  name?: string
  text?: string
  type: string
  domain: string
  generation_type: string
  required_level?: number
  is_essence_only?: boolean
  spawn_weights?: Array<{ tag: string, weight: number }>
}

export interface RepoeBase {
  name?: string
  domain: string
  tags?: string[]
  release_state?: string
}

export interface ModTierFile {
  v: number
  source: string
  types: string[]
  mods: Array<[string, number, number, number, string]>
  classes: number[][]
  weights?: number[][]
  bases: Record<string, number>
}

// The game's rule: the first spawn tag the base has decides the weight.
export function spawnWeight (mod: RepoeMod, tags: Set<string>): number {
  for (const w of mod.spawn_weights ?? []) {
    if (tags.has(w.tag)) return w.weight
  }
  return 0
}

export function buildModTiers (
  mods: Record<string, RepoeMod>,
  bases: Record<string, RepoeBase>,
  source: string
): ModTierFile {
  // Only mods that roll on their own as a prefix or suffix have tiers.
  const rollable = Object.entries(mods)
    .filter(([, m]) =>
      (m.generation_type === 'prefix' || m.generation_type === 'suffix') &&
      !m.is_essence_only &&
      m.name && m.text &&
      (m.spawn_weights ?? []).some(w => w.weight > 0))
    .sort(([a], [b]) => a < b ? -1 : 1)

  // PoE2's export only says "can roll" (weight 1), not how often.
  const realWeights = rollable.some(([, m]) => (m.spawn_weights ?? []).some(w => w.weight > 1))

  const types: string[] = []
  const typeIdx = new Map<string, number>()
  const outMods: ModTierFile['mods'] = []
  const modIdx = new Map<string, number>()
  function addMod (id: string, m: RepoeMod) {
    let i = modIdx.get(id)
    if (i != null) return i
    let t = typeIdx.get(m.type)
    if (t == null) { t = types.length; types.push(m.type); typeIdx.set(m.type, t) }
    i = outMods.length
    outMods.push([m.name!, m.generation_type === 'prefix' ? 0 : 1, t, m.required_level ?? 1, m.text!])
    modIdx.set(id, i)
    return i
  }

  const classes: number[][] = []
  const weights: number[][] = []
  const classKey = new Map<string, number>()
  const outBases: Record<string, number> = {}
  for (const b of Object.values(bases)) {
    if (b.release_state && b.release_state !== 'released') continue
    if (!b.name || b.name in outBases) continue
    const tags = new Set(b.tags ?? [])
    const list: number[] = []
    const wl: number[] = []
    for (const [id, m] of rollable) {
      if (m.domain !== b.domain) continue
      const w = spawnWeight(m, tags)
      if (w > 0) { list.push(addMod(id, m)); wl.push(w) }
    }
    if (!list.length) continue
    const key = list.join(',') + (realWeights ? '|' + wl.join(',') : '')
    let c = classKey.get(key)
    if (c == null) {
      c = classes.length
      classes.push(list)
      weights.push(wl)
      classKey.set(key, c)
    }
    outBases[b.name] = c
  }

  return {
    v: 2,
    source,
    types,
    mods: outMods,
    classes,
    ...(realWeights ? { weights } : {}),
    bases: outBases
  }
}

// Sanity check before a downloaded copy replaces the bundled one.
export function looksComplete (f: ModTierFile): boolean {
  return Object.keys(f.bases).length > 100 && f.mods.length > 500 && f.classes.length > 10
}

// "3.30.0.6" vs "3.30.0.4.3": numeric, part by part.
export function compareVersions (a: string, b: string): number {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0)
    if (d) return d
  }
  return 0
}
