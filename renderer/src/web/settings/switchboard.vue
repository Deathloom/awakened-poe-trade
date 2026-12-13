<template>
  <!-- Deathloom fork (W15, 3 Dec 2026): turn whole tools off, presets, give clicks back.
       UI review 13 Dec 2026: "Turn tools on/off" (was Switchboard), texts for the game being played -->
  <div class="max-w-2xl p-2 flex flex-col gap-4">
    <SettingsCard title="Turn tools on or off" game="both" icon="fa-toggle-on">
      <div class="setting-help mt-0">
        Turn off the tools you don't use. A tool that is off has <b>no hotkeys</b> (the keys go to the game as if
        Orbhoarder wasn't running) and <b>no background checks</b>. Its panels and tabs stay where they are, so you can
        still open them from the menu. One list for PoE1 and PoE2; what each one stops is shown for {{ gameName }}.
        Applied when you press Save.
      </div>
      <div>
        <div class="mb-1">Presets</div>
        <div class="flex flex-wrap gap-2">
          <button v-for="p of MODULE_PRESETS" :key="p.id" type="button" class="ui-btn" :title="p.title"
            :class="{ 'ring-1 ring-green-400': preset === p.id }" @click="usePreset(p.id)">{{ p.label }}</button>
        </div>
      </div>
      <table>
        <tr v-for="m of MODULES" :key="m.id">
          <td class="pr-4 py-0.5 align-top whitespace-nowrap"><ui-toggle :modelValue="on(m.id)" @update:modelValue="v => setOn(m.id, v)">{{ m.label }}</ui-toggle></td>
          <td class="text-gray-500 text-sm align-top py-0.5">Off: {{ offText(m) }}</td>
        </tr>
      </table>
      <div class="setting-help mt-0">
        The overlay key ({{ config.overlayKey }}) and the give-clicks-back key below always work.
      </div>
    </SettingsCard>

    <SettingsCard title="Give clicks back to the game" game="both" icon="fa-mouse-pointer">
      <div>
        <div class="flex items-center gap-x-2">
          <span class="flex-1">Safety key</span>
          <hotkey-input :game="config.game" :modelValue="clicksBackKey" class="w-48" @update:modelValue="v => { pob.clicksBackKey = v }" />
        </div>
        <div class="setting-help">
          If the overlay or a panel over the game ever keeps your clicks, press it: the game gets focus, typing in a
          panel ends and every panel over the game lets clicks through until you next press {{ config.overlayKey }}.
          Also in the tray menu (Give clicks back to the game). Default {{ DEFAULT_CLICKS_BACK_KEY }}; clear it for none.
        </div>
      </div>
    </SettingsCard>
  </div>
</template>

<script lang="ts">
import { defineComponent, computed } from 'vue'
import UiToggle from '@/web/ui/UiToggle.vue'
import HotkeyInput from './HotkeyInput.vue'
import SettingsCard from './SettingsCard.vue'
import { configProp } from './utils'
import { usePobConfig } from './pob-config'
import { DEFAULT_CLICKS_BACK_KEY } from '@/web/Config'
import { MODULES, MODULE_PRESETS, cleanOff, matchingPreset, moduleOffText, moduleOn, presetOff, type ModuleDef, type ModuleId, type ModulePresetId } from './modules'

export default defineComponent({
  name: 'Turn tools on/off',
  components: { UiToggle, HotkeyInput, SettingsCard },
  props: configProp(),
  setup (props) {
    const pob = usePobConfig(() => props.config)
    return {
      pob,
      MODULES,
      MODULE_PRESETS,
      DEFAULT_CLICKS_BACK_KEY,
      gameName: computed(() => props.config.game === 'poe2' ? 'PoE2' : 'PoE1'),
      offText: (m: ModuleDef) => moduleOffText(m, props.config.game),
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
