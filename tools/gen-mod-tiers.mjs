#!/usr/bin/env node
// Deathloom fork (W3, mod tier detail): builds the bundled tier ladders (with
// spawn weights) the price check shows when you hover a mod. Input is RePoE's
// export of the game files (https://github.com/repoe-fork, MIT, (c) 2016
// brather1ng; game data (c) Grinding Gear Games). Idea credit:
// guybnd/woke-poe-trade (MIT); our own rewrite on a different source.
// The logic lives in main/src/mod-tiers-build.ts, shared with ModTierUpdater,
// which refreshes the copy by itself after a game patch.
//
//   node tools/gen-mod-tiers.mjs <mods.json> <base_items.json> <out.json> [version]
//
// PoE1: https://raw.githubusercontent.com/repoe-fork/repoe-fork.github.io/master/data/{mods,base_items}.json
//       out = renderer/public/data/mod-tiers.json
// PoE2: https://raw.githubusercontent.com/repoe-fork/poe2/master/data/{mods,base_items}.json
//       out = renderer/public/data/poe2/mod-tiers.json
// version = version.txt next to data/ in the same repository.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { build } from '../main/node_modules/esbuild/lib/main.js'

const [modsPath, basesPath, outPath, version] = process.argv.slice(2)
if (!modsPath || !basesPath || !outPath) {
  console.error('usage: node tools/gen-mod-tiers.mjs <mods.json> <base_items.json> <out.json> [version]')
  process.exit(1)
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const res = await build({
  entryPoints: [join(root, 'main/src/mod-tiers-build.ts')],
  bundle: true, format: 'esm', platform: 'node', write: false
})
const { buildModTiers } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].text).toString('base64'))

const mods = JSON.parse(readFileSync(modsPath, 'utf8'))
const bases = JSON.parse(readFileSync(basesPath, 'utf8'))
const out = buildModTiers(mods, bases, `RePoE ${version ?? ''}`.trim())
const json = JSON.stringify(out)
writeFileSync(outPath, json + '\n')
console.log(`${Object.keys(out.bases).length} bases, ${out.classes.length} classes, ${out.mods.length} mods, weights ${out.weights ? 'yes' : 'no'}, ${json.length} bytes -> ${outPath}`)
