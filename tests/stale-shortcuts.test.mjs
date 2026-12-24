// Deathloom fork (23 Dec 2026): pins and shortcuts that still name the old "Loot Goblin.exe" are
// pointed at Orbhoarder.exe (blank taskbar icon in 1.0.113-beta.8); nothing else is touched.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const sc = await import('./.build/stale-shortcuts.mjs')
const exe = 'C:\\Users\\G\\AppData\\Local\\Programs\\loot-goblin\\Orbhoarder.exe'

test('stale shortcut: only the old exe in the app\'s own install folder', () => {
  assert.equal(sc.isStaleShortcut('C:\\Users\\G\\AppData\\Local\\Programs\\loot-goblin\\Loot Goblin.exe', exe), true)
  assert.equal(sc.isStaleShortcut('c:\\users\\g\\appdata\\local\\programs\\LOOT-GOBLIN\\loot goblin.EXE', exe), true)
  assert.equal(sc.isStaleShortcut(exe, exe), false, 'already fixed')
  assert.equal(sc.isStaleShortcut('D:\\Other\\Loot Goblin.exe', exe), false, 'another folder')
  assert.equal(sc.isStaleShortcut('C:\\Users\\G\\AppData\\Local\\Programs\\loot-goblin\\Uninstall Orbhoarder.exe', exe), false)
  assert.equal(sc.isStaleShortcut(undefined, exe), false)
})

test('stale shortcut: pinned taskbar and Start items and the desktop are checked, and only stale ones are rewritten', () => {
  const appData = mkdtempSync(join(tmpdir(), 'oh-sc-'))
  const desktop = mkdtempSync(join(tmpdir(), 'oh-desk-'))
  const [taskbar, start] = sc.shortcutFolders(appData, desktop)
  mkdirSync(taskbar, { recursive: true })
  for (const f of ['Orbhoarder.lnk', 'Chrome.lnk', 'notes.txt']) writeFileSync(join(taskbar, f), '')
  writeFileSync(join(desktop, 'Loot Goblin.lnk'), '')
  const targets = {
    [join(taskbar, 'Orbhoarder.lnk')]: 'C:\\Users\\G\\AppData\\Local\\Programs\\loot-goblin\\Loot Goblin.exe',
    [join(taskbar, 'Chrome.lnk')]: 'C:\\Program Files\\Google\\Chrome\\chrome.exe',
    [join(desktop, 'Loot Goblin.lnk')]: 'C:\\Users\\G\\AppData\\Local\\Programs\\loot-goblin\\Loot Goblin.exe'
  }
  const written = []
  const sh = {
    readShortcutLink: (p) => ({ target: targets[p] }),
    writeShortcutLink: (p, op, opts) => { written.push([p, op, opts]); return true }
  }
  assert.equal(sc.fixStaleShortcuts([taskbar, start, desktop], exe, sh, 'com.deathloom.loot-goblin'), 2)
  assert.deepEqual(written.map(w => w[0]).sort(), [join(desktop, 'Loot Goblin.lnk'), join(taskbar, 'Orbhoarder.lnk')].sort())
  assert.deepEqual(written[0][2], { target: exe, icon: exe, iconIndex: 0, appUserModelId: 'com.deathloom.loot-goblin' })
  assert.equal(written[0][1], 'update')
})
