#!/usr/bin/env node
// Deathloom fork (13 Dec 2026, Gerhard's "build them all"): data for the PoE2
// Conquerors of Wraeclast helpers (Reference → League → Conquerors).
//
// Source: the PoE2 game data tables (Conquerors*), read from GGG's patch CDN with
// pathofexile-dat (github.com/SnosMe/poe-dat-viewer, MIT) and the community schema
// (github.com/poe-tool-dev/dat-schema, MIT). Game data (c) Grinding Gear Games.
// Read offline, here or in CI, never by the app on a player's PC: the app only
// ships (and refreshes) the small JSON this writes.
//
//   node tools/gen-conquerors.mjs dump  <pathofexile-dat dir> <patch> <out-dir>
//       every Conquerors* table, every column (unnamed ones as _c<i>), plus the
//       Id/Name of the rows they point to in other tables -> <out-dir>/raw.json
//   node tools/gen-conquerors.mjs build <raw.json> <out.json>
//       the compact file the app reads (renderer/public/data/poe2/conquerors.json)
//
// <pathofexile-dat dir> = a folder where `npm install pathofexile-dat` was run
// (the package is a tool for this script only, not an app dependency).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const [mode, ...args] = process.argv.slice(2)

if (mode === 'dump') await dump(...args)
else if (mode === 'build') await buildCmd(...args)
else {
  console.error('usage: node tools/gen-conquerors.mjs dump <pathofexile-dat dir> <patch> <out-dir> | build <raw.json> <out.json>')
  process.exit(1)
}

async function dump (libDir, patch, outDir) {
  if (!libDir || !patch || !outDir) { console.error('dump needs <pathofexile-dat dir> <patch> <out-dir>'); process.exit(1) }
  const lib = (p) => import(pathToFileURL(join(libDir, 'node_modules/pathofexile-dat/dist', p)).href)
  const { FileLoader, toCdnUrl } = await lib('bundles.js')
  const { readDatFile, readColumn, getHeaderLength } = await lib('dat.js')
  const { SCHEMA_URL } = await import(pathToFileURL(join(libDir, 'node_modules/pathofexile-dat-schema/dist/index.js')).href)

  const cache = new Map()
  const loader = await FileLoader.create({
    async fetchFile (name) {
      if (cache.has(name)) return cache.get(name)
      const res = await fetch(toCdnUrl(patch, name))
      if (!res.ok) throw new Error(`CDN ${res.status} for ${name} (patch ${patch})`)
      const bin = new Uint8Array(await res.arrayBuffer())
      cache.set(name, bin)
      return bin
    }
  })
  const schema = await (await fetch(SCHEMA_URL)).json()
  const POE2 = 2
  const tableSchema = (name) => {
    const found = schema.tables.filter(t => t.name === name)
    return found.find(t => t.validFor & POE2) ?? found[0]
  }
  const headerOf = (c) => ({
    array: c.array,
    interval: c.interval,
    integer: c.type === 'u16' ? { unsigned: true, size: 2 } : c.type === 'u32' ? { unsigned: true, size: 4 }
      : c.type === 'i16' ? { unsigned: false, size: 2 } : c.type === 'i32' ? { unsigned: false, size: 4 }
        : c.type === 'enumrow' ? { unsigned: false, size: 4 } : undefined,
    decimal: c.type === 'f32' ? { size: 4 } : undefined,
    string: c.type === 'string' ? {} : undefined,
    boolean: c.type === 'bool' ? {} : undefined,
    key: (c.type === 'row' || c.type === 'foreignrow') ? { foreign: c.type === 'foreignrow' } : undefined
  })

  async function readTable (name, onlyCols) {
    const bin = await loader.tryGetFileContents(`Data/Balance/${name}.datc64`)
    if (!bin) return null
    const dat = readDatFile('.datc64', bin)
    const sch = tableSchema(name)
    const cols = []
    let offset = 0
    let overflow = false
    for (const [i, c] of (sch?.columns ?? []).entries()) {
      const header = { offset, type: headerOf(c) }
      const size = getHeaderLength(header, dat)
      if (offset + size > dat.rowLength) { overflow = true; break }
      const key = c.name || `_c${i}`
      if (!onlyCols || onlyCols.includes(key)) {
        let data
        // an array of a type the reader doesn't know (e.g. untyped "array"): left out, noted
        try { data = readColumn(header, dat) } catch (e) { data = Array(dat.rowCount).fill(`<unread ${c.type}${c.array ? '[]' : ''}>`) }
        cols.push({ key, type: c.type, array: !!c.array, ref: c.references?.table ?? (c.type === 'row' ? name : null), data })
      }
      offset += size
    }
    // bytes the schema doesn't cover (new columns since the schema was written)
    const tail = dat.rowLength - offset
    const rows = []
    for (let r = 0; r < dat.rowCount; r++) {
      const row = { _i: r }
      for (const c of cols) row[c.key] = c.data[r]
      if (tail > 0 && !onlyCols) row._tail = Buffer.from(dat.dataFixed.subarray(r * dat.rowLength + offset, (r + 1) * dat.rowLength)).toString('hex')
      rows.push(row)
    }
    return { rowLength: dat.rowLength, schemaBytes: overflow ? -offset : offset, columns: cols.map(c => ({ key: c.key, type: c.type, array: c.array, ref: c.ref })), rows }
  }

  const names = schema.tables.filter(t => t.name.startsWith('Conquerors') && (t.validFor & POE2)).map(t => t.name)
  const out = { patch, schemaCreatedAt: schema.createdAt, tables: {}, refs: {}, missing: [] }
  const refNames = new Set()
  for (const name of names) {
    const t = await readTable(name)
    if (!t) { out.missing.push(name); continue }
    out.tables[name] = t
    for (const c of t.columns) if (c.ref && !c.ref.startsWith('Conquerors')) refNames.add(c.ref)
    console.log(`${name}: ${t.rows.length} rows, ${Math.abs(t.schemaBytes)}/${t.rowLength} bytes mapped${t.schemaBytes < 0 ? ' (schema wider than the data)' : ''}`)
  }
  // other tables they point to: Id and Name only
  for (const name of refNames) {
    const sch = tableSchema(name)
    const want = (sch?.columns ?? []).map(c => c.name).filter(n => n === 'Id' || n === 'Name' || n === 'Text')
    if (!want.length) continue
    const t = await readTable(name, want)
    if (t) out.refs[name] = t.rows.map(r => Object.fromEntries(want.map(k => [k, r[k]])))
  }
  mkdirSync(outDir, { recursive: true })
  writeFileSync(join(outDir, 'raw.json'), JSON.stringify(out))
  console.log(`${Object.keys(out.tables).length} tables, ${Object.keys(out.refs).length} referenced tables -> ${join(outDir, 'raw.json')}`)
  // The schema follows game patches (latest release), so a patch can move columns.
  // A Conquerors table whose rows the schema doesn't cover exactly stops the run here
  // (raw.json is still written, for checking); the builder then checks each column it reads.
  const { COLUMNS } = await import(pathToFileURL(join(import.meta.dirname, 'conquerors-build.mjs')).href)
  const off = Object.entries(out.tables).filter(([, t]) => t.schemaBytes !== t.rowLength)
  for (const [n, t] of off) if (!(n in COLUMNS)) console.warn(`::warning::${n}: schema covers ${Math.abs(t.schemaBytes)}/${t.rowLength} bytes (table not used)`)
  if (off.some(([n]) => n in COLUMNS)) {
    console.error(`Schema width doesn't match the game data for: ${off.filter(([n]) => n in COLUMNS).map(([n, t]) => `${n} (${t.schemaBytes}/${t.rowLength})`).join(', ')}`)
    process.exit(1)
  }
}

async function buildCmd (rawPath, outPath) {
  const { buildConquerors } = await import(pathToFileURL(join(import.meta.dirname, 'conquerors-build.mjs')).href)
  const raw = JSON.parse(readFileSync(rawPath, 'utf8'))
  const out = buildConquerors(raw)
  writeFileSync(outPath, JSON.stringify(out) + '\n')
  console.log(`${out.troops.length} troops, ${out.buildings.length} buildings, ${out.battles.length} battles -> ${outPath}`)
}
