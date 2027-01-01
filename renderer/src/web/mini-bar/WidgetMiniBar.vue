<template>
  <!-- Deathloom fork (1 Jan 2027, 3 Dec #15): the mini bar, one line over the game. Read only
       and click-through; Shift+Space to move or hide it. Off unless turned on (Settings → Panels). -->
  <Widget :config="config" move-handles="corners" readonly :removable="false" :inline-edit="false" card>
    <div class="widget-default-style px-2 py-0.5 text-xs leading-snug whitespace-nowrap flex items-center gap-x-2" role="status">
      <span v-if="ratio" class="text-yellow-300">{{ ratio }}</span>
      <span v-if="league" class="text-gray-300">{{ league }}</span>
      <span v-if="last" class="text-gray-400" :title="`${last.name}: ${last.text}`">
        <i class="fas fa-search-dollar mr-1 text-gray-500" />{{ clip(last.name, 28) }}: <span class="text-gray-200">{{ clip(last.text, 40) }}</span>
        <span class="text-gray-600"> {{ ago(last.at, now) }}</span>
      </span>
      <span v-if="!ratio && !league && !last" class="text-gray-500">Waiting for poe.ninja prices…</span>
    </div>
  </Widget>
</template>

<script lang="ts">
import { MINI_BAR_SPEC } from '../overlay/widget-specs'
import type { Widget as WidgetT, Anchor } from '../overlay/widgets'

export default {
  widget: MINI_BAR_SPEC
}
</script>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { AppConfig } from '@/web/Config'
import { usePoeninja } from '@/web/background/Prices'
import { useLeagues } from '@/web/background/Leagues'
import { gameKey } from '../game-storage'
import { LAST_CHECKED_KEY, loadMemos, ago } from '../price-check/trade/last-checked'
import { coreUnitFor } from '../market-history/core-unit'
import { useNow } from '../ui/use-now'
import Widget from '../overlay/Widget.vue'
import { miniBarOn, lastCheck, ratioText, clip, MINI_BAR_ON_KEY } from './mini-bar'

const props = defineProps<{ config: WidgetT & { anchor: Anchor } }>()
const now = useNow(60_000)

const { xchgRate } = usePoeninja()
const leagues = useLeagues()
const ratio = computed(() => ratioText(xchgRate.value, coreUnitFor(AppConfig().game).short))
const league = computed(() => leagues.selectedId.value ?? '')
const memos = ref(loadMemos())
const last = computed(() => lastCheck(memos.value))

// shown while switched on; Hide (Shift+Space) hides it until Orbhoarder starts again
let applied: 'show' | 'hide' = 'hide'
let hiddenByPlayer = false
function apply () {
  const want = miniBarOn() && !hiddenByPlayer ? 'show' : 'hide'
  applied = want
  props.config.wmWants = want
}
apply()
watch([() => props.config, () => props.config.wmWants], ([config, wants], [oldConfig]) => {
  if (config !== oldConfig) {
    if (config.wmWants !== applied) config.wmWants = applied
    return
  }
  if (wants === 'hide' && applied === 'show') { applied = 'hide'; hiddenByPlayer = true }
})
watch(() => AppConfig().game, () => { memos.value = loadMemos() })
function onStorage (e: StorageEvent) {
  if (e.key === MINI_BAR_ON_KEY) {
    hiddenByPlayer = false
    apply()
  } else if (e.key === gameKey(LAST_CHECKED_KEY)) memos.value = loadMemos()
}
// the price check writes the memo in this same window: read it again now and then
const timer = setInterval(() => { if (applied === 'show') memos.value = loadMemos() }, 15_000)
window.addEventListener('storage', onStorage)
onUnmounted(() => { clearInterval(timer); window.removeEventListener('storage', onStorage) })
</script>
