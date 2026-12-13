<template>
  <!-- Deathloom fork (UI review 13 Dec 2026): "Key press log" (was Debug): what it is for -->
  <div class="layout-column">
    <div class="p-2 shadow flex flex-col gap-1">
      <div class="flex items-center gap-2">
        <ui-toggle v-model="logKeys">{{ t('settings.debug_hotkeys') }}</ui-toggle>
        <GameTag game="both" />
      </div>
      <div class="setting-help mt-0">
        When a hotkey does nothing, turn this on, press Save, then press the key in the game: the log below shows what Orbhoarder
        saw. Turn it off again afterwards. The app's other messages show here too.
      </div>
    </div>
    <pre class="p-2 overflow-y-scroll flex-1">{{ logs }}</pre>
  </div>
</template>

<script lang="ts">
import { defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import UiToggle from '@/web/ui/UiToggle.vue'
import GameTag from '@/web/ui/GameTag.vue'
import { configProp, configModelValue } from './utils'
import { Host } from '@/web/background/IPC'

export default defineComponent({
  name: 'Key press log',
  components: { UiToggle, GameTag },
  props: configProp(),
  setup (props) {
    const { t } = useI18n()

    return {
      t,
      logs: Host.logs,
      logKeys: configModelValue(() => props.config, 'logKeys')
    }
  }
})
</script>
