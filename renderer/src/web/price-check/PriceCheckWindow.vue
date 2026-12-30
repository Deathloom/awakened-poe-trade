<template>
  <div
    style="top: 0; left: 0; height: 100%; width: 100%; position: absolute;"
    class="flex grow h-full pointer-events-none" :class="{
    'flex-row': clickPosition === 'stash',
    'flex-row-reverse': clickPosition === 'inventory'
  }">
    <!-- Deathloom fork (W1): instant poe.ninja card beside the item, no trade search -->
    <instant-card v-if="card && cardPos" ref="cardEl" class="pointer-events-auto"
      :style="{ position: 'absolute', left: `${cardPos.x}px`, top: `${cardPos.y}px`, width: `${cardPos.width}px` }"
      :data="card" :hotkey="config.hotkey ? `${config.hotkeyHold} + ${config.hotkey}` : 'The price check key'" :hold="config.hotkeyHold"
      @live="openFull(true)" @details="openFull(false)" @ninja="openNinja">
      <open-as :clipboard="lastClipboard" :item="lastParsed" :position="checkPosition" current="price" @switch="onOpenAs" />
    </instant-card>
    <template v-else>
    <div v-if="!isBrowserShown" class="layout-column shrink-0"
      style="width: var(--game-panel);">
    </div>
    <div id="price-window" class="layout-column shrink-0 text-gray-200 pointer-events-auto" style="width: 28.75rem;">
      <AppTitleBar @close="closePriceCheck" @click="openLeagueSelection" :title="title">
        <ui-popover v-if="stableOrbCost" trigger="click" boundary="#price-window">
          <template #target>
            <button><i class="fas fa-exchange-alt" /> {{ stableOrbCost }}</button>
          </template>
          <template #content>
            <item-quick-price class="text-base"
              :price="{ min: stableOrbCost, max: stableOrbCost, currency: 'chaos' }"
              :item-img="$cur('divine')"
            />
            <div v-for="i in 9" :key="i">
              <div class="pl-1">{{ i / 10 }} div ⇒ {{ Math.round(stableOrbCost * i / 10) }} c</div>
            </div>
          </template>
        </ui-popover>
        <i v-else-if="xchgRateLoading()" class="fas fa-dna fa-spin px-2" />
        <div v-else class="w-8" />
      </AppTitleBar>
      <div class="grow layout-column min-h-0 bg-gray-800">
        <background-info />
        <!-- Deathloom fork (hotkey consolidation): map check, loot filter, board, wiki, … -->
        <div v-if="lastClipboard" class="flex items-center justify-end gap-2 px-2 pt-1">
          <!-- Deathloom fork (Ctrl+D next-press hint): maps, waystones, essences -->
          <check-next-hint class="min-w-0 flex-1" :kind="bagView ? null : (infoView ? infoView.kind : priceKind)" :view="infoView ? 'info' : 'price'" />
          <open-as :clipboard="lastClipboard" :item="lastParsed" :position="checkPosition" :current="bagView ? 'value-bag' : (infoView ? 'info' : 'price')" @switch="onOpenAs" />
        </div>
        <check-position-circle v-if="showCheckPos"
          :position="checkPosition" style="z-index: -1;" />
        <!-- Deathloom fork (Check key toggle): Ctrl+D again on an essence / waystone -->
        <!-- Deathloom fork (backlog #30): Open as… → Add to value bag, or its Direct shortcut -->
        <value-bag v-if="bagView" :last-added="bagAdded" class="m-2" />
        <check-text-info v-else-if="infoView" :clipboard="infoView.text" :kind="infoView.kind" class="m-2" />
        <!-- Deathloom fork (A4): PoE2 items go to the PoE2 price check (renderer/src/poe2) -->
        <poe2-check v-else-if="isPoe2 && poe2Text !== null"
          :clipboard="poe2Text" :advanced-check="advancedCheck" :check-id="poe2CheckId" :initial-search="initialSearch" />
        <template v-else-if="!isPoe2 && item?.isErr()">
          <ui-error-box class="m-4">
            <template #name>{{ t(item.error.name) }}</template>
            <p>{{ t(item.error.message) }}</p>
          </ui-error-box>
          <pre class="bg-gray-900 rounded m-4 overflow-x-hidden p-2">{{ item.error.rawText }}</pre>
          <unknown-item-search v-if="item.error.name === 'item.unknown'" :raw-text="item.error.rawText" />
        </template>
        <template v-else-if="!isPoe2 && item?.isOk()">
          <unidentified-resolver :item="item.value" @identify="handleIdentification($event)" />
          <unid-spread :name="item.value.info.refName" :show="item.value.rarity === 'Unique' && !!item.value.isUnidentified && !!item.value.info.unique" />
          <shopping-flag :names="[item.value.info.refName]" />
          <sold-before :name="item.value.info.refName" />
          <!-- Deathloom fork (W6 rest): Harvest swap worth it? (PoE1 only) -->
          <harvest-swap :name="item.value.info.refName" />
          <!-- Deathloom fork (Content value): Inscribed Ultimatum reward − sacrifice, verdict, risky mods -->
          <inscribed-value v-if="item.value.info.refName === 'Inscribed Ultimatum'" :raw-text="item.value.rawText" />
          <!-- Deathloom fork (W7): map value for your farming goal + poe.ninja price -->
          <map-value v-if="item.value.category === 'Map'" :raw-text="item.value.rawText" game="poe1" :item="item.value" class="mt-2" />
          <drop-info game="poe1" :unique="item.value.rarity === 'Unique'" :name="item.value.info.refName" :base="item.value.info.unique?.base ?? item.value.info.refName" />
          <never-sink-tier game="poe1" :item="item.value" />
          <open-affixes :item="affixItem(item.value)" />
          <weapon-dps v-if="item.value.weaponAS" :name="item.value.info.name" :weapon="{ phys: item.value.weaponPHYSICAL, ele: item.value.weaponELEMENTAL, aps: item.value.weaponAS }" />
          <checked-item v-if="isLeagueSelected"
            :item="item.value" :advanced-check="advancedCheck" :initial-search="initialSearch" />
        </template>
        <div v-if="isBrowserShown" class="bg-gray-900 px-6 py-2 truncate">
          <i18n-t keypath="app.toggle_browser_hint" tag="div">
            <span class="bg-gray-400 text-gray-900 rounded px-1">{{ overlayKey }}</span>
          </i18n-t>
        </div>
      </div>
    </div>
    <!-- Deathloom fork: its own session, apart from the app's (see OverlayWindow.ts) -->
    <webview v-if="isBrowserShown" ref="iframeEl" partition="persist:overlay-browser"
      class="pointer-events-auto flex-1"
      width="100%" height="100%" />
    <div v-else class="layout-column flex-1 min-w-0">
      <div class="flex" :class="{
        'flex-row': clickPosition === 'stash',
        'flex-row-reverse': clickPosition === 'inventory'
      }">
        <related-items v-if="item?.isOk()" class="pointer-events-auto"
          :item="item.value" :click-position="clickPosition" />
        <rate-limiter-state class="pointer-events-auto" />
      </div>
    </div>
    </template>
  </div>
</template>

<script lang="ts">
import { PRICE_CHECK_SPEC } from '../overlay/widget-specs'
import { defineComponent, defineAsyncComponent, inject, PropType, shallowRef, watch, computed, nextTick, provide } from 'vue'
import { Result, ok, err } from 'neverthrow'
import { useI18n } from 'vue-i18n'
import UiErrorBox from '@/web/ui/UiErrorBox.vue'
import UiPopover from '@/web/ui/Popover.vue'
import CheckedItem from './CheckedItem.vue'
import BackgroundInfo from './BackgroundInfo.vue'
import { MainProcess, Host } from '@/web/background/IPC'
import { usePoeninja } from '../background/Prices'
import { rememberPriceCheck } from '../background/price-warmup'
import { useLeagues } from '@/web/background/Leagues'
import { AppConfig } from '@/web/Config'
import { poe1DataReady, withPoe1Data } from '@/assets/data'
import { ItemCategory, ItemRarity, parseClipboard, ParsedItem } from '@/parser'
import RelatedItems from './related-items/RelatedItems.vue'
import ShoppingFlag from './shopping-flag/ShoppingFlag.vue'
import SoldBefore from './shopping-flag/SoldBefore.vue'
import DropInfo from './drop-info/DropInfo.vue'
import NeverSinkTier from './neversink-tier/NeverSinkTier.vue'
import OpenAffixes from './open-affixes/OpenAffixes.vue'
import WeaponDps from './open-affixes/WeaponDps.vue'
import { type AffixItem } from './open-affixes/open-affixes'
import MapValue from '@/web/map-check/MapValue.vue'
import RateLimiterState from './trade/RateLimiterState.vue'
import UnidentifiedResolver from './unidentified-resolver/UnidentifiedResolver.vue'
import UnidSpread from './unidentified-resolver/UnidSpread.vue'
import HarvestSwap from './odd-items/HarvestSwap.vue'
import InscribedValue from '@/web/content-value/InscribedValue.vue'
import UnknownItemSearch from './odd-items/UnknownItemSearch.vue'
import CheckPositionCircle from './CheckPositionCircle.vue'
import AppTitleBar from '@/web/ui/AppTitlebar.vue'
import ItemQuickPrice from '@/web/ui/ItemQuickPrice.vue'
import { PriceCheckWidget, WidgetManager } from '../overlay/interfaces'
import InstantCard from './instant-card/InstantCard.vue'
import { cardRect, type InstantCardData, type Rect } from './instant-card/instant-card'
import { poe1CardData } from './instant-card/poe1-card'
import { cheapFind } from '../market-history/vendor-trash'
import { noteCheap } from '../market-history/loot-filter-store'
import OpenAs from '../item-check/OpenAs.vue'
import CheckNextHint from '../item-check/CheckNextHint.vue'
import { checkView, toggleKind, type CheckView, type ToggleKind } from '@ipc/check-route'
import CheckTextInfo from '../item-check/CheckTextInfo.vue'
import ValueBag from './value-bag/ValueBag.vue'
import { addBagEntry, poe1BagEntry, textBagEntry } from './value-bag/bag-store'

type ParseError = { name: string; message: string; rawText: ParsedItem['rawText'] }

export default defineComponent({
  widget: PRICE_CHECK_SPEC,
  components: {
    // Deathloom fork (A4): loaded only when a PoE2 item is checked
    Poe2Check: defineAsyncComponent(() => import('./Poe2Check.vue')),
    AppTitleBar,
    CheckedItem,
    InstantCard,
    CheckNextHint,
    OpenAs,
    CheckTextInfo,
    ValueBag,
    UnidentifiedResolver,
    UnidSpread,
    HarvestSwap,
    InscribedValue,
    UnknownItemSearch,
    BackgroundInfo,
    RelatedItems,
    ShoppingFlag,
    SoldBefore,
    DropInfo,
    NeverSinkTier,
    OpenAffixes,
    WeaponDps,
    MapValue,
    RateLimiterState,
    CheckPositionCircle,
    ItemQuickPrice,
    UiErrorBox,
    UiPopover
  },
  props: {
    config: {
      type: Object as PropType<PriceCheckWidget>,
      required: true
    }
  },
  setup (props) {
    const wm = inject<WidgetManager>('wm')!
    const { xchgRate, initialLoading: xchgRateLoading, queuePricesFetch } = usePoeninja()

    nextTick(() => {
      props.config.wmWants = 'hide'
      props.config.wmFlags = ['hide-on-blur', 'menu::skip']
    })

    const item = shallowRef<null | Result<ParsedItem, ParseError>>(null)
    const poe2Text = shallowRef<string | null>(null)
    const poe2CheckId = shallowRef(0)
    const advancedCheck = shallowRef(false)
    const checkPosition = shallowRef({ x: 1, y: 1 })

    // Deathloom fork (W1): instant poe.ninja card
    const card = shallowRef<InstantCardData | null>(null)
    const cardPos = shallowRef<Rect | null>(null)
    const cardEl = shallowRef<{ $el: HTMLElement } | null>(null)
    // null = the usual first search; true / false = the card's Live offers / Details
    const initialSearch = shallowRef<boolean | null>(null)
    let lastFrom = { x: 0, y: 0 }
    let poe2Card: typeof import('./instant-card/poe2-card') | null = null
    // Deathloom fork (hotkey consolidation): what the Open as… switch works on
    const lastClipboard = shallowRef('')
    const lastParsed = shallowRef<ParsedItem | null>(null)
    // Deathloom fork (Check key toggle): the last map / waystone / essence checked and its view
    let lastToggle: { text: string, view: CheckView } | null = null
    // Deathloom fork (Ctrl+D next-press hint): the toggle kind of the item priced now
    const priceKind = shallowRef<ToggleKind | null>(null)
    // the second view of an essence / waystone, shown in this window
    const infoView = shallowRef<{ text: string, kind: ToggleKind } | null>(null)
    // Deathloom fork (backlog #30): the value bag shows in this window, in place of the price check
    const bagView = shallowRef(false)
    const bagAdded = shallowRef<string | null>(null)

    // the price window's side of the screen (the map check sits in the same place)
    function sideArea (position: { x: number, y: number }): Rect {
      const width = 28.75 * AppConfig().fontSize
      const screenX = ((position.x - window.screenX) > window.innerWidth / 2)
        ? (window.screenX + window.innerWidth) - wm.poePanelWidth.value - width
        : window.screenX + wm.poePanelWidth.value
      return { x: screenX, y: window.screenY, width, height: window.innerHeight }
    }

    function trackArea (from: { x: number, y: number }, area: Rect) {
      MainProcess.sendEvent({
        name: 'OVERLAY->MAIN::track-area',
        payload: {
          holdKey: props.config.hotkeyHold,
          closeThreshold: 2.5 * AppConfig().fontSize,
          from,
          area,
          dpr: window.devicePixelRatio
        }
      })
    }

    function cardFor (clipboard: string, parsed: ParsedItem | null): InstantCardData | null {
      if (AppConfig().game === 'poe2') {
        if (!poe2Card) {
          // loaded once; this check gets the full window
          import('./instant-card/poe2-card').then(m => { poe2Card = m }).catch(() => {})
          return null
        }
        return poe2Card.poe2CardData(clipboard)
      }
      return parsed ? poe1CardData(parsed) : null
    }

    MainProcess.onEvent('MAIN->CLIENT::item-text', (e) => {
      if (e.target !== 'value-bag') return
      const isPoe2Game = AppConfig().game === 'poe2'
      const parsed = isPoe2Game ? null : parseClipboard(e.clipboard)
      lastClipboard.value = e.clipboard
      lastParsed.value = parsed?.isOk() ? parsed.value : null
      card.value = null
      infoView.value = null
      lastToggle = null
      priceKind.value = null
      item.value = null
      poe2Text.value = null
      bagView.value = true
      checkPosition.value = e.position
      lastFrom = e.position
      advancedCheck.value = e.focusOverlay
      if (Host.isElectron && !e.focusOverlay) trackArea(e.position, sideArea(e.position))
      closeBrowser()
      wm.show(props.config.wmId)

      const add = (res: { entry: ReturnType<typeof textBagEntry>, divRate: number | undefined }) => {
        if (!res.entry) { bagAdded.value = null; return }
        addBagEntry(res.entry, res.divRate)
        bagAdded.value = res.entry.count > 1 ? `${res.entry.count}× ${res.entry.name}` : res.entry.name
      }
      if (!isPoe2Game) {
        add(parsed!.isOk() ? poe1BagEntry(parsed!.value, e.clipboard) : { entry: textBagEntry(e.clipboard, 'chaos'), divRate: undefined })
        return
      }
      const clipboard = e.clipboard
      import('./instant-card/poe2-card')
        .then(m => {
          poe2Card = m
          add(m.poe2BagEntry(clipboard) ?? { entry: textBagEntry(clipboard, 'exalted'), divRate: undefined })
        })
        .catch(() => { add({ entry: textBagEntry(clipboard, 'exalted'), divRate: undefined }) })
    })

    MainProcess.onEvent('MAIN->CLIENT::item-text', function onItemText (e) {
      if (e.target !== 'price-check') return
      // review item 8: the PoE1 item data may still be loading (first item after a switch from PoE2)
      if (AppConfig().game !== 'poe2' && !poe1DataReady()) { withPoe1Data(() => onItemText(e)); return }
      bagView.value = false

      const isPoe2Game = AppConfig().game === 'poe2'
      const parsed = isPoe2Game
        ? null
        : (e.item ? ok(e.item as ParsedItem) : parseClipboard(e.clipboard))
            .andThen(item => (
              (item.category === ItemCategory.Sentinel && item.rarity !== ItemRarity.Unique))
              ? err('item.unknown')
              : ok(item))
            .mapErr(err => ({
              name: `${err}`,
              message: `${err}_help`,
              rawText: e.clipboard
            }))

      // Deathloom fork (Check key toggle, 3 Dec 2026): the Check key prices first. On maps,
      // waystones and essences, the key again on the same item switches to the other view
      // (map mods / essence info) and back. Open as… → Price always prices.
      const parsedItem = parsed?.isOk() ? parsed.value : null
      const kind = toggleKind(isPoe2Game ? 'poe2' : 'poe1', e.clipboard, parsedItem && {
        category: parsedItem.category, rarity: parsedItem.rarity, refName: parsedItem.info.refName
      })
      let showing: CheckView | null = null
      if (kind && lastToggle && lastToggle.text === e.clipboard) {
        if (lastToggle.view === 'price' && props.config.wmWants === 'show') showing = 'price'
        else if (lastToggle.view === 'info' && (kind === 'map'
          ? wm.widgets.value.some(w => w.wmType === 'item-check' && w.wmWants === 'show')
          : props.config.wmWants === 'show' && infoView.value !== null)) showing = 'info'
      }
      const view = e.openAs ? 'price' : checkView(kind, showing)
      lastToggle = kind ? { text: e.clipboard, view } : null
      priceKind.value = view === 'price' ? kind : null
      infoView.value = null
      // essences / waystones: their info in this same window, in place of the price check
      if (view === 'info' && kind !== 'map') {
        card.value = null
        infoView.value = { text: e.clipboard, kind: kind! }
        lastClipboard.value = e.clipboard
        lastParsed.value = parsed?.isOk() ? parsed.value : null
        checkPosition.value = e.position
        lastFrom = e.position
        if (Host.isElectron && !e.focusOverlay) trackArea(e.position, sideArea(e.position))
        closeBrowser()
        wm.show(props.config.wmId)
        return
      }
      if (view === 'info') {
        card.value = null
        wm.hide(props.config.wmId)
        if (Host.isElectron && !e.focusOverlay) trackArea(e.position, sideArea(e.position))
        Host.selfDispatch({ name: 'MAIN->CLIENT::item-text', payload: { ...e, target: 'item-check' } })
        return
      }
      lastClipboard.value = e.clipboard
      lastParsed.value = parsed?.isOk() ? parsed.value : null

      // the card only for the normal key (not the locked one) and only in the app
      const shownCard = (props.config.wmWants === 'show') ? card.value : null
      let nextCard: InstantCardData | null = null
      initialSearch.value = null
      // maps, waystones and essences get the full price check (Ctrl+D again: their other view)
      if (Host.isElectron && !e.focusOverlay && props.config.instantCard && !kind) {
        nextCard = cardFor(e.clipboard, parsed?.isOk() ? parsed.value : null)
        if (nextCard && shownCard && shownCard.key === nextCard.key) {
          // the key again on the same item while its card shows: live offers
          nextCard = null
          initialSearch.value = true
        }
      }
      card.value = nextCard
      lastFrom = e.position
      // backlog #31: cheap finds are offered for hiding in the loot filter
      if (nextCard) {
        const pi = parsed?.isOk() ? parsed.value : null
        const find = cheapFind(pi ? pi.info.refName : nextCard.name, nextCard.each, nextCard.unit,
          // (captured beasts: a filter doesn't name them by the beast)
          pi ? (pi.rarity === ItemRarity.Unique || pi.category === ItemCategory.CapturedBeast) : /^Rarity: Unique$/m.test(e.clipboard))
        if (find) noteCheap(find)
      }

      if (nextCard) {
        const fs = AppConfig().fontSize
        const pos = cardRect(
          { x: e.position.x - window.screenX, y: e.position.y - window.screenY },
          { width: window.innerWidth, height: window.innerHeight },
          { width: 17 * fs, height: 13 * fs },
          1.5 * fs)
        cardPos.value = pos
        trackArea(e.position, { ...pos, x: pos.x + window.screenX, y: pos.y + window.screenY })
        // the card's real height, once drawn
        nextTick(() => {
          const el = cardEl.value?.$el
          if (!el || card.value !== nextCard) return
          const r = el.getBoundingClientRect()
          trackArea(e.position, { x: r.x + window.screenX, y: r.y + window.screenY, width: r.width, height: r.height })
        })
      } else if (Host.isElectron && !e.focusOverlay) {
        // everything in CSS pixels
        trackArea(e.position, sideArea(e.position))
      }
      closeBrowser()
      wm.show(props.config.wmId)
      checkPosition.value = e.position
      advancedCheck.value = e.focusOverlay

      // Deathloom fork (A4): PoE2 items are parsed by Poe2Check.vue
      if (isPoe2Game) {
        item.value = null
        poe2Text.value = e.clipboard
        poe2CheckId.value += 1
        return
      }
      poe2Text.value = null

      item.value = parsed!

      if (item.value.isOk()) {
        queuePricesFetch()
        rememberPriceCheck('poe1')
      }
    })

    // the card's buttons: the player is on the card, so keep the window up
    // until they click back into the game (as with the locked key)
    function openFull (search: boolean) {
      initialSearch.value = search
      card.value = null
      trackArea(lastFrom, { x: window.screenX, y: window.screenY, width: window.innerWidth, height: window.innerHeight })
    }

    // Open as… picked another card: keep the overlay up while the player is on it
    function onOpenAs () {
      card.value = null
      trackArea(lastFrom, { x: window.screenX, y: window.screenY, width: window.innerWidth, height: window.innerHeight })
      wm.hide(props.config.wmId)
    }

    function openNinja () {
      if (card.value) window.open(card.value.url)
    }

    function handleIdentification (identified: ParsedItem) {
      item.value = ok(identified)
    }

    MainProcess.onEvent('MAIN->OVERLAY::hide-exclusive-widget', () => {
      wm.hide(props.config.wmId)
    })

    watch(() => props.config.wmWants, (state) => {
      if (state === 'hide') {
        closeBrowser()
      }
    })

    const leagues = useLeagues()
    const title = computed(() => leagues.selectedId.value || 'Orbhoarder')
    const stableOrbCost = computed(() => (xchgRate.value) ? Math.round(xchgRate.value) : null)
    const isBrowserShown = computed(() => props.config.wmFlags.includes('has-browser'))
    const overlayKey = computed(() => AppConfig().overlayKey)
    const showCheckPos = computed(() => wm.active.value && props.config.showCursor)
    const isLeagueSelected = computed(() => Boolean(leagues.selectedId.value))
    const isPoe2 = computed(() => AppConfig().game === 'poe2')
    const clickPosition = computed(() => {
      if (isBrowserShown.value) {
        return 'inventory'
      } else {
        return checkPosition.value.x > (window.screenX + window.innerWidth / 2)
          ? 'inventory'
          : 'stash'
          // or {chat, vendor, center of screen}
      }
    })

    watch(isBrowserShown, (isShown) => {
      if (isShown) {
        wm.setFlag(props.config.wmId, 'hide-on-blur', false)
        wm.setFlag(props.config.wmId, 'invisible-on-blur', true)
      } else {
        wm.setFlag(props.config.wmId, 'invisible-on-blur', false)
        wm.setFlag(props.config.wmId, 'hide-on-blur', true)
      }
    })

    watch(leagues.error, (value) => {
      if (value === null) {
        closeBrowser()
      }
    })

    function closePriceCheck () {
      if (isBrowserShown.value || !Host.isElectron) {
        wm.hide(props.config.wmId)
      } else {
        Host.sendEvent({ name: 'OVERLAY->MAIN::focus-game', payload: undefined })
      }
    }

    function openLeagueSelection () {
      const settings = wm.widgets.value.find(w => w.wmType === 'settings')!
      wm.setFlag(settings.wmId, `settings::widget=${props.config.wmId}`, true)
      wm.show(settings.wmId)
    }

    const iframeEl = shallowRef<HTMLIFrameElement | null>(null)

    function showBrowser (url: string) {
      wm.setFlag(props.config.wmId, 'has-browser', true)
      nextTick(() => {
        iframeEl.value!.src = url
      })
    }

    function closeBrowser () {
      wm.setFlag(props.config.wmId, 'has-browser', false)
    }

    provide<(url: string) => void>('builtin-browser', showBrowser)

    const { t } = useI18n()

    // idea D7: what the open prefix / suffix chip reads
    function affixItem (it: ParsedItem): AffixItem {
      return { rarity: it.rarity, category: it.category, isUnidentified: it.isUnidentified, isCorrupted: !!it.isCorrupted, isMirrored: it.isMirrored, isUnmodifiable: it.isUnmodifiable, mods: it.newMods.map(m => ({ type: m.info.type, generation: m.info.generation })) }
    }
    return {
      affixItem,
      t,
      clickPosition,
      isBrowserShown,
      iframeEl,
      closePriceCheck,
      title,
      stableOrbCost,
      xchgRateLoading,
      showCheckPos,
      checkPosition,
      item,
      advancedCheck,
      handleIdentification,
      overlayKey,
      isLeagueSelected,
      isPoe2,
      poe2Text,
      poe2CheckId,
      openLeagueSelection,
      card,
      cardPos,
      cardEl,
      initialSearch,
      openFull,
      openNinja,
      onOpenAs,
      infoView,
      bagView,
      bagAdded,
      priceKind,
      lastClipboard,
      lastParsed
    }
  }
})
</script>
