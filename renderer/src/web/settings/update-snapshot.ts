// Deathloom fork (backlog #44, 11 Dec 2026): when an update has downloaded, the
// overlay page hands main a copy of the settings and panel data (the same text
// as Save backup), so Settings → Tools can put them back after a bad update.
// Main keeps one per version, the newest 3 (main/src/snapshots.ts).
import { Host } from '@/web/background/IPC'
import { AppConfig, type Config } from '@/web/Config'
import { makeBackup } from './tools'

let started = false

export function snapshotBeforeUpdate () {
  if (started) return
  started = true
  Host.onEvent('MAIN->CLIENT::updater-state', (info) => {
    if (info.state !== 'update-downloaded') return
    const cfg = AppConfig() as Config | null
    if (!cfg) return
    // requestId 0: nobody waits for the answer (Settings → Tools counts from 1)
    Host.sendEvent({ name: 'CLIENT->MAIN::tools', payload: { requestId: 0, op: 'snapshot-save', version: info.version, text: makeBackup(cfg) } })
  })
}
