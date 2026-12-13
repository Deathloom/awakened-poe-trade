<template>
  <!-- Deathloom fork (UI review 13 Dec 2026): the same cards, tickboxes and help text as the
       other settings pages (SettingsCard, ui-toggle, .setting-help) -->
  <div class="max-w-2xl p-2 flex flex-col gap-4">
    <SettingsCard title="League and account" game="both" icon="fa-user">
      <!-- review 12 Dec 2026: the league is picked in Settings → General
           (Market, Profit and the league theme use it too) -->
      <div class="text-gray-500 text-sm">
        {{ t('league') }}: <span class="text-gray-300">{{ leagueId || '—' }}</span>.
        Pick it in <button class="text-blue-400 hover:underline" @click="openGeneral">Settings → General</button>.
      </div>
      <div>
        <div class="mb-1">{{ t('settings.account_name') }}</div>
        <input v-model="accountName" class="rounded bg-gray-900 px-1 block w-full font-poe" />
        <div class="setting-help">Your PoE account name, like Name#1234, so your own listings are marked.</div>
      </div>
      <div>
        <div class="mb-1">{{ t(':show_seller') }}</div>
        <div class="flex">
          <ui-radio v-model="showSeller" :value="false" class="mr-4">{{ t('No') }}</ui-radio>
          <ui-radio v-model="showSeller" value="account" class="mr-4">{{ t('settings.account_name') }}</ui-radio>
          <ui-radio v-model="showSeller" value="ign">{{ t('settings.last_char_name') }}</ui-radio>
        </div>
        <div class="setting-help">{{ t(':highlight_hint') }}</div>
      </div>
    </SettingsCard>

    <SettingsCard title="Trade search" game="both" icon="fa-search">
      <div>
        <div class="mb-1">{{ t(':fill_rolls') }}</div>
        <div class="flex">
          <div class="flex mr-6">
            <span class="mr-1">+-</span>
            <input v-model.number="searchStatRange" class="rounded bg-gray-900 px-1 block w-16 font-poe text-center" />
            <span class="ml-1">%</span>
          </div>
          <ui-radio v-model="searchStatRange" :value="0">{{ t(':fill_roll_exact') }}</ui-radio>
        </div>
      </div>
      <div><ui-toggle v-model="activateStockFilter">{{ t(':select_stock') }}</ui-toggle></div>
      <div><ui-toggle v-model="showCursor">{{ t(':cursor_pos') }}</ui-toggle></div>
      <div class="border-2 rounded border-gray-700">
        <div class="bg-gray-700 p-2">{{ t(':default_settings') }}</div>
        <online-filter-core class="p-2"
          api="trade" context="settings" :filters="onlineFilter" />
      </div>
    </SettingsCard>

    <SettingsCard title="Price card and extras" game="both" icon="fa-tag">
      <!-- Deathloom fork (W1) -->
      <div>
        <ui-toggle v-model="instantCard">Instant price card</ui-toggle>
        <div class="setting-help">Currency, cards and other exchange items show a small poe.ninja card beside the item, with no trade search. Press the key again for live offers.</div>
      </div>
      <!-- the poeprices.info prediction only knows PoE1 items -->
      <div v-if="!poe2">
        <ui-toggle v-model="requestPricePrediction">{{ t(':show_prediction') }} <span class="bg-gray-700 px-1 rounded">www.poeprices.info</span>
          <GameTag game="poe1" class="ml-1" /></ui-toggle>
      </div>
      <!-- Deathloom fork (backlog W17): opt-in, with what it shares and the risk -->
      <div>
        <ui-toggle v-model="claudeLink">Copy for Claude</ui-toggle>
        <div class="setting-help">Adds a <b>Copy for Claude…</b> button under the price check. It shows a preview, then copies the item text (as the game copied it, including any note), the trade prices and search link, and if you tick it, the names and prices of your earlier checks this session.</div>
        <div v-if="claudeLink" class="mt-1 p-2 rounded border border-yellow-700 text-gray-300">
          Orbhoarder never sends this anywhere. Once you paste it into Claude, it goes to Anthropic and is kept with that chat, and may be used to train models if your Claude privacy settings allow it.
          It holds no account name, session id, stash or character data, but check the preview first: an item note or a private league name is included as shown.
        </div>
      </div>
      <div :class="{ 'p-2 bg-orange-600 rounded': builtinBrowser }">
        <ui-toggle v-model="builtinBrowser">{{ t(':enable_browser') }}</ui-toggle>
        <div v-if="builtinBrowser" class="mt-1">{{ t(':builtin_browser_warning') }}</div>
      </div>
    </SettingsCard>

    <SettingsCard title="Search speed" game="both" icon="fa-tachometer-alt">
      <div class="setting-help mt-0">{{ t(':warn_expensive') }}</div>
      <ui-checkbox :values="['app', 'api']"
        v-model="collapseListings">{{ t(':accurate_collapsed') }}</ui-checkbox>
      <div>
        <div class="mb-1">{{ t(':auto_search') }}</div>
        <div class="flex">
          <ui-toggle v-if="hotkeyQuick"
            v-model="smartInitialSearch" class="mr-6">
            <span class="bg-gray-900 text-gray-500 rounded px-2">{{ hotkeyQuick }}</span>
          </ui-toggle>
          <ui-toggle v-if="hotkeyLocked"
            v-model="lockedInitialSearch">
            <span class="bg-gray-900 text-gray-500 rounded px-2">{{ hotkeyLocked }}</span>
          </ui-toggle>
        </div>
      </div>
      <div>
        <div class="mb-1">{{ t(':extra_delay') }}</div>
        <div class="flex">
          <input v-model.number="apiLatencySeconds" class="rounded bg-gray-900 px-1 block w-16 font-poe text-center" />
          <span class="ml-2">{{ t('seconds') }}</span>
        </div>
      </div>
    </SettingsCard>
  </div>
</template>

<script lang="ts">
import { defineComponent, computed } from 'vue'
import { useI18nNs } from '@/web/i18n'
import UiRadio from '@/web/ui/UiRadio.vue'
import UiCheckbox from '@/web/ui/UiCheckbox.vue'
import UiToggle from '@/web/ui/UiToggle.vue'
import OnlineFilterCore from './trade/OnlineFilterCore.vue'
import GameTag from '@/web/ui/GameTag.vue'
import SettingsCard from '../settings/SettingsCard.vue'
import { ItemFilters } from './filters/interfaces.js'
import { configModelValue, configProp, findWidget } from '../settings/utils.js'
import type { PriceCheckWidget } from '@/web/overlay/interfaces'
import { settingsPageRequest } from '../help/help-nav'

export default defineComponent({
  name: 'price_check.name',
  components: { UiRadio, UiCheckbox, UiToggle, OnlineFilterCore, GameTag, SettingsCard },
  props: configProp(),
  setup (props) {
    const configWidget = computed(() => findWidget<PriceCheckWidget>('price-check', props.config)!)

    const { t } = useI18nNs('price_check')

    return {
      t,
      leagueId: computed(() => props.config.leagueId),
      // the game picked on this page (saved or not)
      poe2: computed(() => props.config.game === 'poe2'),
      openGeneral () { settingsPageRequest.value = 'general' },
      accountName: configModelValue(() => props.config, 'accountName'),
      showSeller: configModelValue(() => configWidget.value, 'showSeller'),
      activateStockFilter: configModelValue(() => configWidget.value, 'activateStockFilter'),
      showCursor: configModelValue(() => configWidget.value, 'showCursor'),
      builtinBrowser: configModelValue(() => configWidget.value, 'builtinBrowser'),
      instantCard: configModelValue(() => configWidget.value, 'instantCard'),
      claudeLink: computed({
        get: () => configWidget.value.claudeLink === true,
        set: (on: boolean) => { configWidget.value.claudeLink = on }
      }),
      requestPricePrediction: configModelValue(() => configWidget.value, 'requestPricePrediction'),
      collapseListings: configModelValue(() => configWidget.value, 'collapseListings'),
      hotkeyQuick: computed(() => configWidget.value.hotkey
        ? `${configWidget.value.hotkeyHold} + ${configWidget.value.hotkey}`
        : null),
      hotkeyLocked: computed(() => configWidget.value.hotkeyLocked),
      smartInitialSearch: configModelValue(() => configWidget.value, 'smartInitialSearch'),
      lockedInitialSearch: configModelValue(() => configWidget.value, 'lockedInitialSearch'),
      searchStatRange: computed<number>({
        get () {
          return configWidget.value.searchStatRange
        },
        set (value) {
          if (typeof value !== 'number') return

          if (value >= 0 && value <= 50) {
            configWidget.value.searchStatRange = value
          }
        }
      }),
      apiLatencySeconds: computed<number>({
        get () {
          return configWidget.value.apiLatencySeconds
        },
        set (value) {
          if (typeof value !== 'number') return

          configWidget.value.apiLatencySeconds = Math.min(Math.max(value, 0.5), 10)
        }
      }),
      onlineFilter: {
        get league () { return props.config.leagueId! },
        get offline () { return false },
        get listed () { return null },
        get onlineInLeague () { return false },
        get currency () { return configWidget.value.defaultCurrency },
        set currency (value) { configWidget.value.defaultCurrency = value },
        get merchantOnly () { return configWidget.value.merchantOnly },
        set merchantOnly (value) { configWidget.value.merchantOnly = value },
        collapseListings: 'api',
        collapseMerchant: false
      } satisfies ItemFilters['trade']
    }
  }
})
</script>
