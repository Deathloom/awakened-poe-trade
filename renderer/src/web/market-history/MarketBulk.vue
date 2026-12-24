<template>
  <!-- Deathloom fork (Q16, 27 Nov): bulk sell pricing — poe.ninja vs the Currency Exchange ratio you see, copy a WTS line -->
  <div class="flex flex-col h-full min-h-0 text-xs">
    <div class="px-2 py-1 shrink-0">
      <input v-model="query" class="w-full bg-gray-900 rounded px-1 py-0.5" placeholder="Add a stack: type its name (currency, fragment, essence, card…)" spellcheck="false"
        @keydown.enter="suggestions[0] && add(suggestions[0])">
      <div class="flex justify-end mt-1">
        <button class="ui-btn ui-btn-quiet" :aria-expanded="loopOpen" title="Check a three-way swap on the Currency Exchange" @click="loopOpen = !loopOpen">
          <i class="fas fa-sync-alt mr-1" />{{ loopOpen ? 'Hide the swap loop' : 'Swap loop' }}</button>
        <button class="ui-btn ui-btn-quiet" :aria-expanded="pasteOpen" @click="pasteOpen = !pasteOpen">
          <i class="fas fa-paste mr-1" />{{ pasteOpen ? 'Hide the list box' : 'Paste a list' }}</button>
      </div>
      <!-- Deathloom fork (idea 22): three-way swap on the Currency Exchange -->
      <div v-if="loopOpen" class="mt-1 rounded bg-gray-900 p-1 flex flex-col gap-1">
        <div class="text-gray-400">Type three currencies and what the Currency Exchange gives for each swap, as you give : you get (like 1:180).</div>
        <datalist id="swap-loop-names">
          <option v-for="n of loopNames" :key="n" :value="n" />
        </datalist>
        <div v-for="(leg, i) of loopLegs" :key="i" class="flex items-center gap-1">
          <input :value="loop.names[i]" list="swap-loop-names" class="flex-1 min-w-0 bg-gray-800 rounded px-1" :placeholder="['First currency', 'Second currency', 'Third currency'][i]" spellcheck="false"
            @change="setLoop('names', i, ($event.target as HTMLInputElement).value)">
          <i class="fas fa-arrow-right text-gray-600" />
          <span class="w-28 truncate text-gray-400" :title="leg.to">{{ leg.to || '…' }}</span>
          <input :value="loop.rates[i]" class="w-16 bg-gray-800 rounded px-1" placeholder="1:180"
            :class="loop.rates[i] && leg.rate == null ? 'text-red-400' : ''"
            :title="`How many ${leg.to || 'of the next one'} you get, as you give : you get`"
            @change="setLoop('rates', i, ($event.target as HTMLInputElement).value)">
          <span class="w-24 text-right" :class="leg.pct == null ? 'text-gray-600' : leg.pct >= 3 ? 'text-green-400' : leg.pct <= -3 ? 'text-red-400' : 'text-gray-400'"
            :title="leg.fair != null ? `poe.ninja ratio: 1:${niceRate(leg.fair)}` : 'No poe.ninja price for one of these'">
            {{ leg.pct == null ? '–' : Math.abs(leg.pct) < 3 ? 'like poe.ninja' : `${leg.pct > 0 ? '+' : ''}${Math.round(leg.pct)}% vs ninja` }}</span>
        </div>
        <div :class="loopRes.pct == null ? 'text-gray-500' : loopRes.pct >= 0.5 ? 'text-green-400' : loopRes.pct <= -0.5 ? 'text-red-400' : 'text-gray-300'">
          {{ loopLine(loopRes, loop.names[0] || 'of the first') }}</div>
        <div class="text-gray-500">Ratios move fast and big orders fill at worse ones, so check each step before you swap.{{ unit.short === 'ex' ? ' The gold fee is not counted.' : '' }}</div>
      </div>
      <div v-if="pasteOpen" class="mt-1 flex flex-col gap-1">
        <textarea v-model="pasteText" rows="5" class="w-full bg-gray-900 rounded px-1 py-0.5" spellcheck="false"
          placeholder="One stack per line, like: 20x Chaos Orb, Divine Orb x3, Exalted Orb: 40" />
        <div class="flex items-center gap-2">
          <span class="text-gray-500 flex-1 truncate" :title="pasteNote">{{ pasteNote }}</span>
          <button class="ui-btn ui-btn-primary" :disabled="!pastePreview.found.length" @click="addPasted">
            Add {{ pastePreview.found.length || '' }} {{ pastePreview.found.length === 1 ? 'stack' : 'stacks' }}</button>
        </div>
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
      <span class="text-gray-300">Worth:</span>
      <span class="text-yellow-300 text-sm">{{ money(total) }}</span>
      <button v-if="rows.length" class="ui-btn ui-btn-quiet ml-auto" :disabled="!allLine" title="Copy one WTS line with every stack, for trade chat" @click="copy(allLine, 'all')">
        <i :class="copiedKey === 'all' ? 'fas fa-check text-green-400 mr-1' : 'far fa-copy mr-1'" />Copy all</button>
      <button v-if="rows.length" class="ui-btn ui-btn-quiet" :class="{ 'ui-btn-danger': confirmClear }" @click="clearAll">
        {{ confirmClear ? 'Clear all? Click again' : 'Clear' }}</button>
    </div>
    <div class="flex-1 min-h-0 overflow-y-auto px-2">
      <div v-if="!rows.length" class="text-gray-500 py-1">
        Nothing to sell in bulk yet. Add a stack and how many you have: it shows poe.ninja's price as a bulk ratio. Type the ratio the in-game Currency Exchange offers (like 12{{ unit.short }}, 8/div or 40:3) to see which pays more, then copy a WTS line.
      </div>
      <div v-for="r of rows" :key="r.key" class="py-0.5 border-t border-gray-800">
        <div class="flex items-center gap-2">
          <item-icon :name="r.name" :ns="asIconNs(r.listing?.ns)" />
          <span class="flex-1 min-w-0 truncate" :title="r.label">{{ r.label }}</span>
          <input :value="r.qty" type="number" min="1" class="w-14 bg-gray-900 rounded px-1 text-right" title="How many you have"
            @change="edit(r.key, { qty: ($event.target as HTMLInputElement).valueAsNumber })">
          <span class="w-40 truncate text-right" :class="r.ninja != null ? 'text-yellow-300' : 'text-gray-600'" :title="r.ninja != null ? `poe.ninja: ${money(r.ninja)} each` : 'No poe.ninja price'">
            {{ r.ninja != null ? bulkRatio(r.ninja, divine, unit) : '–' }}</span>
          <input :value="r.exchange ?? ''" class="w-20 bg-gray-900 rounded px-1" placeholder="Exchange"
            :class="r.exchange && r.exch == null ? 'text-red-400' : ''"
            :title="`What the in-game Currency Exchange offers: 12${unit.short}, 0.5 div, 8/div, 5/${unit.short} or 40:3 (40 items for 3 ${unit.word})`"
            @change="edit(r.key, { exchange: ($event.target as HTMLInputElement).value.trim() || undefined })">
          <button class="ui-btn ui-btn-quiet" :disabled="!r.line" :title="r.line ? `Copies: ${r.line}` : ''" :aria-label="r.line ? `Copies: ${r.line}` : ''" @click="copy(r.line, r.key)">
            <i :class="copiedKey === r.key ? 'fas fa-check text-green-400' : 'far fa-copy'" /></button>
          <ui-menu :items="rowMenu(r)" align-right button-class="ui-btn-quiet" title="More" />
        </div>
        <div v-if="r.cmp || (r.exchange && r.exch == null)" class="flex gap-2 pl-1 text-gray-500">
          <span v-if="r.exchange && r.exch == null" class="text-red-400">Can't read "{{ r.exchange }}": try 12{{ unit.short }}, 8/div or 40:3</span>
          <template v-else-if="r.cmp">
            <span :class="r.cmp.tone === 'exchange' ? 'text-green-400' : r.cmp.tone === 'ninja' ? 'text-red-400' : ''">{{ r.cmp.text }}</span>
            <span>Exchange {{ bulkRatio(r.exch!, divine, unit) }}</span>
            <span class="ml-auto">{{ bulkTotal(r.ask! * r.qty, divine, unit) }} for all</span>
          </template>
        </div>
        <!-- 22 Dec ideas #26: the ratios you typed for this item before -->
        <div v-if="r.hist" class="flex gap-2 pl-1 text-gray-500 text-xs" title="Exchange ratios you typed for this item before (this PC, this game)">
          <span>You typed before:</span>
          <span v-for="p of r.hist.earlier" :key="p.at">{{ bulkRatio(p.each, divine, unit) }} <span class="text-gray-600">({{ agoShort(p.at) }})</span></span>
          <span v-if="r.hist.changePct" class="ml-auto" :class="r.hist.changePct > 0 ? 'text-green-400' : 'text-red-400'">{{ r.hist.changePct > 0 ? '+' : '' }}{{ r.hist.changePct }}% since the first</span>
        </div>
      </div>
    </div>
    <div class="px-2 py-1 text-gray-500 shrink-0">
      <i class="fas fa-info-circle mr-1" />Prices are poe.ninja's; Exchange is what you type. Copy uses the better of the two. Paste the line in trade chat yourself.
    </div>
  </div>
</template>

<script setup lang="ts">
import { addPoint, historyLine, loadHistory, saveHistory } from './exchange-history'
import ItemIcon from '@/web/ui/ItemIcon.vue'
import { asIconNs } from '@/web/ui/item-icon'
import { gameKey } from '../game-storage'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import type { NinjaListing } from '@/web/background/Prices'
import UiMenu, { type UiMenuItem } from '../ui/UiMenu.vue'
import { useMarket } from './use-market'
import { useCopyFeedback } from '../pob/market'
import { offerUndo } from '../undo/undo'
import { parseRate, loopResult, fairRate, loopLine, parseLoopState, LOOP_KEY, type LoopState } from './swap-loop'
import { loadBulk, saveBulk, parseExchange, bulkRatio, bulkTotal, compareExchange, askEach, wtsLine, parsePastedList, matchPasted, BULK_KEY, type BulkEntry } from './bulk-sell'

const { all, divine, money, open, ninja, unit } = useMarket()
const { copiedKey, copy } = useCopyFeedback()
ninja.queuePricesFetch()

// stackable things: currency-like items and divination cards
const BULK_NS = new Set(['ITEM', 'DIVINATION_CARD'])

const list = ref<BulkEntry[]>(loadBulk())
function onStorage (e: StorageEvent) { if (e.key === gameKey(BULK_KEY)) list.value = loadBulk() }
onMounted(() => window.addEventListener('storage', onStorage))
onUnmounted(() => window.removeEventListener('storage', onStorage))
function setList (l: BulkEntry[]) { list.value = l; saveBulk(l) }
const keyOf = (e: { ns: string, name: string, variant?: string }) => `${e.ns}|${e.name}|${e.variant ?? ''}`

const query = ref('')
const suggestions = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (q.length < 2) return []
  return all.value.filter(it => BULK_NS.has(it.ns) && it.name.toLowerCase().includes(q))
    .sort((a, b) => Number(!a.name.toLowerCase().startsWith(q)) - Number(!b.name.toLowerCase().startsWith(q)) || b.chaos - a.chaos)
    .slice(0, 8)
})
function add (it: NinjaListing) {
  const e: BulkEntry = { ns: it.ns, name: it.name, variant: it.variant, label: [it.name, it.variant].filter(Boolean).join(' · '), qty: 10 }
  if (!list.value.some(x => keyOf(x) === keyOf(e))) setList([...list.value, e])
  query.value = ''
}
// idea 19: paste a list of stacks and price them all at once
const pasteOpen = ref(false)
const pasteText = ref('')
const pastePreview = computed(() => matchPasted(parsePastedList(pasteText.value), all.value.filter(it => BULK_NS.has(it.ns))))
const pasteNote = computed(() => {
  const { found, missed } = pastePreview.value
  if (!found.length && !missed.length) return 'Paste from a stash note, a spreadsheet or trade chat.'
  const parts = [`${found.length} found on poe.ninja`]
  if (missed.length) parts.push(`not found: ${missed.slice(0, 4).join(', ')}${missed.length > 4 ? ` and ${missed.length - 4} more` : ''}`)
  return parts.join('; ')
})
function addPasted () {
  const next = [...list.value]
  for (const { line, listing } of pastePreview.value.found) {
    const e: BulkEntry = { ns: listing.ns, name: listing.name, variant: listing.variant, label: [listing.name, listing.variant].filter(Boolean).join(' · '), qty: line.qty }
    const at = next.findIndex(x => keyOf(x) === keyOf(e))
    if (at >= 0) next[at] = { ...next[at], qty: line.qty }
    else next.push(e)
  }
  setList(next)
  pasteText.value = ''
  pasteOpen.value = false
}
// idea 22: three-way swap loop on the Currency Exchange
const loopOpen = ref(false)
const loop = ref<LoopState>(parseLoopState((() => { try { return localStorage.getItem(gameKey(LOOP_KEY)) } catch { return null } })()))
function setLoop (field: 'names' | 'rates', i: number, value: string) {
  const next: LoopState = { names: [...loop.value.names], rates: [...loop.value.rates] }
  next[field][i] = value.trim().slice(0, 60)
  loop.value = next
  try { localStorage.setItem(gameKey(LOOP_KEY), JSON.stringify(next)) } catch {}
}
const loopNames = computed(() => [unit.value.item, ...all.value.filter(it => it.ns === 'ITEM' && it.name !== unit.value.item).sort((a, b) => b.chaos - a.chaos).map(it => it.name)].slice(0, 80))
function priceOf (name: string): number | null {
  const n = name.trim().toLowerCase()
  if (!n) return null
  if (n === unit.value.item.toLowerCase()) return 1
  return all.value.find(it => it.ns === 'ITEM' && it.name.toLowerCase() === n)?.chaos ?? null
}
const loopLegs = computed(() => [0, 1, 2].map(i => {
  const from = loop.value.names[i]; const to = loop.value.names[(i + 1) % 3]
  return { to, rate: parseRate(loop.value.rates[i]), fair: fairRate(priceOf(from), priceOf(to)), pct: null as number | null }
}).map((l, i, arr) => ({ ...l, pct: loopResult(arr).legs[i].pct })))
const loopRes = computed(() => loopResult(loopLegs.value))
// 22 Dec ideas #26
const xhist = ref(loadHistory())
function agoShort (at: number) {
  const h = Math.round((Date.now() - at) / 3600_000)
  return h < 1 ? 'just now' : h < 36 ? `${h} h ago` : `${Math.round(h / 24)} d ago`
}
const niceRate = (n: number) => n >= 100 ? Math.round(n) : Math.round(n * 100) / 100

function edit (key: string, patch: Partial<BulkEntry>) {
  setList(list.value.map(e => {
    if (keyOf(e) !== key) return e
    const next = { ...e, ...patch }
    if (!Number.isFinite(next.qty) || next.qty < 1) next.qty = e.qty
    next.qty = Math.round(next.qty)
    if (next.exchange) next.exchange = next.exchange.slice(0, 40)
    // 22 Dec ideas #26: keep the ratio you typed, if it reads
    if ('exchange' in patch && next.exchange) {
      const each = parseExchange(next.exchange, divine.value, unit.value)
      if (each != null) { xhist.value = addPoint(loadHistory(), key, each, Date.now()); saveHistory(xhist.value) }
    }
    return next
  }))
}
function remove (key: string) { setList(list.value.filter(e => keyOf(e) !== key)) }
const confirmClear = ref(false)
function clearAll () {
  if (!confirmClear.value) { confirmClear.value = true; setTimeout(() => { confirmClear.value = false }, 3000); return }
  const was = list.value
  offerUndo(`Bulk list cleared (${was.length})`, () => { setList(was) })
  setList([])
  confirmClear.value = false
}

function listingOf (e: BulkEntry): NinjaListing | null {
  if (e.ns === 'ITEM' && e.name === unit.value.item) return null
  return all.value.find(it => it.ns === e.ns && it.name === e.name && (it.variant ?? '') === (e.variant ?? '')) ?? null
}
const rows = computed(() => list.value.map(e => {
  const listing = listingOf(e)
  const ninjaEach = listing?.chaos ?? null
  const exch = parseExchange(e.exchange, divine.value, unit.value)
  const ask = askEach(exch, ninjaEach)
  return {
    ...e,
    key: keyOf(e),
    listing,
    ninja: ninjaEach,
    exch,
    ask,
    cmp: compareExchange(exch, ninjaEach),
    hist: historyLine(xhist.value[keyOf(e)]),
    line: wtsLine([{ label: e.label, qty: e.qty, each: ask }], divine.value, unit.value)
  }
}))
const total = computed(() => rows.value.reduce((a, r) => a + (r.ask ?? 0) * r.qty, 0))
const allLine = computed(() => wtsLine(rows.value.map(r => ({ label: r.label, qty: r.qty, each: r.ask })), divine.value, unit.value))
function rowMenu (r: { key: string, listing: NinjaListing | null }): UiMenuItem[] {
  return [
    { label: 'Open on poe.ninja', icon: 'fas fa-external-link-alt', disabled: !r.listing, action: () => { if (r.listing) open(r.listing.url) } },
    { divider: true },
    { label: 'Remove (sold)', icon: 'fas fa-check', action: () => remove(r.key) }
  ]
}
</script>
