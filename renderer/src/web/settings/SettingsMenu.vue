<template>
  <!-- Deathloom fork (app review wave R3): settings pages in five groups, with a
       search over every page's text (Orbhoarder window and overlay Settings) -->
  <div class="flex flex-col gap-0.5 min-h-0 overflow-y-auto pr-0" style="width: 11rem;">
    <div class="relative mr-2 mb-1">
      <i class="fas fa-search absolute left-1.5 top-1.5 text-xs text-gray-600" />
      <input v-model="query" type="search" spellcheck="false" placeholder="Search settings"
        class="w-full bg-gray-800 rounded pl-6 pr-1 py-0.5 text-sm text-gray-200 placeholder:text-gray-600"
        @keydown.enter="pickFirst" @keydown.esc="query = ''">
    </div>
    <template v-for="g of shown" :key="g.title">
      <div class="px-2 pt-2 pb-0.5 text-[0.65rem] uppercase tracking-wide text-gray-600">{{ g.title }}</div>
      <button v-for="p of g.pages" :key="p.id" class="text-left px-2 py-1.5 leading-none rounded-l"
        :class="selected === p.component ? 'bg-gray-800 text-gray-100 settings-menu-on' : 'text-gray-500 hover:text-gray-100'"
        @click="emit('select', p.component)">
        {{ name(p) }}
        <div v-if="p.snippet" class="mt-0.5 text-[0.65rem] leading-tight text-gray-500 line-clamp-2">{{ p.snippet }}</div>
      </button>
    </template>
    <div v-if="query.trim() && !shown.length" class="px-2 py-1 text-xs text-gray-500">{{ loading ? 'Searching…' : 'Nothing found. Try another word.' }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch, type Component } from 'vue'
import { useI18n } from 'vue-i18n'
import { SETTINGS_GROUPS, loadSearchTexts, pageMatches, type SettingsPage } from './settings-groups'

// only: show just these pages (overlay Settings opened for one widget)
const props = defineProps<{ selected: Component | null, only?: Component[] }>()
const emit = defineEmits<{ (e: 'select', c: Component): void }>()
const { t } = useI18n()

const query = ref('')
const texts = shallowRef<Map<string, string> | null>(null)
const loading = ref(false)
watch(query, (q) => {
  if (!q.trim() || texts.value || loading.value) return
  loading.value = true
  loadSearchTexts(k => t(k)).then(m => { texts.value = m }).finally(() => { loading.value = false })
})

function name (p: SettingsPage) {
  return t((p.component as { name?: string }).name ?? p.id)
}

const shown = computed(() => {
  const q = query.value.trim()
  const out: Array<{ title: string, pages: Array<SettingsPage & { snippet: string }> }> = []
  for (const g of SETTINGS_GROUPS) {
    const pages: Array<SettingsPage & { snippet: string }> = []
    for (const p of g.pages) {
      if (props.only && !props.only.includes(p.component)) continue
      const snippet = q ? pageMatches(q, name(p), p.keywords, texts.value?.get(p.id) ?? '') : ''
      if (snippet != null) pages.push({ ...p, snippet })
    }
    if (pages.length) out.push({ title: g.title, pages })
  }
  return out
})

function pickFirst () {
  const p = shown.value[0]?.pages[0]
  if (p) emit('select', p.component)
}
</script>

<style>
.settings-menu-on { box-shadow: inset 2px 0 0 rgb(var(--accent, 59 130 246)); }
</style>
