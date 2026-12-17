<template>
  <!-- Deathloom fork (app review wave R3): settings pages in named groups, with a
       search over every page's text (Orbhoarder window and overlay Settings).
       UI review 13 Dec 2026: a page for one game has that game's tag and is hidden
       while the other game is played; a search that finds one says so. -->
  <div class="flex flex-col gap-0.5 min-h-0 overflow-y-auto pr-0" style="width: 11rem;">
    <div class="relative mr-2 mb-1">
      <i class="fas fa-search absolute left-1.5 top-1.5 text-xs text-gray-600" />
      <input v-model="query" type="search" spellcheck="false" placeholder="Search settings" aria-label="Search settings"
        class="w-full bg-gray-800 rounded pl-6 pr-1 py-0.5 text-sm text-gray-200 placeholder:text-gray-600"
        @keydown.enter="pickFirst" @keydown.esc="query = ''">
    </div>
    <!-- idea 31: only the pages where you changed something -->
    <label class="mx-2 mb-1 flex items-center gap-1.5 text-xs text-gray-400 cursor-pointer select-none">
      <input v-model="changedOnly" type="checkbox">Changed from default
    </label>
    <template v-for="g of shown" :key="g.title">
      <div class="px-2 pt-2 pb-0.5 text-[0.65rem] uppercase tracking-wide text-gray-600">{{ g.title }}</div>
      <button v-for="p of g.pages" :key="p.id" class="text-left px-2 py-1.5 leading-none rounded-l"
        :class="selected === p.component ? 'bg-gray-800 text-gray-100 settings-menu-on' : 'text-gray-500 hover:text-gray-100'"
        @click="emit('select', p.component)">
        <span class="inline-flex items-center gap-1">{{ p.label }}<GameTag v-if="p.game" :game="p.game" /></span>
        <div v-if="p.snippet" class="mt-0.5 text-[0.65rem] leading-tight text-gray-500 line-clamp-2">{{ p.snippet }}</div>
      </button>
    </template>
    <div v-if="changedOnly && changes && !changes.size" class="px-2 py-1 text-xs text-gray-500">Nothing is changed from the defaults.</div>
    <div v-else-if="changedOnly && unplaced.length" class="px-2 py-1 text-xs text-gray-500">Also changed, not on one page: {{ unplaced.join(', ') }}.</div>
    <div v-if="query.trim() && !shown.length" class="px-2 py-1 text-xs text-gray-500">{{ loading ? 'Searching…' : 'Nothing found. Try another word.' }}</div>
    <div v-if="otherGame.length" class="px-2 py-1 text-xs text-gray-500">
      Also found, for {{ otherGameName }} only: {{ otherGame.join(', ') }}. Switch game in General to see it.
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch, type Component } from 'vue'
import { useI18n } from 'vue-i18n'
import GameTag from '@/web/ui/GameTag.vue'
import { AppConfig, defaultConfig, type Config } from '@/web/Config'
import { changedSettings, changesByPage, settingName, type SettingChange } from './settings-changed'
import { SETTINGS_GROUPS, loadPageSources, loadSearchTexts, pageMatches, settingsPageLabel, settingsPageShown, type SettingsPage } from './settings-groups'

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

// idea 31: "Changed from default" (your saved settings against a fresh install)
const changedOnly = ref(false)
const changes = shallowRef<Map<string, SettingChange[]> | null>(null)
watch(changedOnly, async (on) => {
  if (!on) return
  const cfg = AppConfig() as unknown as Record<string, unknown> | null
  if (!cfg) { changes.value = new Map(); return }
  const list = changedSettings(cfg, defaultConfig() as unknown as Record<string, unknown>)
  changes.value = changesByPage(list, await loadPageSources())
})
const names = (list: SettingChange[]) => [...new Set(list.map(c => settingName(c.key)))]
function changedSnippet (id: string): string | null {
  const list = changes.value?.get(id)
  if (!list?.length) return null
  const n = names(list)
  return `Changed: ${n.slice(0, 4).join(', ')}${n.length > 4 ? ` and ${n.length - 4} more` : ''}`
}
const unplaced = computed(() => names(changes.value?.get('') ?? []))

const game = computed(() => (AppConfig() as Config | null)?.game === 'poe2' ? 'poe2' : 'poe1')
const otherGameName = computed(() => game.value === 'poe2' ? 'PoE1' : 'PoE2')

function label (p: SettingsPage) {
  return settingsPageLabel(p, k => t(k))
}
function matches (p: SettingsPage, q: string) {
  return q ? pageMatches(q, label(p), p.keywords, texts.value?.get(p.id) ?? '') : ''
}

const shown = computed(() => {
  const q = query.value.trim()
  const out: Array<{ title: string, pages: Array<SettingsPage & { snippet: string, label: string }> }> = []
  for (const g of SETTINGS_GROUPS) {
    const pages: Array<SettingsPage & { snippet: string, label: string }> = []
    for (const p of g.pages) {
      if (props.only && !props.only.includes(p.component)) continue
      if (!settingsPageShown(p, game.value)) continue
      let snippet = matches(p, q)
      if (changedOnly.value) {
        const ch = changedSnippet(p.id)
        if (ch == null) continue
        if (snippet != null && !snippet) snippet = ch
      }
      if (snippet != null) pages.push({ ...p, snippet, label: label(p) })
    }
    if (pages.length) out.push({ title: g.title, pages })
  }
  return out
})

// pages for the other game that match the search (hidden from the menu)
const otherGame = computed(() => {
  const q = query.value.trim()
  if (!q) return []
  return SETTINGS_GROUPS.flatMap(g => g.pages)
    .filter(p => !settingsPageShown(p, game.value) && (!props.only || props.only.includes(p.component)) && matches(p, q) != null)
    .map(label)
})

function pickFirst () {
  const p = shown.value[0]?.pages[0]
  if (p) emit('select', p.component)
}
</script>

<style>
.settings-menu-on { box-shadow: inset 2px 0 0 rgb(var(--accent, 59 130 246)); }
/* UI review 13 Dec 2026: the help text under a setting, the same on every settings page */
.setting-help { margin-top: 0.25rem; font-size: 0.875rem; line-height: 1.25rem; color: rgb(var(--g-500, 107 114 128)); }
.setting-help.mt-0 { margin-top: 0; }
</style>
