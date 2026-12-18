<template>
  <!-- Deathloom fork (idea 14): a short card over the game when you enter your
       hideout and a Sell or Shopping list price moved. Off by default; read only and
       click-through; Shift+Space to move or hide it. -->
  <Widget :config="config" move-handles="corners" readonly :removable="false" :inline-edit="false" card>
    <div v-if="news" class="widget-default-style p-2 text-xs leading-snug overflow-hidden" style="width: 19rem;">
      <template v-if="news.intro">
        <div class="text-gray-100 font-semibold mb-1"><i class="fas fa-home mr-1 text-gray-400" />Hideout card is on</div>
        <div v-if="news.intro.watched" class="text-gray-300">Watching {{ news.intro.watched }} {{ news.intro.watched === 1 ? 'item' : 'items' }} on your Sell and Shopping lists. This card comes back here when one of them drops 15% or more on poe.ninja.</div>
        <div v-else class="text-gray-300">Your Sell and Shopping lists are empty, so there's nothing to watch yet. Add items under Market → Sell or Shopping.</div>
      </template>
      <div v-else class="text-gray-100 font-semibold mb-1"><i class="fas fa-home mr-1 text-gray-400" />Since you last looked</div>
      <div v-if="news.drops.length">
        <div class="text-gray-300">Sell list: price dropped</div>
        <div v-for="m of news.drops" :key="m.key" class="flex gap-2">
          <span class="flex-1 truncate">{{ m.label }}</span>
          <span class="text-gray-500">{{ money(m.from) }} → </span><span class="text-red-300">{{ money(m.to) }}</span>
        </div>
      </div>
      <div v-if="news.cheaper.length" :class="news.drops.length ? 'mt-1' : ''">
        <div class="text-gray-300">Shopping list: cheaper now</div>
        <div v-for="m of news.cheaper" :key="m.key" class="flex gap-2">
          <span class="flex-1 truncate">{{ m.label }}</span>
          <span class="text-gray-500">{{ money(m.from) }} → </span><span class="text-green-300">{{ money(m.to) }}</span>
        </div>
      </div>
      <div class="text-gray-600 mt-1">poe.ninja prices. Off: Settings → Panels → Hideout card.</div>
    </div>
  </Widget>
</template>

<script lang="ts">
import { HIDEOUT_NEWS_SPEC } from '../overlay/widget-specs'
import type { Widget as WidgetT, Anchor } from '../overlay/widgets'

export default {
  widget: HIDEOUT_NEWS_SPEC
}
</script>

<script setup lang="ts">
import { inject, onUnmounted, ref, watch } from 'vue'
import { Host } from '@/web/background/IPC'
import { AppConfig } from '@/web/Config'
import { parseLogLine } from './game-log'
import { isMapArea } from './play-session'
import { useMarket } from '../market-history/use-market'
import { loadSellList, SELL_KEY, BUY_KEY, type SellEntry } from '../market-history/market-tools'
import {
  hideoutNews, hasNews, nextSnap, dueToShow, isHideoutArea, hideoutCardOn, loadSnap, saveSnap, lastShown, markShown,
  introNews, introSeen, markIntroSeen, HIDEOUT_CARD_ON_KEY, type HideoutNews, type PricedEntry
} from './hideout-news'
import Widget from '../overlay/Widget.vue'
import type { WidgetManager } from '../overlay/interfaces'

const props = defineProps<{ config: WidgetT & { anchor: Anchor } }>()
const wm = inject<WidgetManager>('wm')!
const { all, money, ninja } = useMarket()

const SHOW_MS = 25_000
const news = ref<HideoutNews | null>(null)
let applied: 'show' | 'hide' = 'hide'
let hideTimer: ReturnType<typeof setTimeout> | undefined

function set (want: 'show' | 'hide') {
  applied = want
  if (want === 'show' && props.config.wmWants !== 'show') wm.bringToTop(props.config.wmId)
  props.config.wmWants = want
}
props.config.wmWants = 'hide'

watch([() => props.config, () => props.config.wmWants], ([config, wants], [oldConfig]) => {
  if (config !== oldConfig) {
    if (config.wmWants !== applied) config.wmWants = applied
    return
  }
  if (wants === 'hide') applied = 'hide'
})

function hide () {
  clearTimeout(hideTimer)
  if (applied === 'show') set('hide')
}

function priced (list: SellEntry[]): PricedEntry[] {
  return list.map(e => {
    const it = all.value.find(x => x.ns === e.ns && x.name === e.name && (x.variant ?? '') === (e.variant ?? ''))
    return { key: `${e.ns}|${e.name}|${e.variant ?? ''}`, label: e.label || e.name, price: it?.chaos ?? null }
  })
}

function show (n: HideoutNews) {
  news.value = n
  set('show')
  clearTimeout(hideTimer)
  hideTimer = setTimeout(hide, SHOW_MS)
}

// set when you entered your hideout before poe.ninja prices had loaded; the check
// runs again as soon as they arrive (while you're still in the hideout)
let pending = false
let inHideout = false

function check () {
  pending = false
  if (!hideoutCardOn()) return
  const intro = !introSeen()
  if (!intro && !dueToShow(lastShown())) return
  ninja.queuePricesFetch()
  if (!all.value.length) { pending = true; return }
  const sell = priced(loadSellList(SELL_KEY))
  const buy = priced(loadSellList(BUY_KEY))
  const snap = loadSnap()
  if (intro) {
    markIntroSeen()
    saveSnap(nextSnap([sell, buy], snap))
    show(introNews(sell.length + buy.length))
    return
  }
  if (!sell.length && !buy.length) return
  const n = hideoutNews(sell, buy, snap)
  const shown = hasNews(n)
  saveSnap(nextSnap([sell, buy], snap, Date.now(), shown))
  if (!shown) return
  markShown()
  show(n)
}

watch(() => all.value.length, (n) => {
  if (n && pending && inHideout) check()
})

const game = () => AppConfig().game === 'poe2' ? 'poe2' : 'poe1'
const sub = Host.onEvent('MAIN->CLIENT::game-log', (e) => {
  for (const line of e.lines) {
    const ev = parseLogLine(line, AppConfig().language, game())
    if (ev?.type !== 'area') continue
    inHideout = isHideoutArea(ev.code)
    if (inHideout) check()
    else {
      pending = false
      if (isMapArea(ev.code) && applied === 'show') hide()
    }
  }
})

function onStorage (e: StorageEvent) {
  if (e.key?.startsWith(HIDEOUT_CARD_ON_KEY) && !hideoutCardOn()) hide()
}
window.addEventListener('storage', onStorage)
onUnmounted(() => {
  sub.abort()
  window.removeEventListener('storage', onStorage)
  clearTimeout(hideTimer)
})
</script>
