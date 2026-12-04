<template>
  <!-- Deathloom fork (NeverSink tiers): how NeverSink's loot filter tiers this item
       (worth picking up?), also when poe.ninja has no price. MIT, (c) NeverSink. -->
  <div v-if="hint" class="mx-4 mt-2 px-2 py-1 rounded bg-gray-900 flex items-baseline gap-2"
    :class="hint.worth === 'yes' ? 'text-green-400' : hint.worth === 'maybe' ? 'text-yellow-300' : 'text-gray-400'"
    :title="hover">
    <i class="fas fa-filter shrink-0" />
    <span class="grow truncate">{{ hint.text }}</span>
    <span class="shrink-0 text-xs text-gray-500">NeverSink</span>
  </div>
</template>

<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { DateTime } from 'luxon'
import { lookupNs, type NsGame } from '@ipc/neversink-tiers'
import { loadNsTiers, nsItem, type NsLoaded, type NsSource } from './neversink-tier'

const props = defineProps<{ game: NsGame, item: NsSource }>()

const data = shallowRef<NsLoaded | null>(null)
watch(() => props.game, (game) => {
  data.value = null
  loadNsTiers(game, (t) => {
    // main's copy wins over the bundled one
    if (props.game === game && (!data.value || data.value.bundled)) data.value = t
  })
}, { immediate: true })

const hint = computed(() => lookupNs(data.value?.table ?? null, nsItem(props.item)))
const hover = computed(() => {
  const d = data.value
  if (!d || !hint.value) return ''
  const when = d.bundled
    ? 'the copy that came with Orbhoarder (today\'s could not be downloaded yet)'
    : `checked ${d.checkedAt ? DateTime.fromMillis(d.checkedAt).toRelative() : 'today'}`
  return `NeverSink's ${props.game === 'poe2' ? 'PoE2 ' : ''}loot filter puts this in its "${hint.value.tier}" tier.\n` +
    `Filter version ${d.table.version || '?'}, ${when}; updated from NeverSink's GitHub once a day.\n` +
    'A guide for picking up, not a price: rolls, links and corruptions can change the value.\n\n' +
    'Tiers by NeverSink (NeverSink\'s Indepth Loot Filter, MIT licence, © NeverSink). All credits: Settings → Credits and licences.'
})
</script>
