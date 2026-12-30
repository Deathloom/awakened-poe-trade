<template>
  <!-- Deathloom fork (17 Dec 2026): what the item is worth, in one plain line -->
  <!-- 100 ideas #14: gold when it's worth at least your Valuable items line (Settings → Alerts and sounds) -->
  <div class="mb-2 mx-2 px-2 py-1 rounded flex items-center gap-2" :class="valuable ? 'bg-yellow-900/50 ring-1 ring-yellow-500' : 'bg-gray-900'" :title="headline ? headline.detail : ''">
    <template v-if="headline">
      <img v-if="icon" :src="icon" alt="" class="w-6 h-6 -my-1 shrink-0">
      <div class="min-w-0">
        <div class="text-base leading-tight" :class="valuable ? 'text-yellow-200' : 'text-gray-100'">{{ headline.text }}<i v-if="valuable" class="fas fa-star ml-1.5 text-yellow-400 text-sm" :title="`Worth at least your ${line} divine line`" /></div>
        <div class="text-xs text-gray-500 leading-tight">{{ headline.detail }}</div>
      </div>
    </template>
    <div v-else class="text-gray-500">{{ waiting ? 'Working out the price…' : (emptyText ?? 'No sellers to price it from yet.') }}</div>
    <!-- 22 Dec ideas #3: what this line said the last time you checked the same item -->
    <div v-if="before" class="ml-auto text-xs text-gray-500 text-right leading-tight shrink-0" title="What this price line said the last time you checked this same item (kept on this PC)">
      <div>Last time ({{ before.when }})</div>
      <div class="text-gray-400">{{ before.text }}</div>
    </div>
  </div>
  <!-- 100 ideas C10: when poe.ninja and the listings disagree by half or more -->
  <div v-if="opinion" class="-mt-1 mb-2 mx-2 px-2 text-xs text-yellow-500" title="Compared with poe.ninja's price for this item">
    <i class="fas fa-balance-scale mr-1" />{{ opinion }}</div>
  <!-- 22 Dec ideas #2: three prices to list your own item at, each copies its ~price note -->
  <div v-if="ladder && ladder.length" class="-mt-1 mb-2 mx-2 px-2 flex flex-wrap items-center gap-1 text-xs">
    <span class="text-gray-500">Selling one? List at</span>
    <button v-for="st of ladder" :key="st.label" class="px-1.5 rounded border border-gray-700 bg-gray-900 hover:border-gray-500 text-gray-300"
      :title="`${st.label}: ${st.hint}. Click to copy “${st.note}” for the item's note.`" @click="copyNote(st.note)">
      {{ st.label }} <span class="text-gray-100">{{ st.text }}</span></button>
    <span v-if="copied" class="text-green-400" role="status">Copied {{ copied }}</span>
  </div>
  <!-- 30 Dec 2026, idea A4: Share to #drops (Settings → Milestones and Discord, off by default) -->
  <div v-if="canShare" class="-mt-1 mb-2 mx-2 px-2 flex items-center gap-2 text-xs">
    <button class="px-1.5 rounded border border-gray-700 bg-gray-900 hover:border-gray-500 text-gray-300" :disabled="shareState === 'busy' || shareState === 'done'"
      :title="shareState === 'done' ? 'Already shared' : `Posts “${shareName}” and its value band in the Orbhoarder Discord's #drops, within the hour. Nothing else about you is sent.`"
      @click="share"><i class="fab fa-discord mr-1" />{{ shareState === 'done' ? 'Shared to #drops' : 'Share to #drops' }}</button>
    <span v-if="shareError" class="text-red-400" role="status">{{ shareError }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { milestoneStore, shareDrop } from '@/web/milestones/milestone-state'
import { canShareDrop } from '@/web/milestones/milestones'
import { currencyIcon } from '@/web/ui/icons'
import { secondOpinion, type Headline, type LadderStep } from './price-headline'
import { Host } from '@/web/background/IPC'
import { loadMemos, earlier, saveMemo, ago, shouldRemember } from './last-checked'
import { calloutSettings, callout } from '@/web/callouts/callouts-store'
import { isValuable } from '@/web/callouts/callouts'

const props = defineProps<{
  headline: Headline | null
  game: 1 | 2
  waiting?: boolean
  emptyText?: string
  // 22 Dec ideas #3: which item this is (itemMemoKey); none = nothing remembered
  memoKey?: string | null
  // 22 Dec ideas #2: sell prices (listings only, not bulk)
  ladder?: LadderStep[]
  // idea A4: the item's name for Share to #drops (uniques, currency and the like)
  shareName?: string
  // 100 ideas C10: poe.ninja's price in divine, for a second opinion (listings only)
  ninjaDivs?: number
}>()

const shareState = ref<'' | 'busy' | 'done'>('')
const shareError = ref('')
const canShare = computed(() => canShareDrop(milestoneStore.value.settings, props.shareName, props.headline?.divs) && !props.waiting)
watch(() => props.memoKey, () => { shareState.value = ''; shareError.value = '' })
async function share () {
  if (!props.shareName || props.headline?.divs == null) return
  shareState.value = 'busy'
  const r = await shareDrop(props.shareName, props.headline.divs)
  shareState.value = r.ok ? 'done' : ''
  shareError.value = r.ok ? '' : `Not shared: ${r.reason ?? 'unknown'}`
}

const opinion = computed(() => props.waiting ? null : secondOpinion(props.headline?.divs, props.ninjaDivs))
const copied = ref('')
let copiedTimer: ReturnType<typeof setTimeout> | null = null
function copyNote (note: string) {
  Host.sendEvent({ name: 'CLIENT->MAIN::write-clipboard', payload: { text: note } })
  copied.value = note
  if (copiedTimer) clearTimeout(copiedTimer)
  copiedTimer = setTimeout(() => { copied.value = '' }, 1500)
}

// The earlier check is read once per item, before this check's line is saved over it.
const before = ref<{ text: string, when: string } | null>(null)
let saved = ''
watch(() => props.memoKey, (key) => {
  saved = ''
  const now = Date.now()
  const m = key ? earlier(loadMemos(), key, now) : null
  before.value = m ? { text: m.text, when: ago(m.at, now) } : null
}, { immediate: true })
watch(() => [props.memoKey, props.headline?.text, props.waiting] as const, ([key, text, waiting]) => {
  if (!shouldRemember(key, text, waiting, saved)) return
  saved = key!
  saveMemo(key!, text!)
}, { immediate: true })

// 100 ideas #13, #14: the Valuable items line; the sound or callout plays once per item
const line = computed(() => calloutSettings.value.valuableDiv)
const valuable = computed(() => isValuable(props.headline?.divs, line.value))
let announced = ''
watch(() => [props.memoKey, valuable.value] as const, ([key, v]) => {
  if (!v || !props.headline) return
  const id = key ?? props.headline.text
  if (announced === id) return
  announced = id
  callout('valuable', `Valuable: ${props.headline.text}`)
}, { immediate: true })

const icon = computed(() => {
  const c = props.headline?.currency
  return c === 'chaos' || c === 'exalted' || c === 'divine' ? currencyIcon(c, props.game) : null
})
</script>
