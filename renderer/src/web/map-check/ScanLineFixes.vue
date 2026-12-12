<template>
  <!-- Deathloom fork (scan fixes, 4 Dec 2026): pick the right mod for a line the scan
       misread, in one click; remembered on this PC so the same misread is fixed next time. -->
  <div v-if="index && (shown.length || fixCount)" class="bg-gray-900 px-4 py-1 text-sm border-t border-gray-700">
    <div class="flex items-center gap-2 text-gray-400">
      <span v-if="toCheck.length"><i class="fas fa-wrench mr-1" />{{ toCheck.length }} line{{ toCheck.length === 1 ? '' : 's' }} may be misread: pick the right mod to fix {{ toCheck.length === 1 ? 'it' : 'them' }}.</span>
      <span v-else>Lines look right.</span>
      <button class="ml-auto text-xs underline" @click="showAll = !showAll">{{ showAll ? 'Only unsure lines' : 'Fix another line' }}</button>
      <button v-if="fixCount" class="text-xs underline" :title="`${fixCount} fix${fixCount === 1 ? '' : 'es'} remembered for this game`" @click="emit('clear')">Forget fixes ({{ fixCount }})</button>
    </div>
    <div v-for="l of shown" :key="l.read" class="py-1">
      <div class="flex items-start gap-2">
        <div class="flex-1 min-w-0">
          <div class="text-gray-500 truncate" :title="l.read">Read: {{ l.read }}</div>
          <div v-if="l.text" :class="l.fixed ? 'text-green-400' : 'text-gray-300'">{{ l.fixed ? 'Fixed:' : 'Matched:' }} {{ l.text }}</div>
          <div v-else class="text-orange-400">Not recognized</div>
        </div>
        <button v-if="l.fixed" class="btn text-xs" @click="emit('undo', l.read)">Undo</button>
        <button v-else class="btn text-xs" @click="toggle(l.read)">{{ open === l.read ? 'Close' : 'Fix' }}</button>
      </div>
      <div v-if="open === l.read" class="flex flex-col gap-1 mt-1 pl-2 border-l border-gray-600">
        <button v-for="s of suggestions" :key="s.template" class="text-left hover:bg-gray-700 rounded px-1" style="color: #8888ff;" @click="pick(l.read, s.template)">{{ s.text }}</button>
        <div v-if="!suggestions.length" class="text-gray-500">No close mods: search below.</div>
        <input v-model="query" class="px-1 bg-gray-700 rounded text-gray-200" placeholder="Search mods, e.g. reflect elemental" @keydown.stop>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { needsCheck, suggestMods, searchMods, type ModIndex, type ScannedLine } from './map-scan'

const props = defineProps<{
  lines: ScannedLine[]
  index: ModIndex | null
  fixCount: number
}>()
const emit = defineEmits<{
  (e: 'pick', read: string, template: string): void
  (e: 'undo', read: string): void
  (e: 'clear'): void
}>()

const showAll = shallowRef(false)
const open = shallowRef<string | null>(null)
const query = shallowRef('')

const toCheck = computed(() => props.lines.filter(needsCheck))
const shown = computed(() => showAll.value
  ? props.lines.filter(l => !l.continues)
  : props.lines.filter(l => needsCheck(l) || l.fixed))

watch(() => props.lines, () => { open.value = null })

function toggle (read: string) {
  open.value = open.value === read ? null : read
  query.value = ''
}

const suggestions = computed(() => {
  if (!open.value || !props.index) return []
  return query.value.trim()
    ? searchMods(query.value, props.index, open.value)
    : suggestMods(open.value, props.index)
})

function pick (read: string, template: string) {
  open.value = null
  emit('pick', read, template)
}
</script>
