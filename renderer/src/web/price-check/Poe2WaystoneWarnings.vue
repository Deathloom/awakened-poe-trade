<template>
  <!-- Deathloom fork (PoE2 wave 5): waystone mods your PoE2 build can't run (Build → Notes
       list) or that look dangerous for it (PoB-PoE2's saved stats; a guess) -->
  <div v-if="avoid.length || risky.length" class="rounded bg-red-900 text-red-100 px-2 py-1 text-sm">
    <template v-if="avoid.length">
      <div><i class="fas fa-skull-crossbones mr-1" />{{ buildName }} can't run:</div>
      <div v-for="w of avoid" :key="'a' + w.mod">· {{ w.mod }}</div>
    </template>
    <template v-if="risky.length">
      <div :class="{ 'mt-1': avoid.length }"><i class="fas fa-hammer mr-1" />Dangerous for {{ buildName }} (guess from its PoB stats):</div>
      <div v-for="w of risky" :key="'r' + w.mod">· {{ w.mod }} <span class="text-red-300">({{ w.reason }})</span></div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import { notesState, loadNotes, buildLabel } from '@/web/pob/build-notes'
import { badMods } from '@/web/pob/map-mods'
import { waystoneWarnings } from '@/web/map-check/poe2-waystone-rules'
import { callout } from '@/web/callouts/callouts-store'
import { mapCallout } from '@/web/callouts/callouts'
import { logNotice } from '@/web/notice-log/notice-log'

const props = defineProps<{ rawText: string }>()
loadNotes()
const buildName = computed(() => notesState.value ? buildLabel(notesState.value.build) : 'Your build')
const lines = computed(() => props.rawText.split(/\r?\n/).map(l => l.replace(/ \((implicit|enchant|rune|desecrated|fractured)\)$/, '').trim()).filter(Boolean))
const avoid = computed(() => badMods(lines.value, notesState.value?.data.mapMods ?? []))
const risky = computed(() => {
  const named = new Set(avoid.value.map(w => w.mod))
  return waystoneWarnings(lines.value, notesState.value?.profile).filter(w => !named.has(w.mod))
})
// spoken callout like PoE1's map check (Settings → Spoken callouts)
watch(() => [props.rawText, avoid.value.length, risky.value.length], () => {
  callout('map', mapCallout(avoid.value.length + risky.value.length))
  // Deathloom fork (N18): Recent alerts
  const bad = avoid.value.length + risky.value.length
  if (bad > 0) logNotice('map', `${lines.value.find(l => /Waystone/.test(l)) ?? 'Waystone'}: ${mapCallout(bad)}`)
}, { immediate: true })
</script>
