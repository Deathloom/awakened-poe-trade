<template>
  <!-- Deathloom fork (Q11): loot filter add-on settings (part 1 is Market → Shopping ⋯ → Make loot filter add-on…) -->
  <!-- UI review 13 Dec 2026: cards, SavedNow banner, setting-help -->
  <div class="max-w-2xl p-2 text-sm flex flex-col gap-4">
    <SavedNow />
    <SettingsCard title="Loot filter add-on" game="both" icon="fa-filter">
    <div class="setting-help mt-0">
      Orbhoarder writes <i>"your filter + Orbhoarder.filter"</i> next to your filter: big, highlighted Show blocks for what your
      build still needs (Market → Shopping: uniques by base type, the rares' bases, gems), then your filter unchanged. Your own file is never changed.
      In game: <b>Options → UI → Item filter</b>.
    </div>
    <div v-if="otherDevice" class="text-yellow-300">Only on the PC.</div>
    <template v-else>
      <div class="flex items-center gap-2 mb-1">
        <span>Your filter</span>
        <button class="ml-auto ui-btn ui-btn-quiet" :disabled="busy" title="Look in the folder again" @click="list"><i class="fas fa-sync-alt" :class="{ 'fa-spin': busy }" /></button>
      </div>
      <div v-if="error" class="text-red-400 mb-1">{{ error }}</div>
      <div v-else-if="!busy && !filters.length" class="text-gray-500 mb-1">No .filter files in {{ folder || 'the game folder' }}. Download your filter there first (online filters from the website can't be used).</div>
      <div class="flex flex-col gap-0.5 mb-1">
        <label v-for="f of filters" :key="f" class="flex items-center gap-2">
          <input type="radio" name="lf-source" :value="f" :checked="settings.source === f" @change="setLfSettings({ source: f })">{{ f.replace(/\.filter$/i, '') }}</label>
        <div v-if="settings.source && !busy && filters.length && !filters.includes(settings.source)" class="text-yellow-300">{{ settings.source }} is no longer in the folder: pick another.</div>
      </div>
      <div v-if="folder" class="text-gray-500 truncate" :title="folder">{{ folder }}</div>

      <ui-toggle :modelValue="settings.auto" :disabled="!settings.source" :title="!settings.source ? 'Pick your loot filter above first' : undefined" @update:modelValue="(on: boolean) => setLfSettings({ auto: on })">Keep it updated when the Shopping list changes</ui-toggle>
      <div class="setting-help">
        Writes the add-on again a few seconds after the list changes: you tick something as got, or switch builds. Orbhoarder works the list out
        while Market → Shopping is open (in any window, pinned too). The game only reads a filter when you pick it or press reload, so reload it in
        <b>Options → UI → Item filter</b> to see changes. When everything is ticked, the add-on is just your filter.
      </div>

      <div class="flex items-center gap-2">
        <button class="ui-btn" :disabled="!settings.source || (!last && !edits.length)" :title="last ? `The list from ${last.build || 'your build'}` : 'Open Market → Shopping once first'" @click="updateNow">
          <i class="fas fa-filter mr-1" />Update now</button>
        <span v-if="last" class="text-gray-500">List: {{ count(last.wants) }} name{{ count(last.wants) === 1 ? '' : 's' }}<template v-if="last.build"> from {{ last.build }}</template>, {{ ago(last.at) }}.</span>
        <span v-else class="text-gray-500">Open Market → Shopping once so Orbhoarder knows the list.</span>
      </div>
      <div v-if="status" class="mt-1" :class="status.ok ? 'text-green-400' : 'text-red-400'">
        <template v-if="status.ok">{{ status.unchanged ? 'Already up to date' : 'Wrote' }} <b>{{ status.written }}</b> ({{ status.count ?? 0 }} name{{ status.count === 1 ? '' : 's' }}), {{ ago(status.at) }}{{ status.auto ? ', automatically' : '' }}.</template>
        <template v-else>{{ ago(status.at) }}: {{ status.error }}</template>
      </div>

    </template>
    </SettingsCard>

    <template v-if="!otherDevice">
    <!-- W8: loot filter editor edits -->
    <SettingsCard title="Your edits" game="both">
      <div class="setting-help mt-0">
        Check an item in game and pick Open as… → Loot filter rule (or set a Direct shortcut in Settings → Hotkeys) to see which rule of your filter catches it,
        then hide it or move it to another tier. Edits go at the top of the add-on (newest first), so they win over your filter's rules.
      </div>
      <div v-if="!edits.length" class="text-gray-500">None yet.</div>
      <div v-for="e of [...edits].reverse()" :key="e.id" class="flex items-center gap-2">
        <span class="flex-1 truncate">{{ e.label }} <span class="text-gray-500">· {{ editTarget(e) }} · {{ ago(e.at) }}</span></span>
        <button class="text-gray-500 hover:text-red-400" title="Remove this edit" @click="removeLfEdit(e.id)"><i class="fas fa-times" /></button>
      </div>
      <div v-if="edits.length"><button class="ui-btn" title="Take back the newest edit" @click="undoLfEdit()"><i class="fas fa-undo mr-1" />Undo</button></div>
    </SettingsCard>

    <!-- backlog #31: vendor-trash filter -->
    <SettingsCard title="Cheap items you checked" game="both">
      <div class="setting-help mt-0">
        Stackables the price card showed under 1 {{ unitName }} each (uniques never: a filter would hide every unique on that base).
        Hide adds an edit like the one above (Alt still shows it).
      </div>
      <div v-if="!cheap.length" class="text-gray-500">None yet.</div>
      <div v-for="f of cheap" :key="f.base" class="flex items-center gap-2">
        <span class="flex-1 truncate">{{ f.base }} <span class="text-gray-500">· {{ priceOf(f) }} · {{ ago(f.at) }}</span></span>
        <button class="ui-btn" :disabled="!settings.source" :title="settings.source ? 'Hide it in the add-on' : 'Pick your filter first'" @click="hideCheap(f.base)"><i class="fas fa-eye-slash mr-1" />Hide</button>
        <button class="text-gray-500 hover:text-red-400" title="Take it off this list" @click="forgetCheap(f.base)"><i class="fas fa-times" /></button>
      </div>
    </SettingsCard>
    </template>
  </div>
</template>

<script lang="ts">
import { computed, defineComponent, onUnmounted, ref } from 'vue'
import { Host } from '@/web/background/IPC'
import UiToggle from '@/web/ui/UiToggle.vue'
import SettingsCard from './SettingsCard.vue'
import SavedNow from './SavedNow.vue'
import { configProp } from './utils'
import { wantsCount, type LootFilterWants } from '@ipc/loot-filter'
import { lfSettings, lfStatus, lfLastWants, lfEdits, lfCheap, setLfSettings, updateAddon, removeLfEdit, undoLfEdit, hideCheap, forgetCheap } from '../market-history/loot-filter-store'
import { offerable, type CheapFind } from '../market-history/vendor-trash'
import { priceText } from '../price-check/instant-card/instant-card'
import { editTarget } from '@ipc/loot-filter-edit'
import { IS_OTHER_DEVICE } from '../market-history/price-alerts-store'
import { AppConfig } from '@/web/Config'

export default defineComponent({
  name: 'Loot filter',
  components: { UiToggle, SettingsCard, SavedNow },
  props: configProp(),
  setup () {
    const busy = ref(false)
    const error = ref('')
    const folder = ref('')
    const filters = ref<string[]>([])
    let reqId = 0

    const off = Host.onEvent('MAIN->CLIENT::loot-filter', (e) => {
      if (e.requestId !== reqId) return
      busy.value = false
      error.value = e.ok ? '' : (e.error ?? 'Something went wrong.')
      if (e.folder) folder.value = e.folder
      filters.value = e.filters ?? []
    })
    onUnmounted(() => { off.abort() })
    function list () {
      if (IS_OTHER_DEVICE) return
      busy.value = true
      reqId = 700000 + Math.floor(Math.random() * 90000)
      Host.sendEvent({ name: 'CLIENT->MAIN::loot-filter', payload: { requestId: reqId, op: 'list' } })
    }
    list()

    function updateNow () {
      const s = lfSettings.value
      const last = lfLastWants.value
      if (s.source && (last || lfEdits.value.length)) updateAddon(s.source, last?.wants ?? { bases: [], uniqueBases: [], gems: [] }, false)
    }
    function ago (iso: string): string {
      const min = Math.round((Date.now() - Date.parse(iso)) / 60000)
      if (!Number.isFinite(min)) return ''
      if (min < 1) return 'just now'
      if (min < 60) return `${min} min ago`
      if (min < 48 * 60) return `${Math.round(min / 60)} h ago`
      return iso.slice(0, 10)
    }
    const count = (w: LootFilterWants) => wantsCount(w)
    const cheap = computed(() => offerable(lfCheap.value, lfEdits.value))
    const unitName = computed(() => AppConfig().game === 'poe2' ? 'exalted (or chaos)' : 'chaos')
    const priceOf = (f: CheapFind) => priceText(f.each, f.unit, undefined).main

    return { cheap, unitName, priceOf, hideCheap, forgetCheap, edits: lfEdits, editTarget, removeLfEdit, undoLfEdit, otherDevice: IS_OTHER_DEVICE, busy, error, folder, filters, list, settings: lfSettings, status: lfStatus, last: lfLastWants, setLfSettings, updateNow, ago, count }
  }
})
</script>
