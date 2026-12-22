<template>
  <!-- Deathloom fork (layout review 22 Dec 2026, step 1): Your data. Settings backup,
       saved data, Export to CSV (from Backup and troubleshooting) and Tab usage stats -->
  <div>
    <SettingsTools :config="config" part="data" />
    <div class="max-w-2xl px-2 pt-2 flex items-center gap-2 font-medium"><i class="fas fa-chart-bar" />Tab usage stats</div>
    <SettingsUsage />
  </div>
</template>

<script lang="ts">
import { defineComponent } from 'vue'
import { configProp } from './utils'
import SettingsTools from './tools.vue'
import SettingsUsage from './usage.vue'

export default defineComponent({
  name: 'Your data',
  components: { SettingsTools, SettingsUsage },
  props: configProp()
})
</script>
