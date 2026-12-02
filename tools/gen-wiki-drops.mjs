#!/usr/bin/env node
// Deathloom fork (W4): builds the drop info the price check shows for a unique or a
// base: the area level it starts dropping at, whether it still drops, and where a
// restricted unique comes from (a boss, a league mechanic, a vendor recipe).
//
//   node tools/gen-wiki-drops.mjs [poe1|poe2|both]     (default both)
//
// Writes renderer/public/data/wiki-drops.json (PoE1) and
// renderer/public/data/poe2/wiki-drops.json (PoE2).
//
// Source: the item tables (Cargo) of the community wikis, poewiki.net and
// poe2wiki.net. Their text is CC BY-NC-SA 3.0: Orbhoarder is free and non-commercial,
// the files and the price check credit the wiki and link the licence, and the text is
// shortened (markup and hover boxes removed). Idea from woke-poe-trade (MIT), whose
// drop-data script reads the same tables; this one is written fresh.
// Requests go one at a time, half a second apart, with a plain User-Agent.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const GAMES = {
  poe1: {
    host: 'https://www.poewiki.net',
    out: '../renderer/public/data/wiki-drops.json',
    monsters: true
  },
  poe2: {
    host: 'https://www.poe2wiki.net',
    out: '../renderer/public/data/poe2/wiki-drops.json',
    // the PoE2 wiki's monsters table is empty: drop text only
    monsters: false
  }
}

// Item classes whose bases get a drop level (gear, flasks, jewels). Classes a game
// doesn't have return nothing.
const BASE_CLASSES = [
  'Amulet', 'Ring', 'Belt', 'Body Armour', 'Boots', 'Gloves', 'Helmet', 'Shield', 'Quiver',
  'Claw', 'Dagger', 'Rune Dagger', 'One Hand Sword', 'Thrusting One Hand Sword', 'One Hand Axe',
  'One Hand Mace', 'Sceptre', 'Wand', 'Bow', 'Staff', 'Warstaff', 'Two Hand Sword', 'Two Hand Axe',
  'Two Hand Mace', 'FishingRod', 'Crossbow', 'Spear', 'Flail', 'Focus', 'Buckler', 'Talisman',
  'Trap Tool', 'LifeFlask', 'ManaFlask', 'HybridFlask', 'UtilityFlask', 'Charm', 'Tincture',
  'Jewel', 'AbyssJewel'
]

const PAGE = 500
const UA = 'Orbhoarder-data-builder (github.com/Deathloom/awakened-poe-trade)'
const MAX_TEXT = 300
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms))

// The wiki sends its markup HTML-escaped.
function decode (s) {
  return s
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#0?39;/g, '\'').replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, ' ').replace(/&#91;/g, '[').replace(/&#93;/g, ']')
    .replace(/&amp;/g, '&')
}

// Removes every element whose class marks it as shown only on hover (a whole item
// box inside an item link), with everything nested in it.
function stripHoverBoxes (s) {
  let out = ''
  let skip = 0
  for (const m of s.matchAll(/(<(span|div)\b[^>]*>)|(<\/(?:span|div)>)|([^<]+|<)/g)) {
    if (m[1]) {
      if (skip) skip++
      else if (/hoverbox__display|c-item-hoverbox__display/.test(m[1])) skip = 1
      else out += m[1]
    } else if (m[3]) {
      if (skip) skip--
      else out += m[3]
    } else if (!skip) out += m[4]
  }
  return out
}

export function plainText (s) {
  return stripHoverBoxes(decode(String(s ?? '')))
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/\d+x\d+px\|link=[^|<]*\|alt=([^<|]*)/g, '$1')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\[(?:confirmation|citation) needed\]/gi, '')
    .replace(/'''?/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function clip (s) {
  return s.length > MAX_TEXT ? s.slice(0, MAX_TEXT - 1).replace(/\s+\S*$/, '') + '…' : s
}

async function cargo (host, params) {
  const url = `${host}/w/api.php?` + new URLSearchParams({ action: 'cargoquery', format: 'json', ...params })
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } })
    if (res.ok) {
      const body = await res.json()
      if (!Array.isArray(body.cargoquery)) throw new Error(`No rows from ${url}: ${JSON.stringify(body).slice(0, 300)}`)
      await sleep(500)
      return body.cargoquery.map(r => r.title)
    }
    if (attempt >= 4) throw new Error(`${res.status} from ${url}`)
    await sleep(2000 * attempt)
  }
}

async function all (host, params) {
  const rows = []
  for (let offset = 0; ; offset += PAGE) {
    const page = await cargo(host, { ...params, limit: String(PAGE), offset: String(offset) })
    rows.push(...page)
    if (page.length < PAGE) return rows
  }
}

const num = (v) => {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0
}

async function monsterNames (host, ids) {
  const names = new Map()
  const list = [...ids].filter(id => /^[\w/]+$/.test(id))
  for (let i = 0; i < list.length; i += 40) {
    const chunk = list.slice(i, i + 40)
    const rows = await cargo(host, {
      tables: 'monsters',
      fields: 'metadata_id=id,name',
      where: `metadata_id IN (${chunk.map(id => `"${id}"`).join(',')})`,
      limit: '500'
    })
    for (const r of rows) names.set(r.id, plainText(r.name))
  }
  return names
}

// One unique can have several rows (versions, legacy copies). It drops if any row
// drops freely; otherwise restricted beats "no longer drops"; a text beats none.
export function mergeUniqueRows (rows) {
  const out = {}
  const free = new Set()
  const monsters = {}
  // lowest drop level per kind of row: 0 drops freely, 1 restricted, 2 no longer drops
  const levels = {}
  for (const row of rows) {
    const name = plainText(row.name)
    if (!name) continue
    const level = num(row['drop level'])
    const disabled = row['drop enabled'] === '0'
    const restricted = row['is drop restricted'] === '1'
    const prev = out[name] ?? {}
    const kind = disabled ? 2 : restricted ? 1 : 0
    const lv = levels[name] ??= [0, 0, 0]
    if (level && (!lv[kind] || level < lv[kind])) lv[kind] = level
    if (!disabled && !restricted) free.add(name)
    else {
      const text = clip(plainText(row['drop text']))
      if (restricted && !disabled) { prev.r = 1; delete prev.d } else if (!prev.r) prev.d = 1
      if (text && (!prev.t || (restricted && !disabled))) prev.t = text
      for (const m of String(row['drop monsters'] ?? '').split(',')) if (m.trim()) (monsters[name] ??= new Set()).add(m.trim())
    }
    out[name] = prev
  }
  for (const name of free) {
    delete out[name].r
    delete out[name].d
    delete out[name].t
    delete monsters[name]
  }
  for (const [name, e] of Object.entries(out)) {
    const lv = levels[name]
    const l = free.has(name) ? lv[0] : e.r ? lv[1] : lv[2]
    if (l) e.l = l
  }
  return { uniques: out, monsters }
}

export function mergeBaseRows (rows) {
  const out = {}
  for (const row of rows) {
    const name = plainText(row.name)
    const level = num(row['drop level'])
    if (!name || !level) continue
    const disabled = row['drop enabled'] === '0'
    const prev = out[name]
    // a base that drops beats a legacy copy of the same name
    if (!prev || (prev.d && !disabled) || (!!prev.d === disabled && level < prev.l)) {
      out[name] = disabled ? { l: level, d: 1 } : { l: level }
    }
  }
  return out
}

async function build (game) {
  const { host, out, monsters: withMonsters } = GAMES[game]
  const uniqueRows = await all(host, {
    tables: 'items',
    fields: 'name,drop_level,drop_enabled,is_drop_restricted,drop_text' + (withMonsters ? ',drop_monsters' : ''),
    where: 'rarity_id="unique"',
    order_by: 'name'
  })
  const { uniques, monsters } = mergeUniqueRows(uniqueRows)
  if (withMonsters) {
    const ids = new Set(Object.values(monsters).flatMap(s => [...s]))
    const names = await monsterNames(host, ids)
    for (const [name, set] of Object.entries(monsters)) {
      if (uniques[name].t) continue
      const named = [...new Set([...set].map(id => names.get(id)).filter(Boolean))]
      if (named.length) uniques[name].t = clip(`Drops from ${named.join(', ')}.`)
    }
  }
  const baseRows = await all(host, {
    tables: 'items',
    fields: 'name,drop_level,drop_enabled',
    where: `rarity_id="normal" AND drop_level>0 AND class_id IN (${BASE_CLASSES.map(c => `"${c}"`).join(',')})`,
    order_by: 'name'
  })
  const bases = mergeBaseRows(baseRows)
  const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0))
  const data = {
    v: 1,
    source: `${host}/ (Cargo table "items"), ${new Date().toISOString().slice(0, 10)}`,
    licence: 'Text from the Path of Exile community wiki, CC BY-NC-SA 3.0 (https://creativecommons.org/licenses/by-nc-sa/3.0/), shortened. Game data (c) Grinding Gear Games.',
    uniques: sorted(uniques),
    bases: sorted(bases)
  }
  const file = fileURLToPath(new URL(out, import.meta.url))
  mkdirSync(dirname(file), { recursive: true })
  const text = JSON.stringify(data)
  const u = Object.values(uniques)
  if (u.length < 100 || Object.keys(bases).length < 100) throw new Error(`${game}: too few rows (${u.length} uniques, ${Object.keys(bases).length} bases), not writing`)
  writeFileSync(file, text + '\n')
  console.log(`${game}: ${u.length} uniques (${u.filter(e => e.r).length} restricted, ${u.filter(e => e.d).length} no longer drop), ${Object.keys(bases).length} bases, ${(text.length / 1024).toFixed(0)} KB`)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const arg = process.argv[2] ?? 'both'
  const games = arg === 'both' ? ['poe1', 'poe2'] : [arg]
  if (!games.every(g => g in GAMES)) {
    console.error('usage: node tools/gen-wiki-drops.mjs [poe1|poe2|both]')
    process.exit(1)
  }
  for (const g of games) await build(g)
}
