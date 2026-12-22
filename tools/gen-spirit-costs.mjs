#!/usr/bin/env node
// Deathloom fork (22 Dec idea 22): builds renderer/src/web/pob/poe2-spirit-costs.json,
// the base Spirit each PoE2 skill reserves, for the Gems tab's Spirit check.
// Read from Path of Building PoE2's skill data (MIT), PathOfBuildingCommunity's dev
// branch (the Deathloom fork the app pins follows it and isn't public). Game data
// (c) Grinding Gear Games. Re-run when POB2_PIN (main/src/pob/pob2-pin.ts) moves.
//
//   node tools/gen-spirit-costs.mjs [skills-folder]
//
// With a folder (a PoB-PoE2 checkout's src/Data/Skills), reads its act_*.lua,
// other.lua, minion.lua, sup_*.lua and ../Gems.lua; without, downloads them from GitHub
// (behind a proxy, Node's fetch needs NODE_USE_ENV_PROXY=1).
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const FILES = ['act_str', 'act_dex', 'act_int', 'other', 'minion', 'sup_str', 'sup_dex', 'sup_int']
const OUT = fileURLToPath(new URL('../renderer/src/web/pob/poe2-spirit-costs.json', import.meta.url))
const dir = process.argv[2]

async function source (name) {
  if (dir) {
    const p = join(dir, `${name}.lua`)
    return existsSync(p) ? readFileSync(p, 'utf8') : ''
  }
  const r = await fetch(`https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/dev/src/Data/Skills/${name}.lua`)
  if (r.status === 404) return ''
  if (!r.ok) throw new Error(`${name}.lua: HTTP ${r.status}`)
  return r.text()
}

// skills["Id"] = { name = "...", ... levels = { [1] = { spiritReservationFlat = 30, ... }, [2] = ...
// → { Id: [cost at level 1, level 2, ...] } (missing levels repeat the one before)
export function skillCosts (lua) {
  const out = {}
  for (const m of lua.matchAll(/skills\["([^"]+)"\]\s*=\s*\{(.*?)\n\}/gs)) {
    const levels = []
    for (const l of m[2].matchAll(/\n\t\t\[(\d+)\] = \{[^\n]*?spiritReservationFlat = (\d+)/g)) levels[Number(l[1]) - 1] = Number(l[2])
    if (!levels.length) continue
    for (let i = 0; i < levels.length; i++) if (levels[i] == null) levels[i] = levels[i - 1] ?? levels.find(v => v != null)
    out[m[1]] = levels
  }
  return out
}

// Gems.lua: gem name (as PoB build files save it) → its skill's id
export function gemSkills (lua) {
  const out = {}
  for (const m of lua.matchAll(/\n\t\["[^"]+"\] = \{(.*?)\n\t\}/gs)) {
    const name = /\n\t\tname = "([^"]+)"/.exec(m[1])?.[1]
    const id = /\n\t\tgrantedEffectId = "([^"]+)"/.exec(m[1])?.[1]
    if (name && id && !(name in out)) out[name] = id
  }
  return out
}

const skills = {}
for (const f of FILES) Object.assign(skills, skillCosts(await source(f)))
const gems = gemSkills(await source('../Gems'))
const all = {}
for (const [gem, id] of Object.entries(gems)) {
  const lv = skills[id]
  if (!lv) continue
  // one number when every level costs the same, else the list per gem level
  all[gem] = lv.every(v => v === lv[0]) ? lv[0] : lv
}
const sorted = Object.fromEntries(Object.entries(all).sort(([a], [b]) => a.localeCompare(b)))
writeFileSync(OUT, JSON.stringify({ made: new Date().toISOString().slice(0, 10), costs: sorted }) + '\n')
console.log(`${Object.keys(sorted).length} gems → ${OUT}`)
