// Deathloom fork (22 Dec 2026, Gerhard: no more "Loot Goblin" in the app): the app's own
// folders move from the old name to Orbhoarder, once, on the first start of a version
// built with productName "Orbhoarder":
//   %APPDATA%\Loot Goblin       -> %APPDATA%\Orbhoarder        (settings, logs, caches)
//   %LOCALAPPDATA%\Loot Goblin  -> %LOCALAPPDATA%\Orbhoarder   (the downloaded PoB copies)
// Nothing is copied or deleted: a folder is renamed, or left where it is when that can't
// be done (then the old path keeps being used, so nothing is lost). Documents\Loot Goblin
// (builds and PoB's own settings) stays: the PoB fork reads that folder by name.
// Pure apart from the fs calls (tested in tests/app-folders.test.mjs).
import * as fs from 'fs'
import * as path from 'path'

export const OLD_APP_FOLDER = 'Loot Goblin'
export const APP_FOLDER = 'Orbhoarder'

export type MoveResult = 'none' | 'moved' | 'kept-new' | 'failed'

export interface FolderFs {
  existsSync: (p: string) => boolean
  renameSync: (from: string, to: string) => void
  readdirSync: (p: string) => string[]
}

// parent\old -> parent\new. hasData(dir): the new folder already holds real data (then
// both stay as they are). A new folder without data (Electron may create it before this
// runs) is set aside as "<new>.empty-<stamp>" first.
export function moveAppFolder (parent: string, hasData: (dir: string) => boolean, f: FolderFs = fs, stamp = Date.now()): MoveResult {
  const from = path.join(parent, OLD_APP_FOLDER)
  const to = path.join(parent, APP_FOLDER)
  if (!f.existsSync(from)) return 'none'
  try {
    if (f.existsSync(to)) {
      if (hasData(to)) return 'kept-new'
      const aside = `${to}.empty-${stamp}`
      f.renameSync(to, aside)
    }
    f.renameSync(from, to)
    return 'moved'
  } catch {
    return 'failed'
  }
}

// %LOCALAPPDATA%\<name>\<sub>: the new folder when it has the sub-folder or the old one
// doesn't (fresh installs), else the old one (a move that couldn't happen)
export function appLocalDir (local: string, sub: string, exists: (p: string) => boolean = fs.existsSync): string {
  const neu = path.join(local, APP_FOLDER, sub)
  const old = path.join(local, OLD_APP_FOLDER, sub)
  return exists(neu) || !exists(old) ? neu : old
}

export function userDataHasData (dir: string, exists: (p: string) => boolean = fs.existsSync): boolean {
  return exists(path.join(dir, 'apt-data'))
}
