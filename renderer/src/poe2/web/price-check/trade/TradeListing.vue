<template>
  <div v-if="!error" class="layout-column min-h-0" style="height: auto">
    <price-headline :memo-key="memoKey" :share-name="shareName" :ninja-divs="ninjaDivs" :ladder="ladder"
      :headline="headline"
      :game="2"
      :waiting="!list || !ready"
      :empty-text="
        canValue
          ? 'Too few priced listings to say what it is worth.'
          : 'No poe.ninja rate yet, so the listings below are not added up.'
      "
    />
    <why-price :stats="stats" />
    <div class="mb-2 flex pl-2">
      <div class="flex items-baseline text-gray-500 mr-2">
        <span class="mr-1">{{ t(":matched") }}</span>
        <span v-if="!list" class="text-gray-600">...</span>
        <span v-else>{{ list.total }}{{ list.inexact ? "+" : "" }}</span>
      </div>
      <online-filter
        v-if="list"
        :by-time="true"
        :filters="filters"
        api="trade"
      />
      <!-- Deathloom fork (W2): listing quality chips, all from the loaded listings -->
      <button
        v-if="list"
        type="button"
        class="w2-chip"
        :title="currencyTitle"
        @click="stepCurrency"
      >
        {{ currencyLabel }}
      </button>
      <span
        v-if="list && currencyView !== 'all'"
        class="ml-1 text-gray-500 whitespace-nowrap"
        title="Only the loaded listings are filtered; no new trade search"
        >{{ shownCount }} of {{ loadedCount }}</span
      >
      <button
        v-if="list && fixers.size"
        type="button"
        class="w2-chip ml-1"
        :aria-pressed="!showFixers"
        :title="
          showFixers
            ? 'Hide listings under half the first page\'s middle price again'
            : 'Listings under half the first page\'s middle price are hidden: likely price fixers. Press to show them.'
        "
        @click="showFixers = !showFixers"
      >
        {{ showFixers ? "Hide" : "Show" }} {{ fixers.size }} cheap
        {{ fixers.size === 1 ? "outlier" : "outliers" }}
      </button>
      <span
        v-if="spread"
        class="ml-2 whitespace-nowrap font-sans text-xs self-center"
        :title="spreadTitle"
      >
        <span class="text-gray-500">Low</span> {{ spread.low }}
        <span class="text-gray-500 ml-1">≈</span> {{ spread.mid }}
        <span class="text-gray-500 ml-1">High</span> {{ spread.high }}
      </span>
      <span
        v-if="liquid"
        :class="['w2-liquid', `w2-liquid-${liquid.level}`]"
        :title="liquid.title"
        >{{ liquid.label }}</span
      >
      <div class="flex-1"></div>
      <trade-links v-if="list" :get-link="makeTradeLink" />
    </div>

    <div class="layout-column overflow-y-auto overflow-x-hidden">
      <table class="table-stripped w-full">
        <thead>
          <tr class="text-left">
            <th class="trade-table-heading">
              <div
                class="px-2 cursor-pointer whitespace-nowrap"
                :title="sortTitle"
                @click="byValue = !byValue"
              >
                {{ t(":price")
                }}<span
                  v-if="byValue && canValue"
                  class="ml-1 text-gray-500 font-sans text-xs"
                  >by value</span
                >
              </div>
            </th>
            <th v-if="item.stackSize" class="trade-table-heading">
              <div class="px-2">{{ t(":stock") }}</div>
            </th>
            <th v-if="filters.itemLevel" class="trade-table-heading">
              <div class="px-2">{{ t(":item_level") }}</div>
            </th>
            <th
              v-if="isGem || item.category === ItemCategory.UncutGem"
              class="trade-table-heading"
            >
              <div class="px-2">{{ t(":gem_level") }}</div>
            </th>
            <th v-if="isGem || grantsSkill" class="trade-table-heading">
              <div class="px-2">{{ t(":gem_sockets") }}</div>
            </th>
            <th
              v-if="(filters.quality && !filters.quality.disabled) || isGem"
              class="trade-table-heading"
            >
              <div class="px-2">{{ t(":quality") }}</div>
            </th>
            <th class="trade-table-heading" :class="{ 'w-full': !showSeller }">
              <div class="pr-2 pl-4">
                <span class="ml-1" style="padding-left: 0.375rem">{{
                  t(":listed")
                }}</span>
              </div>
            </th>
            <th v-if="showSeller" class="trade-table-heading w-full">
              <div class="px-2">{{ t(":seller") }}</div>
            </th>
          </tr>
        </thead>
        <tbody style="overflow: scroll">
          <template v-for="(result, idx) in groupedResults">
            <tr v-if="!result" :key="idx">
              <td colspan="100" class="text-transparent">***</td>
            </tr>
            <trade-item
              v-else
              :key="result.id"
              :result="result"
              :item="item"
              :show-seller="showSeller"
              :item-level="filters.itemLevel"
              :quality="filters.quality"
              :bait="bait.has(result.id)"
              :age-tone="ageTone(result.indexedAt, now)"
              :same-seller="
                hoverSeller != null &&
                result.accountName === hoverSeller &&
                repeatSellers.has(result.accountName)
              "
              :repeat-seller="repeatSellers.has(result.accountName)"
              :seller-rows="repeatSellers.get(result.accountName) ?? 0"
              :quiet-note="quietNote(result.ign)"
              @seller="hoverSeller = $event"
            />
          </template>
        </tbody>
      </table>
      <!-- LIKELY PRICE FIXED -->
      <div
        v-if="isLikelyPriceFixed"
        class="p-2 border-2 border-gray-600 rounded mt-2"
      >
        <div class="flex text-gray-400 leading-none">
          <div class="mt-1">
            {{ t(":likely_price_fixed") }}
          </div>
          <div class="flex-1" />
          <div class="pl-2">
            <button class="btn" @click="execFilterExaltDivine">
              {{ t(":filter_exalt_divine") }}
              <i class="fas fa-history text-xs" />
            </button>
          </div>
        </div>
      </div>

      <!-- Extraction Value -->
      <extraction-value :item="item" :first-result="groupedResults.at(0)" />

      <!-- ADDED AUGMENTS COST -->
      <!-- <div
        v-if="addedAugments && addedAugments.length"
        class="p-2 border-2 border-gray-600 rounded mt-2 flex items-center"
      >
        <div class="w-fit">{{ t(":added_augments") }}</div>
        <div class="flex px-2 items-center">
          <item-sum-price
            :items="
              addedAugments.map((augment) =>
                augment ? augment.baseItem : null,
              )
            "
          />
        </div>
      </div> -->
    </div>
  </div>
  <ui-error-box v-else>
    <template #name>{{ t(":error") }}</template>
    <p>Error: {{ error }}</p>
    <div v-if="error && errorFix" class="border p-1 rounded">
      {{ errorFix }}
    </div>
    <template #actions>
      <button class="btn" @click="execSearch">{{ t("Retry") }}</button>
      <button class="btn" @click="openTradeLink">{{ t("Browser") }}</button>
    </template>
  </ui-error-box>
</template>

<script lang="ts">
import {
  defineComponent,
  computed,
  watch,
  PropType,
  inject,
  ref,
  onMounted,
  onUnmounted,
  shallowRef,
} from "vue";
import { useI18nNs } from "@/web/i18n";
import UiPopover from "@/web/ui/Popover.vue";
import UiErrorBox from "@/web/ui/UiErrorBox.vue";
import { createTradeRequest } from "./pathofexile-trade";
import { getTradeEndpoint } from "./common";
import { AppConfig } from "@/web/Config";
import { PriceCheckWidget } from "@/web/overlay/interfaces";
import { ItemFilters, StatFilter } from "../filters/interfaces";
import { ItemCategory, ParsedItem } from "@/poe2/parser";
import { artificialSlowdown } from "./artificial-slowdown";
import ItemQuickPrice from "@/poe2/web/ui/ItemQuickPrice.vue";
import OnlineFilter from "./OnlineFilter.vue";
import TradeLinks from "./TradeLinks.vue";
import TradeItem from "./TradeItem.vue";
import { useTradeApi } from "./trade-api";
import { GEM, GRANTS_REAL_SKILL } from "@/poe2/parser/meta";
import ItemSumPrice from "@/poe2/web/ui/ItemSumPrice.vue";
import ExtractionValue from "./ExtractionValue.vue";
import { PricingResult } from "./pathofexile-trade";
import { usePoeninja } from "@/poe2/web/background/Prices";
import { getDetailsId } from "../trends/getDetailsId";
import {
  ageTone,
  liquidity,
  sortByValue,
  findBait,
  priceFixers,
  priceSpread,
  nextCurrencyView,
  inCurrencyView,
  repeatSellers as findRepeatSellers,
  formatValue,
  CurrencyView,
  QualityListing,
} from "@/web/price-check/trade/listing-quality";
import PriceHeadline from "@/web/price-check/trade/PriceHeadline.vue";
import WhyPrice from "@/web/price-check/why-price/WhyPrice.vue";
import { loadSellers, quietSeller, quietTitle } from "@/web/companion/seller-memory";
import { itemMemoKey } from "@/web/price-check/trade/last-checked"
import { listingHeadline, sellLadder } from "@/web/price-check/trade/price-headline";

const slowdown = artificialSlowdown(900);

const SHOW_RESULTS = 20;

export default defineComponent({
  components: {
    ExtractionValue,
    ItemQuickPrice,
    ItemSumPrice,
    OnlineFilter,
    TradeLinks,
    TradeItem,
    UiErrorBox,
    UiPopover,
    PriceHeadline,
    WhyPrice,
  },
  props: {
    filters: {
      type: Object as PropType<ItemFilters>,
      required: true,
    },
    stats: {
      type: Array as PropType<StatFilter[]>,
      required: true,
    },
    item: {
      type: Object as PropType<ParsedItem>,
      required: true,
    },
  },
  setup(props) {
    const widget = computed(() => AppConfig<PriceCheckWidget>("price-check")!);
    watch(
      () => props.item,
      (item) => {
        slowdown.reset(item);
      },
      { immediate: true },
    );

    const { error, searchResult, groupedResults, search } = useTradeApi();

    const showBrowser = inject<(url: string) => void>("builtin-browser")!;

    const { t } = useI18nNs("trade_result");

    function makeTradeLink() {
      return searchResult.value
        ? `https://${getTradeEndpoint()}/trade2/search/poe2/${props.filters.trade.league}/${searchResult.value.id}`
        : `https://${getTradeEndpoint()}/trade2/search/poe2/${props.filters.trade.league}?q=${JSON.stringify(createTradeRequest(props.filters, props.stats, props.item))}`;
    }

    // Deathloom fork (W2): listing quality (idea from guybnd/woke-poe-trade, MIT,
    // rewritten). Core-currency value at poe.ninja's rate; sort, bait, spread and
    // chips work on the listings already loaded, so they cost no extra trade search.
    const { xchgRate, xchgRateCurrency, findPriceByQuery } = usePoeninja();
    type Row = PricingResult & { listedTimes: number };
    const asQuality = (r: Row): QualityListing & { coreValue?: number } => ({
      ...r,
      instant: r.isInstantBuyout,
    });
    const valueOf = (r: { coreValue?: number }) => r.coreValue ?? null;
    const byValue = ref(true);
    const canValue = computed(() => xchgRate.value != null);
    const currencyView = ref<CurrencyView>("all");
    watch(
      () => props.item,
      () => {
        currencyView.value = "all";
      },
    );
    const now = shallowRef(Date.now());
    watch(searchResult, () => {
      now.value = Date.now();
    });
    const coreId = computed(() => xchgRateCurrency.value?.id ?? "exalted");
    const listed = computed(() => groupedResults.value.map(asQuality));
    const bait = computed(() =>
      canValue.value ? findBait(listed.value, valueOf) : new Set<string>(),
    );
    // 1 Jan 2027 (idea C11): price fixer filter, on for every check; the chip shows them again
    const showFixers = ref(false);
    watch(
      () => props.item,
      () => {
        showFixers.value = false;
      },
    );
    const fixers = computed(() =>
      canValue.value
        ? priceFixers(listed.value, valueOf, bait.value)
        : new Set<string>(),
    );
    const viewResults = computed<Row[]>(() => {
      let rows = groupedResults.value.filter((r) =>
        inCurrencyView(asQuality(r), currencyView.value, coreId.value),
      );
      if (!showFixers.value)
        rows = rows.filter((r) => !fixers.value.has(asQuality(r).id));
      if (byValue.value && canValue.value) rows = sortByValue(rows, valueOf);
      return rows;
    });
    const rawSpread = computed(() =>
      canValue.value ? priceSpread(listed.value, valueOf, bait.value) : null,
    );
    // Deathloom fork (17 Dec 2026): what it is worth, in one plain line
    // 22 Dec ideas #5: sellers who didn't answer your whisper (read once per check)
    const sellers = loadSellers();
    const quietNote = (char: string | undefined) => {
      const n = quietSeller(sellers, char, Date.now());
      return n ? quietTitle(n) : "";
    };
    // 22 Dec ideas #3: last time you checked this item
    const memoKey = computed(() => itemMemoKey(props.item))
    // idea A4: Share to #drops for items poe.ninja names (not rares or magic items)
    const shareName = computed(() =>
      props.item.rarity === "Rare" || props.item.rarity === "Magic" ? undefined : props.item.info.refName,
    );
    // 100 ideas C10: poe.ninja's price in divine for the second opinion line
    const ninjaDivs = computed(() => {
      const id = getDetailsId(props.item);
      const value = id ? findPriceByQuery(id)?.primaryValue : undefined;
      return value != null && xchgRate.value ? value / xchgRate.value : undefined;
    });
    const headline = computed(() =>
      slowdown.isReady.value
        ? listingHeadline(rawSpread.value, xchgRate.value, coreId.value)
        : null,
    );
    // 22 Dec ideas #2: prices to list your own item at
    const ladder = computed(() =>
      slowdown.isReady.value
        ? sellLadder(rawSpread.value, xchgRate.value, coreId.value)
        : [],
    );
    const spread = computed(() => {
      const s = rawSpread.value;
      if (!s) return null;
      const abbrev = xchgRateCurrency.value?.abbrev ?? "ex";
      const f = (v: number) => formatValue(v, xchgRate.value, abbrev);
      return { low: f(s.low), mid: f(s.mid), high: f(s.high), count: s.count };
    });

    // Shift Key Detection
    const isShiftPressed = ref(false);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Shift") {
        isShiftPressed.value = true;
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key === "Shift") {
        isShiftPressed.value = false;
      }
    };

    onMounted(() => {
      window.addEventListener("keydown", handleKeyDown);
      window.addEventListener("keyup", handleKeyUp);
    });

    onUnmounted(() => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    });

    return {
      t,
      list: searchResult,
      groupedResults: computed(() => {
        if (!slowdown.isReady.value) {
          return Array<undefined>(SHOW_RESULTS);
        } else {
          return [
            ...viewResults.value,
            ...(viewResults.value.length < SHOW_RESULTS
              ? Array<undefined>(SHOW_RESULTS - viewResults.value.length)
              : []),
          ];
        }
      }),
      byValue,
      canValue,
      sortTitle: computed(() =>
        canValue.value
          ? byValue.value
            ? "Sorted by real value at the poe.ninja rate (the trade site uses its own). Click for the trade site's order."
            : "Trade site order. Click to sort by real value at the poe.ninja rate."
          : "No poe.ninja rate yet, so the trade site's order is kept",
      ),
      bait,
      fixers,
      showFixers,
      spread,
      headline,
      memoKey,
      shareName,
      ninjaDivs,
      ladder,
      quietNote,
      ready: computed(() => slowdown.isReady.value),
      // Deathloom fork (backlog #28): liquidity chip from the search total and loaded listings
      liquid: computed(() =>
        searchResult.value && slowdown.isReady.value
          ? liquidity({
              total: searchResult.value.total,
              inexact: searchResult.value.inexact,
              offline: props.filters.trade.listingType === "any",
              items: listed.value,
              now: now.value,
            })
          : null,
      ),
      spreadTitle: computed(() =>
        spread.value
          ? `From the ${spread.value.count} cheapest loaded listings, likely bait left out: cheapest, middle, dearest. No extra trade search.`
          : "",
      ),
      currencyView,
      currencyLabel: computed(() =>
        currencyView.value === "all"
          ? "Any currency"
          : currencyView.value === "base"
            ? `${xchgRateCurrency.value?.abbrev ?? "ex"} only`
            : "Divine only",
      ),
      currencyTitle:
        "Show listings priced in any currency, the base currency only or divine only (filters what is loaded, no new search)",
      stepCurrency() {
        currencyView.value = nextCurrencyView(currencyView.value);
      },
      shownCount: computed(() => viewResults.value.length),
      loadedCount: computed(() => groupedResults.value.length),
      hoverSeller: shallowRef<string | null>(null),
      repeatSellers: computed(() => findRepeatSellers(groupedResults.value)),
      ageTone,
      now,
      execSearch: () => {
        search(props.filters, props.stats, props.item);
      },
      execFilterExaltDivine: () => {
        props.filters.trade.currency = "exalted_divine";
      },
      error,
      errorFix: computed(() => {
        console.log(error.value);
        if (error.value?.startsWith("Query is too complex.")) {
          return t(":fix_complex_query");
        }

        return undefined;
      }),
      showSeller: computed(() => widget.value.showSeller),
      makeTradeLink,
      openTradeLink() {
        showBrowser(makeTradeLink());
      },
      // Shift key state and methods
      isShiftPressed,
      ItemCategory,
      isGem: computed(
        () => props.item.category && GEM.has(props.item.category),
      ),
      grantsSkill: computed(
        () => props.item.category && GRANTS_REAL_SKILL.has(props.item.category),
      ),
      isLikelyPriceFixed: computed(() => {
        // if it isn't filling listings it probably is fine
        if (groupedResults.value.length <= 15) {
          return false;
        }
        const commonCurrencyPrices = groupedResults.value.filter((res) => {
          return (
            // is a common currency
            /chaos|exalted|divine/i.test(res.priceCurrency) ||
            // is a common very low value currency (but not enhanced versions)
            // NOTE: BECAUSE WE CANT HAVE NICE THINGS HERE
            ((res.priceCurrency === "aug" ||
              res.priceCurrency === "regal" ||
              res.priceCurrency === "transmute") &&
              res.priceAmount < 30)
          );
        });
        if (commonCurrencyPrices.length < 5) {
          return true;
        }

        return false;
      }),
      addedAugments: computed(() => {
        return props.item.augmentSockets?.augments.filter(
          (i) => i && !i.existing,
        );
      }),
    };
  },
});
</script>

<style lang="postcss">
.w2-chip {
  @apply rounded px-1 ml-1 whitespace-nowrap self-center;
  @apply bg-gray-700 text-gray-400 font-sans text-xs;
  &:hover {
    @apply bg-gray-600 text-gray-200;
  }
}

.w2-liquid {
  @apply rounded px-1 ml-2 whitespace-nowrap self-center font-sans text-xs border;
  cursor: help;
}
.w2-liquid-thin {
  @apply border-red-700 text-red-400;
}
.w2-liquid-few,
.w2-liquid-stale {
  @apply border-yellow-700 text-yellow-500;
}

.trade-table-heading {
  @apply sticky top-0;
  @apply bg-gray-800;
  @apply p-0 m-0;
  @apply whitespace-nowrap;

  & > div {
    @apply border-b border-gray-700;
  }
}

.account-status {
  width: 0.375rem;
  height: 0.375rem;
  border-radius: 100%;

  &.instantBuyout {
    /* */
  }

  &.online {
    @apply bg-pink-400;
  }

  &.offline {
    @apply bg-red-600;
  }

  &.afk {
    @apply bg-orange-500;
  }

  &.rank-2 {
    @apply bg-blue-600;
  }

  &.rank-3 {
    @apply bg-yellow-600;
  }
}
</style>
