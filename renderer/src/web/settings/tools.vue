<template>
  <!-- Deathloom fork: health check (idea 13), settings backup (idea 14).
       UI review 13 Dec 2026: "Backup and troubleshooting" (was Tools), in cards; the phone link has its own page.
       Layout review 22 Dec: shown as two pages, Your data (part data) and Troubleshooting (part trouble) -->
  <div class="max-w-2xl p-2 text-sm flex flex-col gap-4">
    <SettingsCard v-if="shows('trouble')" title="Health check" game="both" icon="fa-stethoscope">
      <template #header>
        <button class="ml-auto ui-btn" :disabled="busy === 'health'" :title="busy === 'health' ? 'Checking…' : undefined" @click="runHealth">
          <i class="fas fa-stethoscope mr-1" :class="{ 'fa-spin': busy === 'health' }" />{{ health ? 'Check again' : 'Check now' }}</button>
      </template>
      <div class="setting-help mt-0">Checks what Orbhoarder needs: the game's files, Path of Building (PoE1 and PoE2), sign-in, internet, hotkeys and screen reading. It runs each time you open this page; use it when something doesn't work, or a friend asks why.</div>
      <div v-for="h of allHealth" :key="h.name" class="flex gap-x-2 py-0.5">
        <i class="fas mt-0.5 w-4" :class="h.ok ? 'fa-check text-green-400' : h.warn ? 'fa-exclamation-triangle text-yellow-400' : 'fa-times text-red-400'" />
        <div class="flex-1"><div>{{ h.name }}</div><div class="text-gray-500">{{ h.detail }}</div></div>
      </div>
    </SettingsCard>
    <!-- Deathloom fork (Q26): crash and slowness watch -->
    <SettingsCard v-if="shows('trouble')" title="Speed and crashes" game="both" icon="fa-tachometer-alt">
      <speed-watch />
    </SettingsCard>
    <SettingsCard v-if="shows('data')" title="Saved data" game="both" icon="fa-database">
      <saved-data-use />
    </SettingsCard>

    <SettingsCard v-if="shows('data')" title="Settings backup" game="both" icon="fa-save">
      <div class="setting-help mt-0">One file with all settings, hotkeys, panel layouts, notes, ticks and session data, to move to a new PC or share your setup with a friend. Your builds stay in their folder (build sync shares those). Sign-ins and keys are never in the file. On restore you pick what to take, and this PC's folders are kept unless you say otherwise.</div>
      <div class="flex gap-2">
        <button class="ui-btn" :disabled="busy === 'backup'" :title="busy === 'backup' ? 'A backup or restore is running' : undefined" @click="saveBackup"><i class="fas fa-file-export mr-1" />Save backup…</button>
        <button class="ui-btn" :disabled="busy === 'backup'" :title="busy === 'backup' ? 'A backup or restore is running' : undefined" @click="openBackup"><i class="fas fa-file-import mr-1" />Restore…</button>
      </div>
      <!-- Q24: what's in the file, and what to take from it -->
      <div v-if="pick" class="p-2 rounded border border-gray-700 bg-gray-800">
        <div class="mb-1">Backup from <b>{{ pick.summary.createdAt || 'an unknown date' }}</b>: {{ pick.summary.settings }} settings, {{ pick.summary.panelData }} panel data items.</div>
        <!-- 22 Dec ideas #30: a friend's welcome pack -->
        <div v-if="pick.summary.welcome" class="mb-1 p-1 rounded bg-gray-900">
          <div class="text-green-300"><i class="fas fa-gift mr-1" />Welcome pack{{ pick.summary.welcome.from ? ` from ${pick.summary.welcome.from}` : '' }}.</div>
          <div class="text-gray-400">After restoring, ask for access to their builds in Build → Build sync → Ask a player for access, with their share code <span class="font-mono text-gray-200 select-all">{{ pick.summary.welcome.shareCode }}</span>.</div>
        </div>
        <ui-checkbox v-model="pick.settings">Settings, hotkeys and panel layouts</ui-checkbox>
        <ui-checkbox v-model="pick.panelData" class="mt-1">Panel data (notes, ticks, watchlist, session and the like). Replaces this PC's copy straight away.</ui-checkbox>
        <ui-checkbox v-if="pick.settings && pick.summary.otherPaths?.length" v-model="pick.keepPaths" class="mt-1">Keep this PC's folders (game files, Path of Building, builds): the backup has other ones</ui-checkbox>
        <div class="flex gap-2 mt-2">
          <button class="ui-btn ui-btn-primary" :disabled="!pick.settings && !pick.panelData" :title="!pick.settings && !pick.panelData ? 'Tick at least one thing to restore' : undefined" @click="restorePicked"><i class="fas fa-file-import mr-1" />Restore</button>
          <button class="ui-btn" @click="pick = null">Cancel</button>
        </div>
      </div>
      <div v-if="backupMsg" :class="backupErr ? 'text-red-400' : 'text-green-400'">{{ backupMsg }}</div>
      <!-- backlog #44: copies made before each update -->
      <div>
        <div class="mb-1">Before each update</div>
        <div class="setting-help mt-0 mb-1">Orbhoarder keeps a copy of your settings and panel data from just before each of the last 3 updates, in its own folder. If an update lost or broke something, restore the copy from before it.</div>
        <div v-if="!snapshots.length" class="text-gray-500 italic">No copies yet: the first is made when the next update downloads.</div>
        <div v-for="s of snapshots" :key="s.name" class="flex items-center gap-x-2 py-0.5">
          <i class="fas fa-history text-gray-500 w-4" />
          <span class="flex-1">Before {{ s.version }} <span class="text-gray-500">({{ snapshotDate(s.at) }})</span></span>
          <button class="ui-btn" :disabled="busy === 'backup'" :title="busy === 'backup' ? 'A backup or restore is running' : undefined" @click="openSnapshot(s.name)"><i class="fas fa-file-import mr-1" />Restore…</button>
        </div>
      </div>
    </SettingsCard>

    <!-- Deathloom fork (22 Dec ideas, #9): ledger and farming log as CSV for a spreadsheet -->
    <SettingsCard v-if="shows('data')" title="Export to CSV" game="both" icon="fa-file-csv">
      <div class="setting-help mt-0">Saves your trade ledger or farming log as a CSV file that Excel or Google Sheets can open. It exports the game you're on now ({{ gameName }}); switch game to export the other one.</div>
      <div class="flex gap-2">
        <button class="ui-btn" :disabled="busy === 'csv'" :title="busy === 'csv' ? 'Saving…' : undefined" @click="exportCsv('ledger')"><i class="fas fa-file-csv mr-1" />Trade ledger…</button>
        <button class="ui-btn" :disabled="busy === 'csv'" :title="busy === 'csv' ? 'Saving…' : undefined" @click="exportCsv('farming')"><i class="fas fa-file-csv mr-1" />Farming log…</button>
      </div>
      <div v-if="csvMsg" :class="csvErr ? 'text-red-400' : 'text-green-400'">{{ csvMsg }}</div>
    </SettingsCard>

    <!-- Deathloom fork (N4): redacted diagnostics zip for bug reports -->
    <SettingsCard v-if="shows('trouble')" title="Diagnostics for a bug report" game="both" icon="fa-file-archive">
      <div class="setting-help mt-0">Saves one .zip with the app log, system info, the health check and your settings, to attach to a bug report. Your Windows user name, account and character names, sign-in tokens, the phone key and LAN addresses are taken out first. Nothing is sent: you choose where to save it and who gets it.</div>
      <button class="ui-btn" :disabled="busy === 'diagnostics'" :title="busy === 'diagnostics' ? 'Collecting…' : undefined" @click="saveDiagnostics"><i class="fas fa-file-archive mr-1" />{{ busy === 'diagnostics' ? 'Collecting…' : 'Save diagnostics…' }}</button>
      <div v-if="diagMsg" :class="diagErr ? 'text-red-400' : 'text-green-400'">{{ diagMsg }}</div>
    </SettingsCard>
    <!-- Deathloom fork (error log): where errors and scan misreads are written -->
    <SettingsCard v-if="shows('trouble')" title="Error log" game="both" icon="fa-bug">
      <div class="setting-help mt-0">Errors, warnings and lines a map, waystone or essence scan couldn't read are also written to a log file, so a bug can be looked at later. It is capped at about 3 MB (the oldest part is dropped) and stays on this PC. Save diagnostics adds it to the .zip.</div>
      <div v-if="logPath" class="font-mono text-xs text-gray-400 break-all">{{ logPath }}</div>
      <div><button class="ui-btn" @click="openLogFolder"><i class="fas fa-folder-open mr-1" />Open log folder</button></div>
    </SettingsCard>
    <div v-if="part === 'all'" class="setting-help">The phone link moved to <button class="text-blue-400 hover:underline" @click="openPage('phone')">Phone and other devices</button>.</div>
  </div>
</template>

<script lang="ts">
import { defineComponent, computed, ref, onUnmounted, type PropType } from 'vue'
import type { HealthItem, IpcEventPayload } from '@ipc/types'
import { Host } from '@/web/background/IPC'
import type { Config } from '@/web/Config'
import { configProp } from './utils'
import { hotkeyClashes, makeBackup, readBackup, backupSummary, type BackupSummary } from './tools'
import UiCheckbox from '@/web/ui/UiCheckbox.vue'
import SpeedWatch from './SpeedWatch.vue'
import SavedDataUse from './SavedDataUse.vue'
import SettingsCard from './SettingsCard.vue'
import { settingsPageRequest } from '../help/help-nav'
import { ledgerCsv, farmCsv, csvFileName } from './csv-export'
import { loadLedger } from '../companion/ledger'
import { loadFarmRuns } from '../market-history/market-tools'
import { storageGame } from '../game-storage'

export default defineComponent({
  name: 'Backup and troubleshooting',
  components: { UiCheckbox, SpeedWatch, SettingsCard, SavedDataUse },
  props: { ...configProp(), part: { type: String as PropType<'all' | 'data' | 'trouble'>, default: 'all' } },
  setup (props) {
    const shows = (p: 'data' | 'trouble') => props.part === 'all' || props.part === p
    const busy = ref<'health' | 'backup' | 'diagnostics' | 'csv' | null>(null)
    const diagMsg = ref('')
    const diagErr = ref(false)
    const health = ref<HealthItem[] | null>(null)
    const backupMsg = ref('')
    const backupErr = ref(false)
    let requestId = 0
    type Reply = IpcEventPayload<'MAIN->CLIENT::tools'>
    const pending = new Map<number, (p: Reply) => void>()

    const listener = Host.onEvent('MAIN->CLIENT::tools', (e) => {
      const cb = pending.get(e.requestId)
      if (cb) { pending.delete(e.requestId); cb(e) }
    })
    onUnmounted(() => { listener.abort() })

    function ask (op: 'health' | 'backup-save' | 'backup-open' | 'diagnostics-save' | 'log-info' | 'log-open' | 'snapshot-list' | 'snapshot-open' | 'csv-save', extra: { text?: string, name?: string } = {}) {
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

    // 22 Dec ideas #9: CSV export of this game's ledger or farming log
    const csvMsg = ref('')
    const csvErr = ref(false)
    const gameName = computed(() => storageGame() === 'poe2' ? 'PoE2' : 'PoE1')
    async function exportCsv (what: 'ledger' | 'farming') {
      busy.value = 'csv'
      csvMsg.value = ''
      try {
        const game = storageGame()
        const text = what === 'ledger' ? ledgerCsv(loadLedger()) : farmCsv(loadFarmRuns(), game === 'poe2' ? 'exalted' : 'chaos')
        const res = (await ask('csv-save', { text, name: csvFileName(what, game, Date.now()) })).backup
        if (res?.ok) { csvErr.value = false; csvMsg.value = `Saved: ${res.path ?? ''}` } else if (res?.error) { csvErr.value = true; csvMsg.value = res.error }
      } finally { busy.value = null }
    }

    function openPage (id: string) { settingsPageRequest.value = id }

    return { shows, csvMsg, csvErr, gameName, exportCsv, busy, health, allHealth, runHealth, openPage, saveBackup, openBackup, saveDiagnostics, diagMsg, diagErr, logPath, openLogFolder, backupMsg, backupErr, pick, restorePicked, snapshots, snapshotDate, openSnapshot }
  }
})
</script>
