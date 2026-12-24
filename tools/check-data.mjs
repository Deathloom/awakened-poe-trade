#!/usr/bin/env node
// Deathloom fork (idea 44): quick shape check of the bundled data files, with no
// npm install needed. The data jobs (conquerors-data, data-refresh, trade-data)
// run it before they commit: PRs they open with the built-in token don't start
// the Tests workflow, so without this a broken file could reach dev unchecked.
// Use: node tools/check-data.mjs   (exit 1 and a list of problems when one fails)
import { readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const DATA = join(dirname(fileURLToPath(import.meta.url)), '..', 'renderer', 'public', 'data')

// minimums sit well under today's sizes: they catch a file that came out empty
// or half-built, not normal changes between patches
export const RULES = [
  { file: 'div-cards.json', keys: { league: 'string', cards: ['array', 300] } },
  { file: 'item-drop.json', array: 80, item: { query: 'any', items: 'any' } },
  { file: 'mod-tiers.json', keys: { v: 'number', types: ['array', 1000], mods: ['array', 3000], classes: ['array', 100], bases: ['object', 800] } },
  { file: 'neversink-tiers.json', keys: { v: 'number', version: 'string', cats: ['object', 3] } },
  { file: 'wiki-content.json', keys: { v: 'number', licence: 'string', drops: ['object', 800], harvest: ['array', 30] } },
  { file: 'wiki-drops.json', keys: { v: 'number', licence: 'string', uniques: ['object', 800], bases: ['object', 500] } },
  { file: 'poe2/conquerors.json', keys: { v: 'number', patch: 'string', fields: ['object', 10], factions: ['array', 4], properties: ['array', 20], troops: ['array', 60], buildings: ['array', 30], battles: ['array', 10], commanders: ['array', 1], currencies: ['array', 5] } },
  { file: 'learn/learn-poe1.json', keys: { v: 'number', rev: 'number', checked: 'string', glossary: ['array', 100], lessons: ['array', 12] } },
  { file: 'learn/learn-poe2.json', keys: { v: 'number', rev: 'number', checked: 'string', glossary: ['array', 100], lessons: ['array', 12] } },
  { file: 'poe2/item-drop.json', array: 60, item: { query: 'any', items: 'any' } },
  { file: 'poe2/mod-tiers.json', keys: { v: 'number', types: ['array', 300], mods: ['array', 1200], classes: ['array', 60], bases: ['object', 800] } },
  { file: 'poe2/neversink-tiers.json', keys: { v: 'number', version: 'string', cats: ['object', 3] } },
  { file: 'poe2/wiki-content.json', keys: { v: 'number', licence: 'string', drops: ['object', 600] } },
  { file: 'poe2/wiki-drops.json', keys: { v: 'number', licence: 'string', uniques: ['object', 200], bases: ['object', 400] } },
  { file: 'en/items.ndjson', lines: 3000 },
  { file: 'en/stats.ndjson', lines: 3000 },
  { file: 'ko/items.ndjson', lines: 3000 },
  { file: 'ru/items.ndjson', lines: 3000 },
  { file: 'cmn-Hant/items.ndjson', lines: 3000 },
  { file: 'poe2/en/items.ndjson', lines: 2500 },
  { file: 'poe2/en/stats.ndjson', lines: 1000 },
  // backlog idea 7: the other PoE2 languages
  ...['ru', 'cmn-Hant', 'ko'].flatMap(l => [{ file: `poe2/${l}/items.ndjson`, lines: 2500 }, { file: `poe2/${l}/stats.ndjson`, lines: 1000 }])
]

const kindOf = (v) => Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v
const sizeOf = (v) => Array.isArray(v) ? v.length : (v && typeof v === 'object') ? Object.keys(v).length : 0

// pure: problems with one parsed value against one rule's keys
export function checkKeys (file, value, keys) {
  const out = []
  if (kindOf(value) !== 'object') return [`${file}: expected an object, got ${kindOf(value)}`]
  for (const [k, want] of Object.entries(keys)) {
    const [type, min] = Array.isArray(want) ? want : [want, 0]
    if (!(k in value)) { out.push(`${file}: "${k}" is missing`); continue }
    if (type !== 'any' && kindOf(value[k]) !== type) { out.push(`${file}: "${k}" should be ${type}, is ${kindOf(value[k])}`); continue }
    if (min && sizeOf(value[k]) < min) out.push(`${file}: "${k}" has ${sizeOf(value[k])}, expected at least ${min}`)
  }
  return out
}

// pure: problems with one file's text
export function checkText (rule, text) {
  const { file } = rule
  if (rule.lines) {
    const lines = text.split('\n').filter(Boolean)
    const out = []
    if (lines.length < rule.lines) out.push(`${file}: ${lines.length} lines, expected at least ${rule.lines}`)
    const bad = lines.findIndex((l) => { try { JSON.parse(l); return false } catch { return true } })
    if (bad >= 0) out.push(`${file}: line ${bad + 1} isn't valid JSON`)
    return out
  }
  let value
  try { value = JSON.parse(text) } catch (e) { return [`${file}: not valid JSON (${e.message})`] }
  if (rule.array) {
    if (!Array.isArray(value)) return [`${file}: expected a list`]
    const out = value.length < rule.array ? [`${file}: ${value.length} entries, expected at least ${rule.array}`] : []
    const bad = value.findIndex((x) => checkKeys(file, x, rule.item).length)
    if (bad >= 0) out.push(...checkKeys(`${file} entry ${bad + 1}`, value[bad], rule.item))
    return out
  }
  return checkKeys(file, value, rule.keys)
}

export function checkAll (dir = DATA, rules = RULES) {
  const out = []
  for (const r of rules) {
    const p = join(dir, r.file)
    if (!existsSync(p)) { out.push(`${r.file}: missing`); continue }
    out.push(...checkText(r, readFileSync(p, 'utf8')))
  }
  return out
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const problems = checkAll()
  if (problems.length) {
    for (const p of problems) console.log(`::error::${p}`)
    process.exit(1)
  }
  console.log(`Data files look right (${RULES.length} checked)`)
}
