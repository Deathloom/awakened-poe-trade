// Deathloom fork (backlog #44, 11 Dec 2026): a copy of the settings and panel data
// (the same text as Settings → Tools → Save backup) written before each update, so
// a bad update can be rolled back from Settings → Tools. Only the newest 3 are kept,
// in the app's own folder; nothing is sent anywhere. No Electron imports (tested in Node).

import * as fs from 'fs'
import * as path from 'path'

export const SNAPSHOT_KEEP = 3
export const SNAPSHOT_MAX_BYTES = 5 * 1024 * 1024
const NAME_RE = /^before-(\d+\.\d+\.\d+(?:-[a-z]+\.\d+)?)-(\d{8}-\d{6})\.json$/

export interface SnapshotInfo { name: string, version: string, at: number }

function pad (n: number) { return String(n).padStart(2, '0') }

export function snapshotName (version: string, now: number): string | null {
  if (!/^\d+\.\d+\.\d+(?:-[a-z]+\.\d+)?$/.test(version)) return null
  const d = new Date(now)
  return `before-${version}-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.json`
}

function parseName (name: string): SnapshotInfo | null {
  const m = NAME_RE.exec(name)
  if (!m) return null
  const t = m[2]
  const at = new Date(+t.slice(0, 4), +t.slice(4, 6) - 1, +t.slice(6, 8), +t.slice(9, 11), +t.slice(11, 13), +t.slice(13, 15)).getTime()
  return { name, version: m[1], at }
}

export async function listSnapshots (dir: string): Promise<SnapshotInfo[]> {
  let names: string[] = []
  try { names = await fs.promises.readdir(dir) } catch { return [] }
  return names.map(parseName).filter((s): s is SnapshotInfo => s !== null).sort((a, b) => b.at - a.at)
}

// one per version: a second "update downloaded" for the same version is skipped
export async function saveSnapshot (dir: string, version: string, text: string, now: number, keep = SNAPSHOT_KEEP): Promise<{ ok: boolean, name?: string, error?: string }> {
  const name = snapshotName(version, now)
  if (!name) return { ok: false, error: 'bad version' }
  if (Buffer.byteLength(text, 'utf8') > SNAPSHOT_MAX_BYTES) return { ok: false, error: 'too large' }
  try { JSON.parse(text) } catch { return { ok: false, error: 'not JSON' } }
  await fs.promises.mkdir(dir, { recursive: true })
  const have = await listSnapshots(dir)
  if (have.some(s => s.version === version)) return { ok: true }
  await fs.promises.writeFile(path.join(dir, name), text, 'utf8')
  for (const old of (await listSnapshots(dir)).slice(keep)) {
    await fs.promises.unlink(path.join(dir, old.name)).catch(() => {})
  }
  return { ok: true, name }
}

// only names listSnapshots gives (no paths from the page)
export async function readSnapshot (dir: string, name: string): Promise<{ ok: boolean, text?: string, error?: string }> {
  if (!parseName(name) || path.basename(name) !== name) return { ok: false, error: 'No such copy.' }
  try {
    const file = path.join(dir, name)
    const st = await fs.promises.stat(file)
    if (st.size > SNAPSHOT_MAX_BYTES) return { ok: false, error: 'That copy is too large.' }
    return { ok: true, text: await fs.promises.readFile(file, 'utf8') }
  } catch {
    return { ok: false, error: 'That copy is gone.' }
  }
}
