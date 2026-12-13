<template>
  <!-- Deathloom fork (backlog #35): PoE2 best support gems. Path of Building tries each
       support gem that fits the picked skill group for one calculation and lists the ones
       that raise its DPS. The build is never changed. -->
  <div class="rounded px-2 py-1.5 mt-2 bg-gray-900">
    <div class="lg-head flex items-baseline gap-x-2"><i class="fas fa-gem text-gray-500" />
      <span>Best support gems</span>
      <select v-if="choices.length > 1" v-model.number="group" class="ml-auto bg-gray-800 text-xs rounded px-1 max-w-[12rem]" :disabled="busy">
        <option v-for="c of choices" :key="c.index" :value="c.index">{{ c.label }}</option>
      </select>
      <button class="ui-btn ui-btn-quiet text-xs" :class="{ 'ml-auto': choices.length <= 1 }" :disabled="busy || !choices.length"
        title="Path of Building tries every support gem that fits this skill (one calculation each, can take a minute)"
        @click="find"><i class="fas fa-sort-amount-down mr-1" :class="{ 'fa-spin': busy }" />{{ busy ? 'Checking…' : (reply ? 'Check again' : 'Find') }}</button>
    </div>
    <div v-if="!choices.length" class="text-xs text-gray-500">The build has no skill group with an active gem.</div>
    <div v-else-if="error" class="text-xs text-gray-400">{{ error }}</div>
    <div v-else-if="!reply && !busy" class="text-xs text-gray-500">
      Find: Path of Building tries each support gem that fits {{ chosen?.label ?? 'the skill' }} and lists the ones that add the most DPS (minion DPS for minion builds).
    </div>
    <template v-if="reply && !error">
      <div v-if="!rows.length" class="text-xs text-gray-500">None of the {{ reply.tried }} supports that fit adds {{ statLabel(reply.stat) }} to {{ reply.skill ?? 'this skill' }}.</div>
      <div v-for="(r, i) of rows" :key="r.name" class="flex items-baseline gap-x-2 py-px text-xs">
        <span class="w-4 text-right shrink-0" :class="i === 0 ? 'text-green-400' : 'text-gray-600'">{{ i + 1 }}</span>
        <span class="truncate min-w-0 text-gray-200">{{ r.name }}</span>
        <span v-if="r.lineage" class="text-yellow-200 shrink-0" title="Lineage support">lineage</span>
        <span v-if="r.usedElsewhere" class="text-gray-500 shrink-0" title="Already in another skill group. A character can use one copy of each support gem.">used elsewhere</span>
        <span v-if="r.costs.length" class="text-red-400 shrink-0 truncate" :title="r.costs.join(', ')">{{ r.costs.join(', ') }}</span>
        <span class="ml-auto shrink-0" :class="r.gainPct == null ? 'text-gray-400' : 'text-green-400'">{{ r.gainPct == null ? 'new' : fmtPct(r.gainPct) }} {{ statLabel(reply.stat) }}</span>
        <button class="ui-btn ui-btn-quiet shrink-0" :title="`Copy '${r.name}': press / in game, then Ctrl+V`" :aria-label="`Copy '${r.name}': press / in game, then Ctrl+V`" @click="copy(r.name, 's' + r.name)">
          <i class="far" :class="copiedKey === 's' + r.name ? 'fa-check' : 'fa-copy'" /></button>
      </div>
      <div class="lg-sub">{{ reply.tried }} supports fit {{ reply.skill ?? 'this skill' }}. Each one was added to the group for one Path of Building calculation, on top of the supports it has. The build is not changed.</div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef, watch } from 'vue'
import type { PobSocketGroup, PobSupportsReply } from '@ipc/types'
import { Host } from '@/web/background/IPC'
import { useCopyFeedback } from './market'
import { fmtPct, statLabel, supportGroups, supportRows } from './best-supports'

const props = defineProps<{ groups: PobSocketGroup[] | null }>()
const { copiedKey, copy } = useCopyFeedback()

const choices = computed(() => supportGroups(props.groups))
const group = ref<number | null>(null)
const chosen = computed(() => choices.value.find(c => c.index === group.value) ?? choices.value[0])
watch(choices, (list) => {
  if (!list.some(c => c.index === group.value)) group.value = list[0]?.index ?? null
}, { immediate: true })

const busy = ref(false)
const error = ref('')
const reply = shallowRef<PobSupportsReply | null>(null)
const rows = computed(() => supportRows(reply.value))

let reqId = ((Date.now() & 0x00ffffff) | 0x3d000000) | 0
const waiting = new Map<number, (e: { ok: boolean, error?: string, result?: PobSupportsReply }) => void>()
const ls = Host.onEvent('MAIN->CLIENT::pob-supports', (e) => {
  const cb = waiting.get(e.requestId)
  if (cb) { waiting.delete(e.requestId); cb(e) }
})
onUnmounted(() => { ls.abort(); waiting.clear() })
const clean = (msg?: string) => (msg ?? 'Unknown error').replace(/^.*ImpactServer\.lua:\d+: /, '')

async function find () {
  if (busy.value || !chosen.value) return
  busy.value = true
  error.value = ''
  reqId = (reqId + 1) | 0
  const requestId = reqId
  try {
    const e = await new Promise<{ ok: boolean, error?: string, result?: PobSupportsReply }>((resolve) => {
      waiting.set(requestId, resolve)
      Host.sendEvent({ name: 'CLIENT->MAIN::pob-supports', payload: { requestId, group: chosen.value!.index } })
    })
    if (!e.ok || !e.result) { error.value = clean(e.error); reply.value = null } else reply.value = e.result
  } finally {
    busy.value = false
  }
}

// another group, build or loadout: old results no longer fit
watch([group, () => props.groups], () => { reply.value = null; error.value = '' })
</script>
