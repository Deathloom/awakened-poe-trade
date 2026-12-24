<template>
  <!-- Deathloom fork (4 Dec 2026): Ctrl+K jump to anything (palette-index.ts) -->
  <div v-if="open" class="cp-backdrop" @mousedown.self="close">
    <div class="cp-box" role="dialog" aria-label="Jump to">
      <div class="flex items-center gap-x-2 px-3 py-2 border-b border-gray-700">
        <i class="fas fa-search text-gray-500" />
        <input ref="inputEl" v-model="query" class="cp-input" type="text" spellcheck="false"
          placeholder="Jump to a tab, tool or setting, or find a trade, strategy or note…"
          @keydown.down.prevent="move(1)" @keydown.up.prevent="move(-1)"
          @keydown.enter.prevent="pickAt(active)" @keydown.esc.prevent="close"
          @keydown.tab.prevent="move($event.shiftKey ? -1 : 1)">
        <span class="text-xs text-gray-500 whitespace-nowrap">{{ where }}</span>
      </div>
      <div ref="listEl" class="cp-list">
        <div v-if="!shown.length" class="px-3 py-4 text-gray-500 text-sm">Nothing matches “{{ query }}”.</div>
        <div v-for="(e, i) of shown" :key="e.kind + e.go + e.label + i" :data-i="i"
          class="cp-row" :class="{ 'cp-active': i === active }"
          @mousemove="active = i" @click="pickAt(i)">
          <i class="fas w-4 text-center text-gray-500" :class="ICON[e.kind]" />
          <div class="min-w-0 grow">
            <div class="truncate"><span class="text-gray-100">{{ e.label }}</span>
              <span v-if="e.path !== 'Tab'" class="text-gray-500 text-sm ml-2">{{ e.path }}</span></div>
            <div v-if="e.hint" class="truncate text-xs text-gray-500">{{ e.hint }}</div>
          </div>
          <span v-if="!query && recentSet.has(e.go)" class="text-[0.65rem] uppercase text-gray-600">recent</span>
        </div>
      </div>
      <div class="px-3 py-1 border-t border-gray-700 text-xs text-gray-500 flex gap-x-3">
        <span>↑↓ move</span><span>Enter go</span><span>Esc close</span>
        <span class="ml-auto">Key: {{ keyLabel }} (Settings → Hotkeys)</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { AppConfig } from '@/web/Config'
import { SETTINGS_PAGES, settingsPageLabel, settingsPageShown } from '../settings/settings-groups'
import { dataEntries, type PaletteDataSource } from './palette-data'
import { loadLedger } from '../companion/ledger'
import { loadFarmRuns } from '../market-history/market-tools'
import { loadNotes } from '../companion/map-notes'
import { loadNotices } from '../notice-log/notice-log'
import { glossaryOpen, useLearnData } from '../learn/learn-store'
import { GLOSSARY_OPEN_KEY } from '../learn/learn-data'
import { DEFAULT_PALETTE_KEY, buildPalette, pushRecent, searchPalette, withRecentFirst, type PaletteEntry, type PaletteKind } from './palette-index'

const props = defineProps<{ open: boolean, overGame?: boolean }>()
const emit = defineEmits<{ (e: 'update:open', v: boolean): void, (e: 'pick', entry: PaletteEntry): void }>()

const { t } = useI18n()
const ICON: Record<PaletteKind, string> = { tab: 'fa-window-maximize', tool: 'fa-tools', setting: 'fa-cog', panel: 'fa-th-large', command: 'fa-bolt', data: 'fa-database' }
const RECENT_KEY = 'deathloom.palette-recent.v1'

const query = ref('')
const active = ref(0)
const inputEl = ref<HTMLInputElement | null>(null)
const listEl = ref<HTMLElement | null>(null)
const recent = ref<string[]>(loadRecent())

function loadRecent (): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 6) : []
  } catch { return [] }
}

const where = computed(() => props.overGame ? 'opens in the Orbhoarder window' : '')
const keyLabel = computed(() => {
  const k = AppConfig().pob?.paletteKey
  return k === undefined ? DEFAULT_PALETTE_KEY : (k || 'none')
})

const entries = computed(() => {
  const cfg = AppConfig()
  // UI review 13 Dec 2026: a settings page for the other game (Map mods in PoE2) isn't offered
  const pages = SETTINGS_PAGES
    .filter(p => settingsPageShown(p, cfg.game))
    .map(p => ({ id: p.id, label: settingsPageLabel(p, k => t(k)), keywords: p.keywords }))
  return buildPalette(cfg.game, cfg.pob?.modulesOff, pages)
})
const recentSet = computed(() => new Set(recent.value))
// 22 Dec ideas #34: your own data (ledger, farming, map notes, recent alerts), read when the palette opens
// 100 ideas #54: game words (loaded once; the first open may come before they arrive)
const glossaryData = computed(() => useLearnData(AppConfig().game === 'poe2' ? 'poe2' : 'poe1').value)
const dataSrc = ref<PaletteDataSource>({ trades: [], strategies: [], mapNotes: [], alerts: [] })
function loadData (): PaletteDataSource {
  const byStrategy = new Map<string, number>()
  for (const r of loadFarmRuns()) byStrategy.set(r.strategy, (byStrategy.get(r.strategy) ?? 0) + 1)
  return {
    trades: loadLedger().map(e => ({ item: e.item, char: e.char, price: e.price, direction: e.direction, at: e.at })),
    strategies: [...byStrategy].filter(([n]) => n).map(([name, maps]) => ({ name, maps })),
    mapNotes: Object.entries(loadNotes()).map(([map, n]) => ({ map, text: n.text })),
    alerts: loadNotices().map(n => ({ text: n.text, at: n.at })),
    glossary: (glossaryData.value?.glossary ?? []).map(g => ({ term: g.term, meaning: g.meaning, also: g.also }))
  }
}
const shown = computed(() => query.value.trim()
  ? [...searchPalette(entries.value, query.value), ...dataEntries(dataSrc.value, query.value)]
  : withRecentFirst(entries.value, recent.value).slice(0, 50))

watch(query, () => { active.value = 0 })
watch(() => props.open, (o) => {
  if (!o) return
  query.value = ''
  active.value = 0
  recent.value = loadRecent()
  try { dataSrc.value = loadData() } catch {}
  nextTick(() => { inputEl.value?.focus() }).catch(() => {})
}, { immediate: true })

function move (d: number) {
  const n = shown.value.length
  if (!n) return
  active.value = (active.value + d + n) % n
  nextTick(() => {
    listEl.value?.querySelector<HTMLElement>(`[data-i="${active.value}"]`)?.scrollIntoView({ block: 'nearest' })
  }).catch(() => {})
}

function close () { emit('update:open', false) }

function pickAt (i: number) {
  const e = shown.value[i]
  if (!e) return
  recent.value = pushRecent(recent.value, e.go)
  // a game word: the Glossary opens at it (read by GlossaryBody, in this or the other window)
  if (e.kind === 'data' && e.go === 'learn/glossary') {
    glossaryOpen.value = { term: e.label, at: Date.now() }
    try { localStorage.setItem(GLOSSARY_OPEN_KEY, e.label) } catch {}
  }
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(recent.value)) } catch {}
  emit('pick', e)
  close()
}
</script>

<style scoped>
.cp-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding-top: 12vh;
  background: rgba(0, 0, 0, 0.35);
}
.cp-box {
  width: min(40rem, 92vw);
  max-height: 70vh;
  display: flex;
  flex-direction: column;
  border-radius: 0.375rem;
  border: 1px solid theme('colors.gray.600');
  background: theme('colors.gray.900');
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.6);
}
.cp-input {
  flex-grow: 1;
  background: transparent;
  outline: none;
  color: theme('colors.gray.100');
  font-size: 1rem;
}
.cp-list {
  overflow-y: auto;
  min-height: 0;
}
.cp-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.25rem 0.75rem;
  cursor: pointer;
}
.cp-active {
  background: theme('colors.gray.700');
}
</style>
