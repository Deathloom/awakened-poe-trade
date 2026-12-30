<template>
  <!-- Deathloom fork (A4): PoE2 price check. Parser, filters and trade2 search come
       from Exiled Exchange 2 (renderer/src/poe2); this file only feeds them the item. -->
  <div v-if="loadError" class="m-4 p-3 rounded bg-gray-900">
    <div class="font-bold mb-1"><i class="fas fa-exclamation-triangle mr-1" />PoE2 data could not be loaded</div>
    <p class="text-gray-400">{{ loadError }}</p>
  </div>
  <div v-else-if="!ready" class="m-4 text-gray-400"><i class="fas fa-dna fa-spin mr-1" />Loading PoE2 data…</div>
  <template v-else-if="item?.isErr()">
    <ui-error-box class="m-4">
      <template #name>{{ t(item.error.name) }}</template>
      <p>{{ item.error.format ? t(item.error.message, item.error.format) : t(item.error.message) }}</p>
    </ui-error-box>
    <pre class="bg-gray-900 rounded m-4 overflow-x-hidden p-2">{{ item.error.rawText }}</pre>
  </template>
  <template v-else-if="item?.isOk()">
    <unidentified-resolver :item="item.value" @identify="item = ok($event)" />
    <unid-spread :name="item.value.info.refName" :show="item.value.rarity === 'Unique' && item.value.isUnidentified && !!item.value.info.unique" />
    <shopping-flag :names="[item.value.info.refName]" />
    <sold-before :name="item.value.info.refName" />
    <drop-info game="poe2" :unique="item.value.rarity === 'Unique'" :name="item.value.info.refName" :base="item.value.info.unique?.base ?? item.value.info.refName" />
    <never-sink-tier game="poe2" :item="item.value" />
    <item-patch-notes v-if="patchItem" :item="patchItem" />
    <open-affixes :item="affixItem(item.value)" />
    <weapon-dps v-if="item.value.weaponAS" :name="item.value.info.name" :weapon="{ phys: item.value.weaponPHYSICAL, ele: item.value.weaponELEMENTAL, chaos: item.value.weaponCHAOS, aps: item.value.weaponAS }" />
    <!-- Deathloom fork (PoE2 wave P4): what the item does to your build (PoB-PoE2) -->
    <build-impact v-if="impactItem" :item="impactItem" class="mx-4 mt-4 -mb-2" />
    <!-- PoE2 wave 5: waystone mods bad for your build -->
    <poe2-waystone-warnings v-if="isWaystone" :raw-text="item.value.rawText || clipboard" class="mx-4 mt-4 -mb-2" />
    <!-- Deathloom fork (W7): waystone value for your farming goal -->
    <map-value v-if="isWaystone" :raw-text="item.value.rawText || clipboard" game="poe2" :danger="waystoneDanger" class="mx-2 mt-4 -mb-2" />
    <checked-item v-if="isLeagueSelected" :item="item.value" :advanced-check="advancedCheck" :initial-search="initialSearch ?? null" />
  </template>
</template>

<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { type Result, ok, err } from 'neverthrow'
import UiErrorBox from '@/web/ui/UiErrorBox.vue'
import { useLeagues } from '@/web/background/Leagues'
import { loadPoe2Data } from './poe2-data'
import { ItemCategory, ItemRarity, parseClipboard, type ParsedItem } from '@/poe2/parser'
import { usePoeninja } from '@/poe2/web/background/Prices'
import { rememberPriceCheck } from '@/web/background/price-warmup'
import CheckedItem from '@/poe2/web/price-check/CheckedItem.vue'
import UnidentifiedResolver from '@/poe2/web/price-check/unidentified-resolver/UnidentifiedResolver.vue'
import UnidSpread from './unidentified-resolver/UnidSpread.vue'
import BuildImpact from './build-impact/BuildImpact.vue'
import Poe2WaystoneWarnings from './Poe2WaystoneWarnings.vue'
import MapValue from '@/web/map-check/MapValue.vue'
import { useWaystoneDanger } from '@/web/map-check/waystone-danger'
import ShoppingFlag from './shopping-flag/ShoppingFlag.vue'
import SoldBefore from './shopping-flag/SoldBefore.vue'
import DropInfo from './drop-info/DropInfo.vue'
import NeverSinkTier from './neversink-tier/NeverSinkTier.vue'
import OpenAffixes from './open-affixes/OpenAffixes.vue'
import WeaponDps from './open-affixes/WeaponDps.vue'
import type { AffixItem } from './open-affixes/open-affixes'
import ItemPatchNotes from './patch-notes-chips/ItemPatchNotes.vue'
import type { PatchNoteItem } from './patch-notes-chips/item-patch-notes'

// not gear: PoB has nothing to compare
const NOT_GEAR = new Set<ItemCategory>([
  ItemCategory.Unknown, ItemCategory.Map, ItemCategory.Waystone, ItemCategory.Currency, ItemCategory.Gem,
  ItemCategory.SkillGem, ItemCategory.SupportGem, ItemCategory.MetaGem, ItemCategory.UncutGem,
  ItemCategory.DivinationCard, ItemCategory.Tablet, ItemCategory.MapFragment, ItemCategory.Invitation,
  ItemCategory.Relic, ItemCategory.Augment, ItemCategory.Wombgift, ItemCategory.Voidstone
])

type ParseError = { name: string, message: string, rawText: string, format?: string[] }

const props = defineProps<{
  clipboard: string
  advancedCheck: boolean
  // changes on every check, so the same text checked twice is parsed again
  checkId: number
  // Deathloom fork (W1): set by the instant card
  initialSearch?: boolean | null
}>()

const { t } = useI18n()
const leagues = useLeagues()
const isLeagueSelected = computed(() => Boolean(leagues.selectedId.value))

const ready = shallowRef(false)
const loadError = shallowRef<string | null>(null)
const item = shallowRef<null | Result<ParsedItem, ParseError>>(null)
// gear only (one object per check, so the impact panel asks PoB once)
const impactItem = computed(() => {
  const v = item.value
  if (!v?.isOk()) return null
  const it = v.value
  if (it.category == null || NOT_GEAR.has(it.category)) return null
  return { rawText: it.rawText || props.clipboard, rarity: it.rarity }
})

// 30 Dec 2026 (ideas C1–C3): PoE2 1.0.1 notes (old jewellery rolls, Verisium uniques, Prospero's Coin)
const patchItem = computed<PatchNoteItem | null>(() => {
  const v = item.value
  if (!v?.isOk()) return null
  return {
    game: 'poe2',
    rarity: v.value.rarity,
    uniqueName: v.value.rarity === 'Unique' ? v.value.info.refName : undefined,
    mods: v.value.newMods.map(m => ({ name: m.info.name, value: m.stats[0]?.roll?.value }))
  }
})

// idea D7: what the open prefix / suffix chip reads
function affixItem (it: ParsedItem): AffixItem {
  return { rarity: it.rarity, category: it.category, isUnidentified: it.isUnidentified, isCorrupted: it.isCorrupted, isMirrored: it.isMirrored, isUnmodifiable: it.isUnmodifiable, mods: it.newMods.map(m => ({ type: m.info.type, generation: m.info.generation })) }
}
const isWaystone = computed(() => {
  const v = item.value
  return Boolean(v?.isOk() && (v.value.category === ItemCategory.Waystone || v.value.category === ItemCategory.Map))
})
// Deathloom fork (map worth-running score): waystone danger for the score
const waystoneDanger = useWaystoneDanger(() => item.value?.isOk() ? (item.value.value.rawText || props.clipboard) : '').danger

watch(() => [props.clipboard, props.checkId], async () => {
  try {
    await loadPoe2Data()
    ready.value = true
  } catch (e) {
    loadError.value = (e as Error).message
    return
  }
  const clipboard = props.clipboard
  item.value = parseClipboard(clipboard)
    .andThen(item => (
      (item.category === ItemCategory.HeistContract || item.category === ItemCategory.Sentinel) &&
      item.rarity !== ItemRarity.Unique)
      ? err('item.unknown')
      : ok(item))
    .mapErr((e: string) => {
      if (e.startsWith('item.wrong_language')) {
        const [name, gameLang, appLang] = e.split('|')
        return { name, message: `${name}_help`, rawText: clipboard, format: [gameLang, appLang] }
      }
      return { name: e, message: `${e}_help`, rawText: clipboard }
    })
  if (item.value.isOk()) {
    usePoeninja().queuePricesFetch()
    rememberPriceCheck('poe2')
  }
}, { immediate: true })
</script>
