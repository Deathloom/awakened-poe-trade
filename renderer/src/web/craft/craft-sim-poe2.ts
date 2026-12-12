// Deathloom fork (13 Dec 2026, backlog #33): PoE2 crafting simulator. PoE2 has no
// Alteration and its Chaos Orb swaps one mod, so the PoE1 roller doesn't fit.
// Three routes, each from a fresh base:
//   exalt   Transmutation + Augmentation, Regal, then Exalted Orbs to fill
//   essence Transmutation + Augmentation, then the essence (magic -> rare with its
//           mod), then Exalted Orbs; a Perfect essence goes on the rare after the
//           Regal (it removes a random mod first)
//   chaos   Orb of Alchemy, then Chaos Orbs (remove one mod, add one) until a hit
// Options: Greater / Perfect currency (minimum mod level), Sinistral / Dextral
// Exaltation omens, and one desecrated mod from an Abyssal bone (pick 1 of 3 at
// the Well of Souls, Necromancy omens, Omen of Abyssal Echoes).
// PoE2's data gives every allowed mod weight 1 (GGG doesn't publish PoE2 spawn
// weights), so every allowed tier counts as equally likely: good for comparing
// routes, optimistic for high tiers. Pure logic, unit tested in tests/craft-poe2.test.mjs.

import type { SimMod, Want } from './craft-sim'

export type Method2 = 'exalt' | 'essence' | 'chaos'
export type CurrencyTier = 'normal' | 'greater' | 'perfect'
export type BoneTier = 'Gnawed' | 'Preserved' | 'Ancient'

export interface Pool2 {
  mods: SimMod[]
  // desecrated mods an Abyssal bone can add
  desecrated: SimMod[]
  // prefixes (= suffixes) a rare can have: 3, jewels 2
  maxAffixes: number
  ilvl: number
  // Jawbone / Rib / Collarbone / Cranium
  bone: string
}

export interface Essence2 {
  name: string
  modId: string
  type: 'Prefix' | 'Suffix'
  group: string
  perfect: boolean
}

export interface Bone2 {
  tier: BoneTier
  // Sinistral / Dextral Necromancy: the bone adds the wanted mod's side only
  omens: boolean
  // Omen of Abyssal Echoes: new choices once when none is wanted
  echoes: boolean
}

export interface Sim2Options {
  method: Method2
  essence?: Essence2
  tier?: CurrencyTier
  // Sinistral / Dextral Exaltation when the missing mods are all on one side
  omens?: boolean
  bone?: Bone2
  // chaos route: Chaos Orbs on one base before starting a new one
  chaosPerBase?: number
  trials?: number
  random?: () => number
}

export interface Sim2Result {
  method: Method2
  trials: number
  hits: number
  // chance one base ends with every wanted mod (0..1)
  chance: number
  // bases on average until a hit
  attempts: number
  each: number[]
  impossible?: string
  // item name -> how many over all trials ('base' = the bases)
  used: Record<string, number>
}

// Minimum modifier level of Greater / Perfect currency (poe2db, mobalytics, 12 Dec 2026)
const MIN_LEVEL = {
  magic: { normal: 0, greater: 55, perfect: 70 },
  rare: { normal: 0, greater: 35, perfect: 50 }
} as const
const ANCIENT_MIN = 40
const GNAWED_MAX_ILVL = 64

export function currencyName (base: 'Orb of Transmutation' | 'Orb of Augmentation' | 'Regal Orb' | 'Exalted Orb' | 'Chaos Orb', tier: CurrencyTier): string {
  return tier === 'normal' ? base : `${tier === 'greater' ? 'Greater' : 'Perfect'} ${base}`
}
export function boneName (tier: BoneTier, kind: string): string {
  return `${tier} ${kind}`
}

interface Item { mods: SimMod[], prefixes: number, suffixes: number }
const newItem = (): Item => ({ mods: [], prefixes: 0, suffixes: 0 })
function addMod (item: Item, m: SimMod) {
  item.mods.push(m)
  if (m.type === 'Prefix') item.prefixes++
  else item.suffixes++
}
function removeAt (item: Item, i: number) {
  const [m] = item.mods.splice(i, 1)
  if (m.type === 'Prefix') item.prefixes--
  else item.suffixes--
}
const room = (item: Item, side: 'Prefix' | 'Suffix', cap: number) => (side === 'Prefix' ? item.prefixes : item.suffixes) < cap

function eligible (mods: SimMod[], item: Item, cap: number, minLevel: number, only?: 'Prefix' | 'Suffix'): SimMod[] {
  const groups = new Set(item.mods.map(m => m.group))
  return mods.filter(m => !groups.has(m.group) && (!only || m.type === only) && m.level >= minLevel && room(item, m.type, cap))
}
function pick (list: SimMod[], rnd: () => number): SimMod | null {
  let total = 0
  for (const m of list) total += m.weight
  if (total <= 0) return null
  let r = rnd() * total
  for (const m of list) {
    r -= m.weight
    if (r < 0) return m
  }
  return list[list.length - 1]
}
function rollOne (mods: SimMod[], item: Item, cap: number, minLevel: number, rnd: () => number, only?: 'Prefix' | 'Suffix'): boolean {
  const m = pick(eligible(mods, item, cap, minLevel, only), rnd)
  if (m) addMod(item, m)
  return m != null
}

const has = (item: Item, w: Want) => item.mods.some(m => w.ids.includes(m.id))

function sideOf (pool: Pool2, w: Want): 'Prefix' | 'Suffix' | undefined {
  return [...pool.mods, ...pool.desecrated].find(m => w.ids.includes(m.id))?.type
}
const isDesecrated = (pool: Pool2, w: Want) => pool.desecrated.some(m => w.ids.includes(m.id))

export function simulate2 (pool: Pool2, wants: Want[], opts: Sim2Options): Sim2Result {
  const rnd = opts.random ?? Math.random
  const trials = Math.max(1, Math.min(200_000, Math.floor(opts.trials ?? 20_000)))
  const tier = opts.tier ?? 'normal'
  const res: Sim2Result = { method: opts.method, trials, hits: 0, chance: 0, attempts: Infinity, each: wants.map(() => 0), used: {} }
  const use = (name: string, n = 1) => { res.used[name] = (res.used[name] ?? 0) + n }
  const cap = pool.maxAffixes
  const fail = (why: string) => { res.impossible = why; return res }

  if (!wants.length) return fail('Pick at least one mod you want.')
  if (new Set(wants.map(w => w.group)).size !== wants.length) return fail('Two wanted mods are in the same group; an item can only have one of them.')
  const ess = opts.method === 'essence' ? opts.essence : undefined
  if (opts.method === 'essence' && !ess) return fail('Pick an essence.')
  const desWants = wants.filter(w => isDesecrated(pool, w))
  if (desWants.length > 1) return fail('An item can only have one desecrated mod.')
  const desWant = desWants[0]
  if (desWant && opts.method === 'chaos') return fail('Desecrated mods come from an Abyssal bone: use the Exalted or Essence route.')
  if (desWant && !opts.bone) return fail('Pick an Abyssal bone for the desecrated mod.')
  if (desWant && opts.bone!.tier === 'Gnawed' && pool.ilvl > GNAWED_MAX_ILVL) return fail(`Gnawed bones only work on items up to item level ${GNAWED_MAX_ILVL}.`)
  if (desWant && opts.bone!.tier === 'Ancient' && !pool.desecrated.some(m => desWant.ids.includes(m.id) && m.level >= ANCIENT_MIN)) {
    return fail(`Ancient bones only add mods of level ${ANCIENT_MIN} and up: pick a higher tier of that mod or another bone.`)
  }
  const pre = wants.filter(w => sideOf(pool, w) === 'Prefix').length + (ess && !wants.some(w => w.group === ess.group) && ess.type === 'Prefix' ? 1 : 0)
  const suf = wants.filter(w => sideOf(pool, w) === 'Suffix').length + (ess && !wants.some(w => w.group === ess.group) && ess.type === 'Suffix' ? 1 : 0)
  if (pre > cap || suf > cap) return fail(`An item can only have ${cap} prefixes and ${cap} suffixes.`)
  const rareMin = MIN_LEVEL.rare[tier]
  const magicMin = MIN_LEVEL.magic[tier]
  const chaosPerBase = Math.max(1, Math.min(500, Math.floor(opts.chaosPerBase ?? 30)))

  // mods the plain currency should bring (not the essence's, not the desecrated one)
  const rolled = wants.filter(w => w !== desWant && !(ess && w.group === ess.group))
  const essenceMod: SimMod | undefined = ess ? { id: ess.modId, type: ess.type, group: ess.group, level: 0, weight: 0 } : undefined
  const total = cap * 2

  // Exalted Orbs until full (one slot kept for the bone), stopping once nothing is missing
  function exaltUp (item: Item) {
    const keep = desWant ? 1 : 0
    while (item.mods.length < total - keep) {
      const missing = rolled.filter(w => !has(item, w))
      if (!missing.length) return
      const sides = new Set(missing.map(w => sideOf(pool, w)))
      if ([...sides].some(s => s && !room(item, s, cap))) return
      let only: 'Prefix' | 'Suffix' | undefined
      if (opts.omens && sides.size === 1) {
        only = [...sides][0]
        use(only === 'Prefix' ? 'Omen of Sinistral Exaltation' : 'Omen of Dextral Exaltation')
      }
      use(currencyName('Exalted Orb', tier))
      if (!rollOne(pool.mods, item, cap, rareMin, rnd, only)) return
    }
  }

  function desecrate (item: Item) {
    if (!desWant || !opts.bone) return
    const side = sideOf(pool, desWant)!
    if (!room(item, side, cap) || item.mods.length >= total) return
    const b = opts.bone
    use(boneName(b.tier, pool.bone))
    let only: 'Prefix' | 'Suffix' | undefined
    if (b.omens) {
      only = side
      use(side === 'Prefix' ? 'Omen of Sinistral Necromancy' : 'Omen of Dextral Necromancy')
    }
    const minLevel = b.tier === 'Ancient' ? ANCIENT_MIN : 0
    const offer = () => {
      const list = eligible(pool.desecrated, item, cap, minLevel, only)
      const out: SimMod[] = []
      for (let i = 0; i < 3 && list.length; i++) {
        const m = pick(list, rnd)
        if (!m) break
        out.push(m)
        list.splice(list.indexOf(m), 1)
      }
      return out
    }
    let choices = offer()
    let got = choices.find(m => desWant.ids.includes(m.id))
    if (!got && b.echoes) {
      use('Omen of Abyssal Echoes')
      choices = offer()
      got = choices.find(m => desWant.ids.includes(m.id))
    }
    const keep = got ?? choices[0]
    if (keep) addMod(item, keep)
  }

  // magic item worth carrying on with: with two or more mods to roll, it needs one of them
  const magicOk = (item: Item) => rolled.length < 2 || rolled.some(w => has(item, w))

  for (let t = 0; t < trials; t++) {
    const item = newItem()
    use('base')
    if (opts.method === 'chaos') {
      use('Orb of Alchemy')
      for (let i = 0; i < 4; i++) rollOne(pool.mods, item, cap, 0, rnd)
      for (let n = 0; n < chaosPerBase && !wants.every(w => has(item, w)); n++) {
        use(currencyName('Chaos Orb', tier))
        if (item.mods.length) removeAt(item, Math.floor(rnd() * item.mods.length))
        rollOne(pool.mods, item, cap, rareMin, rnd)
      }
    } else {
      use(currencyName('Orb of Transmutation', tier))
      rollOne(pool.mods, item, 1, magicMin, rnd)
      if (item.mods.length === 1) {
        use(currencyName('Orb of Augmentation', tier))
        rollOne(pool.mods, item, 1, magicMin, rnd)
      }
      if (magicOk(item)) {
        if (ess && !ess.perfect) {
          use(ess.name)
          if (!item.mods.some(m => m.group === ess.group)) addMod(item, essenceMod!)
        } else {
          use(currencyName('Regal Orb', tier))
          rollOne(pool.mods, item, cap, rareMin, rnd)
          if (ess?.perfect && !item.mods.some(m => m.group === ess.group)) {
            // a random mod goes; when the essence's side is full it has to be one of that side
            use(ess.name)
            const idx = item.mods.map((m, i) => ({ m, i })).filter(x => room(item, ess.type, cap) || x.m.type === ess.type)
            if (idx.length) removeAt(item, idx[Math.floor(rnd() * idx.length)].i)
            addMod(item, essenceMod!)
          }
        }
        exaltUp(item)
        desecrate(item)
      }
    }
    let all = true
    wants.forEach((w, i) => {
      const hit = has(item, w) || (ess != null && w.group === ess.group && item.mods.some(m => m.id === ess.modId))
      if (hit) res.each[i]++
      else all = false
    })
    if (all) res.hits++
  }
  res.chance = res.hits / trials
  res.attempts = res.hits ? trials / res.hits : Infinity
  res.each = res.each.map(n => n / trials)
  return res
}

// Average cost per hit (in the price unit, exalted for PoE2): everything used over
// all trials, bases included at `baseCost`, divided by the hits. `missing` lists
// items without a price (then cost is undefined).
export function costPerHit2 (res: Sim2Result, price: (name: string) => number | undefined, baseCost = 0): { cost?: number, missing: string[] } {
  if (!res.hits) return { missing: [] }
  let total = 0
  const missing: string[] = []
  for (const [name, n] of Object.entries(res.used)) {
    if (name === 'base') { total += baseCost * n; continue }
    const each = name === 'Exalted Orb' ? 1 : price(name)
    if (each == null) missing.push(name)
    else total += each * n
  }
  return missing.length ? { missing } : { cost: total / res.hits, missing }
}

// Per base, on average: how many of each item (for the "uses" line)
export function usesPerBase (res: Sim2Result): Array<{ name: string, each: number }> {
  return Object.entries(res.used)
    .filter(([name]) => name !== 'base')
    .map(([name, n]) => ({ name, each: n / res.trials }))
    .sort((a, b) => b.each - a.each)
}
