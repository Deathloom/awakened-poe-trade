<template>
  <!-- Deathloom fork (UI review 13 Dec 2026): Settings → Map mods (was "Map check").
       Layout review 22 Dec 2026 (step 5): one editor. The list is edited in Mapping →
       Map mods (its own Save, so you can colour mods while you map); this page links there.
       PoE1 only (PoE2 waystones are checked with their own rules). -->
  <div class="max-w-2xl p-2 flex flex-col gap-3">
    <div class="flex items-center gap-2">
      <span class="font-medium">Map mods</span>
      <GameTag game="poe1" only />
    </div>
    <div class="setting-help mt-0">Colour the map mods you can't or won't run; the map check (Check key on a map) marks them. The list lives on the Mapping tab, next to your map session.</div>
    <div><button class="ui-btn" @click="open"><i class="fas fa-skull-crossbones mr-1" />Open Mapping → Map mods</button></div>
  </div>
</template>

<script lang="ts">
import { defineComponent } from 'vue'
import GameTag from '@/web/ui/GameTag.vue'
import { Host } from '@/web/background/IPC'
import { configProp } from './utils'

export default defineComponent({
  name: 'Map mods',
  components: { GameTag },
  props: configProp(),
  setup () {
    // the Orbhoarder window opens on Mapping → Map mods (from the overlay's Settings too)
    function open () {
      Host.sendEvent({ name: 'CLIENT->MAIN::user-action', payload: { action: 'open-window-view', view: 'mapping/mods' } })
    }
    return { open }
  }
})
</script>
