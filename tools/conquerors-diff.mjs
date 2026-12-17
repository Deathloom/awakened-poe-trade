#!/usr/bin/env node
// Deathloom fork (idea 4, 17 Dec 2026): what changed in the Conquerors data
// between two patches. The Conquerors data job runs it on the committed file
// and the new one before it commits:
//   node tools/conquerors-diff.mjs <old.json> <new.json> --write   adds `changes` to new.json
// and prints a Markdown list for the pull request. The app shows `changes` in
// Reference → League → Conquerors. Only numbers that matter for picks are
// compared (troop power, life, damage and gold; building cost).
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const TROOP_FIELDS = [['power', 'Army Power'], ['life', 'life'], ['damage', 'damage'], ['atlasGold', 'Atlas gold'], ['bastionGold', 'Bastion gold']]
const MAX = 60

const troopKey = t => `${t.id}|${t.veterancy ?? ''}`
const troopName = t => t.veterancy && t.veterancy !== 'Regular' ? `${t.name} (${t.veterancy})` : t.name

export function diffConquerors (oldData, newData) {
  const changes = []
  const oldTroops = new Map((oldData?.troops ?? []).map(t => [troopKey(t), t]))
  const newTroops = new Map((newData?.troops ?? []).map(t => [troopKey(t), t]))
  for (const [k, t] of newTroops) {
    const o = oldTroops.get(k)
    if (!o) { changes.push({ kind: 'troop', name: troopName(t), what: 'new troop' }); continue }
    for (const [f, label] of TROOP_FIELDS) {
      if (o[f] !== t[f] && (o[f] != null || t[f] != null)) changes.push({ kind: 'troop', name: troopName(t), what: label, from: o[f] ?? null, to: t[f] ?? null })
    }
  }
  for (const [k, o] of oldTroops) if (!newTroops.has(k)) changes.push({ kind: 'troop', name: troopName(o), what: 'removed' })
  const oldB = new Map((oldData?.buildings ?? []).map(b => [b.id, b]))
  const newB = new Map((newData?.buildings ?? []).map(b => [b.id, b]))
  for (const [k, b] of newB) {
    const o = oldB.get(k)
    if (!o) changes.push({ kind: 'building', name: b.name, what: 'new building' })
    else if (o.cost !== b.cost) changes.push({ kind: 'building', name: b.name, what: 'cost', from: o.cost, to: b.cost })
  }
  for (const [k, o] of oldB) if (!newB.has(k)) changes.push({ kind: 'building', name: o.name, what: 'removed' })
  const list = summarise(dropVariantEchoes(changes, newData?.troops ?? []))
  return { from: oldData?.patch ?? null, to: newData?.patch ?? null, total: list.length, list: list.slice(0, MAX) }
}

// Veteran and Elite rows say nothing new when their Regular row changed the
// same number (old tables gave them its value, new ones leave it to Regular).
function dropVariantEchoes (changes, troops) {
  const regular = new Map(changes.filter(c => c.kind === 'troop' && c.from !== undefined && !/\((Veteran|Elite)\)$/.test(c.name)).map(c => [`${c.name}|${c.what}`, c.to]))
  return changes.filter(c => {
    const m = /^(.*) \((Veteran|Elite)\)$/.exec(c.name)
    if (!m || c.from === undefined) return true
    return !regular.has(`${m[1]}|${c.what}`)
  })
}

// game gold is rounded, so 155 → 78 still counts as halved
const ratioOf = c => Math.round((c.to / c.from) * 20) / 20

// When most troops changed one number by the same factor (like gold halved),
// say it once and list only the troops that changed differently.
function summarise (changes) {
  const out = []
  const byWhat = new Map()
  for (const c of changes) {
    if (c.kind === 'troop' && typeof c.from === 'number' && typeof c.to === 'number' && c.from !== 0) {
      const list = byWhat.get(c.what) ?? []
      list.push(c)
      byWhat.set(c.what, list)
    }
  }
  const folded = new Set()
  for (const [what, list] of byWhat) {
    if (list.length < 5) continue
    const counts = new Map()
    for (const c of list) { const r = ratioOf(c); counts.set(r, (counts.get(r) ?? 0) + 1) }
    const [ratio, n] = [...counts].sort((x, y) => y[1] - x[1])[0]
    if (n / list.length < 0.8) continue
    out.push({ kind: 'summary', name: `${n} troops`, what, ratio })
    for (const c of list) if (ratioOf(c) === ratio) folded.add(c)
  }
  return [...out, ...changes.filter(c => !folded.has(c))]
}

export function changeLine (c) {
  if (c.kind === 'summary') return `${c.what}: ${c.ratio === 0.5 ? 'halved' : c.ratio === 2 ? 'doubled' : `× ${c.ratio}`} for ${c.name}`
  if (c.from === undefined) return `${c.name}: ${c.what}`
  const fmt = v => v == null ? 'none' : String(v)
  return `${c.name}: ${c.what} ${fmt(c.from)} → ${fmt(c.to)}`
}

export function changesMarkdown (diff) {
  if (!diff.total) return `No troop or building numbers changed between patch ${diff.from} and ${diff.to}.`
  const lines = diff.list.map(c => `- ${changeLine(c)}`)
  if (diff.total > diff.list.length) lines.push(`- and ${diff.total - diff.list.length} more`)
  return `What changed from patch ${diff.from} to ${diff.to} (${diff.total}):\n${lines.join('\n')}`
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [oldPath, newPath, flag] = process.argv.slice(2)
  if (!oldPath || !newPath) { console.error('usage: node tools/conquerors-diff.mjs <old.json> <new.json> [--write]'); process.exit(2) }
  let oldData = null
  try { oldData = JSON.parse(readFileSync(oldPath, 'utf8')) } catch {}
  const newData = JSON.parse(readFileSync(newPath, 'utf8'))
  const diff = diffConquerors(oldData, newData)
  // a rerun of the same patch keeps the note from the last real patch change
  if (flag === '--write' && oldData && diff.from !== diff.to) {
    newData.changes = diff
    writeFileSync(newPath, JSON.stringify(newData) + '\n')
  } else if (flag === '--write' && oldData?.changes) {
    newData.changes = oldData.changes
    writeFileSync(newPath, JSON.stringify(newData) + '\n')
  }
  console.log(changesMarkdown(diff))
}
