// Deathloom fork (23 Dec 2026, Gerhard: blank taskbar icon in 1.0.113-beta.8): since the exe was
// renamed from "Loot Goblin.exe" to "Orbhoarder.exe", a shortcut the installer didn't make (a
// taskbar or Start pin, a desktop shortcut you made) still points at the old file. Windows shows
// it blank, and the running app (same app id) is grouped under it, so the taskbar icon stays blank.
// At start this points such shortcuts at the new exe. Only shortcuts whose target is the old exe
// in this app's own install folder are touched; nothing is created, renamed or deleted.
import * as fs from 'fs'
import * as path from 'path'

export const OLD_EXE = 'Loot Goblin.exe'

// the shortcut points at the old exe next to the running one
export function isStaleShortcut (target: string | undefined, execPath: string): boolean {
  if (!target) return false
  const t = path.win32.normalize(target).toLowerCase()
  const dir = path.win32.dirname(path.win32.normalize(execPath)).toLowerCase()
  return path.win32.basename(t) === OLD_EXE.toLowerCase() && path.win32.dirname(t) === dir
}

// where pins and hand-made shortcuts live
export function shortcutFolders (appData: string, desktop: string): string[] {
  const pinned = path.join(appData, 'Microsoft', 'Internet Explorer', 'Quick Launch', 'User Pinned')
  return [path.join(pinned, 'TaskBar'), path.join(pinned, 'StartMenu'), desktop]
}

export interface ShortcutShell {
  readShortcutLink: (p: string) => { target: string }
  writeShortcutLink: (p: string, op: 'update', opts: { target: string, icon: string, iconIndex: number, appUserModelId?: string }) => boolean
}

// returns how many shortcuts were pointed at the new exe
export function fixStaleShortcuts (folders: string[], execPath: string, sh: ShortcutShell, appUserModelId?: string): number {
  let n = 0
  for (const dir of folders) {
    let names: string[] = []
    try { names = fs.readdirSync(dir).filter(f => f.toLowerCase().endsWith('.lnk')) } catch { continue }
    for (const name of names) {
      const file = path.join(dir, name)
      try {
        if (!isStaleShortcut(sh.readShortcutLink(file).target, execPath)) continue
        if (sh.writeShortcutLink(file, 'update', { target: execPath, icon: execPath, iconIndex: 0, ...(appUserModelId ? { appUserModelId } : {}) })) n++
      } catch {}
    }
  }
  return n
}
