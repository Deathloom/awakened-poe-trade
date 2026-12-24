// Deathloom fork (22 Dec 2026): runs first (main.ts imports it before anything else), so
// the old folders are moved before Electron or any module reads them. See app-folders.ts.
import { app } from 'electron'
import * as path from 'path'
import * as os from 'os'
import { existsSync, readFileSync, writeFileSync } from 'fs'
import { APP_FOLDER, OLD_APP_FOLDER, docsHasData, moveAppFolder, rewriteDocsPaths, userDataHasData, type MoveResult } from './app-folders'

export const folderMoves: { userData: MoveResult, local: MoveResult, documents: MoveResult, fixed: number } = { userData: 'none', local: 'none', documents: 'none', fixed: 0 }

// files that may hold a full path into Documents\Loot Goblin: point them at Documents\Orbhoarder
function fixPaths (files: string[], documents: string): number {
  let n = 0
  for (const file of files) {
    try {
      const text = readFileSync(file, 'utf8')
      const next = rewriteDocsPaths(text, documents)
      if (next !== text) { writeFileSync(file, next); n++ }
    } catch {}
  }
  return n
}

if (app.isPackaged && app.getName() === APP_FOLDER) {
  const appData = app.getPath('appData')
  folderMoves.userData = moveAppFolder(appData, (dir) => userDataHasData(dir))
  // couldn't move: keep using the old settings folder, so nothing is lost
  if (folderMoves.userData === 'failed') app.setPath('userData', path.join(appData, OLD_APP_FOLDER))
  const local = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local')
  // the PoB copies: the new folder wins once it exists (appLocalDir falls back to the old one)
  folderMoves.local = moveAppFolder(local, (dir) => existsSync(path.join(dir, 'PathOfBuilding')) || existsSync(path.join(dir, 'PathOfBuilding-PoE2')))
  // builds and PoB's settings (the PoB fork and defaults.ts pick whichever folder holds them)
  try {
    const documents = app.getPath('documents')
    folderMoves.documents = moveAppFolder(documents, (dir) => docsHasData(dir))
    if (folderMoves.documents === 'moved') {
      const pobUser = path.join(documents, APP_FOLDER, 'PathOfBuilding')
      folderMoves.fixed = fixPaths([
        path.join(app.getPath('userData'), 'apt-data', 'config.json'),
        path.join(pobUser, 'BuildSync.json'),
        path.join(pobUser, 'Settings.xml')
      ], documents)
    }
  } catch {}
}
