<template>
  <!-- Deathloom fork (backlog #37): league start in three steps. The build you pick
       becomes the active build; the campaign guide, gem swaps, next passives and
       Shopping → From build all follow the active build. -->
  <div class="rounded bg-gray-900 p-2 space-y-2">
    <div class="text-gray-100 font-semibold"><i class="fas fa-flag-checkered mr-1 text-gray-500" />League start</div>
    <div class="text-gray-400 text-xs">
      1. Pick your starter (import one below or Pull a friend's first). 2. Make it your active build.
      3. Follow the campaign guide and buy its uniques when you can.
    </div>
    <div v-if="error" class="text-red-400 text-xs">{{ error }}</div>
    <div v-else-if="!choices.length && !busy" class="text-gray-500 text-xs">
      {{ viewingFriend ? "You're looking at a friend's builds: switch Player back to yourself in the Build panel." : 'No builds yet: import one below, or Pull one from Friends → Build sharing.' }}
    </div>
    <div v-else class="flex flex-wrap items-center gap-2">
      <select v-model="pick" class="rounded bg-gray-800 px-1 max-w-[22rem]" :disabled="busy">
        <option v-for="c of choices" :key="c.path" :value="c.path">{{ c.label }}</option>
      </select>
      <button class="ui-btn" :disabled="busy || !pick || pick === active" @click="useIt">
        <i class="fas fa-check mr-1" />{{ pick && pick === active ? 'Active build' : 'Make it my active build' }}</button>
      <i v-if="busy" class="fas fa-spinner fa-spin text-gray-500" />
    </div>
    <div v-if="activeLine" class="text-xs text-green-400">Active: {{ activeLine }}</div>
    <div class="flex flex-wrap gap-1">
      <!-- UI review 13 Dec 2026: 'view/sub' routes ('shop' alone opened nothing) -->
      <button class="ui-btn ui-btn-quiet" title="Levelling → Levelling guide: zone by zone (PoE1 also shows the build's gem swaps and next passives)" @click="openView('levelling/guide')">
        <i class="fas fa-route mr-1" />Levelling guide</button>
      <button class="ui-btn ui-btn-quiet" title="Market → Shopping: press From build to add the build's uniques at today's prices" @click="openView('market/shop')">
        <i class="fas fa-shopping-cart mr-1" />Shopping (From build)</button>
      <button class="ui-btn ui-btn-quiet" title="Build → Gear, gems and tree of the active build" @click="openView('build/build')">
        <i class="fas fa-hammer mr-1" />Gear, gems and tree</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import type { PobBuildInfo, PobBuildList } from '@ipc/types'
import { Host } from '@/web/background/IPC'
import { starterChoices, starterLine } from './starter-picker'

const list = ref<PobBuildList | null>(null)
const build = ref<PobBuildInfo | null>(null)
const busy = ref(false)
const error = ref<string | null>(null)
const pick = ref('')
// own range, so replies to the Build panel's requests (same event) aren't taken for ours
let lastRequestId = 1_000_000 + Math.floor(Math.random() * 1_000_000)

const choices = computed(() => starterChoices(list.value))
const active = computed(() => list.value?.active ?? null)
const activeLine = computed(() => active.value ? starterLine(build.value) : '')
const viewingFriend = computed(() => {
  const l = list.value
  return l?.own != null && l.player != null && l.own !== '' && l.player.toLowerCase() !== l.own.toLowerCase()
})

const listener = Host.onEvent('MAIN->CLIENT::pob-builds', (e) => {
  if (e.requestId !== lastRequestId) return
  busy.value = false
  if (!e.ok) {
    error.value = (e.error ?? 'Unknown error').replace(/^.*ImpactServer\.lua:\d+: /, '')
    return
  }
  error.value = null
  list.value = e.list ?? null
  build.value = e.build ?? null
  if (!pick.value || !choices.value.some(c => c.path === pick.value)) {
    pick.value = list.value?.active ?? choices.value[0]?.path ?? ''
  }
})
onUnmounted(() => { listener.abort() })

function request (setActive?: string) {
  busy.value = true
  lastRequestId += 1
  Host.sendEvent({ name: 'CLIENT->MAIN::pob-builds', payload: { requestId: lastRequestId, ...(setActive ? { setActive } : {}) } })
}
request()

function useIt () {
  if (pick.value) request(pick.value)
}
function openView (view: string) {
  Host.sendEvent({ name: 'CLIENT->MAIN::user-action', payload: { action: 'open-window-view', view } })
}
</script>
