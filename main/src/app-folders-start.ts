// Deathloom fork (22 Dec 2026): runs first (main.ts imports it before anything else), so
// the old folders are moved before Electron or any module reads them. See app-folders.ts.
import { app } from 'electron'
import * as path from 'path'
import * as os from 'os'
import { existsSync } from 'fs'
import { APP_FOLDER, OLD_APP_FOLDER, moveAppFolder, userDataHasData, type MoveResult } from './app-folders'

export const folderMoves: { userData: MoveResult, local: MoveResult } = { userData: 'none', local: 'none' }

if (app.isPackaged && app.getName() === APP_FOLDER) {
  const appData = app.getPath('appData')
  folderMoves.userData = moveAppFolder(appData, (dir) => userDataHasData(dir))
  // couldn't move: keep using the old settings folder, so nothing is lost
  if (folderMoves.userData === 'failed') app.setPath('userData', path.join(appData, OLD_APP_FOLDER))
  const local = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local')
  // the PoB copies: the new folder wins once it exists (appLocalDir falls back to the old one)
  folderMoves.local = moveAppFolder(local, (dir) => existsSync(path.join(dir, 'PathOfBuilding')) || existsSync(path.join(dir, 'PathOfBuilding-PoE2')))
}
