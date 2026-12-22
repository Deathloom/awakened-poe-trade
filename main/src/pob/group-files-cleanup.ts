// Deathloom fork (22 Dec 2026): the friends features (League race, group sharing, best
// drops, Learn progress, watched items) were removed on Gerhard's word. Each player's
// shared group files lived in <buildsDir>/<player>/Orbhoarder/<kind>.txt and went to
// friends with build sync. This removes YOUR OWN copies (never a friend's folder), so
// the next sync takes them away for your group too. Build sync itself stays.

import path from 'path'
import { promises as fs } from 'fs'

export const OLD_GROUP_DIR = 'Orbhoarder'
export const OLD_GROUP_KINDS = ['race', 'shopping', 'goals', 'status', 'week', 'drops', 'learn', 'watch'] as const
const PLAYER_RE = /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/
const OUR_HEADER = '# Orbhoarder group file'

// the files that may be removed: only ones that start with our own header line
export function oldGroupFiles (buildsDir: string, player: string): string[] {
  if (!buildsDir || !PLAYER_RE.test(player)) return []
  return OLD_GROUP_KINDS.map(k => path.join(buildsDir, player, OLD_GROUP_DIR, `${k}.txt`))
}

// returns how many were removed; true from onRemoved when any went (so a Push follows)
export async function removeOldGroupFiles (buildsDir: string, player: string): Promise<number> {
  let n = 0
  for (const file of oldGroupFiles(buildsDir, player)) {
    try {
      const text = await fs.readFile(file, 'utf8')
      if (!text.startsWith(OUR_HEADER)) continue
      await fs.unlink(file)
      n++
    } catch {}
  }
  // the folder itself, when nothing else is in it
  if (n) {
    try { await fs.rmdir(path.join(buildsDir, player, OLD_GROUP_DIR)) } catch {}
  }
  return n
}
