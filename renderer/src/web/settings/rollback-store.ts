// Deathloom fork (1 Jan 2027, idea #45): Settings → General → Updates, "Go back one version"
// (testers only). Main answers with MAIN->CLIENT::rollback, then the usual update states.
import { ref } from 'vue'
import { Host } from '@/web/background/IPC'

export const rollbackText = ref<string | null>(null)
let listening = false

const WHY: Record<string, string> = {
  'not-testing': 'Only the Testing update setting can go back a version.',
  'not-supported': 'This copy of Orbhoarder can\'t update itself (portable or started with --no-updates).',
  'none': 'There is no older version on GitHub to go back to.',
  'failed': 'Couldn\'t reach GitHub or download the older version. Try again later.'
}

export function rollBack () {
  if (!listening) {
    listening = true
    Host.onEvent('MAIN->CLIENT::rollback', (r) => {
      rollbackText.value = r.ok
        ? `Downloading ${r.version}. It installs like any update (Install now, or by itself once Path of Exile is closed), and the version you have now is skipped until a newer one comes out.`
        : WHY[r.reason] ?? WHY.failed
    })
  }
  rollbackText.value = 'Looking for the version before this one…'
  Host.sendEvent({ name: 'CLIENT->MAIN::user-action', payload: { action: 'roll-back' } })
}
