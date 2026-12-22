// Deathloom fork (N12, N14): small shared files for your build-sharing group.
// <buildsDir>/<player>/Orbhoarder/<kind>.txt holds one JSON line (league race card,
// shopping list, league goals). Build sync carries .txt files like atlas builds: Push uploads
// yours, Pull brings friends'. Only written when you turn sharing on; only your own
// folder is ever written. Nothing here talks to GGG or reads the game.

import path from 'path'
import { promises as fs } from 'fs'
import type { ServerEvents } from '../server'
import type { Logger } from '../RemoteLogger'
import type { GroupFile, GroupFilesState } from '../../../ipc/types'

export const GROUP_DIR = 'Orbhoarder'
// backlog #39: 'status' = Ready / Need a trade / AFK chip
// backlog #40: 'week' = your last 7 days of farming, for the group recap
// 22 Dec idea 31: 'drops' = your top 5 drops of the league, for the best drops wall
// 100 ideas #56: 'learn' = your Learn → Start here steps, so friends can help a new player
// 100 ideas #69: 'watch' = the items you watch in Market and your price alert lines on them
export const GROUP_KINDS = ['race', 'shopping', 'goals', 'status', 'week', 'drops', 'learn', 'watch'] as const
export type GroupKind = typeof GROUP_KINDS[number]
export const MAX_GROUP_BYTES = 32 * 1024
const MAX_PLAYERS = 50
const PLAYER_RE = /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/
const HEADER = '# Orbhoarder group file: shared with your build-sharing group. Turn it off in Orbhoarder (Friends → Group).'

export function groupFileText (data: unknown): string {
  return `${HEADER}\n${JSON.stringify(data)}\n`
}

// first non-comment line as a JSON object (null: not one of ours)
export function parseGroupFile (text: string): Record<string, unknown> | null {
  if (text.length > MAX_GROUP_BYTES) return null
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    try {
      const v = JSON.parse(line)
      return v && typeof v === 'object' && !Array.isArray(v) ? v : null
    } catch { return null }
  }
  return null
}

export function isGroupKind (k: unknown): k is GroupKind {
  return typeof k === 'string' && (GROUP_KINDS as readonly string[]).includes(k)
}

interface Paths { buildsDir: string, player: string }

export class GroupFiles {
  private queue = Promise.resolve()

  constructor (
    private server: ServerEvents,
    private logger: Logger,
    private paths: () => Paths | null,
    private onChanged: () => void
  ) {
    this.server.onEventAnyClient('CLIENT->MAIN::group-files', (req) => {
      this.queue = this.queue.then(async () => { await this.handle(req) })
    })
  }

  private publish (state: GroupFilesState) {
    this.server.sendEventTo('broadcast', { name: 'MAIN->CLIENT::group-files', payload: state })
  }

  private async handle (req: { op: 'list' | 'write' | 'remove', kind?: string, data?: unknown }) {
    const p = this.paths()
    if (!p?.buildsDir || !p.player || !PLAYER_RE.test(p.player)) {
      this.publish({ available: false, own: '', files: [] })
      return
    }
    try {
      if (req.op === 'write' || req.op === 'remove') {
        if (!isGroupKind(req.kind)) throw new Error('unknown group file')
        const file = path.join(p.buildsDir, p.player, GROUP_DIR, `${req.kind}.txt`)
        if (req.op === 'write') {
          if (!req.data || typeof req.data !== 'object' || Array.isArray(req.data)) throw new Error('bad group data')
          const text = groupFileText(req.data)
          if (Buffer.byteLength(text) > MAX_GROUP_BYTES) throw new Error('group file too big')
          let old = ''
          try { old = await fs.readFile(file, 'utf8') } catch {}
          if (old !== text) {
            await fs.mkdir(path.dirname(file), { recursive: true })
            const tmp = `${file}.lg-tmp`
            await fs.writeFile(tmp, text, 'utf8')
            await fs.rename(tmp, file)
            this.onChanged()
          }
        } else {
          try { await fs.unlink(file); this.onChanged() } catch {}
        }
      }
      this.publish({ available: true, own: p.player, files: await this.list(p) })
    } catch (e) {
      this.logger.write(`error [Group files] ${req.op}: ${(e as Error).message}`)
      this.publish({ available: true, own: p.player, files: await this.list(p).catch(() => []), error: (e as Error).message })
    }
  }

  private async list (p: Paths): Promise<GroupFile[]> {
    const out: GroupFile[] = []
    let entries: import('fs').Dirent[] = []
    try { entries = await fs.readdir(p.buildsDir, { withFileTypes: true }) } catch { return out }
    let players = 0
    for (const e of entries) {
      if (!e.isDirectory() || !PLAYER_RE.test(e.name)) continue
      if (++players > MAX_PLAYERS) break
      for (const kind of GROUP_KINDS) {
        const full = path.join(p.buildsDir, e.name, GROUP_DIR, `${kind}.txt`)
        try {
          const st = await fs.stat(full)
          if (!st.isFile() || st.size > MAX_GROUP_BYTES) continue
          const data = parseGroupFile(await fs.readFile(full, 'utf8'))
          if (data) out.push({ player: e.name, kind, data, at: st.mtimeMs, own: e.name.toLowerCase() === p.player.toLowerCase() })
        } catch {}
      }
    }
    return out
  }
}
