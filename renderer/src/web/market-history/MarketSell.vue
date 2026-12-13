<template>
  <!-- Deathloom fork (20 Nov): sell list — what you plan to sell, its value now and whether to wait.
       PoE2 parity P2: mode="buy" is the PoE2 Shopping list (what you want to buy) -->
  <div class="flex flex-col h-full min-h-0 text-xs">
    <div class="px-2 py-1 shrink-0">
      <div class="flex items-center gap-2">
        <input v-model="query" class="flex-1 min-w-0 bg-gray-900 rounded px-1 py-0.5" placeholder="Add an item: type its name (currency, unique, gem, fragment…)" spellcheck="false"
          @keydown.enter="suggestions[0] && add(suggestions[0])">
      </div>
      <div v-if="suggestions.length" class="mt-1 rounded bg-gray-900">
        <button v-for="s of suggestions" :key="s.category + s.name + (s.variant ?? '')" class="w-full flex items-center gap-2 px-2 py-0.5 text-left hover:bg-gray-700" @click="add(s)">
          <item-icon :name="s.name" :ns="asIconNs(s.ns)" size="w-4 h-4" />
          <span class="flex-1 truncate">{{ s.name }}<span v-if="s.variant" class="text-gray-500"> · {{ s.variant }}</span></span>
          <span class="text-gray-500">{{ s.category.replace(/-/g, ' ') }}</span>
          <span class="text-yellow-300 w-14 text-right">{{ money(s.chaos) }}</span>
        </button>
      </div>
    </div>
    <div class="flex items-baseline gap-2 px-2 pb-1 shrink-0">
      <span class="text-gray-300">{{ buy ? 'Costs now:' : 'Worth now:' }}</span>
      <span class="text-yellow-300 text-sm">{{ money(total.chaos) }}</span>
      <span v-if="total.missing" class="text-gray-500">({{ total.missing }} without a price)</span>
      <!-- PoE2 wave 5: the PoE2 build's uniques you don't have yet -->
      <button v-if="buy && poe2" class="ui-btn ui-btn-quiet ml-auto" :disabled="fromBuildBusy"
        title="Adds your PoE2 build's uniques you haven't ticked as got it (Build → Gear, gems and tree → Gear) at poe.ninja prices" @click="addFromBuild">
        <i class="fas mr-1" :class="fromBuildBusy ? 'fa-spinner fa-spin' : 'fa-hammer'" />From build</button>
      <!-- PoE2 parity P3: loot filter add-on from this list (PoE2 Shopping) -->
      <button v-if="buy && poe2" class="ui-btn ui-btn-quiet" :class="{ 'ui-btn-on': lfOpen }" :disabled="IS_OTHER_DEVICE"
        :title="IS_OTHER_DEVICE ? 'Only on the PC' : 'Make loot filter add-on: a copy of your loot filter that also shows what is on this list'" @click="lfOpen = !lfOpen"><i class="fas fa-filter mr-1" />Loot filter…</button>
      <button v-if="list.length" class="ui-btn ui-btn-quiet" :class="{ 'ui-btn-danger': confirmClear, 'ml-auto': !(buy && poe2) }" @click="clearAll">
        {{ confirmClear ? 'Clear all? Click again' : 'Clear' }}</button>
    </div>
    <div v-if="fromBuildNote" class="px-2 pb-1 text-gray-400 shrink-0">{{ fromBuildNote }}</div>
    <Poe2LootFilter v-if="buy && poe2 && lfOpen" :list="list" @close="lfOpen = false" />
    <div class="flex-1 min-h-0 overflow-y-auto px-2">
      <div v-if="!list.length" class="text-gray-500 py-1">
        <template v-if="buy">Nothing on your shopping list. Add what you want to buy: it shows today's price, a week of prices, and whether the price is climbing (buy soon) or falling (you can wait).</template>
        <template v-else>Nothing on your sell list. Add what you want to sell: it shows today's value, a week of prices, and whether the price is falling (sell soon) or climbing (you can wait).</template>
      </div>
      <budget-plan v-if="buy" class="-mx-2" :items="rows.filter(r => r.listing).map(r => ({ label: r.qty > 1 ? `${r.qty}× ${r.label}` : r.label, chaos: r.listing!.chaos * r.qty }))" :divine="divine" :money="money" />
      <div v-for="r of rows" :key="r.key" class="flex items-center gap-2 py-0.5 border-t border-gray-800">
        <item-icon :name="r.name" :ns="asIconNs(r.listing?.ns)" />
        <span class="flex-1 min-w-0 truncate" :title="r.label">{{ r.label }}
          <!-- Deathloom fork (N15): what it sold for in your own trades -->
          <span v-if="r.sold" class="text-gray-500 text-xs" :title="soldText(r.sold)">· sold {{ r.sold.median }} {{ r.sold.currency }}</span></span>
        <input :value="r.qty" type="number" min="1" class="w-12 bg-gray-900 rounded px-1 text-right" title="How many"
          @change="setQty(r.key, ($event.target as HTMLInputElement).valueAsNumber)">
        <price-spark :item="r.listing" />
        <span class="w-14 text-right" :class="r.listing ? 'text-yellow-300' : 'text-gray-600'" :title="r.listing ? `1 = ${money(r.listing.chaos)}` : 'No poe.ninja price'">
          {{ r.listing ? money(r.listing.chaos * r.qty) : '–' }}</span>
        <span class="w-24 truncate" :class="r.hint?.tone === 'sell' ? 'text-red-400' : r.hint?.tone === 'wait' ? 'text-green-400' : 'text-gray-500'">{{ r.hint?.text ?? '' }}</span>
        <button v-if="!buy" class="ui-btn ui-btn-quiet" :disabled="!r.listing" :title="r.listing ? `Copies '${note(r.listing.chaos)}' for a premium stash tab or item note` : ''" :aria-label="r.listing ? `Copies '${note(r.listing.chaos)}' for a premium stash tab or item note` : ''"
          @click="r.listing && copy(note(r.listing.chaos), r.key)">
          <i :class="copiedKey === r.key ? 'fas fa-check text-green-400' : 'far fa-copy'" /></button>
        <ui-menu :items="rowMenu(r)" align-right button-class="ui-btn-quiet" title="More" />
      </div>
    </div>
    <div class="px-2 py-1 text-gray-500 shrink-0">
      <i class="fas fa-info-circle mr-1" />Prices are poe.ninja's<template v-if="poe2">, in exalted (big ones in divines)</template>.<template v-if="buy"> Tick off what you bought with Remove.</template><template v-else> Copy puts a price note on the clipboard: right-click the item in a premium stash tab and paste it.</template>
    </div>
  </div>
</template>

<script setup lang="ts">
import ItemIcon from '@/web/ui/ItemIcon.vue'
import { asIconNs } from '@/web/ui/item-icon'
import { gameKey } from '../game-storage'
import { computed, onMounted, onUnmounted, ref, shallowRef } from 'vue'
import type { NinjaListing } from '@/web/background/Prices'
import PriceSpark from './PriceSpark.vue'
import BudgetPlan from './BudgetPlan.vue'
import UiMenu, { type UiMenuItem } from '../ui/UiMenu.vue'
import { useMarket } from './use-market'
import { useCopyFeedback } from '../pob/market'
import { loadLedger, onLedgerChange } from '../companion/ledger'
import { soldStats, soldText } from '../companion/sold-history'
import { loadSellList, saveSellList, sellHint, buyHint, sellTotal, priceNote, SELL_KEY, BUY_KEY, type SellEntry } from './market-tools'
import Poe2LootFilter from './Poe2LootFilter.vue'
import { useKeepPoe2AddonUpdated } from './poe2-loot-wants'
import { IS_OTHER_DEVICE } from './price-alerts-store'
import { Host } from '@/web/background/IPC'
import { GEAR_OWNED_KEY, gearOwnedKey, parseGearOwned } from '../pob/build-progress'
import { poe2BuildWants } from './poe2-build-wants'
import { offerUndo } from '../undo/undo'

const props = defineProps<{ mode?: 'sell' | 'buy' }>()
const buy = props.mode === 'buy'
const LIST_KEY = buy ? BUY_KEY : SELL_KEY
const { all, divine, money, open, ninja, unit, poe2 } = useMarket()
const { copiedKey, copy } = useCopyFeedback()
ninja.queuePricesFetch()

const list = ref<SellEntry[]>(loadSellList(LIST_KEY))
// N15: your trade ledger, for "sold N c" on sell rows
const ledger = shallowRef(loadLedger())
const offLedger = onLedgerChange((l) => { ledger.value = l })
onUnmounted(offLedger)
function onStorage (e: StorageEvent) { if (e.key === gameKey(LIST_KEY)) list.value = loadSellList(LIST_KEY) }
onMounted(() => window.addEventListener('storage', onStorage))
onUnmounted(() => window.removeEventListener('storage', onStorage))
function save () { saveSellList(list.value, LIST_KEY) }
// PoE2 parity P3: loot filter add-on (the buy list is PoE2's Shopping list; this
// component is remounted on a game switch, MarketHistoryBody keys it by mode)
const lfOpen = ref(false)
if (buy && poe2.value) useKeepPoe2AddonUpdated(() => list.value)
const keyOf = (e: { ns: string, name: string, variant?: string }) => `${e.ns}|${e.name}|${e.variant ?? ''}`

const query = ref('')
const suggestions = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (q.length < 2) return []
  return all.value.filter(it => it.name.toLowerCase().includes(q))
    .sort((a, b) => Number(!a.name.toLowerCase().startsWith(q)) - Number(!b.name.toLowerCase().startsWith(q)) || b.chaos - a.chaos)
    .slice(0, 8)
})
function add (it: NinjaListing) {
  const e: SellEntry = { ns: it.ns, name: it.name, variant: it.variant, label: [it.name, it.variant].filter(Boolean).join(' · '), qty: 1 }
  const k = keyOf(e)
  const have = list.value.find(x => keyOf(x) === k)
  if (have) have.qty += 1
  else list.value.push(e)
  list.value = [...list.value]
  save()
  query.value = ''
}
function setQty (key: string, n: number) {
  list.value = list.value.map(e => keyOf(e) === key ? { ...e, qty: Number.isFinite(n) && n > 0 ? Math.round(n) : 1 } : e)
  save()
}
function remove (key: string) {
  list.value = list.value.filter(e => keyOf(e) !== key)
  save()
}
// PoE2 wave 5: Shopping from the PoE2 build (PoB-PoE2 gear, same "got it" ticks as Build → Gear)
const fromBuildBusy = ref(false)
const fromBuildNote = ref('')
let fromBuildId = 750000
const offGear = Host.onEvent('MAIN->CLIENT::pob-gear', (e) => {
  if (e.requestId !== fromBuildId || !fromBuildBusy.value) return
  fromBuildBusy.value = false
  if (!e.ok) { fromBuildNote.value = (e.error ?? 'Unknown error').replace(/^.*ImpactServer\.lua:\d+: /, ''); return }
  const owned = parseGearOwned(localStorage.getItem(GEAR_OWNED_KEY))[gearOwnedKey(e.build?.name, e.itemSet)]
  const w = poe2BuildWants(e.items ?? [], owned, all.value)
  let added = 0
  for (const it of w.add) {
    const k = keyOf(it)
    if (list.value.some(x => keyOf(x) === k)) continue
    list.value.push({ ns: it.ns, name: it.name, variant: it.variant, label: [it.name, it.variant].filter(Boolean).join(' · '), qty: 1 })
    added += 1
  }
  list.value = [...list.value]
  save()
  const parts = [added ? `Added ${added} unique${added === 1 ? '' : 's'} from ${e.build?.name ?? 'your build'}.` : `Nothing new to add from ${e.build?.name ?? 'your build'}.`]
  if (w.owned) parts.push(`${w.owned} ticked as got it.`)
  if (w.noPrice.length) parts.push(`No poe.ninja price: ${w.noPrice.join(', ')}.`)
  parts.push('Rares and gems: add them by hand.')
  fromBuildNote.value = parts.join(' ')
})
onUnmounted(() => offGear.abort())
function addFromBuild () {
  fromBuildBusy.value = true
  fromBuildNote.value = ''
  fromBuildId += 1
  Host.sendEvent({ name: 'CLIENT->MAIN::pob-gear', payload: { requestId: fromBuildId } })
}

const confirmClear = ref(false)
function clearAll () {
  if (!confirmClear.value) { confirmClear.value = true; setTimeout(() => { confirmClear.value = false }, 3000); return }
  const was = list.value
  offerUndo(`Sell list cleared (${was.length})`, () => { list.value = was; save() })
  list.value = []
  save()
  confirmClear.value = false
}

function listingOf (e: SellEntry): NinjaListing | null {
  return all.value.find(it => it.ns === e.ns && it.name === e.name && (it.variant ?? '') === (e.variant ?? '')) ?? null
}
const rows = computed(() => list.value.map(e => {
  const listing = listingOf(e)
  return { ...e, key: keyOf(e), listing, hint: buy ? buyHint(listing) : sellHint(listing), sold: buy ? null : soldStats(ledger.value, e.name) }
}))
const total = computed(() => sellTotal(list.value, e => listingOf(e)?.chaos ?? null))
function note (chaos: number) { return priceNote(chaos, divine.value, '~price', unit.value.word) }
function rowMenu (r: { key: string, listing: NinjaListing | null }): UiMenuItem[] {
  if (buy) {
    return [
      { label: 'Open on poe.ninja', icon: 'fas fa-external-link-alt', disabled: !r.listing, action: () => { if (r.listing) open(r.listing.url) } },
      { divider: true },
      { label: 'Remove (bought)', icon: 'fas fa-check', action: () => remove(r.key) }
    ]
  }
  return [
    { label: 'Open on poe.ninja', icon: 'fas fa-external-link-alt', disabled: !r.listing, action: () => { if (r.listing) open(r.listing.url) } },
    { label: 'Copy ~b/o note instead', icon: 'far fa-copy', disabled: !r.listing, action: () => { if (r.listing) copy(priceNote(r.listing.chaos, divine.value, '~b/o', unit.value.word), r.key) } },
    { divider: true },
    { label: 'Remove (sold)', icon: 'fas fa-check', action: () => remove(r.key) }
  ]
}
</script>
