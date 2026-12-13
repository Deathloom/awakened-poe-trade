<template>
  <!-- Deathloom fork (UI review 13 Dec 2026): Settings → Map mods (was "Map check").
       The list is PoE1's map mods; PoE2 waystones are checked with their own rules, so
       the page is hidden from the menu while PoE2 is played. -->
  <div class="flex flex-col h-full">
    <div class="px-2 pt-2 flex items-center gap-2">
      <span class="font-medium">Map mods</span>
      <GameTag game="poe1" only />
      <span class="setting-help mt-0">Colour the map mods you can't or won't run; the map check (Check key on a map) marks them.</span>
    </div>
    <SettingsMaps class="flex-1 min-h-0" :config="config" :configWidget="configWidget" />
  </div>
</template>

<script lang="ts">
import { defineComponent } from 'vue'
import GameTag from '@/web/ui/GameTag.vue'
import SettingsMaps from '../map-check/settings-maps.vue'
import { configProp } from './utils'

export default defineComponent({
  name: 'Map mods',
  components: { GameTag, SettingsMaps },
  props: configProp()
})
</script>
