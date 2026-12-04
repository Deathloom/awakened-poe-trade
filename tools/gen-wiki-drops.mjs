#!/usr/bin/env node
// Deathloom fork (W4): builds the wiki drop data bundled with the app (the app refreshes
// its own copy once a day, see main/src/WikiData.ts; this is the fallback).
//
//   node tools/gen-wiki-drops.mjs [poe1|poe2|both]     (default both)
//
// Writes renderer/public/data/wiki-drops.json + wiki-content.json (PoE1) and the same
// two under renderer/public/data/poe2/ (PoE2). Queries and licence: tools/wiki-data.mjs.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { GAMES, UA, buildWikiDrops, buildWikiContent } from './wiki-data.mjs'

export { plainText, mergeUniqueRows, mergeBaseRows, contentDropRows, harvestRows } from './wiki-data.mjs'

const OUT = { poe1: '../renderer/public/data/', poe2: '../renderer/public/data/poe2/' }

async function get (url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } })
  if (!res.ok) throw new Error(`${res.status} from ${url}`)
  return await res.json()
}

function write (game, name, data) {
  const file = fileURLToPath(new URL(OUT[game] + name, import.meta.url))
  mkdirSync(dirname(file), { recursive: true })
  const text = JSON.stringify(data)
  writeFileSync(file, text + '\n')
  return `${(text.length / 1024).toFixed(0)} KB`
}

async function build (game) {
  const drops = await buildWikiDrops(game, get)
  const u = Object.values(drops.uniques)
  console.log(`${game}: ${u.length} uniques (${u.filter(e => e.r).length} restricted, ${u.filter(e => e.d).length} no longer drop), ${Object.keys(drops.bases).length} bases, ${write(game, 'wiki-drops.json', drops)}`)
  const content = await buildWikiContent(game, get)
  console.log(`${game}: ${Object.keys(content.drops).length} other drop sources, ${content.harvest?.length ?? 0} Harvest crafts, ${write(game, 'wiki-content.json', content)}`)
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
