<template>
  <!-- Deathloom fork (layout review 22 Dec 2026, step 1): Troubleshooting. Health check,
       speed and crashes, diagnostics, error log (from Backup and troubleshooting) and
       the Key press log (was under Keys) -->
  <div>
    <SettingsTools :config="config" part="trouble" />
    <DataFiles />
    <div class="max-w-2xl px-2 pt-2 flex items-center gap-2 font-medium"><i class="fas fa-keyboard" />Key press log</div>
    <SettingsDebug :config="config" />
  </div>
</template>

<script lang="ts">
import { defineComponent } from 'vue'
import { configProp } from './utils'
import SettingsTools from './tools.vue'
import SettingsDebug from './debug.vue'
import DataFiles from './DataFiles.vue'

export default defineComponent({
  name: 'Troubleshooting',
  components: { SettingsTools, SettingsDebug, DataFiles },
  props: configProp()
})
</script>
