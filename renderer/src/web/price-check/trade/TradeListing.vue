<template>
  <div v-if="!error" class="layout-column min-h-0" style="height: auto;">
    <div v-if="item.info.exchangeable" :class="$style.legacyMessage">
      {{ t(':legacy_bulk_xchg_msg') }}
    </div>
    <price-headline :memo-key="memoKey" :share-name="shareName" :ninja-divs="ninjaDivs" :ladder="ladder" :headline="headline" :game="1" :waiting="!list || !ready"
      :empty-text="canValue ? 'Too few priced listings to say what it is worth.' : 'No poe.ninja rate yet, so the listings below are not added up.'" />
    <why-price :stats="stats" />
    <div class="mb-2 flex pl-2">
      <div class="flex items-baseline text-gray-500 mr-2">
        <span class="mr-1">{{ t(':matched') }}</span>
        <span v-if="!list" class="text-gray-600">...</span>
        <span v-else>{{ list.total }}{{ list.inexact ? '+' : '' }}</span>
      </div>
      <online-filter v-if="list" :filters="filters" api="trade" />
      <!-- Deathloom fork (W2): listing quality chips, all from the loaded listings -->
      <button v-if="list" type="button" :class="$style.chip" :title="currencyTitle" @click="stepCurrency">{{ currencyLabel }}</button>
      <span v-if="list && currencyView !== 'all'" class="ml-1 text-gray-500 whitespace-nowrap" :title="'Only the loaded listings are filtered; no new trade search'">{{ shownCount }} of {{ loadedCount }}</span>
      <button v-if="list && fixers.size" type="button" :class="$style.chip" class="ml-1" :aria-pressed="!showFixers"
        :title="showFixers ? 'Hide listings under half the first page\'s middle price again' : 'Listings under half the first page\'s middle price are hidden: likely price fixers. Press to show them.'"
        @click="showFixers = !showFixers">{{ showFixers ? 'Hide' : 'Show' }} {{ fixers.size }} cheap {{ fixers.size === 1 ? 'outlier' : 'outliers' }}</button>
      <span v-if="spread" class="ml-2 whitespace-nowrap font-sans text-xs self-center" :title="spreadTitle">
        <span class="text-gray-500">Low</span> {{ spread.low }}
        <span class="text-gray-500 ml-1">≈</span> {{ spread.mid }}
        <span class="text-gray-500 ml-1">High</span> {{ spread.high }}
      </span>
      <span v-if="liquid" :class="[$style.liquid, $style['liquid-' + liquid.level]]" :title="liquid.title">{{ liquid.label }}</span>
      <div class="flex-1"></div>
      <trade-links v-if="list"
        :get-link="makeTradeLink" />
    </div>
    <div class="layout-column overflow-y-auto overflow-x-hidden">
      <table class="table-stripped w-full">
        <thead>
          <tr class="text-left">
            <th :class="$style.tableHeading">
              <div class="px-2 cursor-pointer whitespace-nowrap" :title="sortTitle" @click="byValue = !byValue">{{ t(':price') }}<span v-if="byValue && canValue" class="ml-1 text-gray-500 font-sans text-xs">by value</span></div>
            </th>
            <th v-if="item.stackSize" :class="$style.tableHeading">
              <div class="px-2">{{ t(':stock') }}</div>
            </th>
            <th v-if="filters.itemLevel" :class="$style.tableHeading">
              <div class="px-2">{{ t(':item_level') }}</div>
            </th>
            <th v-if="item.category === 'Gem'" :class="$style.tableHeading">
              <div class="px-2">{{ t(':gem_level') }}</div>
            </th>
            <th v-if="filters.quality || item.category === 'Gem'" :class="$style.tableHeading">
              <div class="px-2">{{ t(':quality') }}</div>
            </th>
            <th v-if="item.info.refName === `Facetor's Lens`" :class="$style.tableHeading">
              <div class="px-2">{{ t(':stored_experience') }}</div>
            </th>
            <th :class="[$style.tableHeading, { 'w-full': !showSeller }]">
              <div class="pr-2 pl-4">
                <span class="ml-1" style="padding-left: 0.375rem;">{{ t(':listed') }}</span>
              </div>
            </th>
            <th v-if="showSeller" class="w-full" :class="$style.tableHeading">
              <div class="px-2">{{ t(':seller') }}</div>
            </th>
          </tr>
        </thead>
        <tbody style="overflow: scroll;">
          <template v-for="(result, idx) in groupedResults">
            <tr v-if="!result" :key="idx">
              <td colspan="100" class="text-transparent">***</td>
            </tr>
            <tr v-else :key="result.id"
              :class="{ [$style.sameSeller]: hoverSeller != null && result.accountName === hoverSeller && repeatSellers.has(result.accountName), [$style.bait]: bait.has(result.id), [$style.quiet]: !!quietOf(result.ign) }"
              @mouseenter="hoverSeller = result.accountName" @mouseleave="hoverSeller = null">
              <td class="px-2 whitespace-nowrap">
                <span :class="{ 'line-through': result.priceCurrency === 'exalted' }">{{ result.priceAmount }} {{ result.priceCurrency }}</span>
                <span v-if="bait.has(result.id)" :class="$style.baitTag" title="Far under the listings above it (or a whisper-only listing far under the instant buyouts): likely bait from a price fixer">bait?</span>
                <!-- 22 Dec ideas #5 -->
                <span v-if="quietOf(result.ign)" :class="$style.baitTag" :title="quietTitle(quietOf(result.ign)!)">quiet</span>
                <span v-if="result.listedTimes > 2" class="rounded px-1 text-gray-800 bg-gray-400 ml-1 -mr-2"><span class="font-sans">×</span> {{ result.listedTimes }}</span>
                <span v-else-if="!result.hasFee" :class="$style.stashListing">
                  <img :class="$style.stashIcon" src="/icons/stash.svg">
                  <i v-if="!result.hasNote" class="fas fa-question" />
                </span>
              </td>
              <td v-if="item.stackSize" class="px-2 text-right">{{ result.stackSize }}</td>
              <td v-if="filters.itemLevel" class="px-2 whitespace-nowrap text-right">{{ result.itemLevel }}</td>
              <td v-if="item.category === 'Gem'" class="pl-2 whitespace-nowrap">{{ result.level }}</td>
              <td v-if="filters.quality || item.category === 'Gem'" class="px-2 whitespace-nowrap text-blue-400 text-right">{{ result.quality }}</td>
              <td v-if="item.info.refName === `Facetor's Lens`" class="px-2 text-right">{{ result.storedExperience }}</td>
              <td class="pr-2 pl-4 whitespace-nowrap">
                <div class="inline-flex items-center">
                  <div :class="[$style.accountStatus, $style[result.accountStatus]]"></div>
                  <div class="ml-1 font-sans text-xs" :class="$style['age-' + (ageTone(result.indexedAt, now) ?? 'none')]">{{ result.relativeDate }}</div>
                  <span v-if="repeatSellers.has(result.accountName)" :class="$style.sellerRows"
                    :title="`This seller has ${repeatSellers.get(result.accountName)} rows here. Hover a row to light up the others.`"><i class="fas fa-user" /> {{ repeatSellers.get(result.accountName) }}</span>
                </div>
                <span v-if="!showSeller && result.isMine" class="rounded px-1 text-gray-800 bg-gray-400 ml-1">{{ t('You') }}</span>
              </td>
              <td v-if="showSeller" class="px-2 whitespace-nowrap">
                <span v-if="result.isMine" class="rounded px-1 text-gray-800 bg-gray-400">{{ t('You') }}</span>
                <span v-else class="font-sans text-xs" :class="{ [$style.repeatSeller]: repeatSellers.has(result.accountName) }" :title="repeatSellers.has(result.accountName) ? 'This seller has more than one row here' : undefined">{{ showSeller === 'ign' ? result.ign : result.accountName }}</span>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
  </div>
  <ui-error-box v-else>
    <template #name>{{ t(':error') }}</template>
    <p v-if="error.includes('JSON')">{{ t('app.leagues_failed_help') }}</p>
    <p v-else>Error: {{ error }}</p>
    <template #actions>
      <button class="btn" @click="execSearch">{{ t('Retry') }}</button>
      <button class="btn" @click="openTradeLink">{{ t('Browser') }}</button>
    </template>
  </ui-error-box>
</template>

<script lang="ts">
import { defineComponent, computed, watch, PropType, inject, shallowReactive, shallowRef, ref } from 'vue'
import { useI18nNs } from '@/web/i18n'
import UiErrorBox from '@/web/ui/UiErrorBox.vue'
import { requestTradeResultList, requestResults, createTradeRequest, PricingResult, SearchResult } from './pathofexile-trade'
import { getTradeEndpoint } from './common'
import { AppConfig } from '@/web/Config'
import { PriceCheckWidget } from '@/web/overlay/interfaces'
import { ItemFilters, FilterOrGroup } from '../filters/interfaces'
import { ParsedItem } from '@/parser'
import { artificialSlowdown } from './artificial-slowdown'
import OnlineFilter from './OnlineFilter.vue'
import TradeLinks from './TradeLinks.vue'
import { usePoeninja } from '@/web/background/Prices'
import { getDetailsId } from '../trends/getDetailsId'
import { ITEMS_ITERATOR } from '@/assets/data'
import { ageTone, liquidity, sortByValue, findBait, priceFixers, priceSpread, nextCurrencyView, inCurrencyView, repeatSellers as findRepeatSellers, formatValue, CurrencyView, QualityListing } from './listing-quality'
import PriceHeadline from './PriceHeadline.vue'
import WhyPrice from '../why-price/WhyPrice.vue'
import { loadSellers, quietSeller, quietTitle } from '@/web/companion/seller-memory'
import { itemMemoKey } from './last-checked'
import { listingHeadline, sellLadder } from './price-headline'

const slowdown = artificialSlowdown(900)

const SHOW_RESULTS = 20
const API_FETCH_LIMIT = 100
const MIN_NOT_GROUPED = 7
const MIN_GROUPED = 10

function useTradeApi () {
  let searchId = 0
  let collapseMerchant = false
  const error = shallowRef<string | null>(null)
  const searchResult = shallowRef<SearchResult | null>(null)
  const fetchResults = shallowRef<PricingResult[]>([])

  const groupedResults = computed(() => {
    const out: Array<PricingResult & { listedTimes: number }> = []
    for (const result of fetchResults.value) {
      if (result == null) break
      if (out.length === 0 || (result.hasFee && !collapseMerchant)) {
        out.push({ listedTimes: 1, ...result })
        continue
      }
      const existingRes = out.find((added, idx) =>
        (
          added.accountName === result.accountName &&
          added.priceCurrency === result.priceCurrency &&
          added.priceAmount === result.priceAmount
        ) ||
        (
          added.accountName === result.accountName &&
          (out.length - idx) <= 2 // last or prev
        )
      )
      if (existingRes) {
        if (existingRes.stackSize) {
          existingRes.stackSize += result.stackSize!
        } else {
          existingRes.listedTimes += 1
        }
      } else {
        out.push({ listedTimes: 1, ...result })
      }
    }
    return out
  })

  async function search (filters: ItemFilters, stats: FilterOrGroup[]) {
    try {
      searchId += 1
      error.value = null
      searchResult.value = null
      const _fetchResults: PricingResult[] = shallowReactive([])
      fetchResults.value = _fetchResults

      const _searchId = searchId
      const request = createTradeRequest(filters, stats)
      const _searchResult = await requestTradeResultList(request, filters.trade.league)
      if (_searchId !== searchId) {
        return
      }
      searchResult.value = _searchResult
      collapseMerchant = filters.trade.collapseMerchant

      // first two req are parallel, then sequential on demand
      {
        const r1 = (_searchResult.result.length > 0)
          ? requestResults(_searchResult.id, _searchResult.result.slice(0, 10), { accountName: AppConfig().accountName })
              .then(results => { _fetchResults.push(...results) })
          : Promise.resolve()
        const r2 = (_searchResult.result.length > 10)
          ? requestResults(_searchResult.id, _searchResult.result.slice(10, 20), { accountName: AppConfig().accountName })
              .then(results => r1
                .then(() => { _fetchResults.push(...results) }))
          : Promise.resolve()
        await Promise.all([r1, r2])
      }

      let fetched = 20
      async function fetchMore (): Promise<void> {
        if (_searchId !== searchId) return
        const totalGrouped = groupedResults.value.length
        const totalNotGrouped = groupedResults.value.reduce((len, res) =>
          res.listedTimes <= 2 ? len + 1 : len, 0)
        if (
          (totalNotGrouped < MIN_NOT_GROUPED || totalGrouped < MIN_GROUPED) &&
          fetched < _searchResult.result.length &&
          fetched < API_FETCH_LIMIT
        ) {
          await requestResults(_searchResult.id, _searchResult.result.slice(fetched, fetched + 10), { accountName: AppConfig().accountName })
            .then(results => { _fetchResults.push(...results) })
          fetched += 10
          return fetchMore()
        }
      }
      return fetchMore()
    } catch (err) {
      error.value = (err as Error).message
    }
  }

  return { error, searchResult, groupedResults, search }
}

export default defineComponent({
  components: { OnlineFilter, TradeLinks, UiErrorBox, PriceHeadline, WhyPrice },
  emits: ['reset'],
  props: {
    filters: {
      type: Object as PropType<ItemFilters>,
      required: true
    },
    stats: {
      type: Array as PropType<FilterOrGroup[]>,
      required: true
    },
    item: {
      type: Object as PropType<ParsedItem>,
      required: true
    }
  },
  setup (props, ctx) {
    const widget = computed(() => AppConfig<PriceCheckWidget>('price-check')!)

    watch(() => props.item, (item) => {
      slowdown.reset(item)
    }, { immediate: true })

    const { error, searchResult, groupedResults, search } = useTradeApi()

    const showBrowser = inject<(url: string) => void>('builtin-browser')!

    function makeTradeLink () {
      return (searchResult.value)
        ? `https://${getTradeEndpoint()}/trade/search/${props.filters.trade.league}/${searchResult.value.id}`
        : `https://${getTradeEndpoint()}/trade/search/${props.filters.trade.league}?q=${JSON.stringify(createTradeRequest(props.filters, props.stats))}`
    }

    const { t } = useI18nNs('trade_result')

    // Deathloom fork (W2): listing quality (idea from guybnd/woke-poe-trade, MIT, rewritten).
    // Chaos value of each listing at poe.ninja's rate; sort, bait, spread and chips
    // work on the listings already loaded, so they cost no extra trade search.
    const { xchgRate, findPriceByQuery } = usePoeninja()
    const tagChaos = new Map<string, number | null>()
    function chaosPerUnit (tag: string): number | null {
      if (tag === 'chaos') return 1
      if (tag === 'divine') return xchgRate.value ?? null
      if (tagChaos.has(tag)) return tagChaos.get(tag)!
      let chaos: number | null = null
      for (const base of ITEMS_ITERATOR(`"tradeTag":"${tag}"`)) {
        if (base.tradeTag !== tag) continue
        chaos = findPriceByQuery({ ns: base.namespace, name: base.refName, variant: undefined })?.chaos ?? null
        break
      }
      if (chaos != null || xchgRate.value != null) tagChaos.set(tag, chaos)
      return chaos
    }
    watch(xchgRate, () => { tagChaos.clear() })
    type Row = PricingResult & { listedTimes: number }
    const asQuality = (r: Row): QualityListing => ({ ...r, instant: r.hasFee })
    function valueOf (r: QualityListing): number | null {
      const per = chaosPerUnit(r.priceCurrency)
      return per == null ? null : per * r.priceAmount
    }
    const byValue = ref(true)
    const canValue = computed(() => xchgRate.value != null)
    const currencyView = ref<CurrencyView>('all')
    watch(() => props.item, () => { currencyView.value = 'all' })
    const now = shallowRef(Date.now())
    watch(searchResult, () => { now.value = Date.now() })
    const listed = computed(() => groupedResults.value.map(asQuality))
    const bait = computed(() => canValue.value ? findBait(listed.value, valueOf) : new Set<string>())
    // 1 Jan 2027 (idea C11): price fixer filter, on for every check; the chip shows them again
    const showFixers = ref(false)
    watch(() => props.item, () => { showFixers.value = false })
    const fixers = computed(() => canValue.value ? priceFixers(listed.value, valueOf, bait.value) : new Set<string>())
    const viewResults = computed<Row[]>(() => {
      let rows = groupedResults.value.filter(r => inCurrencyView(asQuality(r), currencyView.value, 'chaos'))
      if (!showFixers.value) rows = rows.filter(r => !fixers.value.has(asQuality(r).id))
      if (byValue.value && canValue.value) rows = sortByValue(rows, r => valueOf(asQuality(r)))
      return rows
    })
    const rawSpread = computed(() => canValue.value ? priceSpread(listed.value, valueOf, bait.value) : null)
    // Deathloom fork (17 Dec 2026): what it is worth, in one plain line
    // 22 Dec ideas #5: sellers who didn't answer your whisper (read once per check)
    const sellers = loadSellers()
    const quietOf = (char: string | undefined) => quietSeller(sellers, char, Date.now())
    // 22 Dec ideas #3: last time you checked this item
    const memoKey = computed(() => itemMemoKey(props.item))
    // idea A4: Share to #drops for items poe.ninja names (not rares or magic items)
    const shareName = computed(() => props.item.rarity === 'Rare' || props.item.rarity === 'Magic' ? undefined : props.item.info.refName)
    // 100 ideas C10: poe.ninja's price in divine for the second opinion line
    const ninjaDivs = computed(() => {
      const id = getDetailsId(props.item)
      const chaos = id ? findPriceByQuery(id)?.chaos : undefined
      return chaos != null && xchgRate.value ? chaos / xchgRate.value : undefined
    })
    const headline = computed(() => slowdown.isReady.value ? listingHeadline(rawSpread.value, xchgRate.value, 'chaos') : null)
    // 22 Dec ideas #2: prices to list your own item at
    const ladder = computed(() => slowdown.isReady.value ? sellLadder(rawSpread.value, xchgRate.value, 'chaos') : [])
    const spread = computed(() => {
      const s = rawSpread.value
      if (!s) return null
      const f = (v: number) => formatValue(v, xchgRate.value, 'c')
      return { low: f(s.low), mid: f(s.mid), high: f(s.high), count: s.count }
    })

    return {
      t,
      list: searchResult,
      groupedResults: computed(() => {
        if (!slowdown.isReady.value) {
          return Array<undefined>(SHOW_RESULTS)
        } else {
          return [
            ...viewResults.value,
            ...(viewResults.value.length < SHOW_RESULTS
              ? Array<undefined>(SHOW_RESULTS - viewResults.value.length)
              : [])
          ]
        }
      }),
      byValue,
      canValue,
      sortTitle: computed(() => canValue.value
        ? (byValue.value
            ? 'Sorted by real value at the poe.ninja divine rate (the trade site uses its own rate). Click for the trade site\'s order.'
            : 'Trade site order. Click to sort by real value at the poe.ninja rate.')
        : 'No poe.ninja divine rate yet, so the trade site\'s order is kept'),
      bait,
      fixers,
      showFixers,
      spread,
      headline,
      memoKey,
      shareName,
      ninjaDivs,
      ladder,
      quietOf,
      quietTitle,
      ready: computed(() => slowdown.isReady.value),
      // Deathloom fork (backlog #28): liquidity chip from the search total and loaded listings
      liquid: computed(() => searchResult.value && slowdown.isReady.value
        ? liquidity({ total: searchResult.value.total, inexact: searchResult.value.inexact, offline: props.filters.trade.offline, items: listed.value, now: now.value })
        : null),
      spreadTitle: computed(() => spread.value
        ? `From the ${spread.value.count} cheapest loaded listings, likely bait left out: cheapest, middle, dearest. No extra trade search.`
        : ''),
      currencyView,
      currencyLabel: computed(() => currencyView.value === 'all' ? 'Any currency' : currencyView.value === 'base' ? 'Chaos only' : 'Divine only'),
      currencyTitle: 'Show listings priced in any currency, chaos only or divine only (filters what is loaded, no new search)',
      stepCurrency () { currencyView.value = nextCurrencyView(currencyView.value) },
      shownCount: computed(() => viewResults.value.length),
      loadedCount: computed(() => groupedResults.value.length),
      hoverSeller: shallowRef<string | null>(null),
      repeatSellers: computed(() => findRepeatSellers(groupedResults.value)),
      ageTone,
      now,
      execSearch: () => { search(props.filters, props.stats) },
      error,
      showSeller: computed(() => widget.value.showSeller),
      makeTradeLink,
      openTradeLink () {
        showBrowser(makeTradeLink())
        ctx.emit('reset')
      }
    }
  }
})
</script>

<style lang="postcss" module>
.tableHeading {
  @apply sticky top-0;
  @apply bg-gray-800;
  @apply p-0 m-0;
  white-space: nowrap;

  & > div {
    @apply border-b border-gray-700;
  }
}

.accountStatus {
  width: 0.375rem;
  height: 0.375rem;
  border-radius: 100%;

  /* &.online {} */
  &.offline { @apply bg-red-600; }
  &.afk { @apply bg-orange-500; }
}

.stashListing {
  position: relative;
  display: inline-block;
  @apply ml-1 -mr-1;

  & > i {
    position: absolute;
    line-height: inherit;
    left: 0;
    right: 0;
    text-align: center;
    text-shadow: 1px 1px 1px black;
  }
}

.stashIcon {
  filter: grayscale(1) opacity(0.5);
  display: inline-block;
  max-width: none;
  height: 1.25rem;
  vertical-align: bottom;
}

.chip {
  @apply rounded px-1 ml-1 whitespace-nowrap;
  @apply bg-gray-700 text-gray-400 font-sans text-xs;
  align-self: center;
  &:hover { @apply bg-gray-600 text-gray-200; }
}

.liquid {
  @apply rounded px-1 ml-2 whitespace-nowrap font-sans text-xs border;
  align-self: center;
  cursor: help;
}
.liquid-thin { @apply border-red-700 text-red-400; }
.liquid-few, .liquid-stale { @apply border-yellow-700 text-yellow-500; }

.bait > td { opacity: 0.55; }
/* 22 Dec ideas #5: didn't answer your last whisper */
.quiet > td { opacity: 0.5; }

.baitTag {
  @apply rounded px-1 ml-1 font-sans text-xs;
  @apply border border-red-700 text-red-400;
}

.sameSeller > td { background: rgb(var(--accent) / 0.22); }

.sellerRows { @apply ml-1.5 font-sans text-xs text-gray-400 whitespace-nowrap; }

.repeatSeller { @apply underline decoration-dotted; }

.age-new { @apply text-green-400; }
.age-day { /* default colour */ }
.age-week { @apply text-yellow-500; }
.age-old { @apply text-gray-500; }

.legacyMessage {
  @apply rounded p-2 mb-3;
  @apply border border-gray-600 bg-gray-700;
  text-wrap-style: balance;
  text-align: center;
}
</style>
