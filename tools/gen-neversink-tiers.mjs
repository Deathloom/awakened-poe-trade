#!/usr/bin/env node
// Deathloom fork (NeverSink tiers): builds the copy of NeverSink's tier lists bundled
// with the app (used until main has downloaded today's, and on phones). The app
// refreshes them by itself once a day (main/src/NeverSinkTiers.ts), so this only needs
// running now and then to keep the offline copy recent.
// NeverSink's filters are MIT, (c) NeverSink: keep renderer/public/data/NEVERSINK-LICENSE.txt.
//
//   node tools/gen-neversink-tiers.mjs <filter file> <poe1|poe2> <out.json>
//
// Filters (the 0-SOFT one; tiers are the same in every strictness):
//   PoE1: https://github.com/NeverSinkDev/NeverSink-Filter
//         -> renderer/public/data/neversink-tiers.json
//   PoE2: https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2
//         -> renderer/public/data/poe2/neversink-tiers.json
// Needs Node 22.18+ (reads the parser's TypeScript directly).
import { readFileSync, writeFileSync } from 'node:fs'
import { parseNeverSink, looksComplete } from '../ipc/neversink-tiers.ts'

const [file, game, out] = process.argv.slice(2)
if (!file || (game !== 'poe1' && game !== 'poe2') || !out) {
  console.error('usage: node tools/gen-neversink-tiers.mjs <filter file> <poe1|poe2> <out.json>')
  process.exit(1)
}
const table = parseNeverSink(readFileSync(file, 'utf8'), game)
if (!looksComplete(table)) {
  console.error('too few tiers found: did the filter format change?')
  process.exit(1)
}
writeFileSync(out, JSON.stringify(table) + '\n')
console.log(`${game} filter ${table.version}: ` + Object.entries(table.cats).map(([k, v]) => `${Object.keys(v).length} ${k}`).join(', '))
