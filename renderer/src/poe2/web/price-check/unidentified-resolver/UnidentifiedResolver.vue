<template>
  <div v-if="show" class="layout-column">
    <div class="m-4 py-1 px-2 bg-gray-900 rounded">
      {{ t("item.identification", [baseType]) }}
    </div>
    <!-- Deathloom fork (W6): what identifying it is worth, from poe.ninja -->
    <div
      v-if="gamble"
      class="mx-4 mb-2 text-sm text-gray-400 leading-snug"
      title="Each unique on this base is priced at poe.ninja (cheapest plain listing). GGG publishes no drop weights, so the average treats every unique as equally likely."
    >
      If you identify it: worst <b class="text-gray-200">{{ fmt(gamble.worst) }}</b>
      · average <b class="text-gray-200">{{ fmt(gamble.average) }}</b>
      · best <b class="text-gray-200">{{ fmt(gamble.best) }}</b>
      <span class="text-gray-600">({{ gamble.priced }} of {{ gamble.total }} priced, equal odds assumed)</span>
    </div>
    <div class="grid grid-cols-2 gap-2 overflow-auto pb-4 px-4">
      <div v-for="item in identifiedVariants" :key="item.name" class="flex">
        <button
          @click="select(item)"
          class="bg-gray-700 rounded flex gap-x-3 items-center p-2 w-full"
        >
          <img
            :src="
              item.icon === '%NOT_FOUND%' || item.icon === ''
                ? '/images/poe2-missing.svg'
                : item.icon
            "
            class="w-12"
          />
          <div class="leading-tight text-left flex-1">{{ item.name }}</div>
          <div v-if="priceOf(item) != null" class="text-gray-300 whitespace-nowrap">
            {{ fmt(priceOf(item)!) }}
          </div>
        </button>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, PropType, computed } from "vue";
import { useI18n } from "vue-i18n";
import { BaseType, ITEMS_ITERATOR } from "@/poe2/assets/data";
import { ItemRarity, ParsedItem } from "@/poe2/parser";
import { usePoeninja, displayRounding } from "@/web/background/Prices";
import { gambleRows, gambleSummary } from "@/web/price-check/unidentified-resolver/unid-gamble";

export default defineComponent({
  emits: ["identify"],
  props: {
    item: {
      type: Object as PropType<ParsedItem | null>,
      default: null,
    },
  },
  setup(props, ctx) {
    const identifiedVariants = computed(() => {
      const baseType = props.item!.info.refName;
      const possible: BaseType[] = [];
      for (const match of ITEMS_ITERATOR(JSON.stringify(baseType))) {
        if (match.namespace === "UNIQUE" && match.unique!.base === baseType) {
          // TODO currently ignoring variants
          if (!possible.some((unique) => unique.refName === match.refName)) {
            possible.push(match);
          }
        }
      }
      if (possible.length === 1) {
        select(possible[0]);
      }

      return possible.sort((a, b) => (priceOf(b) ?? -1) - (priceOf(a) ?? -1));
    });

    const show = computed(() => {
      if (!props.item) return false;

      return (
        props.item.rarity === ItemRarity.Unique &&
        props.item.isUnidentified &&
        !props.item.info.unique
      );
    });

    const { allItems, autoCurrency, dbVersion } = usePoeninja();
    const rows = computed(() => {
      if (dbVersion.value < 0) return [];
      if (!show.value) return [];
      const base = props.item!.info.refName;
      const names: string[] = [];
      for (const match of ITEMS_ITERATOR(JSON.stringify(base))) {
        if (match.namespace === "UNIQUE" && match.unique!.base === base && !names.includes(match.refName)) {
          names.push(match.refName);
        }
      }
      return gambleRows(names, base, allItems());
    });
    const gamble = computed(() => gambleSummary(rows.value));
    function priceOf(info: BaseType): number | null {
      return rows.value.find((r) => r.name === info.refName)?.chaos ?? null;
    }
    // PoE2 poe.ninja values are in exalted orbs
    function fmt(value: number): string {
      const v = autoCurrency(value);
      return `${displayRounding(v.min, true)} ${v.currency === "chaos" ? "ex" : v.currency}`;
    }

    function select(info: BaseType) {
      const newItem: ParsedItem = {
        ...props.item!,
        info,
      };
      ctx.emit("identify", newItem);
    }

    const { t } = useI18n();

    return {
      t,
      identifiedVariants,
      show,
      baseType: computed(() => props.item!.info.name),
      gamble,
      priceOf,
      fmt,
      select,
    };
  },
});
</script>
