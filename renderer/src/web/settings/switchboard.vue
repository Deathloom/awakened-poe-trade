<template>
  <!-- Deathloom fork (W15, 3 Dec 2026): turn whole tools off, presets, give clicks back -->
  <div class="max-w-2xl p-2">
    <div class="text-gray-500 text-sm mb-2">
      Turn off the tools you don't use. A tool that is off has <b>no hotkeys</b> (the keys go to the game as if
      Orbhoarder wasn't running) and <b>no background checks</b>. Its panels and tabs stay where they are, so you can
      still open them from the menu. Same for PoE1 and PoE2. Applied when Settings closes, like every setting.
    </div>
    <div class="mb-1">Presets</div>
    <div class="flex flex-wrap gap-2 mb-4">
      <button v-for="p of MODULE_PRESETS" :key="p.id" type="button" class="ui-btn" :title="p.title"
        :class="{ 'ring-1 ring-green-400': preset === p.id }" @click="usePreset(p.id)">{{ p.label }}</button>
    </div>
    <table class="mb-2">
      <tr v-for="m of MODULES" :key="m.id">
        <td class="pr-4 py-0.5 align-top"><ui-toggle :modelValue="on(m.id)" @update:modelValue="v => setOn(m.id, v)">{{ m.label }}</ui-toggle></td>
        <td class="text-gray-500 text-sm align-top py-0.5">Off: {{ m.off }}</td>
      </tr>
    </table>
    <div class="text-gray-500 text-sm mb-6">
      The overlay key ({{ config.overlayKey }}) and the give-clicks-back key below always work.
    </div>

    <div class="mb-1">Give clicks back to the game</div>
    <div class="flex items-center gap-x-2 mb-1">
      <span class="flex-1">Safety key</span>
      <hotkey-input :modelValue="clicksBackKey" class="w-48" @update:modelValue="v => { pob.clicksBackKey = v }" />
    </div>
    <div class="text-gray-500 text-sm">
      If the overlay or a panel over the game ever keeps your clicks, press it: the game gets focus, typing in a
      panel ends and every panel over the game lets clicks through until you next press {{ config.overlayKey }}.
      Also in the tray menu (Give clicks back to the game). Default {{ DEFAULT_CLICKS_BACK_KEY }}; clear it for none.
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, computed } from 'vue'
import UiToggle from '@/web/ui/UiToggle.vue'
import HotkeyInput from './HotkeyInput.vue'
import { configProp } from './utils'
import { usePobConfig } from './pob-config'
import { DEFAULT_CLICKS_BACK_KEY } from '@/web/Config'
import { MODULES, MODULE_PRESETS, cleanOff, matchingPreset, moduleOn, presetOff, type ModuleId, type ModulePresetId } from './modules'

export default defineComponent({
  name: 'Switchboard',
  components: { UiToggle, HotkeyInput },
  props: configProp(),
  setup (props) {
    const pob = usePobConfig(() => props.config)
    return {
      pob,
      MODULES,
      MODULE_PRESETS,
      DEFAULT_CLICKS_BACK_KEY,
      preset: computed(() => matchingPreset(pob.value.modulesOff)),
      clicksBackKey: computed(() => pob.value.clicksBackKey === undefined ? DEFAULT_CLICKS_BACK_KEY : pob.value.clicksBackKey),
      on: (id: ModuleId) => moduleOn(pob.value.modulesOff, id),
      setOn (id: ModuleId, v: boolean) {
        const off = cleanOff(pob.value.modulesOff).filter(m => m !== id)
        if (!v) off.push(id)
        pob.value.modulesOff = off
      },
      usePreset (id: ModulePresetId) {
        pob.value.modulesOff = presetOff(id)
      }
    }
  }
})
</script>
