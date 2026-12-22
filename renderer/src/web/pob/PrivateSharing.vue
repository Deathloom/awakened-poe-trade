<template>
  <!-- Deathloom fork: private build sharing (Discord sign-in). Builds are encrypted on this PC;
       others see them only after you approve their request. -->
  <div class="flex flex-col gap-y-1 border-t border-gray-700 pt-1 mt-1">
    <div class="flex items-center gap-x-2">
      <span class="text-gray-300"><i class="fas fa-lock mr-1" />Private sharing</span>
      <span v-if="s.busy" class="text-gray-400 truncate"><i class="fas fa-sync-alt fa-spin mr-1" />{{ s.busy }}</span>
      <button v-else class="ui-btn ui-btn-quiet ml-auto" @click="send({ op: 'state' })">Refresh</button>
    </div>
    <div v-if="s.error" class="text-red-400">{{ s.error }}</div>
    <div v-if="ask" class="flex flex-col gap-y-1 bg-gray-900 rounded p-1">
      <div class="text-yellow-300">{{ ask.question }}</div>
      <div class="flex gap-x-2">
        <button class="ui-btn ui-btn-primary" @click="send(ask.payload); ask = null">Yes</button>
        <button class="ui-btn" @click="ask = null">Cancel</button>
      </div>
    </div>
    <div v-if="!s.on" class="text-gray-500">{{ s.offReason ?? 'Checking…' }}</div>

    <template v-else-if="s.keys === 'new'">
      <div class="text-gray-400">Your builds are encrypted on this PC before they're uploaded. Nobody, the app's owner included, can read them unless you approve their request.</div>
      <button class="ui-btn ui-btn-primary self-start" :disabled="Boolean(s.busy)" @click="send({ op: 'setUp' })">Turn on private sharing</button>
    </template>

    <template v-else-if="s.keys === 'restore' || s.keys === 'other'">
      <div class="text-gray-400">
        {{ s.keys === 'other' ? 'This PC has keys for another account.' : 'Private sharing is on for your account.' }}
        Enter your recovery code to use it on this PC.
      </div>
      <div class="flex items-center gap-x-2">
        <input v-model="code" class="flex-1 min-w-0 bg-gray-900 rounded px-1 font-mono" spellcheck="false" placeholder="XXXX-XXXX-…">
        <button class="ui-btn ui-btn-primary" :disabled="Boolean(s.busy) || !code.trim()" @click="send({ op: 'restore', code }); code = ''">Use code</button>
      </div>
      <button class="self-start text-xs text-gray-500 hover:text-red-300" :disabled="Boolean(s.busy)"
        @click="confirmThen('Lost the code? Starting over makes new keys. Your uploaded builds and everyone you approved are removed, and you upload again. Continue?', { op: 'startOver' })">
        Lost the code? Start over</button>
    </template>

    <template v-else-if="s.keys === 'ready'">
      <div v-if="s.recoveryCode" class="flex flex-col gap-y-1 bg-gray-900 rounded p-1">
        <div class="text-yellow-300">Save this recovery code somewhere safe, like a password manager. You need it on a new PC. It's shown only now.</div>
        <span class="font-mono text-gray-100 select-all">{{ s.recoveryCode }}</span>
        <button class="ui-btn self-start" @click="send({ op: 'savedCode' })">I saved it</button>
      </div>

      <div class="flex items-center gap-x-2" title="Give this code to a friend so they can ask for access. A new code stops the old one working.">
        <span class="text-gray-500 w-24 shrink-0">Your share code</span>
        <span class="font-mono text-gray-100 select-all truncate">{{ s.shareCode ?? '—' }}</span>
        <button class="ui-btn ui-btn-quiet ml-auto shrink-0" :disabled="Boolean(s.busy)" @click="send({ op: 'newShareCode' })">New code</button>
      </div>
      <!-- 22 Dec ideas #30: settings + your share code in one file for a new friend -->
      <div class="flex flex-wrap items-center gap-x-2 gap-y-1" title="Your settings, hotkeys and panel layouts with your share code, for a friend to restore (Settings → Your data → Settings backup → Restore). Your trades, notes, logs, folders and sign-ins are left out.">
        <span class="text-gray-500 w-24 shrink-0">New friend?</span>
        <input v-model="packName" class="flex-1 min-w-24 bg-gray-900 rounded px-1" spellcheck="false" placeholder="Your name for them" maxlength="40">
        <button class="ui-btn shrink-0" :disabled="!s.shareCode || !packName.trim()" @click="saveWelcomePack"><i class="fas fa-gift mr-1" />Save welcome pack…</button>
        <span v-if="packMsg" class="w-full text-xs" :class="packErr ? 'text-red-400' : 'text-green-400'">{{ packMsg }}</span>
      </div>

      <div v-for="r of s.incoming" :key="r.id" class="flex flex-col gap-y-1 bg-gray-900 rounded p-1">
        <div v-if="r.verified" class="text-gray-200"><b>{{ r.name }}</b> asks to see your builds<span v-if="r.message">: “{{ r.message }}”</span></div>
        <div v-else class="text-yellow-300">This request can't be checked, so it can't be approved. Deny it and ask them to send it again.</div>
        <div v-if="r.verified" class="text-xs text-gray-500" title="Ask them for the key check in their Orbhoarder (Account). If it isn't the same, deny the request.">
          Key check <span class="font-mono text-gray-300 select-all">{{ r.check }}</span>: approve only if it matches the one they see.</div>
        <div class="flex items-center gap-x-2">
          <input v-if="r.verified" v-model="myName" class="flex-1 min-w-0 bg-gray-800 rounded px-1" spellcheck="false" placeholder="Name they see you as" maxlength="40">
          <button v-if="r.verified" class="ui-btn ui-btn-primary" :disabled="Boolean(s.busy) || !myName.trim()" @click="send({ op: 'approve', id: r.id, name: myName })">Approve</button>
          <button class="ui-btn" :disabled="Boolean(s.busy)" @click="send({ op: 'deny', id: r.id })">Deny</button>
        </div>
      </div>

      <div v-if="s.approved.length" class="text-gray-500">Can see your builds:</div>
      <div v-for="a of s.approved" :key="a.account" class="flex items-center gap-x-2 pl-2">
        <span class="truncate">{{ a.name }}</span>
        <button class="ui-btn ui-btn-quiet ml-auto shrink-0" :disabled="Boolean(s.busy)"
          @click="confirmThen(`Take away ${a.name}'s access? Your builds are encrypted again with a new key, which takes a moment.`, { op: 'revoke', account: a.account })">Remove</button>
      </div>

      <div v-if="s.friends.length" class="text-gray-500">You see the builds of:</div>
      <div v-for="f of s.friends" :key="f.account" class="flex items-center gap-x-2 pl-2">
        <span class="truncate">{{ f.name }}</span>
        <button class="ui-btn ui-btn-quiet ml-auto shrink-0" :disabled="Boolean(s.busy)" @click="send({ op: 'leave', account: f.account })">Stop</button>
      </div>

      <details class="text-gray-400">
        <summary class="cursor-pointer">Ask a player for access{{ s.outgoing ? ` (${s.outgoing} waiting)` : '' }}</summary>
        <div class="flex flex-col gap-y-1 pt-1">
          <input v-model="askCode" class="bg-gray-900 rounded px-1 font-mono" spellcheck="false" placeholder="Their share code">
          <input v-model="askName" class="bg-gray-900 rounded px-1" spellcheck="false" placeholder="Name they see you as" maxlength="40">
          <input v-model="askMessage" class="bg-gray-900 rounded px-1" spellcheck="false" placeholder="Message (optional)" maxlength="200">
          <button class="ui-btn ui-btn-primary self-start" :disabled="Boolean(s.busy) || !askCode.trim() || !askName.trim()"
            @click="send({ op: 'request', shareCode: askCode, name: askName, message: askMessage }); askCode = ''; askMessage = ''">Send request</button>
          <div class="text-xs text-gray-500">They see only the name and message you type here, not your Discord name.</div>
        </div>
      </details>

      <details class="text-gray-500 text-xs">
        <summary class="cursor-pointer">Account</summary>
        <div class="flex flex-col gap-y-1 pt-1">
          <div v-if="s.usage">Using {{ mb(s.usage.bytes) }} of {{ mb(s.usage.maxBytes) }} ({{ s.usage.files }} of {{ s.usage.maxFiles }} files).</div>
          <div v-if="s.keyCheck" title="A friend you ask for access sees this on your request and can check it with you">Your key check: <span class="font-mono select-all">{{ s.keyCheck }}</span></div>
          <div v-if="s.account" title="Not your Discord ID: the service only knows this code">Account code: <span class="font-mono select-all">{{ s.account }}</span></div>
          <button class="self-start hover:text-red-300" :disabled="Boolean(s.busy)"
            @click="confirmThen('Delete your private sharing account? Your uploaded builds, requests and approvals are removed from the service. The builds on this PC stay.', { op: 'deleteAccount' })">
            Delete my sharing account</button>
        </div>
      </details>
    </template>
  </div>
</template>

<script setup lang="ts">
import { makeWelcomePack } from '../settings/tools'
import { AppConfig, type Config } from '@/web/Config'
import { onUnmounted, ref, shallowRef } from 'vue'
import type { IpcEventPayload, PrivateSharingState } from '@ipc/types'
import { Host } from '@/web/background/IPC'

const s = shallowRef<PrivateSharingState>({ on: false, incoming: [], approved: [], friends: [], outgoing: 0 })
const code = ref('')
// 22 Dec ideas #30: welcome pack (saved through Settings → Tools' backup save)
const packName = ref('')
const packMsg = ref('')
const packErr = ref(false)
let packReq = 1_000_000
function saveWelcomePack () {
  const id = ++packReq
  const text = makeWelcomePack(AppConfig() as Config, s.value.shareCode, packName.value)
  const l = Host.onEvent('MAIN->CLIENT::tools', (e) => {
    if (e.requestId !== id) return
    l.abort()
    const r = e.backup
    if (r?.ok) { packErr.value = false; packMsg.value = `Saved: ${r.path ?? ''}. Send it to your friend; they restore it in Settings → Your data → Settings backup.` } else if (r?.error) { packErr.value = true; packMsg.value = r.error }
  })
  Host.sendEvent({ name: 'CLIENT->MAIN::tools', payload: { requestId: id, op: 'backup-save', text } })
}
const myName = ref('')
const askCode = ref('')
const askName = ref('')
const askMessage = ref('')

const listener = Host.onEvent('MAIN->CLIENT::pob-private-state', (e) => { s.value = e })
onUnmounted(() => { listener.abort() })

function send (payload: IpcEventPayload<'CLIENT->MAIN::pob-private'>) {
  Host.sendEvent({ name: 'CLIENT->MAIN::pob-private', payload })
}
send({ op: 'state' })

// a question in the panel before something that removes data or access
const ask = shallowRef<{ question: string, payload: IpcEventPayload<'CLIENT->MAIN::pob-private'> } | null>(null)
function confirmThen (question: string, payload: IpcEventPayload<'CLIENT->MAIN::pob-private'>) {
  ask.value = { question, payload }
}

function mb (bytes: number) {
  return `${(bytes / 1_000_000).toFixed(1)} MB`
}
</script>
