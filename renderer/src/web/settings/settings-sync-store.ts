// Deathloom fork (1 Jan 2027, idea H7): settings sync through the Discord sign-in. Off unless
// you turn it on (Settings → General → Settings sync). Saving leaves out this PC's folders,
// window title and panel places (ipc/settings-sync.ts); main encrypts the file before it leaves.
import { ref } from 'vue'
import type { IpcEventPayload } from '@ipc/types'
import { Host } from '@/web/background/IPC'
import { syncableSettings, mergeSynced } from '@ipc/settings-sync'

export const settingsSyncText = ref<string | null>(null)
export const settingsSyncBusy = ref(false)

let requestId = 800_000
let listening = false
const pending = new Map<number, (r: IpcEventPayload<'MAIN->CLIENT::settings-sync'>) => void>()

function ask (payload: Omit<IpcEventPayload<'CLIENT->MAIN::settings-sync'>, 'requestId'>) {
  if (!listening) {
    listening = true
    Host.onEvent('MAIN->CLIENT::settings-sync', (e) => {
      const cb = pending.get(e.requestId)
      if (cb) { pending.delete(e.requestId); cb(e) }
    })
  }
  return new Promise<IpcEventPayload<'MAIN->CLIENT::settings-sync'>>((resolve) => {
    const id = ++requestId
    pending.set(id, resolve)
    Host.sendEvent({ name: 'CLIENT->MAIN::settings-sync', payload: { requestId: id, ...payload } })
    setTimeout(() => { if (pending.delete(id)) resolve({ requestId: id, ok: false, reason: 'No answer from Orbhoarder' }) }, 45_000)
  })
}

async function run<T> (what: string, fn: () => Promise<T>): Promise<T | undefined> {
  settingsSyncBusy.value = true
  settingsSyncText.value = what
  try { return await fn() } finally { settingsSyncBusy.value = false }
}

export async function saveSettingsToAccount (config: object, quiet = false) {
  const res = await run('Saving your settings…', async () => await ask({ op: 'save', contents: JSON.stringify(syncableSettings(config as Record<string, unknown>)) }))
  if (!res) return
  settingsSyncText.value = res.ok ? (quiet ? null : 'Saved to your account.') : `Not saved: ${res.reason ?? 'unknown problem'}`
}

// returns the merged settings to put on screen (Save in Settings keeps them), or null
export async function loadSettingsFromAccount (config: object): Promise<Record<string, unknown> | null> {
  const res = await run('Loading your settings…', async () => await ask({ op: 'load' }))
  if (!res) return null
  if (!res.ok) { settingsSyncText.value = `Not loaded: ${res.reason ?? 'unknown problem'}`; return null }
  if (!res.contents) { settingsSyncText.value = 'No settings saved to your account yet.'; return null }
  settingsSyncText.value = 'Loaded. Press Save to keep them (this PC keeps its game folders and panel places).'
  return mergeSynced(config as Record<string, unknown>, JSON.parse(res.contents))
}

export async function removeSettingsFromAccount () {
  const res = await run('Removing your saved settings…', async () => await ask({ op: 'remove' }))
  if (!res) return
  settingsSyncText.value = res.ok ? 'Removed from your account.' : `Not removed: ${res.reason ?? 'unknown problem'}`
}
