<template>
  <!-- Deathloom fork: health check (idea 13), settings backup (idea 14), phone or other devices (idea 7) -->
  <div class="max-w-2xl p-2 text-sm">
    <!-- Health check -->
    <div class="mb-4">
      <div class="flex items-center mb-1">
        <span class="text-base">Health check</span>
        <button class="ml-auto ui-btn" :disabled="busy === 'health'" @click="runHealth">
          <i class="fas fa-stethoscope mr-1" :class="{ 'fa-spin': busy === 'health' }" />{{ health ? 'Check again' : 'Check now' }}</button>
      </div>
      <div class="text-gray-500 mb-1">Checks what Orbhoarder needs: the game's files, Path of Building (PoE1 and PoE2), sign-in, internet, hotkeys and screen reading. It runs each time you open this page; use it when something doesn't work, or a friend asks why.</div>
      <div v-for="h of allHealth" :key="h.name" class="flex gap-x-2 py-0.5">
        <i class="fas mt-0.5 w-4" :class="h.ok ? 'fa-check text-green-400' : h.warn ? 'fa-exclamation-triangle text-yellow-400' : 'fa-times text-red-400'" />
        <div class="flex-1"><div>{{ h.name }}</div><div class="text-gray-500">{{ h.detail }}</div></div>
      </div>
    </div>
    <!-- Deathloom fork (Q26): crash and slowness watch -->
    <speed-watch class="mb-4" />
    <hr class="mb-4 mx-8 border-gray-700">

    <!-- Backup -->
    <div class="mb-4">
      <div class="text-base mb-1">Settings backup</div>
      <div class="text-gray-500 mb-2">One file with all settings, hotkeys, panel layouts, notes, ticks and session data, to move to a new PC or share your setup with a friend. Your builds stay in their folder (build sync shares those). Sign-ins and keys are never in the file. On restore you pick what to take, and this PC's folders are kept unless you say otherwise.</div>
      <div class="flex gap-2">
        <button class="ui-btn" :disabled="busy === 'backup'" @click="saveBackup"><i class="fas fa-file-export mr-1" />Save backup…</button>
        <button class="ui-btn" :disabled="busy === 'backup'" @click="openBackup"><i class="fas fa-file-import mr-1" />Restore…</button>
      </div>
      <!-- Q24: what's in the file, and what to take from it -->
      <div v-if="pick" class="mt-2 p-2 rounded border border-gray-700 bg-gray-900">
        <div class="mb-1">Backup from <b>{{ pick.summary.createdAt || 'an unknown date' }}</b>: {{ pick.summary.settings }} settings, {{ pick.summary.panelData }} panel data items.</div>
        <ui-checkbox v-model="pick.settings">Settings, hotkeys and panel layouts</ui-checkbox>
        <ui-checkbox v-model="pick.panelData" class="mt-1">Panel data (notes, ticks, watchlist, session and the like). Replaces this PC's copy straight away.</ui-checkbox>
        <ui-checkbox v-if="pick.settings && pick.summary.otherPaths?.length" v-model="pick.keepPaths" class="mt-1">Keep this PC's folders (game files, Path of Building, builds): the backup has other ones</ui-checkbox>
        <div class="flex gap-2 mt-2">
          <button class="ui-btn ui-btn-primary" :disabled="!pick.settings && !pick.panelData" @click="restorePicked"><i class="fas fa-file-import mr-1" />Restore</button>
          <button class="ui-btn" @click="pick = null">Cancel</button>
        </div>
      </div>
      <div v-if="backupMsg" class="mt-1" :class="backupErr ? 'text-red-400' : 'text-green-400'">{{ backupMsg }}</div>
      <!-- backlog #44: copies made before each update -->
      <div class="mt-3">
        <div class="mb-1">Before each update</div>
        <div class="text-gray-500 mb-1">Orbhoarder keeps a copy of your settings and panel data from just before each of the last 3 updates, in its own folder. If an update lost or broke something, restore the copy from before it.</div>
        <div v-if="!snapshots.length" class="text-gray-500 italic">No copies yet: the first is made when the next update downloads.</div>
        <div v-for="s of snapshots" :key="s.name" class="flex items-center gap-x-2 py-0.5">
          <i class="fas fa-history text-gray-500 w-4" />
          <span class="flex-1">Before {{ s.version }} <span class="text-gray-500">({{ snapshotDate(s.at) }})</span></span>
          <button class="ui-btn" :disabled="busy === 'backup'" @click="openSnapshot(s.name)"><i class="fas fa-file-import mr-1" />Restore…</button>
        </div>
      </div>
    </div>
    <hr class="mb-4 mx-8 border-gray-700">

    <!-- Deathloom fork (N4): redacted diagnostics zip for bug reports -->
    <div class="mb-4">
      <div class="text-base mb-1">Diagnostics for a bug report</div>
      <div class="text-gray-500 mb-2">Saves one .zip with the app log, system info, the health check and your settings, to attach to a bug report. Your Windows user name, account and character names, sign-in tokens, the phone key and LAN addresses are taken out first. Nothing is sent: you choose where to save it and who gets it.</div>
      <button class="ui-btn" :disabled="busy === 'diagnostics'" @click="saveDiagnostics"><i class="fas fa-file-archive mr-1" />{{ busy === 'diagnostics' ? 'Collecting…' : 'Save diagnostics…' }}</button>
      <div v-if="diagMsg" class="mt-1" :class="diagErr ? 'text-red-400' : 'text-green-400'">{{ diagMsg }}</div>
    </div>
    <!-- Deathloom fork (error log): where errors and scan misreads are written -->
    <div class="mb-4">
      <div class="text-base mb-1">Error log</div>
      <div class="text-gray-500 mb-2">Errors, warnings and lines a map, waystone or essence scan couldn't read are also written to a log file, so a bug can be looked at later. It is capped at about 3 MB (the oldest part is dropped) and stays on this PC. Save diagnostics adds it to the .zip.</div>
      <div v-if="logPath" class="font-mono text-xs text-gray-400 mb-2 break-all">{{ logPath }}</div>
      <button class="ui-btn" @click="openLogFolder"><i class="fas fa-folder-open mr-1" />Open log folder</button>
    </div>
    <hr class="mb-4 mx-8 border-gray-700">

    <!-- Phone or other devices -->
    <div class="mb-4">
      <div class="text-base mb-1">Phone or other devices</div>
      <div class="text-gray-500 mb-2">Open the Orbhoarder window in a browser on your phone or another PC on the same Wi-Fi (campaign guide, build notes, cheat sheets on a second screen). Only devices that open the link with its key get in. Your price lines (Market → Watched → ⋯ → Price line above / below…) show on the connected phone too (if it doesn't confirm, e.g. it's locked, you get a Windows notification); add or remove them on this PC. Prices are only checked when Orbhoarder refreshes them anyway (price check, Market or Profit in use).</div>
      <ui-toggle :modelValue="remote?.enabled === true" @update:modelValue="setRemote">Allow my phone or other devices on my network</ui-toggle>
      <div class="text-gray-500 mt-1">Settings, folders, sign-in, price alert changes and anything that types in the game only work on this PC. The link isn't encrypted: use it on your home Wi-Fi, and turn it off (or press New key) on shared networks such as a LAN party or café.</div>
      <div v-if="remote && remote.enabled !== remote.listening" class="text-yellow-300 mt-1">
        {{ remote.enabled ? 'Orbhoarder makes the phone link after a restart.' : 'Phone access stops after a restart.' }}
        <button class="ml-1 ui-btn ui-btn-primary" @click="restart">Restart now</button>
        <div v-if="remote.enabled" class="text-gray-500">Windows may ask to allow it through the firewall: allow Private networks only.</div>
      </div>
      <div v-if="remote?.listening && !remote.urls.length" class="text-yellow-300 mt-1">No network address found: is this PC on Wi-Fi or a network cable?</div>
      <template v-if="remote?.listening && remote.urls.length">
        <div class="mt-2 text-gray-400">Scan with your phone's camera (same Wi-Fi), or copy the link:</div>
        <div v-for="u of remote.urls" :key="u" class="mt-1">
          <div class="flex items-center gap-2">
            <code class="flex-1 min-w-0 truncate bg-gray-900 rounded px-1" :title="u">{{ u }}</code>
            <button class="ui-btn" @click="copy(u)">{{ copied === u ? 'Copied' : 'Copy' }}</button>
            <button class="ui-btn" @click="qrFor = qrFor === u ? '' : u">{{ qrFor === u ? 'Hide QR' : 'QR code' }}</button>
          </div>
          <!-- eslint-disable-next-line vue/no-v-html -->
          <div v-if="qrFor === u" class="mt-2 inline-block bg-white p-2 rounded" style="width: 14rem;" v-html="qrSvg(u)" />
        </div>
        <div class="text-gray-500 mt-1">The key is like a password: don't share the link outside your home. The connection isn't encrypted, so only use it on your own Wi-Fi.
          <button class="ui-btn ui-btn-quiet underline" @click="newKey">New key</button> (old links stop working).</div>
      </template>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, computed, ref, shallowRef, watch, onUnmounted } from 'vue'
import type qrcodeT from 'qrcode-generator'
import type { HealthItem, RemoteInfo, IpcEventPayload } from '@ipc/types'
import { Host } from '@/web/background/IPC'
import type { Config } from '@/web/Config'
import { configProp } from './utils'
import { hotkeyClashes, makeBackup, readBackup, backupSummary, type BackupSummary } from './tools'
import UiToggle from '@/web/ui/UiToggle.vue'
import UiCheckbox from '@/web/ui/UiCheckbox.vue'
import SpeedWatch from './SpeedWatch.vue'

export default defineComponent({
  name: 'Tools',
  components: { UiToggle, UiCheckbox, SpeedWatch },
  props: configProp(),
  setup (props) {
    const busy = ref<'health' | 'backup' | 'diagnostics' | null>(null)
    const diagMsg = ref('')
    const diagErr = ref(false)
    const health = ref<HealthItem[] | null>(null)
    const remote = ref<RemoteInfo | null>(null)
    const backupMsg = ref('')
    const backupErr = ref(false)
    const copied = ref('')
    let requestId = 0
    type Reply = IpcEventPayload<'MAIN->CLIENT::tools'>
    const pending = new Map<number, (p: Reply) => void>()

    const listener = Host.onEvent('MAIN->CLIENT::tools', (e) => {
      const cb = pending.get(e.requestId)
      if (cb) { pending.delete(e.requestId); cb(e) }
    })
    onUnmounted(() => { listener.abort() })

    function ask (op: 'health' | 'remote-info' | 'remote-set' | 'remote-newkey' | 'restart' | 'backup-save' | 'backup-open' | 'diagnostics-save' | 'log-info' | 'log-open' | 'snapshot-list' | 'snapshot-open', extra: { enabled?: boolean, text?: string } = {}) {
      return new Promise<Reply>((resolve) => {
        const id = ++requestId
        pending.set(id, resolve)
        Host.sendEvent({ name: 'CLIENT->MAIN::tools', payload: { requestId: id, op, ...extra } })
      })
    }

    async function runHealth () {
      busy.value = 'health'
      try { health.value = (await ask('health')).health ?? [] } finally { busy.value = null }
    }
    // backlog #8: the checks run each time this page opens (the problem dot's Run checks lands here)
    runHealth().catch(() => {})
    const allHealth = computed(() => {
      if (!health.value) return []
      const clashes = hotkeyClashes(props.config as Config)
      return [...health.value, clashes.length
        ? { name: 'Hotkeys', ok: false, warn: true, detail: 'Same key used twice: ' + clashes.join('; ') + '. Change one in Settings → Hotkeys.' }
        : { name: 'Hotkeys', ok: true, detail: 'no key used twice' }]
    })

    ask('remote-info').then(e => { remote.value = e.remote ?? null }, () => {})
    async function setRemote (on: boolean) { remote.value = (await ask('remote-set', { enabled: on })).remote ?? null }
    async function newKey () { remote.value = (await ask('remote-newkey')).remote ?? null }
    function restart () { ask('restart').then(() => {}, () => {}) }
    // first link's QR open by default (the usual one is the Wi-Fi address)
    const qrFor = ref('')
    watch(() => remote.value?.urls[0], (u) => { if (u && !qrFor.value) qrFor.value = u })
    // the QR library (20 kB) is loaded the first time a QR is shown (S4)
    const qrcode = shallowRef<typeof qrcodeT | null>(null)
    watch(qrFor, (u) => {
      if (u && !qrcode.value) import('qrcode-generator').then(m => { qrcode.value = m.default }, (err: unknown) => { console.error(err) })
    }, { immediate: true })
    function qrSvg (text: string): string {
      if (!qrcode.value) return ''
      const qr = qrcode.value(0, 'M')
      qr.addData(text)
      qr.make()
      // our own link only (local address + key), no user text
      return qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true })
    }
    function copy (text: string) {
      Host.sendEvent({ name: 'CLIENT->MAIN::write-clipboard', payload: { text } })
      copied.value = text
      setTimeout(() => { if (copied.value === text) copied.value = '' }, 2000)
    }

    const logPath = ref('')
    ask('log-info').then(r => { logPath.value = r.logPath ?? '' }, () => {})
    async function openLogFolder () {
      const r = await ask('log-open')
      logPath.value = r.logPath ?? logPath.value
    }

    async function saveDiagnostics () {
      busy.value = 'diagnostics'
      diagMsg.value = ''
      try {
        const res = (await ask('diagnostics-save')).backup
        if (res?.ok) { diagErr.value = false; diagMsg.value = `Saved: ${res.path ?? ''}` } else if (res?.error) { diagErr.value = true; diagMsg.value = res.error }
      } finally { busy.value = null }
    }
    async function saveBackup () {
      busy.value = 'backup'
      backupMsg.value = ''
      try {
        const res = (await ask('backup-save', { text: makeBackup(props.config as Config) })).backup
        if (res?.ok) { backupErr.value = false; backupMsg.value = `Saved: ${res.path}` } else if (res?.error) { backupErr.value = true; backupMsg.value = res.error }
      } finally { busy.value = null }
    }
    async function openBackup () {
      busy.value = 'backup'
      backupMsg.value = ''
      pick.value = null
      try {
        const res = (await ask('backup-open')).backup
        if (!res?.ok) { if (res?.error) { backupErr.value = true; backupMsg.value = res.error } return }
        const summary = backupSummary(res.text ?? '', props.config as Config)
        if (!summary.ok) { backupErr.value = true; backupMsg.value = summary.message; return }
        pick.value = { text: res.text ?? '', summary, settings: true, panelData: true, keepPaths: true }
      } finally { busy.value = null }
    }
    // backlog #44: copies from before each update, restored through the same picker
    const snapshots = ref<Array<{ name: string, version: string, at: number }>>([])
    ask('snapshot-list').then(e => { snapshots.value = e.snapshots ?? [] }, () => {})
    function snapshotDate (at: number) {
      return new Date(at).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    }
    async function openSnapshot (name: string) {
      busy.value = 'backup'
      backupMsg.value = ''
      pick.value = null
      try {
        const res = (await ask('snapshot-open', { text: name })).backup
        if (!res?.ok) { backupErr.value = true; backupMsg.value = res?.error ?? 'That copy could not be read.'; return }
        const summary = backupSummary(res.text ?? '', props.config as Config)
        if (!summary.ok) { backupErr.value = true; backupMsg.value = summary.message; return }
        pick.value = { text: res.text ?? '', summary, settings: true, panelData: true, keepPaths: true }
      } finally { busy.value = null }
    }
    // Q24: the opened file, waiting for Restore
    const pick = ref<{ text: string, summary: BackupSummary, settings: boolean, panelData: boolean, keepPaths: boolean } | null>(null)
    function restorePicked () {
      const p = pick.value
      if (!p) return
      const r = readBackup(p.text, props.config as Config, { settings: p.settings, panelData: p.panelData, keepPaths: p.keepPaths && !!p.summary.otherPaths?.length })
      pick.value = null
      backupErr.value = !r.ok
      backupMsg.value = r.message
    }

    return { busy, health, allHealth, runHealth, remote, setRemote, newKey, restart, qrFor, qrSvg, copy, copied, saveBackup, openBackup, saveDiagnostics, diagMsg, diagErr, logPath, openLogFolder, backupMsg, backupErr, pick, restorePicked, snapshots, snapshotDate, openSnapshot }
  }
})
</script>
