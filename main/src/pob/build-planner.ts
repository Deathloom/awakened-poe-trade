// Deathloom fork (11 Dec 2026, Gerhard: "ensure the build sources are read correctly"):
// PoE2's in-game Build Planner files. GGG's 1.0 format (.build, JSON: passives by
// PassiveSkills id, skills by gem id, items as text); Mobalytics' "Download Build File"
// gives a .zip of them, one per guide variant. Orbhoarder unpacks the file the player
// picked, PoB-PoE2's headless server turns them into one PoB build (a loadout per file,
// fork module BuildImportPoE2.lua), and the build is saved in PoB-PoE2's builds folder.
// Pure (no Electron): tests/build-planner.test.mjs.
import * as zlib from 'zlib'

export interface BuildPlannerFile { name: string, text: string }

export const MAX_PICKED_BYTES = 10 * 1024 * 1024
export const MAX_BUILD_FILES = 20
const MAX_FILE_BYTES = 1024 * 1024
const MAX_TOTAL_BYTES = 8 * 1024 * 1024

function isBuildName (name: string): boolean {
  return /\.(build|json)$/i.test(name) && !/(^|\/)__MACOSX\//.test(name) && !/(^|\/)\._/.test(name)
}

function baseName (name: string): string {
  return name.split(/[\\/]/).pop() ?? name
}

function utf8 (buf: Buffer): string {
  return buf.toString('utf8').replace(/^﻿/, '')
}

// The .build files in a zip (stored or deflated), from its central directory. Throws a
// readable message for anything else (encrypted, zip64, too big, no .build inside).
export function unzipBuildFiles (zip: Buffer): BuildPlannerFile[] {
  // end of central directory: last 22..65557 bytes
  let eocd = -1
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 65557); i--) {
    if (zip.readUInt32LE(i) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) throw new Error('That zip file is damaged (no file list).')
  const count = zip.readUInt16LE(eocd + 10)
  let off = zip.readUInt32LE(eocd + 16)
  if (count === 0xffff || off === 0xffffffff) throw new Error('That zip file is too large.')
  const files: BuildPlannerFile[] = []
  let total = 0
  for (let n = 0; n < count; n++) {
    if (off + 46 > zip.length || zip.readUInt32LE(off) !== 0x02014b50) throw new Error('That zip file is damaged.')
    const flags = zip.readUInt16LE(off + 8)
    const method = zip.readUInt16LE(off + 10)
    const csize = zip.readUInt32LE(off + 20)
    const usize = zip.readUInt32LE(off + 24)
    const nameLen = zip.readUInt16LE(off + 28)
    const extraLen = zip.readUInt16LE(off + 30)
    const commentLen = zip.readUInt16LE(off + 32)
    const local = zip.readUInt32LE(off + 42)
    const name = zip.subarray(off + 46, off + 46 + nameLen).toString('utf8')
    off += 46 + nameLen + extraLen + commentLen
    if (!isBuildName(name)) continue
    if (flags & 1) throw new Error('That zip file is password protected.')
    if (files.length >= MAX_BUILD_FILES) throw new Error(`That zip has more than ${MAX_BUILD_FILES} build files.`)
    if (usize > MAX_FILE_BYTES || csize > MAX_FILE_BYTES) throw new Error(`${baseName(name)} is too large for a build file.`)
    if (local + 30 > zip.length || zip.readUInt32LE(local) !== 0x04034b50) throw new Error('That zip file is damaged.')
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28)
    const data = zip.subarray(start, start + csize)
    if (data.length !== csize) throw new Error('That zip file is damaged.')
    let out: Buffer
    if (method === 0) out = Buffer.from(data)
    else if (method === 8) out = zlib.inflateRawSync(data, { maxOutputLength: MAX_FILE_BYTES })
    else throw new Error(`${baseName(name)} uses a zip packing Orbhoarder can't read.`)
    total += out.length
    if (total > MAX_TOTAL_BYTES) throw new Error('That zip unpacks to too much data.')
    files.push({ name: baseName(name), text: utf8(out) })
  }
  if (!files.length) throw new Error('No .build files in that zip.')
  return files
}

// A picked file: a .zip of .build files, or one .build (JSON)
export function readBuildPlannerFiles (fileName: string, data: Buffer): BuildPlannerFile[] {
  if (data.length > MAX_PICKED_BYTES) throw new Error('That file is too large.')
  if (data.length >= 4 && data.readUInt32LE(0) === 0x04034b50) return unzipBuildFiles(data)
  if (data.length > MAX_FILE_BYTES) throw new Error('That file is too large for a build file.')
  const text = utf8(data)
  if (!/^\s*\{/.test(text)) throw new Error('That is not a Build Planner file (.build or a .zip of them).')
  return [{ name: baseName(fileName), text }]
}

// Name for the saved PoB build: the zip's name (Mobalytics names it after the guide),
// else the .build's name without its "Lvl 1-23 - " / "Endgame - " part
export function importedBuildName (fileName: string, files: BuildPlannerFile[]): string {
  let name = baseName(fileName).replace(/\.(zip|build|json)$/i, '')
  if (!/\.zip$/i.test(fileName)) {
    let inner = ''
    try { inner = String((JSON.parse(files[0]?.text ?? '{}') as { name?: unknown }).name ?? '') } catch {}
    if (inner) name = inner
    name = name.replace(/^\s*(?:lv?l\.?\s*\d+\s*-\s*\d+|level\s*\d+\s*(?:-|to)\s*\d+|(?:early |late )?endgame|campaign|leveling|levelling)\s*[-–:]\s*/i, '')
  }
  // safe file name (Windows): no reserved characters, no trailing dots/spaces
  name = name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '')
  if (!name || /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(name)) name = 'Imported build'
  return name.slice(0, 80)
}

export interface BuildPlannerReport {
  loadouts: Array<{ title: string, passives: number, skills: number, items: number }>
  className: string
  ascendancy: string
  missingPassives: string[]
  addedPassives: string[]
  unlinkedPassives: string[]
  missingGems: string[]
  skipped: string[]
}

const strList = (v: unknown, max = 50): string[] =>
  Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string').slice(0, max).map(s => s.slice(0, 200)) : []

// PoB's reply -> checked XML text and report
export function parseBuildPlannerReply (reply: unknown): { xml: string, report: BuildPlannerReport } {
  const r = (reply != null && typeof reply === 'object') ? reply as Record<string, unknown> : {}
  const xml = typeof r.xml === 'string' ? r.xml : ''
  if (!/^(<\?xml[^>]*\?>\s*)?<PathOfBuilding2[\s>]/.test(xml) || xml.length > 32 * 1024 * 1024) {
    throw new Error('Path of Building (PoE2) did not return a build.')
  }
  const rep = (r.report != null && typeof r.report === 'object') ? r.report as Record<string, unknown> : {}
  const loadouts = Array.isArray(rep.loadouts)
    ? rep.loadouts.slice(0, MAX_BUILD_FILES).map((l) => {
      const o = (l != null && typeof l === 'object') ? l as Record<string, unknown> : {}
      return { title: String(o.title ?? '').slice(0, 120), passives: Number(o.passives) || 0, skills: Number(o.skills) || 0, items: Number(o.items) || 0 }
    })
    : []
  return {
    xml,
    report: {
      loadouts,
      className: String(rep.className ?? 'None').slice(0, 40),
      ascendancy: String(rep.ascendancy ?? 'None').slice(0, 40),
      missingPassives: strList(rep.missingPassives),
      addedPassives: strList(rep.addedPassives),
      unlinkedPassives: strList(rep.unlinkedPassives),
      missingGems: strList(rep.missingGems),
      skipped: strList(rep.skipped)
    }
  }
}

// "Metadata/Items/Gem/SkillGemFrostBomb" -> "Frost Bomb" (for the summary line)
export function gemLabel (gameId: string): string {
  const numerals: Record<string, string> = { One: 'I', Two: 'II', Three: 'III', Four: 'IV', Five: 'V' }
  let tail = (gameId.split('/').pop() ?? gameId).replace(/^SkillGem|^SupportGem/, '').replace(/Support$/, '')
  let suffix = ''
  const m = /(One|Two|Three|Four|Five)$/.exec(tail)
  if (m && tail.length > m[1].length) { tail = tail.slice(0, -m[1].length); suffix = ' ' + numerals[m[1]] }
  return tail.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z])/g, '$1 $2') + suffix
}

// One line for the player after the import
export function importSummary (rel: string, rep: BuildPlannerReport, opened = true): string {
  const parts = [`Saved ${rel} (${rep.ascendancy !== 'None' ? rep.ascendancy : rep.className}, ${rep.loadouts.length} loadout${rep.loadouts.length === 1 ? '' : 's'})${opened ? ' and opened it in Path of Building (PoE2)' : ': open it from Path of Building (PoE2)\'s Builds list'}.`]
  if (rep.missingGems.length) {
    parts.push(`Not in this Path of Building yet (shown, but not calculated): ${rep.missingGems.slice(0, 8).map(gemLabel).join(', ')}${rep.missingGems.length > 8 ? ', …' : ''}.`)
  }
  if (rep.addedPassives.length) parts.push(`${rep.addedPassives.length} passive${rep.addedPassives.length === 1 ? '' : 's'} added where the guide's tree had a gap (listed in the build's Notes).`)
  if (rep.unlinkedPassives.length || rep.missingPassives.length) {
    parts.push(`${rep.unlinkedPassives.length + rep.missingPassives.length} passive${rep.unlinkedPassives.length + rep.missingPassives.length === 1 ? '' : 's'} from the guide couldn't be placed (listed in the build's Notes).`)
  }
  parts.push('Items in these files are text only: they are on each slot as a note.')
  return parts.join(' ')
}

// Deathloom fork (12 Dec 2026, Gerhard: "build a build planner file based on a POB build"):
// the other way round. PoB-PoE2's headless server turns a PoB-PoE2 build into in-game
// Build Planner files (fork BuildExportPoE2.ExportAll: one per loadout, else per tree);
// Orbhoarder checks them here and writes them to PoE2's BuildPlanner folder.
export interface BuildPlannerOutFile { fileName: string, text: string }
export const MAX_EXPORT_FILES = 30
export const MAX_PICKED_BUILD_BYTES = 32 * 1024 * 1024

// A safe Windows file name ending in .build (no folders, reserved names or characters)
export function plannerFileName (name: string): string {
  let base = baseName(String(name)).replace(/\.build$/i, '')
  base = base.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '').replace(/^\.+/, '')
  if (!base || /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(base)) base = 'Build'
  return Array.from(base).slice(0, 120).join('') + '.build'
}

// PoB's reply -> checked files (JSON objects with a name, at most MAX_FILE_BYTES each)
export function parseBuildPlannerExportReply (reply: unknown): BuildPlannerOutFile[] {
  const r = (reply != null && typeof reply === 'object') ? reply as Record<string, unknown> : {}
  const list = Array.isArray(r.files) ? r.files : []
  const files: BuildPlannerOutFile[] = []
  for (const f of list.slice(0, MAX_EXPORT_FILES)) {
    const o = (f != null && typeof f === 'object') ? f as Record<string, unknown> : {}
    const text = typeof o.text === 'string' ? o.text : ''
    if (!text || Buffer.byteLength(text, 'utf8') > MAX_FILE_BYTES) continue
    let parsed: unknown
    try { parsed = JSON.parse(text) } catch { continue }
    if (parsed == null || typeof parsed !== 'object' || Array.isArray(parsed) || typeof (parsed as { name?: unknown }).name !== 'string') continue
    files.push({ fileName: plannerFileName(typeof o.fileName === 'string' ? o.fileName : 'Build'), text })
  }
  if (!files.length) throw new Error('Path of Building (PoE2) did not return any Build Planner files.')
  return files
}

// "Saved 3 files to …" for the player
export function exportSummary (folderLabel: string, written: string[]): string {
  const names = written.map(n => n.replace(/\.build$/i, ''))
  const shown = names.slice(0, 6).join(', ') + (names.length > 6 ? ', …' : '')
  return `Saved ${written.length} Build Planner file${written.length === 1 ? '' : 's'} to ${folderLabel}: ${shown}. Path of Exile 2 picks up new files in that folder by itself; open the Build Planner in game to choose one.`
}
