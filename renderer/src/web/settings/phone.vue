<template>
  <!-- Deathloom fork (idea 7): the Orbhoarder window on a phone or another PC.
       UI review 13 Dec 2026: its own page (was at the bottom of Settings → Tools), so it can be found -->
  <div class="max-w-2xl p-2 flex flex-col gap-4">
    <SavedNow />
    <SettingsCard title="Phone link" game="both" icon="fa-mobile-alt">
      <div class="setting-help mt-0">
        Open the Orbhoarder window in a browser on your phone or another PC on the same Wi-Fi (campaign guide, build notes,
        cheat sheets on a second screen). Only devices that open the link with its key get in. Your price alerts (the bell on a
        Market → Watched row) show on the connected phone too (if it doesn't confirm, e.g. it's locked, you get a Windows
        notification); add or remove them on this PC. Prices are only checked when Orbhoarder refreshes them anyway (price check,
        Market or Profit in use).
      </div>
      <div>
        <ui-toggle :modelValue="remote?.enabled === true" @update:modelValue="setRemote">Allow my phone or other devices on my network</ui-toggle>
        <div class="setting-help">
          Settings, folders, sign-in, price alert changes and anything that types in the game only work on this PC.
          The link isn't encrypted: use it on your home Wi-Fi, and turn it off (or press New key) on shared networks such as a LAN party or café.
        </div>
      </div>
      <div v-if="remote && remote.enabled !== remote.listening" class="text-yellow-300">
        {{ remote.enabled ? 'Orbhoarder makes the phone link after a restart.' : 'Phone access stops after a restart.' }}
        <button class="ml-1 ui-btn ui-btn-primary" @click="restart">Restart now</button>
        <div v-if="remote.enabled" class="setting-help">Windows may ask to allow it through the firewall: allow Private networks only.</div>
      </div>
      <div v-if="remote?.listening && !remote.urls.length" class="text-yellow-300">No network address found: is this PC on Wi-Fi or a network cable?</div>
      <div v-if="remote?.listening && remote.urls.length">
        <div class="text-gray-400">Scan with your phone's camera (same Wi-Fi), or copy the link:</div>
        <div v-for="u of remote.urls" :key="u" class="mt-1">
          <div class="flex items-center gap-2">
            <code class="flex-1 min-w-0 truncate bg-gray-800 rounded px-1" :title="u">{{ u }}</code>
            <button class="ui-btn" @click="copy(u)">{{ copied === u ? 'Copied' : 'Copy' }}</button>
            <button class="ui-btn" @click="qrFor = qrFor === u ? '' : u">{{ qrFor === u ? 'Hide QR' : 'QR code' }}</button>
          </div>
          <!-- eslint-disable-next-line vue/no-v-html -->
          <div v-if="qrFor === u" class="mt-2 inline-block bg-white p-2 rounded" style="width: 14rem;" v-html="qrSvg(u)" />
        </div>
        <div class="setting-help">The key is like a password: don't share the link outside your home. The connection isn't encrypted, so only use it on your own Wi-Fi.
          <button class="ui-btn ui-btn-quiet underline" @click="newKey">New key</button> (old links stop working).</div>
      </div>
    </SettingsCard>
  </div>
</template>

<script lang="ts">
import { defineComponent, ref, shallowRef, watch, onUnmounted } from 'vue'
import type qrcodeT from 'qrcode-generator'
import type { RemoteInfo, IpcEventPayload } from '@ipc/types'
import { Host } from '@/web/background/IPC'
import { configProp } from './utils'
import UiToggle from '@/web/ui/UiToggle.vue'
import SettingsCard from './SettingsCard.vue'
import SavedNow from './SavedNow.vue'

export default defineComponent({
  name: 'Phone and other devices',
  components: { UiToggle, SettingsCard, SavedNow },
  props: configProp(),
  setup () {
    const remote = ref<RemoteInfo | null>(null)
    const copied = ref('')
    // own range of request ids (Backup and troubleshooting counts from 1)
    let requestId = 800000
    type Reply = IpcEventPayload<'MAIN->CLIENT::tools'>
    const pending = new Map<number, (p: Reply) => void>()
    const listener = Host.onEvent('MAIN->CLIENT::tools', (e) => {
      const cb = pending.get(e.requestId)
      if (cb) { pending.delete(e.requestId); cb(e) }
    })
    onUnmounted(() => { listener.abort() })
    function ask (op: 'remote-info' | 'remote-set' | 'remote-newkey' | 'restart', extra: { enabled?: boolean } = {}) {
      return new Promise<Reply>((resolve) => {
        const id = ++requestId
        pending.set(id, resolve)
        Host.sendEvent({ name: 'CLIENT->MAIN::tools', payload: { requestId: id, op, ...extra } })
      })
    }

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
    return { remote, setRemote, newKey, restart, qrFor, qrSvg, copy, copied }
  }
})
</script>
