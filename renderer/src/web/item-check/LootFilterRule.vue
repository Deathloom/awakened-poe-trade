<template>
  <!-- Deathloom fork (W8): loot filter editor (hotkey on an item). Idea from
       Vlad-Linnik/awakened-poe-trade-loot-filter and guybnd/woke-poe-trade (MIT), written anew. -->
  <div :class="$style.widget" class="text-sm">
    <div class="flex items-center gap-2 px-2 py-1">
      <span class="flex-1 truncate">{{ item.info.name }} <span class="text-gray-500">· loot filter</span></span>
      <label class="flex items-center gap-1 text-gray-400" title="Rules that check AreaLevel use this (from Client.txt: your last map or zone)">
        Area level
        <input v-model.number="areaLevel" type="number" min="1" max="100" class="w-12 bg-gray-800 rounded px-1 text-right">
      </label>
    </div>

    <div v-if="otherDevice" class="p-2 text-yellow-300">Only on the PC.</div>
    <div v-else-if="!source" class="p-2 text-gray-400">
      Pick your filter first: <b>Settings → Loot filter</b>. Orbhoarder never changes it: edits go into
      <i>"your filter + Orbhoarder.filter"</i>, which you then pick in game.
    </div>
    <template v-else>
      <div v-if="state.loading && !state.blocks.length" class="p-2 text-gray-500"><i class="fas fa-spinner fa-spin mr-1" />Reading {{ source }}…</div>
      <div v-else-if="state.error" class="p-2 text-red-400">{{ state.error }}</div>
      <template v-else>
        <!-- the rule that catches it -->
        <div class="bg-gray-800 px-2 py-2">
          <template v-if="hit">
            <div class="flex items-center gap-2 mb-1">
              <span :class="hit.vis === 'Hide' ? 'text-red-400' : 'text-green-400'" class="font-bold">{{ hit.vis === 'Hide' ? 'Hidden' : 'Shown' }}</span>
              <span class="text-gray-400">by {{ where(hit) }}</span>
              <span v-if="hit.tier" class="ml-auto text-gray-500 truncate" :title="`$type->${hit.type} $tier->${hit.tier}`">{{ hit.type }} · {{ hit.tier }}</span>
            </div>
            <div class="flex justify-center my-1">
              <span :style="previewStyle(look)" class="px-2 py-0.5 truncate max-w-full">{{ item.info.name }}</span>
            </div>
            <div class="font-mono text-xs text-gray-400 leading-tight">
              <div v-for="(c, i) of hit.conds" :key="i" class="truncate" :title="condText(c, 999)">{{ condText(c, 5) }}</div>
            </div>
          </template>
          <div v-else class="text-gray-400">No rule surely catches it<template v-if="!match.maybe.length">: the game shows it with its plain look</template>.</div>
          <details v-if="match.maybe.length" class="mt-1 text-gray-500">
            <summary class="cursor-pointer">{{ match.maybe.length }} earlier rule{{ match.maybe.length === 1 ? '' : 's' }} may catch it first (the item text doesn't show {{ unknownKeys }})</summary>
            <div v-for="m of match.maybe" :key="m.index" class="truncate">
              {{ blocks[m.index].vis }} · {{ where(blocks[m.index]) }}<template v-if="blocks[m.index].tier"> · {{ blocks[m.index].tier }}</template> — checks {{ m.unknown.join(', ') }}
            </div>
          </details>
        </div>

        <!-- what to do with it -->
        <div v-if="!editable" class="px-2 py-1 text-gray-500">{{ notEditable }}</div>
        <template v-else>
          <div class="px-2 pt-2 flex items-center gap-2">
            <span class="text-gray-400">For</span>
            <template v-if="canRarity">
              <label class="flex items-center gap-1"><input v-model="scope" type="radio" value="rarity">{{ rarity }} {{ base }}</label>
              <label class="flex items-center gap-1"><input v-model="scope" type="radio" value="any">any {{ base }}</label>
            </template>
            <span v-else>{{ base }}</span>
          </div>
          <div class="px-2 py-1 flex flex-wrap gap-1">
            <button class="btn" title="Hide it (Alt still shows it)" @click="hide"><i class="fas fa-eye-slash mr-1" />Hide</button>
            <button v-if="hit?.vis === 'Hide'" class="btn" title="Show it with the plain look" @click="showPlain"><i class="fas fa-eye mr-1" />Show</button>
          </div>
          <div class="px-2 pb-1">
            <div class="text-gray-400 mb-0.5">{{ tiers.length ? `Move to another ${hit?.type} tier` : 'Give it a look' }}</div>
            <div class="flex flex-wrap gap-1">
              <template v-if="tiers.length">
                <button v-for="t of tiers" :key="t.index" class="btn text-xs" :class="{ 'opacity-50': t.tier === hit?.tier }"
                  :style="previewStyle(lookOf(blocks[t.index].actions), true)" :title="blocks[t.index].vis === 'Hide' ? 'This tier is hidden' : ''"
                  @click="retier(t.index, t.tier)">{{ t.tier }}<i v-if="blocks[t.index].vis === 'Hide'" class="fas fa-eye-slash ml-1" /></button>
              </template>
              <template v-else>
                <button v-for="(p, k) of PRESET_LOOKS" :key="k" class="btn text-xs" :style="previewStyle(lookOf(p.style), true)" @click="preset(k)">{{ p.label }}</button>
              </template>
            </div>
          </div>
        </template>

        <!-- edits for it, undo -->
        <div v-if="mine.length" class="px-2 py-1 border-t border-gray-700">
          <div class="text-gray-400">Your edits for {{ base }}</div>
          <div v-for="e of mine" :key="e.id" class="flex items-center gap-2">
            <span class="flex-1 truncate">{{ e.label }} <span class="text-gray-500">· {{ editTarget(e) }}</span></span>
            <button class="text-gray-500 hover:text-red-400" title="Remove this edit" @click="removeLfEdit(e.id)"><i class="fas fa-times" /></button>
          </div>
        </div>
        <div class="px-2 py-1 flex items-center gap-2 border-t border-gray-700">
          <button class="btn" :disabled="!edits.length" title="Take back the newest edit (any item)" @click="undoLfEdit()"><i class="fas fa-undo mr-1" />Undo</button>
          <span class="text-gray-500">{{ edits.length }} edit{{ edits.length === 1 ? '' : 's' }} in all</span>
        </div>
        <div v-if="status && recent" class="px-2 pb-2" :class="status.ok ? 'text-green-400' : 'text-red-400'">
          <template v-if="status.ok">Wrote <b>{{ status.written }}</b>. Pick it in game (Options → UI → Item filter) and press reload to see the change.</template>
          <template v-else>{{ status.error }}</template>
        </div>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { ParsedItem } from '@/parser'
import { AppConfig } from '@/web/Config'
import { addonBlocks } from '@ipc/loot-filter'
import {
  editBlocks, editTarget, isSafeActionLine, lookOf, matchItem, parseFilter, sameTypeTiers, PRESET_LOOKS,
  type FilterBlock, type FilterCond, type FilterLook
} from '@ipc/loot-filter-edit'
import { lfEdits, lfLastWants, lfSettings, lfStatus, addLfEdit, removeLfEdit, undoLfEdit } from '../market-history/loot-filter-store'
import { IS_OTHER_DEVICE } from '../market-history/price-alerts-store'
import { filterBase, filterRarity, filterState, itemFacts, lastAreaLevel, loadFilter, rarityMatters } from './loot-filter-facts'

const props = defineProps<{ item: ParsedItem }>()

const otherDevice = IS_OTHER_DEVICE
const source = computed(() => lfSettings.value.source)
const state = filterState
const edits = lfEdits
const status = lfStatus

const areaLevel = ref<number | ''>(lastAreaLevel.value ?? '')
watch(() => props.item, () => {
  areaLevel.value = lastAreaLevel.value ?? areaLevel.value
  if (source.value && !otherDevice) loadFilter(source.value)
}, { immediate: true })
watch(source, (s) => { if (s && !otherDevice) loadFilter(s) })

// Orbhoarder's blocks at the top of the add-on (edits, Shopping list), then his filter
const blocks = computed<FilterBlock[]>(() => {
  const game = AppConfig().game === 'poe2' ? 'poe2' : 'poe1'
  const head = addonBlocks(lfLastWants.value?.wants ?? { bases: [], uniqueBases: [], gems: [] },
    { source: source.value, game, edits: editBlocks(edits.value) })
  return [...parseFilter(head, 'orbhoarder'), ...state.value.blocks]
})
const facts = computed(() => itemFacts(props.item, typeof areaLevel.value === 'number' ? areaLevel.value : null))
const match = computed(() => matchItem(blocks.value, facts.value))
const hit = computed(() => match.value.hit === null ? null : blocks.value[match.value.hit])
const look = computed<FilterLook>(() => lookOf([...match.value.styled.flatMap(i => blocks.value[i].actions), ...(hit.value?.actions ?? [])]))
const unknownKeys = computed(() => [...new Set(match.value.maybe.flatMap(m => m.unknown))].slice(0, 4).join(', '))

const base = computed(() => filterBase(props.item))
const rarity = computed(() => filterRarity(props.item))
const canRarity = computed(() => rarityMatters(props.item))
const scope = ref<'rarity' | 'any'>('rarity')
const target = computed(() => ({ base: base.value, rarity: canRarity.value && scope.value === 'rarity' ? rarity.value : undefined }))
const editable = computed(() => !(props.item.info.gem?.transfigured) && /^[\p{L}\p{N} ',.:-]{2,60}$/u.test(base.value))
const notEditable = computed(() => props.item.info.gem?.transfigured
  ? 'Transfigured gems can\'t be edited yet (filters name them by the gem they come from).'
  : 'This item\'s name can\'t go in a filter.')

const tiers = computed(() => hit.value && hit.value.origin === 'filter' ? sameTypeTiers(state.value.blocks, hit.value).map(t => ({ ...t, index: t.index + blocks.value.length - state.value.blocks.length })) : [])
const mine = computed(() => edits.value.filter(e => e.base.toLowerCase() === base.value.toLowerCase()).reverse())

// a status written in the last minute (this edit's answer)
const recent = computed(() => status.value && Date.now() - Date.parse(status.value.at) < 60_000)

function hide () {
  addLfEdit({ ...target.value, show: false, style: ['DisableDropSound'], label: 'Hide' })
}
function showPlain () {
  addLfEdit({ ...target.value, show: true, style: [], label: 'Show (plain)' })
}
function retier (index: number, tier: string) {
  const b = blocks.value[index]
  addLfEdit({ ...target.value, show: b.vis !== 'Hide', style: b.actions.filter(isSafeActionLine).slice(0, 14), label: `Tier ${tier}`.slice(0, 60).replace(/[^\p{L}\p{N} .,:'()+\->_/]/gu, '') || 'Tier' })
}
function preset (k: keyof typeof PRESET_LOOKS) {
  addLfEdit({ ...target.value, show: true, style: PRESET_LOOKS[k].style, label: PRESET_LOOKS[k].label })
}

function where (b: FilterBlock): string {
  if (b.origin === 'orbhoarder') {
    const e = b.editId ? edits.value.find(x => x.id === b.editId) : undefined
    return e ? `your edit (${e.label}, ${editTarget(e)})` : 'Orbhoarder (Shopping list)'
  }
  return `your filter, line ${b.line}`
}
function condText (c: FilterCond, max: number): string {
  const vals = c.values.length > max ? [...c.values.slice(0, max), `+${c.values.length - max} more`] : c.values
  return [c.key, c.op, ...vals.map(v => /\s/.test(v) && !v.startsWith('+') ? `"${v}"` : v)].filter(Boolean).join(' ')
}
const rgba = (c?: [number, number, number, number]) => c ? `rgba(${c[0]},${c[1]},${c[2]},${(c[3] / 255).toFixed(2)})` : undefined
function previewStyle (l: FilterLook, small = false): Record<string, string | undefined> {
  const size = l.fontSize ?? 32
  return {
    color: rgba(l.text) ?? 'rgb(200,200,200)',
    background: rgba(l.background) ?? 'rgba(0,0,0,0.7)',
    border: `${small ? 1 : 2}px solid ${rgba(l.border) ?? 'transparent'}`,
    fontSize: small ? undefined : `${Math.round(Math.max(11, Math.min(24, size / 2.2)))}px`
  }
}
</script>

<style lang="postcss" module>
.widget {
  display: flex;
  flex-direction: column;
  background: theme('colors.gray.900');
  color: theme('colors.gray.200');
  padding: theme('borderWidth.4');
  min-width: 22rem;
  max-width: min(100vw - var(--game-panel), 32rem);
  max-height: 90vh;
  overflow-y: auto;
}
</style>
