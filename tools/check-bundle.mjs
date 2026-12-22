#!/usr/bin/env node
// Deathloom fork (22 Dec ideas, #41): size budget for what every window loads at start.
// After `npx vite build` in renderer/, adds up the script and style files that
// renderer/dist/index.html loads straight away (the entry and its preloads). Panels that
// load later don't count. Fails when the total grows past BUDGET, so an eager import
// that pulls a big panel into startup is caught in the PR instead of after a release.
// It was 488 kB on 22 Dec 2026 (it had crept up once before, 22 Nov).
//   node tools/check-bundle.mjs            (exit 1 over budget, or when there's no build)
import { readFileSync, statSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

export const BUDGET = 560 * 1024
const DIST = join(dirname(fileURLToPath(import.meta.url)), '..', 'renderer', 'dist')

/** Asset paths ("/assets/x.js") that index.html loads at start, in order, no repeats. */
export function eagerAssets (html) {
  const out = []
  for (const m of html.matchAll(/(?:src|href)="(\/assets\/[^"?#]+\.(?:js|css))"/g)) {
    if (!out.includes(m[1])) out.push(m[1])
  }
  return out
}

export function checkBudget (sizes, budget = BUDGET) {
  const total = sizes.reduce((a, s) => a + s.bytes, 0)
  const top = [...sizes].sort((a, b) => b.bytes - a.bytes).slice(0, 5)
  return { ok: total <= budget, total, top }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const index = join(DIST, 'index.html')
  if (!existsSync(index)) {
    console.error('check-bundle: no renderer/dist/index.html; run `npx vite build` in renderer/ first')
    process.exit(1)
  }
  const sizes = eagerAssets(readFileSync(index, 'utf8')).map(p => ({ file: p.slice(8), bytes: statSync(join(DIST, p)).size }))
  const r = checkBudget(sizes)
  const kb = n => `${Math.round(n / 1024)} kB`
  console.log(`Start-up files: ${sizes.length}, ${kb(r.total)} of ${kb(BUDGET)} budget`)
  if (!r.ok) {
    console.error('Over budget. Biggest start-up files:')
    for (const s of r.top) console.error(`  ${kb(s.bytes)}  ${s.file}`)
    console.error('Load the new code lazily (defineAsyncComponent or import()) or raise BUDGET in tools/check-bundle.mjs with a reason.')
    process.exit(1)
  }
}
