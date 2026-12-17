<template>
  <!-- Deathloom fork (UI review 13 Dec 2026): the one sub-tab bar look. Used by every
       window tab (SubTabView) and by the Profit and Market panels, so all sub-tabs look
       and behave the same. A bar with a single button is left out (nothing to pick). -->
  <div v-if="tabs.length > 1 || !hideSingle" class="flex flex-wrap items-center gap-1" role="tablist">
    <button v-for="t of tabs" :key="t.id" class="ui-tab py-0.5" :class="{ 'ui-tab-on': active === t.id }"
      role="tab" :aria-selected="active === t.id"
      :title="tipFor(t)" :data-tour="view ? `${view}-${t.id}` : undefined" @click="emit('pick', t.id)">
      <i v-if="t.icon" class="fas mr-1" :class="t.icon" />{{ t.label }}<GameTag v-if="tagFor(t)" :game="tagFor(t)!" class="ml-1" /><span v-if="newOf(t)" class="inline-block w-1.5 h-1.5 ml-1 rounded-full bg-blue-400 align-top" aria-label="new in this update" /></button>
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import { AppConfig } from '@/web/Config'
import { Host } from '@/web/background/IPC'
import { useNewFeatures } from './new-features-store'
import GameTag from '../ui/GameTag.vue'
import { titleFor, type SubTabDef } from './tabs'

const props = withDefaults(defineProps<{
  // the sub-tabs shown for this game (shownSubTabs)
  tabs: readonly SubTabDef[]
  active: string
  // window tab key: the buttons get data-tour="<view>-<id>" (tour, first-time hints)
  view?: string
  hideSingle?: boolean
}>(), { view: undefined, hideSingle: true })
const emit = defineEmits<{ pick: [id: string] }>()

const game = computed(() => AppConfig().game === 'poe2' ? 'poe2' : 'poe1')
// PoE1-only sub-tabs say so (they hide in PoE2); a sub-tab with its own PoE2 version says PoE2 there
function tagFor (t: SubTabDef): 'poe1' | 'poe2' | null {
  if (t.poe1Only) return 'poe1'
  if (t.ownPoe2 && game.value === 'poe2') return 'poe2'
  return null
}
function tipFor (t: SubTabDef): string {
  const tip = titleFor(t, game.value)
  const base = tip ? `${t.label}: ${tip}` : t.label
  const n = newOf(t)
  return n ? `${base}\nNew in this update: ${n.what}` : base
}
// idea 26: a dot on sub-tabs that gained something in this update; opening one clears it
const nf = useNewFeatures(() => Host.version.value)
function newOf (t: SubTabDef) { return props.view ? nf.newFor(props.view, t.id) : undefined }
watch(() => [props.view, props.active] as const, ([v, a]) => { if (v && a) nf.markSeen(v, a) }, { immediate: true })
</script>
