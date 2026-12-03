<template>
  <div v-if="result || font" :class="[$style['wrapper'], $style[clickPosition]]">
    <!-- Deathloom fork (W10): what the Labyrinth's Divine Font can turn this gem into -->
    <div v-if="font" class="flex-1 p-2 text-sm" :title="fontTitle">
      <div class="text-gray-500 mb-1 whitespace-nowrap"><i class="fas fa-dungeon mr-1" />Divine Font versions</div>
      <div v-for="row in font.rows" :key="row.name" class="flex items-baseline gap-x-2 rounded px-1"
        :class="{ 'bg-gray-700': row.current }">
        <span class="truncate flex-1" :class="row.name === font.normal ? 'text-gray-500' : 'text-gray-300'">{{ row.name }}</span>
        <span v-if="row.chaos != null" class="whitespace-nowrap">{{ fmt(row.chaos) }}<span v-if="row.fallback" class="text-gray-600"> (lvl 1)</span></span>
        <span v-else class="text-gray-600">?</span>
      </div>
      <div v-if="font.best && font.best.gain != null" class="text-gray-500 mt-1 leading-snug">
        Best: {{ font.best.name }}<template v-if="font.best.gain > 0">, {{ fmt(font.best.gain) }} more than the normal gem</template><template v-else>, not worth more than the normal gem</template>
      </div>
    </div>
    <template v-if="result">
    <div v-if="'error' in result" class="p-2">
      {{ result.error }}
    </div>
    <div v-if="'related' in result" class="flex-1 p-2 w-1/2">
      <div v-for="item in result.related" :key="item.name"
        :class="{ 'bg-gray-700': item.highlight }" class="rounded px-1">
        <item-quick-price currency-text fraction class="text-base"
          :price="item.price"
          :item-img="item.icon" />
        <div class="text-left text-gray-600 mb-1 whitespace-nowrap overflow-hidden">{{ item.name }}</div>
      </div>
    </div>
    <div v-if="'items' in result && result.items.length" class="flex-1 p-2 w-1/2">
      <div v-for="item in result.items" :key="item.name">
        <item-quick-price currency-text fraction class="text-base"
          :price="item.price"
          :item-img="item.icon" />
        <div class="text-left text-gray-600 mb-1 whitespace-nowrap overflow-hidden">{{ item.name }}</div>
      </div>
    </div>
    </template>
  </div>
</template>

<script lang="ts">
import { computed, defineComponent, PropType } from 'vue'
import { BaseType, ITEM_BY_REF, ITEM_DROP, ITEMS_ITERATOR } from '@/assets/data'
import { usePoeninja, CurrencyValue, displayRounding } from '@/web/background/Prices'
import { ItemCategory } from '@/parser'
import { fontRows, fontBest } from './font-gems'
import { getDetailsId } from '../trends/getDetailsId'
import { ParsedItem } from '@/parser'
import ItemQuickPrice from '@/web/ui/ItemQuickPrice.vue'

const { findPriceByQuery, autoCurrency, dbVersion } = usePoeninja()

// transfigured versions of a skill gem (Divine Font); null for other items
function fontFor (item: ParsedItem) {
  if (item.category !== ItemCategory.Gem || !item.info.gem || item.info.gem.vaal) return null
  const normal = item.info.gem.transfigured ? item.info.gem.normalVariant : item.info.refName
  if (!normal) return null
  const versions: string[] = []
  for (const g of ITEMS_ITERATOR(`"normalVariant":${JSON.stringify(normal)}`)) {
    if (g.namespace === 'GEM' && g.gem?.transfigured && g.gem.normalVariant === normal && !versions.includes(g.refName)) versions.push(g.refName)
  }
  if (!versions.length) return null
  const variant = getDetailsId(item)?.variant
  const rows = fontRows(normal, versions, item.info.refName, variant,
    (name, v) => findPriceByQuery({ ns: 'GEM', name, variant: v })?.chaos ?? null)
  if (!rows.some(r => r.chaos != null)) return null
  return { normal, rows, best: fontBest(rows, normal) }
}

function findItemByQueryId (queryId: string): BaseType | undefined {
  const [ns, encodedName] = queryId.split('::')
  const [name, variant] = encodedName.split(' // ')
  let found = ITEM_BY_REF(ns as unknown as BaseType['namespace'], name)
  if (found && ns === 'UNIQUE') {
    const filtered = found.filter(unique => unique.unique!.base === variant)
    if (filtered.length) found = filtered
  }
  // return any first item
  if (found && found.length) return found[0]
}

function findPriceByQueryId (queryId: string) {
  const [ns, encodedName] = queryId.split('::')
  const [name, variant] = encodedName.split(' // ')
  const priceEntry = findPriceByQuery({ ns, name, variant })
  if (priceEntry) {
    return autoCurrency(priceEntry.chaos)
  }
}

function getItemPrices (queryId: string) {
  const dropEntry = ITEM_DROP.find(entry => entry.query.includes(queryId))
  if (!dropEntry) return null

  const out = {
    related: [] as Array<{ name: string, icon: string, price?: CurrencyValue, highlight: boolean }>,
    items: [] as Array<{ name: string, icon: string, price?: CurrencyValue }>
  }
  for (const itemId of dropEntry.query) {
    const dbItem = findItemByQueryId(itemId)
    if (!dbItem) return { error: `Can't find "${itemId}".` }

    out.related.push({
      icon: dbItem.icon,
      name: dbItem.name,
      price: findPriceByQueryId(itemId),
      highlight: (itemId === queryId)
    })
  }
  for (const itemId of dropEntry.items) {
    const dbItem = findItemByQueryId(itemId)
    if (!dbItem) return { error: `Can't find "${itemId}".` }

    out.items.push({
      icon: dbItem.icon,
      name: dbItem.name,
      price: findPriceByQueryId(itemId)
    })
  }

  return out
}

export default defineComponent({
  components: { ItemQuickPrice },
  props: {
    item: {
      type: Object as PropType<ParsedItem | null>,
      default: null
    },
    clickPosition: {
      type: String,
      required: true
    }
  },
  setup (props) {
    const result = computed(() => {
      if (!props.item) return

      const queryId = getDetailsId(props.item)
      if (!queryId) return

      return getItemPrices(`${queryId.ns}::${queryId.name}${queryId.variant ? ` // ${queryId.variant}` : ''}`)
    })

    const font = computed(() => {
      if (!props.item || dbVersion.value < 0) return null
      return fontFor(props.item)
    })
    function fmt (chaos: number) {
      const v = autoCurrency(chaos)
      return `${displayRounding(v.min, true)} ${v.currency}`
    }
    const fontTitle = 'The Divine Font in the Labyrinth can turn a skill gem into one of its transfigured versions. ' +
      'Prices are poe.ninja\'s for the same level and quality as this gem; (lvl 1) means poe.ninja only has a level 1 price.'

    return { result, font, fmt, fontTitle }
  }
})
</script>

<style lang="postcss" module>
.wrapper {
  display: flex;
  @apply bg-gray-800 text-gray-400 mt-6;
  @apply border border-gray-900;
  border-width: 0.25rem;
  max-width: min(100%, 24rem);
}

.inventory {
  @apply rounded-l-lg;
  box-shadow: inset -0.5rem 0 0.5rem -0.5rem rgb(0 0 0 / 70%);
  border-right: none;
}

.stash {
  @apply rounded-r-lg;
  box-shadow: inset 0.5rem 0 0.5rem -0.5rem rgb(0 0 0 / 70%);
  border-left: none;
}
</style>
