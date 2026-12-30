<template>
  <div v-if="!error" class="layout-column min-h-0" style="height: auto">
    <price-headline :memo-key="memoKey" :share-name="shareName" :headline="headline" :game="2" :waiting="!result || !ready" />
    <!-- @TODO: fix "Matched" text jumping (min-height: 22px) -->
    <div
      class="mb-2 flex pl-2 justify-between items-baseline"
      style="min-height: 1.375rem"
    >
      <div class="flex items-center text-gray-500">
        <span class="mr-1" title="How many sellers take each currency for this item. Click one to list those sellers.">Sellers who take</span>
        <span v-if="!result" class="text-gray-600">...</span>
        <div v-else class="flex items-center">
          <button
            class="btn flex items-center mr-1"
            :style="{
              background:
                selectedCurr !== 'xchgExalted' ? 'transparent' : undefined,
            }"
            @click="selectedCurr = 'xchgExalted'"
            :title="sellerTitle('xchgExalted')"
          >
            <img :src="$cur('exalted', 2)" class="trade-bulk-currency-icon" />
            <span>{{ sellerCount("xchgExalted") }}</span>
          </button>
          <button
            class="btn flex items-center mr-1"
            :style="{
              background:
                selectedCurr !== 'xchgChaos' ? 'transparent' : undefined,
            }"
            @click="selectedCurr = 'xchgChaos'"
            :title="sellerTitle('xchgChaos')"
          >
            <img :src="$cur('chaos', 2)" class="trade-bulk-currency-icon" />
            <span>{{ sellerCount("xchgChaos") }}</span>
          </button>
          <button
            class="btn flex items-center mr-1"
            :style="{
              background:
                selectedCurr !== 'xchgStable' ? 'transparent' : undefined,
            }"
            @click="selectedCurr = 'xchgStable'"
            :title="sellerTitle('xchgStable')"
          >
            <img :src="$cur('divine', 2)" class="trade-bulk-currency-icon" />
            <span>{{ sellerCount("xchgStable") }}</span>
          </button>
          <span class="ml-1"
            ><online-filter :filters="filters" api="bulk"
          /></span>
        </div>
      </div>
      <trade-links v-if="result" :get-link="makeTradeLink" />
    </div>
    <!-- 22 Dec idea 6: need N? split across the cheapest sellers -->
    <bulk-splitter v-if="result && ready" :offers="result[selectedCurr].listedLazy.value" :item="item.info.name" :currency="currencyId" :league="filters.trade.league" />
    <div class="layout-column overflow-y-auto overflow-x-hidden">
      <table class="table-stripped w-full">
        <thead>
          <tr class="text-left">
            <th class="trade-table-heading">
              <div class="px-2" :title="`Price of one item, in ${currWord}`">{{ currWord }} each</div>
            </th>
            <th class="trade-table-heading">
              <div
                class="pl-1 pr-2 flex text-xs"
                style="line-height: 1.3125rem"
                :title="`The seller's trade: you pay this much ${currWord} for this many items`"
              >
                <span class="w-8 inline-block text-right -ml-px mr-px">{{
                  currWord
                }}</span
                ><span>{{ "\u2009" }}/{{ "\u2009" }}</span
                ><span class="w-8 inline-block">items</span>
              </div>
            </th>
            <th class="trade-table-heading">
              <div class="px-1">{{ t(":stock") }}</div>
            </th>
            <th class="trade-table-heading">
              <div class="px-1" title="How many times you can make this trade with the seller's stock">Can buy</div>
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
          <template v-for="(result, idx) in selectedResults">
            <tr v-if="!result" :key="idx">
              <td colspan="100" class="text-transparent">***</td>
            </tr>
            <tr v-else :key="result.id">
              <td class="px-2">
                {{
                  Number((result.exchangeAmount / result.itemAmount).toFixed(4))
                }}
              </td>
              <td class="pl-1 whitespace-nowrap">
                <span class="w-8 inline-block text-right">{{
                  result.exchangeAmount
                }}</span
                ><span>{{ "\u2009" }}/{{ "\u2009" }}</span
                ><span class="w-8 inline-block">{{ result.itemAmount }}</span>
              </td>
              <td class="px-1 text-right">{{ result.stock }}</td>
              <td class="px-1 text-right">
                <i
                  v-if="result.stock < result.itemAmount"
                  class="fas fa-exclamation-triangle mr-1 text-gray-500"
                ></i
                >{{ Math.floor(result.stock / result.itemAmount) }}
              </td>
              <td class="pr-2 pl-4 whitespace-nowrap">
                <div class="inline-flex items-center">
                  <div
                    class="account-status"
                    :class="result.accountStatus"
                  ></div>
                  <div class="ml-1 font-sans text-xs">
                    {{ result.relativeDate }}
                  </div>
                </div>
                <span
                  v-if="!showSeller && result.isMine"
                  class="rounded px-1 text-gray-800 bg-gray-400 ml-1"
                  >{{ t("You") }}</span
                >
              </td>
              <td v-if="showSeller" class="px-2 whitespace-nowrap">
                <span
                  v-if="result.isMine"
                  class="rounded px-1 text-gray-800 bg-gray-400"
                  >{{ t("You") }}</span
                >
                <span v-else class="font-sans text-xs">{{
                  showSeller === "ign" ? result.ign : result.accountName
                }}</span>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
  </div>
  <ui-error-box class="mb-4" v-else>
    <template #name>{{ t(":error") }}</template>
    <p>Error: {{ error }}</p>
    <template #actions>
      <button class="btn" @click="execSearch">{{ t("Retry") }}</button>
      <button class="btn" @click="openTradeLink">{{ t("Browser") }}</button>
    </template>
  </ui-error-box>
</template>

<script lang="ts">
import BulkSplitter from "@/web/price-check/trade/BulkSplitter.vue";
import {
  defineComponent,
  PropType,
  computed,
  watch,
  shallowRef,
  inject,
} from "vue";
import { useI18nNs } from "@/web/i18n";
import UiErrorBox from "@/web/ui/UiErrorBox.vue";
import { createTradeRequest } from "./pathofexile-bulk";
import { getTradeEndpoint } from "./common";
import { AppConfig } from "@/web/Config";
import { ItemFilters } from "../filters/interfaces";
import { ParsedItem } from "@/poe2/parser";
import { PriceCheckWidget } from "@/web/overlay/interfaces";
import { artificialSlowdown } from "./artificial-slowdown";
import OnlineFilter from "./OnlineFilter.vue";
import TradeLinks from "./TradeLinks.vue";
import { Host } from "@/web/background/IPC";
import { useBulkApi } from "./bulk-api";
import PriceHeadline from "@/web/price-check/trade/PriceHeadline.vue";
import { itemMemoKey } from "@/web/price-check/trade/last-checked"
import { bulkHeadline, currencyWord } from "@/web/price-check/trade/price-headline";

type Curr = "xchgExalted" | "xchgChaos" | "xchgStable";
const CURR_ID: Record<Curr, string> = {
  xchgExalted: "exalted",
  xchgChaos: "chaos",
  xchgStable: "divine",
};

const slowdown = artificialSlowdown(900);

export default defineComponent({
  components: { BulkSplitter, OnlineFilter, TradeLinks, UiErrorBox, PriceHeadline },
  props: {
    filters: {
      type: Object as PropType<ItemFilters>,
      required: true,
    },
    item: {
      type: Object as PropType<ParsedItem>,
      required: true,
    },
  },
  setup(props) {
    const widget = computed(() => AppConfig<PriceCheckWidget>("price-check")!);
    const { error, result, search } = useBulkApi();

    const showBrowser = inject<(url: string) => void>("builtin-browser")!;

    const useExalts = computed(() => widget.value.coreCurrency === "exalted");

    const selectedCurr = shallowRef<"xchgExalted" | "xchgChaos" | "xchgStable">(
      // only does this check on first load, otherwise will use last used currency
      widget.value.coreCurrency === "exalted" ? "xchgExalted" : "xchgChaos",
    );

    watch(
      () => props.item,
      (item) => {
        slowdown.reset(item);
      },
      { immediate: true },
    );

    const selectedResults = computed(() => {
      const arr = Array(8);
      if (!slowdown.isReady.value || !result.value) return arr;

      const listed = result.value[selectedCurr.value].listedLazy.value;
      arr.splice(0, listed.length, ...listed);
      return arr;
    });

    watch(result, () => {
      // TODO: If we start having more than just ex & c, this is not scalable
      const stableTotal = result.value?.xchgStable.listed.value?.total;
      const exaltedTotal = result.value?.xchgExalted.listed.value?.total;
      const chaosTotal = result.value?.xchgChaos.listed.value?.total;

      if (stableTotal == null) {
        selectedCurr.value = useExalts.value ? "xchgExalted" : "xchgChaos";
      } else if (exaltedTotal == null) {
        selectedCurr.value = "xchgStable";
      } else if (chaosTotal == null) {
        selectedCurr.value = "xchgStable";
      } else {
        if (useExalts.value) {
          selectedCurr.value =
            stableTotal > exaltedTotal ? "xchgStable" : "xchgExalted";
        } else {
          selectedCurr.value =
            stableTotal > chaosTotal ? "xchgStable" : "xchgChaos";
        }
      }
    });

    function makeTradeLink(_have?: string[]) {
      const have =
        _have ??
        (selectedCurr.value === "xchgStable"
          ? ["divine"]
          : selectedCurr.value === "xchgExalted"
            ? ["exalted"]
            : ["chaos"]);
      const httpPostBody = createTradeRequest(props.filters, props.item, have);
      const httpGetQuery = { exchange: httpPostBody.query };
      return `https://${getTradeEndpoint()}/trade2/exchange/poe2/${props.filters.trade.league}?q=${JSON.stringify(httpGetQuery)}`;
    }

    const { t } = useI18nNs("trade_result");

    // Deathloom fork (17 Dec 2026): plain price line and clear labels
    const currWord = computed(() => currencyWord(CURR_ID[selectedCurr.value]));
    const currencyId = computed(() => CURR_ID[selectedCurr.value]);
    // 22 Dec ideas #3: last time you checked this item
    const memoKey = computed(() => itemMemoKey(props.item))
    // idea A4: Share to #drops for items poe.ninja names (not rares or magic items)
    const shareName = computed(() =>
      props.item.rarity === "Rare" || props.item.rarity === "Magic" ? undefined : props.item.info.refName,
    );
    const headline = computed(() =>
      result.value && slowdown.isReady.value
        ? bulkHeadline(
            result.value[selectedCurr.value].listedLazy.value,
            CURR_ID[selectedCurr.value],
          )
        : null,
    );
    function sellerCount(c: Curr): string {
      const r = result.value?.[c].listed.value;
      if (!r) return "?";
      const n = Math.max(0, r.total);
      return r.approx ? `~${n}` : String(n);
    }
    function sellerTitle(c: Curr): string {
      const r = result.value?.[c].listed.value;
      const word = currencyWord(CURR_ID[c]);
      if (!r) return `Sellers who take ${word}: click to load them`;
      const n = Math.max(0, r.total);
      return `${n} seller${n === 1 ? "" : "s"} take ${word} for this item${r.approx ? " (a rough count: the trade site only sends the first 100)" : ""}. Click to list them.`;
    }

    return {
      t,
      error,
      result,
      selectedResults,
      selectedCurr,
      currencyId,
      currWord,
      headline,
      memoKey,
      shareName,
      ready: computed(() => slowdown.isReady.value),
      sellerCount,
      sellerTitle,
      execSearch: () => {
        search(props.item, props.filters);
      },
      showSeller: computed(() => widget.value.showSeller),
      makeTradeLink,
      openTradeLink() {
        if (widget.value.builtinBrowser && Host.isElectron) {
          showBrowser(makeTradeLink(["mirror"]));
        } else {
          window.open(makeTradeLink(["mirror"]));
        }
      },
    };
  },
});
</script>

<style lang="postcss">
.trade-bulk-currency-icon {
  width: 1.75rem;
  height: 1.75rem;
  margin: -0.4375rem;
  margin-right: 0.125rem;
  filter: grayscale(1);
}

.trade-table-heading {
  @apply whitespace-nowrap;
}
</style>
