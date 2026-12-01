// Deathloom fork (backlog B2): earlier versions of your own builds. Each time
// Orbhoarder loads a newly saved version of a build, a copy goes to
// <userData>/build-history/<game>/<build>/<time>.xml (last 20 kept, identical
// copies skipped). Restore puts an old copy back (after keeping the current one),
// so a restore can itself be undone. Only your own player folder; nothing leaves
// this PC except through build sharing's normal Push.

import path from 'path'
import { createHash } from 'crypto'
import { promises as fs } from 'fs'

export const BUILD_HISTORY_KEEP = 20
// a PoB build is well under this; anything bigger isn't a build
export const BUILD_HISTORY_MAX_BYTES = 20 * 1024 * 1024

export interface BuildVersion { at: number, size: number }

// a folder name per build path: readable part + hash (case-insensitive, like Windows)
export function historySlug (rel: string): string {
  const norm = rel.replace(/\\/g, '/').toLowerCase()
  const hash = createHash('sha1').update(norm).digest('hex').slice(0, 12)
  const name = norm.replace(/\.xml$/, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(-60)
  return `${name || 'build'}-${hash}`
}

// snapshot files are "<ms>.xml"; newest first
export function versionsFrom (names: Array<{ name: string, size: number }>): BuildVersion[] {
  return names
    .map(n => ({ m: /^(\d{10,15})\.xml$/.exec(n.name), size: n.size }))
    .filter((x): x is { m: RegExpExecArray, size: number } => x.m != null)
    .map(x => ({ at: Number(x.m[1]), size: x.size }))
    .sort((a, b) => b.at - a.at)
}

// the versions to delete so only `keep` remain (oldest go first)
export function toPrune (versions: BuildVersion[], keep = BUILD_HISTORY_KEEP): BuildVersion[] {
  return [...versions].sort((a, b) => b.at - a.at).slice(keep)
}

export class BuildHistory {
  constructor (private root: string) {}

  private dir (rel: string) { return path.join(this.root, historySlug(rel)) }

  async versions (rel: string): Promise<BuildVersion[]> {
    const dir = this.dir(rel)
    let names: string[]
    try { names = await fs.readdir(dir) } catch { return [] }
    const out: Array<{ name: string, size: number }> = []
    for (const name of names) {
      try {
        const st = await fs.stat(path.join(dir, name))
        if (st.isFile()) out.push({ name, size: st.size })
      } catch {}
    }
    return versionsFrom(out)
  }

  // keep a copy of the build file as it is now (unless the newest copy is the same)
  async snapshot (rel: string, file: string, at = Date.now()): Promise<boolean> {
    const st = await fs.stat(file)
    if (!st.isFile() || st.size > BUILD_HISTORY_MAX_BYTES) return false
    const data = await fs.readFile(file)
    const list = await this.versions(rel)
    const dir = this.dir(rel)
    if (list.length && list[0].size === data.byteLength) {
      try {
        const last = await fs.readFile(path.join(dir, `${list[0].at}.xml`))
        if (last.equals(data)) return false
      } catch {}
    }
    let stamp = Math.floor(at)
    while (list.some(v => v.at === stamp)) stamp++
    await fs.mkdir(dir, { recursive: true })
    await fs.writeFile(path.join(dir, `${stamp}.xml`), data)
    for (const old of toPrune([{ at: stamp, size: data.byteLength }, ...list])) {
      await fs.unlink(path.join(dir, `${old.at}.xml`)).catch(() => {})
    }
    return true
  }

  // put version `at` back over the build file; the current file is kept first
  async restore (rel: string, file: string, at: number): Promise<void> {
    if (!Number.isSafeInteger(at) || at <= 0) throw new Error('No such version')
    const src = path.join(this.dir(rel), `${at}.xml`)
    let data: Buffer
    try { data = await fs.readFile(src) } catch { throw new Error('That version is gone') }
    await this.snapshot(rel, file).catch(() => false)
    await fs.writeFile(file, data)
  }

  // the build was renamed or moved: its history goes with it
  async move (fromRel: string, toRel: string): Promise<void> {
    const from = this.dir(fromRel)
    const to = this.dir(toRel)
    if (from === to) return
    try {
      await fs.access(to)
      return // already has its own history: keep both apart
    } catch {}
    await fs.rename(from, to).catch(() => {})
  }
}
