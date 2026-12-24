<template>
  <!-- Deathloom fork: trade companion body (used by the overlay widget and the HUD window) -->
  <div class="widget-default-style flex flex-col text-gray-200 leading-tight text-sm"
    :style="fill ? { width: '100%', height: '100%' } : compact ? { width: 'var(--hud-w, 24rem)', maxHeight: 'var(--hud-h, 32rem)' } : { width: '24rem', maxHeight: '70vh' }">
    <div class="flex items-center gap-x-2 px-2 py-1 bg-gray-900 rounded-t shrink-0">
      <span class="text-gray-500 shrink-0" title="Trade whispers as they arrive, with chat buttons, and a ledger of what you bought and sold"><i class="fas fa-handshake mr-1" />Whispers and ledger</span>
      <div class="flex gap-px shrink-0">
        <button v-for="t of TABS" :key="t.key" class="ui-tab"
          :class="{ 'ui-tab-on': tab === t.key }"
          @click="tab = t.key">{{ t.label }}<span v-if="t.key === 'trades' && openTrades.length" class="text-yellow-400"> {{ openTrades.length }}</span></button>
      </div>
      <button v-if="tab === 'trades' && openTrades.length > 1" class="ui-btn ui-btn-quiet text-xs shrink-0" :aria-pressed="byValue"
        :title="byValue ? 'Offers to buy from you, worth most first (poe.ninja rates). Click for newest first.' : 'Newest first. Click to put the offers worth most first.'"
        @click="toggleByValue">{{ byValue ? 'Worth most first' : 'Newest first' }}</button>
      <span class="ml-auto text-xs text-gray-500" :title="modeHelp">{{ mode === 'send' ? 'buttons send to chat' : 'buttons copy' }}</span>
    </div>

    <!-- compact (HUD window): an empty whisper list collapses to the header line -->
    <div v-if="tab === 'trades' && !(compact && !openTrades.length)" class="overflow-y-auto min-h-0 p-1 lg-stagger">
      <div v-if="!openTrades.length" class="p-1 text-gray-500">
        No trade whispers yet. They show up here as they arrive (read from Client.txt).
      </div>
      <div v-for="t of shownTrades" :key="t.id" class="rounded mb-1 p-1"
        :class="t.direction === 'from' ? 'bg-gray-900' : 'bg-gray-800'">
        <div class="flex items-baseline gap-x-2">
          <i class="fas shrink-0" :class="t.direction === 'from' ? 'fa-arrow-down text-green-500' : 'fa-arrow-up text-blue-400'"
            :title="t.direction === 'from' ? 'Someone wants to buy from you' : 'You whispered a seller'" />
          <span class="font-semibold truncate" :title="t.char">{{ t.char }}</span>
          <span v-if="inArea.has(t.char)" class="text-green-400 text-xs shrink-0">in your area</span>
          <span class="ml-auto text-gray-500 text-xs shrink-0">{{ ago(t.at) }}</span>
          <button class="ui-btn ui-btn-quiet shrink-0" title="Remove" aria-label="Remove" @click="dismiss(t.id)"><i class="fas fa-times" /></button>
        </div>
        <div class="flex items-center gap-x-1.5 min-w-0">
          <item-icon :name="t.item" whisper size="w-6 h-6" />
          <div class="truncate" :title="t.item">{{ t.item }}</div>
        </div>
        <div class="flex items-center gap-x-2 text-xs text-gray-400">
          <span class="text-yellow-300 inline-flex items-center gap-x-0.5"><item-icon :name="currencyItemName(parsePrice(t.price)?.currency)" ns="ITEM" size="w-4 h-4" />{{ t.price }}</span>
          <span v-if="t.tab">tab "{{ t.tab.name }}" · left {{ t.tab.left }}, top {{ t.tab.top }}</span>
        </div>
        <div v-if="t.direction === 'from' && (checks.get(t.id)?.market || checks.get(t.id)?.sold)" class="flex flex-wrap items-center gap-x-2 text-xs">
          <span v-if="checks.get(t.id)?.market" class="rounded px-1"
            :class="{ 'bg-green-900 text-green-300': checks.get(t.id)!.market!.fairness === 'above', 'bg-gray-700 text-gray-200': checks.get(t.id)!.market!.fairness === 'fair', 'bg-red-900 text-red-200': checks.get(t.id)!.market!.fairness === 'below' }"
            title="The offer against poe.ninja's price for this item, at today's currency rates">{{ fairnessText(checks.get(t.id)!.market) }}</span>
          <span v-if="checks.get(t.id)?.sold" class="text-gray-400" title="From your ledger">{{ checks.get(t.id)!.sold }}</span>
        </div>
        <div v-if="t.message" class="text-xs text-gray-500 truncate" :title="t.message">"{{ t.message }}"</div>
        <!-- 100 ideas #7: no answer to your buy whisper yet -->
        <div v-if="waitHint(t, now, sellers)" class="text-xs text-yellow-400" title="Sellers who answer at all usually do within a minute or two"><i class="fas fa-hourglass-half mr-1" />{{ waitHint(t, now, sellers) }}</div>
        <div class="flex flex-wrap gap-1 pt-1">
          <template v-if="t.direction === 'from'">
            <button v-for="b of SELL_BUTTONS" :key="b.label" class="ui-btn"
              :title="b.cmd(t.char)" @click="press(t, b.cmd(t.char), b.key)">
              <i v-if="pressed === t.id + b.key" class="fas fa-check text-green-400" /> {{ b.label }}</button>
          </template>
          <template v-else>
            <button v-for="b of BUY_BUTTONS" :key="b.label" class="ui-btn"
              :title="b.cmd(t.char)" @click="press(t, b.cmd(t.char), b.key)">
              <i v-if="pressed === t.id + b.key" class="fas fa-check text-green-400" /> {{ b.label }}</button>
          </template>
          <button v-for="(q, i) of quickFor(t)" :key="'q' + i" class="ui-btn ui-btn-quiet border border-gray-600"
            :title="fillQuick(q.text, t)" @click="press(t, fillQuick(q.text, t), 'q' + i)">
            <i v-if="pressed === t.id + 'q' + i" class="fas fa-check text-green-400" /> {{ q.label }}</button>
        </div>
      </div>
      <div v-if="!compact" class="px-1 pt-1 text-xs text-gray-600">{{ modeHelp }}
        <button v-if="canEdit" class="ml-1 ui-btn ui-btn-quiet" :class="{ 'ui-btn-on': editing }" @click="editing = !editing">{{ editing ? 'Done' : 'Your own buttons…' }}</button>
      </div>
      <div v-if="editing" class="m-1 p-2 rounded bg-gray-900 text-sm">
        <div class="text-gray-500 mb-1">Your own chat buttons (up to {{ MAX_QUICK }}). In the text, {name} = the other player, {item}, {price}. Start with @{name} to whisper, or / for a command.</div>
        <div v-for="(q, i) of quick" :key="i" class="flex gap-1 mb-1 items-center">
          <input v-model="q.label" class="rounded px-1 w-20" maxlength="20" placeholder="Label" />
          <input v-model="q.text" class="rounded px-1 flex-1 min-w-0" :maxlength="MAX_TEXT" placeholder="@{name} …" />
          <select v-model="q.for" class="rounded px-1">
            <option value="sell">selling</option>
            <option value="buy">buying</option>
            <option value="both">both</option>
          </select>
          <button class="ui-btn ui-btn-quiet" title="Remove" aria-label="Remove" @click="quick.splice(i, 1)"><i class="fas fa-times" /></button>
        </div>
        <div class="flex gap-2 mt-1">
          <button class="btn" :disabled="quick.length >= MAX_QUICK" @click="quick.push({ label: '', text: '@{name} ', for: 'sell' })">Add</button>
          <button v-if="!quick.length" class="btn" @click="quick.push(...QUICK_EXAMPLES.map(q => ({ ...q })))">Add examples</button>
          <button class="btn" @click="saveQuick">Save</button>
        </div>
      </div>
    </div>

    <div v-else class="overflow-y-auto min-h-0 p-1">
      <div class="px-1 pb-1 text-xs text-gray-500">
        A trade counts when the log says "Trade accepted." while the other player is in your area.
        Prices are the listed prices from the whisper. League: {{ ledgerLeague || 'unknown' }}.
      </div>
      <div class="grid grid-cols-2 gap-x-2 px-1 pb-2">
        <div>
          <div class="text-xs uppercase text-gray-500">Sold</div>
          <div v-for="(v, cur) of totals.sold" :key="cur" class="text-green-400">{{ fmt(v) }} {{ cur }}</div>
          <div v-if="!Object.keys(totals.sold).length" class="text-gray-600">nothing yet</div>
        </div>
        <div>
          <div class="text-xs uppercase text-gray-500">Bought</div>
          <div v-for="(v, cur) of totals.bought" :key="cur" class="text-red-300">{{ fmt(v) }} {{ cur }}</div>
          <div v-if="!Object.keys(totals.bought).length" class="text-gray-600">nothing yet</div>
        </div>
      </div>
      <!-- 100 ideas #5, #12: the ledger summed up by week or by kind of item -->
      <div class="flex items-center gap-1 px-1 pb-1 text-xs">
        <button v-for="v of LEDGER_VIEWS" :key="v.key" class="ui-btn ui-btn-quiet px-1 py-0" :class="{ 'ui-btn-on': ledgerView === v.key }" :title="v.hint" @click="ledgerView = v.key">{{ v.label }}</button>
        <span v-if="ledgerView !== 'list'" class="ml-auto text-gray-500" title="Each trade's price at today's poe.ninja rates">in {{ baseUnit }}, today's rates</span>
        <!-- 100 ideas #72 -->
        <button class="ui-btn ui-btn-quiet px-1 py-0" :class="{ 'ml-auto': ledgerView === 'list' }" title="Copy this view as a table (tab-separated) for Discord, Excel or Sheets" @click="copyLedger"><i class="fas mr-1" :class="ledgerCopied ? 'fa-check text-green-400' : 'fa-copy'" />{{ ledgerCopied ? 'Copied' : 'Copy' }}</button>
      </div>
      <table v-if="ledgerView === 'week'" class="w-full text-xs px-1">
        <tr class="text-gray-500"><th class="text-left font-normal pl-1">Week</th><th class="text-left font-normal">League</th><th class="text-right font-normal">Trades</th><th class="text-right font-normal">Sold</th><th class="text-right font-normal">Bought</th><th class="text-right font-normal pr-1">Net</th></tr>
        <tr v-for="w of ledgerWeeks" :key="w.start + w.league" class="border-t border-gray-800">
          <td class="pl-1">{{ w.week }}</td>
          <td class="text-gray-400 truncate max-w-0 w-1/4">{{ w.league }}</td>
          <td class="text-right" :title="w.unpriced ? `${w.unpriced} with no known price` : ''">{{ w.trades }}<span v-if="w.unpriced" class="text-gray-500">*</span></td>
          <td class="text-right text-green-400">{{ money(w.sold) }}</td>
          <td class="text-right text-red-300">{{ money(w.bought) }}</td>
          <td class="text-right pr-1" :class="w.net < 0 ? 'text-red-400' : 'text-yellow-300'">{{ money(w.net) }}</td>
        </tr>
        <tr v-if="!ledgerWeeks.length"><td colspan="6" class="text-gray-600 pl-1">nothing yet</td></tr>
      </table>
      <table v-else-if="ledgerView === 'kind'" class="w-full text-xs px-1">
        <tr class="text-gray-500"><th class="text-left font-normal pl-1">Kind</th><th class="text-right font-normal">Trades</th><th class="text-right font-normal">Sold</th><th class="text-right font-normal">Bought</th><th class="text-right font-normal pr-1">Net</th></tr>
        <tr v-for="k of ledgerKinds" :key="k.kind" class="border-t border-gray-800">
          <td class="pl-1">{{ k.label }}</td>
          <td class="text-right" :title="k.unpriced ? `${k.unpriced} with no known price` : ''">{{ k.trades }}<span v-if="k.unpriced" class="text-gray-500">*</span></td>
          <td class="text-right text-green-400">{{ money(k.sold) }}</td>
          <td class="text-right text-red-300">{{ money(k.bought) }}</td>
          <td class="text-right pr-1" :class="k.net < 0 ? 'text-red-400' : 'text-yellow-300'">{{ money(k.net) }}</td>
        </tr>
        <tr v-if="!ledgerKinds.length"><td colspan="5" class="text-gray-600 pl-1">nothing yet</td></tr>
      </table>
      <div v-for="e of (ledgerView === 'list' ? ledgerForLeague.slice().reverse() : [])" :key="e.id" class="flex gap-x-2 px-1">
        <span class="shrink-0" :class="e.direction === 'from' ? 'text-green-400' : 'text-red-300'">{{ e.direction === 'from' ? '+' : '−' }}{{ e.price }}</span>
        <span class="truncate flex-1" :title="e.item">{{ e.item }}</span>
        <span class="text-gray-500 text-xs shrink-0">{{ e.char }}</span>
        <button class="ui-btn ui-btn-quiet shrink-0" title="Remove from ledger" aria-label="Remove from ledger" @click="removeLedger(e.id)"><i class="fas fa-times" /></button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import ItemIcon from '@/web/ui/ItemIcon.vue'
import { currencyItemName } from '@/web/ui/item-icon'
import { parsePrice } from './sold-history'
import { useNow } from '@/web/ui/use-now'
import { computed, onUnmounted, ref, shallowRef, watch } from 'vue'
import { Host } from '@/web/background/IPC'
import { AppConfig, saveConfig } from '@/web/Config'
import { parseLogLine, type LogEvent } from './game-log'
import { runChat, chatMode } from './chat'
import { cleanQuick, fillQuick, QUICK_EXAMPLES, MAX_QUICK, MAX_TEXT, type QuickWhisper } from './quick-whispers'
import { IS_HUD } from '@/web/hud/is-hud'
import { addPrice, type TradeEntry, loadLedger, saveLedger, appendToLedger, onLedgerChange } from './ledger'
import { ledgerByKind, ledgerByWeek, kindOfType, type LedgerKind } from './ledger-summary'
import { toTsv } from '../format/numbers'
import { loadSellers, waitHint, SELLER_KEY } from './seller-memory'
import { gameKey } from '../game-storage'
import { loadSellList, saveSellList, tickSold } from '../market-history/market-tools'
import { logNotice } from '../notice-log/notice-log'
import { usePoeninja } from '@/web/background/Prices'
import { offerValue, sortOffers, checkOffer, fairnessText, nameCandidates, type OfferCheck } from './offer-value'

// fill: take the whole space (desktop window)
defineProps<{ compact?: boolean, fill?: boolean }>()
const emit = defineEmits<{ (e: 'incoming' | 'empty'): void }>()

const TABS = [{ key: 'trades', label: 'Whispers' }, { key: 'ledger', label: 'Ledger' }] as const
const tab = ref<'trades' | 'ledger'>('trades')

const SELL_BUTTONS = [
  { key: 'inv', label: 'Invite', cmd: (c: string) => `/invite ${c}` },
  { key: 'trade', label: 'Trade', cmd: (c: string) => `/tradewith ${c}` },
  { key: 'ty', label: 'Thanks', cmd: (c: string) => `@${c} ty, gl!` },
  { key: 'kick', label: 'Kick', cmd: (c: string) => `/kick ${c}` },
  { key: 'sold', label: 'Sold', cmd: (c: string) => `@${c} sorry, already sold` },
  { key: 'busy', label: 'Busy', cmd: (c: string) => `@${c} in a map, will invite after` }
]
const BUY_BUTTONS = [
  { key: 'ho', label: 'Hideout', cmd: (c: string) => `/hideout ${c}` },
  { key: 'ty', label: 'Thanks', cmd: (c: string) => `@${c} ty!` }
]

// Deathloom fork: the whisper list is shared by every window that shows it
// (overlay or HUD, Orbhoarder window) through localStorage, so Sold / dismiss
// in one window closes the trade everywhere, and a window opened later still
// shows the open trades. Entries older than 3 h are dropped.
const TRADES_KEY = 'deathloom.trades-open.v1'
const MAX_AGE = 3 * 60 * 60_000
function loadTrades (): TradeEntry[] {
  try {
    const list = JSON.parse(localStorage.getItem(TRADES_KEY) || '[]') as TradeEntry[]
    const cutoff = Date.now() - MAX_AGE
    return Array.isArray(list) ? list.filter(t => t && typeof t.id === 'string' && t.at > cutoff).slice(0, 30) : []
  } catch { return [] }
}
function saveTrades (list: TradeEntry[]) {
  try { localStorage.setItem(TRADES_KEY, JSON.stringify(list.slice(0, 30))) } catch {}
}
// change the newest stored list and save it
function updateTrades (fn: (list: TradeEntry[]) => void) {
  const list = loadTrades()
  fn(list)
  trades.value = list
  saveTrades(list)
}

const trades = ref<TradeEntry[]>(loadTrades())
const inArea = ref(new Set<string>())
const pressed = ref<string | null>(null)
const ledger = shallowRef<TradeEntry[]>(loadLedger())
const ledgerLeague = ref('')
let lastActiveId: string | null = null

const mode = computed(() => chatMode())
const modeHelp = computed(() => mode.value === 'send'
  ? 'Each click sends one command to game chat (Settings → Chat and search keys → Chat buttons).'
  : 'Each click copies the command: press Enter in game, Ctrl+V, Enter. To send directly, change Chat buttons in Settings → Chat and search keys.')

const openTrades = computed(() => trades.value.filter(t => !t.done))

// Deathloom fork (ideas 11 and 12): offers by value, with a fairness chip
const ninja = usePoeninja()
onUnmounted(ninja.keepPricesFresh())
const BY_VALUE_KEY = 'deathloom.trades-by-value'
const byValue = ref(localStorage.getItem(BY_VALUE_KEY) !== '0')
function toggleByValue () {
  byValue.value = !byValue.value
  try { localStorage.setItem(BY_VALUE_KEY, byValue.value ? '1' : '0') } catch {}
}
function rateOf (name: string): number | undefined {
  return ninja.findPriceByQuery({ ns: 'ITEM', name, variant: undefined })?.chaos
}
function marketEach (item: string): number | undefined {
  for (const name of nameCandidates(item)) {
    for (const ns of ['ITEM', 'UNIQUE']) {
      const hit = ninja.findPriceByQuery({ ns, name, variant: undefined })
      if (hit?.chaos) return hit.chaos
    }
  }
  return undefined
}
const values = computed(() => {
  if (ninja.dbVersion.value < 0) return new Map<string, number | undefined>()
  const base = AppConfig().game === 'poe2' ? 'Exalted Orb' : 'Chaos Orb'
  const m = new Map<string, number | undefined>()
  for (const t of openTrades.value) m.set(t.id, offerValue(t.price, base, rateOf))
  return m
})
const checks = computed(() => {
  const m = new Map<string, OfferCheck>()
  for (const t of openTrades.value) {
    if (t.direction === 'from') m.set(t.id, checkOffer(t, values.value.get(t.id), marketEach(t.item), ledger.value))
  }
  return m
})
const shownTrades = computed(() => byValue.value ? sortOffers(openTrades.value, t => values.value.get(t.id)) : openTrades.value)
// the last open trade was dealt with (Sold, dismissed, or the trade went through)
watch(() => openTrades.value.length, (n, prev) => { if (n === 0 && prev > 0) emit('empty') })

function handle (e: LogEvent) {
  if (e.type === 'trade') {
    ledgerLeague.value = e.league
    let isNew = false
    updateTrades((list) => {
      // Same player, same item: a repeated whisper, not a new trade
      // (or another window has just added this one)
      const dup = list.find(t => !t.done && t.char === e.char && t.item === e.item && t.direction === e.direction)
      if (dup) {
        isNew = Date.now() - dup.at < 5000
        dup.at = Date.now()
        return
      }
      isNew = true
      list.unshift({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        at: Date.now(),
        direction: e.direction,
        char: e.char,
        item: e.item,
        price: e.price,
        league: e.league,
        tab: e.tab,
        message: e.message
      })
    })
    if (isNew && e.direction === 'from') emit('incoming')
  } else if (e.type === 'joined') {
    inArea.value = new Set(inArea.value).add(e.char)
  } else if (e.type === 'left') {
    const s = new Set(inArea.value); s.delete(e.char); inArea.value = s
  } else if (e.type === 'zone') {
    inArea.value = new Set()
  } else if (e.type === 'tradeResult' && e.accepted) {
    // The trade with someone in the area that was touched last; else the newest such trade
    let doneTrade: TradeEntry | undefined
    updateTrades((list) => {
      const open = list.filter(t => !t.done && inArea.value.has(t.char))
      const last = open.find(t => t.id === lastActiveId)
      doneTrade = last ?? open[0]
      if (doneTrade) doneTrade.done = true
    })
    // (the ledger skips it if another window logged the same trade)
    if (doneTrade) {
      const before = ledger.value.length
      ledger.value = appendToLedger({ ...doneTrade, at: Date.now() })
      // 100 ideas #2: a sale ticks the item off your Sell list (only the window that logged it)
      if (doneTrade.direction === 'from' && ledger.value.length > before) {
        const res = tickSold(loadSellList(), doneTrade.item)
        if (res.ticked) {
          saveSellList(res.list)
          logNotice('whisper', `Sold: ${res.ticked.label}${res.left ? `, ${res.left} left on your Sell list` : ', off your Sell list'}`)
        }
      }
    }
  }
}

const logListener = Host.onEvent('MAIN->CLIENT::game-log', (e) => {
  const lang = AppConfig().language
  for (const line of e.lines) {
    const ev = parseLogLine(line, lang)
    if (ev) handle(ev)
  }
})
const stopLedgerSync = onLedgerChange((list) => { ledger.value = list })
const onTradesStorage = (e: StorageEvent) => { if (e.key === TRADES_KEY) trades.value = loadTrades() }
window.addEventListener('storage', onTradesStorage)
onUnmounted(() => { logListener.abort(); stopLedgerSync(); window.removeEventListener('storage', onTradesStorage) })

// Deathloom fork: your own chat buttons (idea 4); edited where settings can be saved (not the HUD)
const canEdit = !IS_HUD
const editing = ref(false)
const quick = ref<QuickWhisper[]>(cleanQuick(AppConfig().quickWhispers))
const savedQuick = computed(() => cleanQuick(AppConfig().quickWhispers))
function quickFor (t: TradeEntry) {
  const dir = t.direction === 'from' ? 'sell' : 'buy'
  return savedQuick.value.filter(q => q.for === 'both' || q.for === dir)
}
function saveQuick () {
  AppConfig().quickWhispers = cleanQuick(quick.value)
  quick.value = cleanQuick(quick.value)
  saveConfig()
  editing.value = false
}

let pressTimer: ReturnType<typeof setTimeout> | undefined
function press (t: TradeEntry, text: string, key: string) {
  lastActiveId = t.id
  runChat(text)
  pressed.value = t.id + key
  clearTimeout(pressTimer)
  pressTimer = setTimeout(() => { pressed.value = null }, 1500)
  if (key === 'sold') dismiss(t.id)
}

function dismiss (id: string) {
  updateTrades((list) => {
    const t = list.find(x => x.id === id)
    if (t) t.done = true
  })
}

const ledgerForLeague = computed(() => {
  const league = ledgerLeague.value || ledger.value[ledger.value.length - 1]?.league
  return ledger.value.filter(e => !league || e.league === league)
})

const totals = computed(() => {
  const sold: Record<string, number> = {}
  const bought: Record<string, number> = {}
  for (const e of ledgerForLeague.value) addPrice(e.direction === 'from' ? sold : bought, e.price)
  return { sold, bought }
})

// 100 ideas #5, #12: summary views (week: every league; kind: the league shown)
const LEDGER_VIEWS = [
  { key: 'list', label: 'Trades', hint: 'Each trade of this league' },
  { key: 'week', label: 'By week', hint: 'Totals per week (Monday to Sunday) and league' },
  { key: 'kind', label: 'By kind', hint: 'Totals per kind of item for this league: currency, uniques, gems, cards, maps, other' }
] as const
const ledgerView = ref<'list' | 'week' | 'kind'>('list')
const baseUnit = computed(() => AppConfig().game === 'poe2' ? 'exalted' : 'chaos')
const ledgerValue = (e: TradeEntry) => offerValue(e.price, AppConfig().game === 'poe2' ? 'Exalted Orb' : 'Chaos Orb', rateOf)
function ledgerKindOf (e: TradeEntry): LedgerKind {
  for (const name of nameCandidates(e.item)) {
    for (const ns of ['ITEM', 'UNIQUE', 'GEM', 'DIVINATION_CARD']) {
      const hit = ninja.findPriceByQuery({ ns, name, variant: undefined }) as { type?: string } | null
      if (hit) return kindOfType(hit.type)
    }
  }
  return 'other'
}
const ledgerWeeks = computed(() => ledgerView.value === 'week' && ninja.dbVersion.value >= -1 ? ledgerByWeek(ledger.value, ledgerValue) : [])
const ledgerKinds = computed(() => ledgerView.value === 'kind' && ninja.dbVersion.value >= -1 ? ledgerByKind(ledgerForLeague.value, ledgerKindOf, ledgerValue) : [])
function money (n: number) {
  const d = rateOf('Divine Orb')
  if (d && Math.abs(n) >= d) return `${(n / d).toFixed(1)} div`
  return `${Math.round(n)}`
}

// 100 ideas #72: the shown view as a table
const ledgerCopied = ref(false)
function copyLedger () {
  const r = (n: number) => Math.round(n * 100) / 100
  const rows: Array<Array<string | number>> = ledgerView.value === 'week'
    ? [['Week', 'League', 'Trades', `Sold (${baseUnit.value})`, `Bought (${baseUnit.value})`, `Net (${baseUnit.value})`], ...ledgerWeeks.value.map(w => [w.week, w.league, w.trades, r(w.sold), r(w.bought), r(w.net)])]
    : ledgerView.value === 'kind'
      ? [['Kind', 'Trades', `Sold (${baseUnit.value})`, `Bought (${baseUnit.value})`, `Net (${baseUnit.value})`], ...ledgerKinds.value.map(k => [k.label, k.trades, r(k.sold), r(k.bought), r(k.net)])]
      : [['Date', 'Sold or bought', 'Item', 'Price', 'Player', 'League'], ...ledgerForLeague.value.map(e => [new Date(e.at).toLocaleString(), e.direction === 'from' ? 'Sold' : 'Bought', e.item, e.price, e.char, e.league])]
  Host.sendEvent({ name: 'CLIENT->MAIN::write-clipboard', payload: { text: toTsv(rows) } })
  ledgerCopied.value = true
  setTimeout(() => { ledgerCopied.value = false }, 1500)
}

function removeLedger (id: string) {
  ledger.value = loadLedger().filter(e => e.id !== id)
  saveLedger(ledger.value)
}

function fmt (n: number) { return Math.round(n * 100) / 100 }

const now = useNow(15_000)
// 100 ideas #7: who answered your buy whispers (kept by the game log reader)
const sellers = shallowRef(loadSellers())
const onSellerStorage = (e: StorageEvent) => { if (e.key === gameKey(SELLER_KEY)) sellers.value = loadSellers() }
window.addEventListener('storage', onSellerStorage)
watch(now, () => { sellers.value = loadSellers() })
onUnmounted(() => { window.removeEventListener('storage', onSellerStorage) })
function ago (at: number) {
  const s = Math.max(0, Math.round((now.value - at) / 1000))
  if (s < 60) return 'now'
  if (s < 3600) return `${Math.floor(s / 60)}m`
  return `${Math.floor(s / 3600)}h`
}
</script>
