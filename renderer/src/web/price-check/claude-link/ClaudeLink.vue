<template>
  <!-- Deathloom fork (backlog W17): opt-in Copy for Claude (Settings → Price check) -->
  <div class="mt-2 text-sm">
    <button v-if="!open" class="btn" title="Preview a text with this item and its prices, then copy it to paste into Claude" @click="openPreview">
      <i class="fas fa-paste mr-1" />Copy for Claude…
    </button>
    <div v-else class="rounded border border-gray-600 bg-gray-900 p-2">
      <div class="text-gray-400 mb-1">
        This is exactly what gets copied. Orbhoarder sends nothing: it only reaches Claude if you paste it, and then Anthropic keeps it with your chat (and may use it for training if your Claude settings allow).
        It has the item text as the game copied it (including any note on it), prices and the trade search link; no account name, session id, stash or character data.
      </div>
      <label v-if="earlierCount" class="flex items-center gap-1 text-gray-400 mb-1">
        <input v-model="includeRecent" type="checkbox">Add my {{ earlierCount }} earlier check{{ earlierCount === 1 ? '' : 's' }} this session (names and prices only)
      </label>
      <pre class="whitespace-pre-wrap break-words max-h-40 overflow-y-auto bg-gray-800 rounded p-1 text-xs text-gray-300 font-sans">{{ text }}</pre>
      <div class="flex items-center gap-2 mt-1">
        <button class="btn" @click="copy"><i class="fas fa-copy mr-1" />Copy</button>
        <button class="btn" @click="open = false">Close</button>
        <span v-if="copied" class="text-green-400">Copied. Paste it into Claude.</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { Host } from '@/web/background/IPC'
import { claudeText, itemName, pushRecent, type ClaudeCheck, type ClaudeTrade } from './claude-link'
import { recentChecks } from './recent-checks'

const props = defineProps<{
  game: 'poe1' | 'poe2'
  league: string | undefined
  rawText: string
  getLink: () => string | null
  getTrade: () => ClaudeTrade | null
}>()

const open = ref(false)
const copied = ref(false)
const includeRecent = ref(false)
const tick = ref(0)
const recent = recentChecks(props.game)

function snapshot (rawText: string): ClaudeCheck {
  let link: string | null = null
  let trade: ClaudeTrade | null = null
  try { link = props.getLink() } catch {}
  try { trade = props.getTrade() } catch {}
  return { name: itemName(rawText), itemText: rawText, trade, link, at: Date.now() }
}
// trade results seen per item text, so an item left behind keeps its own prices
// (by the time the item changes, the trade list may already show the next one)
const seen = new Map<string, ClaudeTrade>()
function safeTrade (): ClaudeTrade | null { try { return props.getTrade() } catch { return null } }
// the item being left goes into this session's earlier checks, with its prices
function remember (rawText: string) {
  if (!rawText || rawText === 'VIRTUAL_ITEM') return
  recent.value = pushRecent(recent.value, { name: itemName(rawText), itemText: rawText, trade: seen.get(rawText) ?? null, link: null, at: Date.now() })
  seen.clear()
}
// what the trade list showed when the item changed: still the old item's, not this one's
let stale = ''
watch(() => props.rawText, (_, prev) => {
  remember(prev)
  stale = JSON.stringify(safeTrade())
  open.value = false
  copied.value = false
})
watch(safeTrade, (t) => {
  if (t && JSON.stringify(t) !== stale) seen.set(props.rawText, t)
}, { deep: true, immediate: true })
onBeforeUnmount(() => { remember(props.rawText) })

// tick: read the trade list again when the preview opens or Copy is pressed
const current = computed(() => ({ ...snapshot(props.rawText), at: tick.value }))
const earlierCount = computed(() => recent.value.filter(c => c.itemText !== props.rawText).length)
const text = computed(() => claudeText({ game: props.game, league: props.league, current: current.value, recent: recent.value, includeRecent: includeRecent.value }))

function openPreview () {
  tick.value++
  copied.value = false
  open.value = true
}
function copy () {
  tick.value++
  Host.sendEvent({ name: 'CLIENT->MAIN::write-clipboard', payload: { text: text.value } })
  copied.value = true
}
</script>
