#!/usr/bin/env node
// Deathloom fork (Codex tools 2/3): builds renderer/public/data/div-cards.json, the
// stack size and reward of every PoE1 divination card, for Profit → Div cards.
// Game data (c) Grinding Gear Games. Re-run after a patch that adds or changes cards.
//
//   node tools/gen-div-cards.mjs <input.json> [league]
//
// <input.json> is either
//  - poe.ninja's divination card overview (`lines[]` with name, stackSize and
//    explicitModifiers[].text like "<uniqueitem>{The Poet's Pen}"; save it from the
//    browser while on poe.ninja's divination card page), or
//  - a card list `{ cards: [{ name, stack, reward }] }`, e.g. the Codex snapshot of
//    Vlad-Linnik/awakened-poe-trade-loot-filter (MIT), renderer/src/web/codex/div-cards.json.
// Only name, stack size and reward text are kept: no drop weights or drop places
// (their sources need a licence check first).
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const [input, league] = process.argv.slice(2)
if (!input) {
  console.error('usage: node tools/gen-div-cards.mjs <input.json> [league]')
  process.exit(1)
}
const OUT = fileURLToPath(new URL('../renderer/public/data/div-cards.json', import.meta.url))
const json = JSON.parse(readFileSync(input, 'utf8'))

// "<uniqueitem>{The Poet's Pen}" / "<size:31>{<currencyitem>{20x Orb of Chance}}" -> plain text
function plain (text) {
  return String(text ?? '')
    .replace(/<[^>{}]*>/g, '')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

let cards
if (Array.isArray(json.lines)) {
  cards = json.lines.map(l => [
    l.name,
    l.stackSize ?? 1,
    (l.explicitModifiers ?? []).map(m => plain(m.text)).filter(Boolean).join(' · ')
  ])
} else if (Array.isArray(json.cards)) {
  cards = json.cards.map(c => [c.name, c.stack ?? 1, plain(c.reward)])
} else {
  console.error('input has neither lines[] (poe.ninja) nor cards[]')
  process.exit(1)
}

cards = cards
  .filter(([name, stack]) => typeof name === 'string' && name && Number.isInteger(stack) && stack > 0)
  .sort((a, b) => a[0].localeCompare(b[0]))

const data = {
  league: league ?? json.league ?? '',
  updated: new Date().toISOString().slice(0, 10),
  // [name, stack size, reward]
  cards
}
writeFileSync(OUT, JSON.stringify(data) + '\n', 'utf8')
console.log(`${cards.length} cards -> ${OUT}`)
