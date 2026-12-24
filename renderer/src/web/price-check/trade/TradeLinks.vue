<template>
  <div class="flex gap-px">
    <template v-if="builtin">
      <button @click="open(false)" class="pc-link bg-gray-700 text-gray-400 rounded-l px-2">{{ t('Trade') }}</button>
      <button @click="open(true)" class="pc-link bg-gray-700 text-gray-400 rounded-r px-2"><i class="fas fa-external-link-alt text-xs" /></button>
    </template>
    <button v-else
      @click="open(true)" class="pc-link bg-gray-700 text-gray-400 rounded px-2">{{ t('Trade') }} <i class="fas fa-external-link-alt text-xs" /></button>
  </div>
</template>

<script lang="ts">
import { defineComponent, PropType, inject, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Host } from '@/web/background/IPC'
import { AppConfig } from '@/web/Config'
import { PriceCheckWidget } from '@/web/overlay/widgets'
import { openTradeLink } from '@/web/desktop/trade-tab'
import { gameKey } from '@/web/game-storage'
import { TRADE_SEARCHES_KEY, parseSearches, pushSearch } from './check-history'

export default defineComponent({
  props: {
    getLink: {
      type: Function as PropType<() => string>,
      required: true
    }
  },
  setup (props) {
    const showBrowser = inject<(url: string) => void>('builtin-browser')!
    const { t } = useI18n()

    return {
      t,
      builtin: computed(() => {
        if (!Host.isElectron) return false
        const priceCheck = AppConfig('price-check') as PriceCheckWidget
        return priceCheck.builtinBrowser
      }),
      open (isExternal: boolean) {
        const link = props.getLink()
        // 100 ideas #10: Market → Checked keeps the last 20 searches you opened
        try {
          const key = gameKey(TRADE_SEARCHES_KEY)
          localStorage.setItem(key, JSON.stringify(pushSearch(parseSearches(localStorage.getItem(key)), link, Date.now())))
        } catch {}
        if (isExternal) {
          // Deathloom fork: Orbhoarder window's Trade site tab (setting) or the browser
          openTradeLink(link)
        } else {
          showBrowser(link)
        }
      }
    }
  }
})
</script>
