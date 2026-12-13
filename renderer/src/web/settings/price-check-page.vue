<template>
  <!-- Deathloom fork (UI review 13 Dec 2026): Settings → Price check. The price check's own
       settings (price-check/settings-price-check.vue), then the trade site switch (was in
       Panels) and the PoE2 price check's own settings, which had no switch before. -->
  <div>
    <SettingsPricecheck :config="config" :configWidget="configWidget" />
    <div class="max-w-2xl p-2 flex flex-col gap-4">
      <SettingsCard title="Trade site" game="both" icon="fa-exchange-alt">
        <div>
          <ui-toggle :modelValue="pob.tradeLinksInWindow !== false" @update:modelValue="v => { pob.tradeLinksInWindow = v }">
            Open Trade buttons in the Orbhoarder window (Trade site tab)</ui-toggle>
          <div class="setting-help">
            The official trade site in its own tab, signed in separately from your browser (sign in on GGG's own page;
            Orbhoarder never sees your login). Off: Trade buttons open your browser.
          </div>
        </div>
      </SettingsCard>
      <SettingsCard v-if="widget" title="PoE2 trade search" game="poe2" icon="fa-search">
        <div>
          <ui-toggle :modelValue="widget.defaultAllSelected" @update:modelValue="v => { widget!.defaultAllSelected = v }">
            Tick every stat filter at the start</ui-toggle>
          <div class="setting-help">Off: Orbhoarder ticks the usual ones.</div>
        </div>
        <div>
          <ui-toggle :modelValue="widget.rememberCurrency" @update:modelValue="v => { widget!.rememberCurrency = v }">
            {{ t('price_check.remember_currency') }}</ui-toggle>
          <div class="setting-help">The next search starts with the currency you picked last time. Off: only for the same item again.</div>
        </div>
        <div v-if="!poe2" class="setting-help mt-0">Used while you play Path of Exile 2.</div>
      </SettingsCard>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import UiToggle from '@/web/ui/UiToggle.vue'
import type { PriceCheckWidget } from '@/web/overlay/interfaces'
import SettingsPricecheck from '../price-check/settings-price-check.vue'
import SettingsCard from './SettingsCard.vue'
import { configProp, findWidget } from './utils'
import { usePobConfig } from './pob-config'

export default defineComponent({
  name: 'price_check.name',
  components: { SettingsPricecheck, SettingsCard, UiToggle },
  props: configProp(),
  setup (props) {
    const { t } = useI18n()
    return {
      t,
      pob: usePobConfig(() => props.config),
      widget: computed(() => findWidget<PriceCheckWidget>('price-check', props.config)),
      poe2: computed(() => props.config.game === 'poe2')
    }
  }
})
</script>
