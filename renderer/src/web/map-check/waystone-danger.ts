// Deathloom fork (map worth-running score): danger of a PoE2 waystone for the active
// build, shared by the waystone warnings box and the worth-running score.
import { computed } from 'vue'
import { notesState, loadNotes } from '@/web/pob/build-notes'
import { badMods } from '@/web/pob/map-mods'
import { waystoneWarnings } from './poe2-waystone-rules'
import type { MapDanger } from './map-value'

export function useWaystoneDanger (rawText: () => string) {
  loadNotes()
  const lines = computed(() => rawText().split(/\r?\n/).map(l => l.replace(/ \((implicit|enchant|rune|desecrated|fractured)\)$/, '').trim()).filter(Boolean))
  const avoidList = computed(() => notesState.value?.data.mapMods ?? [])
  const avoid = computed(() => badMods(lines.value, avoidList.value))
  const risky = computed(() => {
    const named = new Set(avoid.value.map(w => w.mod))
    return waystoneWarnings(lines.value, notesState.value?.profile).filter(w => !named.has(w.mod))
  })
  const danger = computed<MapDanger>(() => ({
    checked: avoidList.value.length > 0 || notesState.value?.profile?.stats.Life != null,
    cantRun: avoid.value.map(w => w.mod),
    risky: risky.value
  }))
  return { lines, avoid, risky, danger }
}
