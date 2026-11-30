#!/usr/bin/env node
// Deathloom fork (W3, mod tier detail): builds the tier ladders the price check
// shows when you hover a mod. Input is RePoE's export of the game files
// (https://github.com/repoe-fork, mods.json + base_items.json; game data
// (c) Grinding Gear Games). Idea credit: guybnd/woke-poe-trade (MIT), which shows
// every tier of a hovered mod; this is our own rewrite on a different source.
//
//   node tools/gen-mod-tiers.mjs <mods.json> <base_items.json> <out.json> [version]
//
// PoE1: out = renderer/public/data/mod-tiers.json
// PoE2: out = renderer/public/data/poe2/mod-tiers.json (RePoE's poe2 export)
//
// Output (kept small, loaded only on the first hover):
//   types:   mod type names (the "family" a ladder is made of)
//   mods:    [affix name, 0 prefix / 1 suffix, type index, required level, text]
//   classes: per distinct set of rollable mods, the mod indices
//   bases:   base name -> class index
import { readFileSync, writeFileSync } from 'node:fs'

const [modsPath, basesPath, outPath, version] = process.argv.slice(2)
if (!modsPath || !basesPath || !outPath) {
  console.error('usage: node tools/gen-mod-tiers.mjs <mods.json> <base_items.json> <out.json> [version]')
  process.exit(1)
}

const mods = JSON.parse(readFileSync(modsPath, 'utf8'))
const bases = JSON.parse(readFileSync(basesPath, 'utf8'))

// Only mods that roll on their own as a prefix or suffix have tiers.
const rollable = Object.entries(mods)
  .filter(([, m]) =>
    (m.generation_type === 'prefix' || m.generation_type === 'suffix') &&
    !m.is_essence_only &&
    m.name && m.text &&
    (m.spawn_weights ?? []).some(w => w.weight > 0))
  .sort(([a], [b]) => a < b ? -1 : 1)

// The game's rule: the first spawn tag the base has decides the weight.
function canSpawn (mod, tags) {
  for (const w of mod.spawn_weights) {
    if (tags.has(w.tag)) return w.weight > 0
  }
  return false
}

const types = []
const typeIdx = new Map()
const outMods = []
const modIdx = new Map()
function addMod (id, m) {
  let i = modIdx.get(id)
  if (i != null) return i
  let t = typeIdx.get(m.type)
  if (t == null) { t = types.length; types.push(m.type); typeIdx.set(m.type, t) }
  i = outMods.length
  outMods.push([m.name, m.generation_type === 'prefix' ? 0 : 1, t, m.required_level ?? 1, m.text])
  modIdx.set(id, i)
  return i
}

const classes = []
const classKey = new Map()
const outBases = {}
const seen = new Set()
for (const b of Object.values(bases)) {
  if (b.release_state && b.release_state !== 'released') continue
  if (!b.name || seen.has(b.name)) continue
  const tags = new Set(b.tags ?? [])
  const list = []
  for (const [id, m] of rollable) {
    if (m.domain !== b.domain) continue
    if (canSpawn(m, tags)) list.push(addMod(id, m))
  }
  if (!list.length) continue
  seen.add(b.name)
  const key = list.join(',')
  let c = classKey.get(key)
  if (c == null) { c = classes.length; classes.push(list); classKey.set(key, c) }
  outBases[b.name] = c
}

const out = { v: 1, source: `RePoE ${version ?? ''}`.trim(), types, mods: outMods, classes, bases: outBases }
const json = JSON.stringify(out)
writeFileSync(outPath, json + '\n')
console.log(`${Object.keys(outBases).length} bases, ${classes.length} classes, ${outMods.length} mods, ${json.length} bytes -> ${outPath}`)
