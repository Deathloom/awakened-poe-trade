<template>
  <!-- Deathloom fork (PoE2 wave 5): waystone mods your PoE2 build can't run (Build → Gear,
       gems and tree → Notes list) or that look dangerous for it (PoB-PoE2's saved stats; a guess) -->
  <div v-if="avoid.length || risky.length" class="rounded bg-red-900 text-red-100 px-2 py-1 text-sm">
    <template v-if="avoid.length">
      <div><i class="fas fa-skull-crossbones mr-1" />{{ buildName }} can't run:</div>
      <div v-for="w of avoid" :key="'a' + w.mod">· {{ w.mod }}</div>
    </template>
    <template v-if="risky.length">
      <div :class="{ 'mt-1': avoid.length }"><i class="fas fa-hammer mr-1" />Dangerous for {{ buildName }} (a guess from its Path of Building stats):</div>
      <div v-for="w of risky" :key="'r' + w.mod">· {{ w.mod }} <span class="text-red-300">({{ w.reason }})</span></div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import { notesState, buildLabel } from '@/web/pob/build-notes'
import { useWaystoneDanger } from '@/web/map-check/waystone-danger'
import { callout } from '@/web/callouts/callouts-store'
import { mapCallout } from '@/web/callouts/callouts'
import { logNotice } from '@/web/notice-log/notice-log'

const props = defineProps<{ rawText: string }>()
const { lines, avoid, risky } = useWaystoneDanger(() => props.rawText)
const buildName = computed(() => notesState.value ? buildLabel(notesState.value.build) : 'Your build')
// spoken callout like PoE1's map check (Settings → Spoken callouts)
watch(() => [props.rawText, avoid.value.length, risky.value.length], () => {
  callout('map', mapCallout(avoid.value.length + risky.value.length, 'waystone'))
  // Deathloom fork (N18): Recent alerts
  const bad = avoid.value.length + risky.value.length
  if (bad > 0) logNotice('map', `${lines.value.find(l => /Waystone/.test(l)) ?? 'Waystone'}: ${mapCallout(bad, 'waystone')}`)
}, { immediate: true })
</script>
