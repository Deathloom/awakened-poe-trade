<template>
  <!-- Deathloom fork: where the app's panels show (overlay, over the game, Orbhoarder window) -->
  <div class="max-w-2xl p-2">
    <div class="text-gray-500 text-sm mb-2">
      Panel hotkeys are in Settings → Hotkeys.
    </div>
    <div class="mb-2">
      <div class="mb-1">Where panels show</div>
      <div class="text-gray-500 text-sm mb-2">
        Pick for each panel where you want it: <b>In game</b> (a small window over the game, below),
        the <b>overlay</b> (Shift+Space and its menu) and/or the <b>Orbhoarder window</b>'s All tab (arrange it there with Edit layout).
        Every panel also has its own tab in the Orbhoarder window (last column). A panel that's in neither In game nor the overlay opens that tab when you press its hotkey.
      </div>
      <table class="mb-2">
        <tr class="text-gray-500 text-sm">
          <td class="pr-4"></td><td class="pr-4">In game</td><td class="pr-4">Overlay</td><td class="pr-4">All tab</td><td>Window tab</td>
        </tr>
        <tr v-for="p of PANELS" :key="p.key">
          <td class="pr-4 py-0.5" :title="p.hint">{{ p.label }}</td>
          <td class="pr-4"><ui-toggle v-if="p.hud" :modelValue="Boolean(pob.hud[p.hud])" @update:modelValue="v => { if (p.hud) pob.hud[p.hud] = v }" /><span v-else class="text-gray-600 text-sm">—</span></td>
          <td class="pr-4">
            <ui-toggle v-if="p.overlay" :modelValue="placement(p.key).overlay !== false" @update:modelValue="v => setPlacement(p.key, 'overlay', v)" />
            <span v-else class="text-gray-600 text-sm">—</span></td>
          <td class="pr-4">
            <ui-toggle v-if="p.window" :modelValue="placement(p.key).window !== false" @update:modelValue="v => setPlacement(p.key, 'window', v)" />
            <span v-else class="text-gray-600 text-sm">—</span></td>
          <td class="text-gray-400 text-sm">{{ p.tab }}</td>
        </tr>
      </table>
    </div>

    <div class="mt-6 mb-2">
      <div class="mb-1">Show while playing</div>
      <div class="text-gray-500 text-sm mb-2">
        Pinned panels stay on screen while the game has focus, in a small window of their own that never
        takes focus from the game. Drag the grip at the top to move it. Unpinned panels only show with
        the overlay active (Shift+Space). If the game crashes with a panel pinned, try "Solid background",
        and make sure the game's Display mode is <b>Windowed Fullscreen</b>.
      </div>
      <table class="mb-2">
        <tr class="text-gray-500 text-sm">
          <td class="pr-4"></td><td class="pr-4">Pinned</td><td>Clicks go through while playing</td>
        </tr>
        <tr v-for="p of HUD_PANELS" :key="p.key">
          <td class="pr-4 py-0.5">{{ p.label }} <span class="text-gray-500 text-sm">({{ hotkeyOf(p) || 'no hotkey' }})</span></td>
          <td class="pr-4"><ui-toggle :modelValue="Boolean(pob.hud[p.key])" @update:modelValue="v => { pob.hud[p.key] = v }" /></td>
          <td><ui-toggle v-if="pob.hud[p.key]" v-model="pob.hud.clickThroughPanels[p.key]" /></td>
        </tr>
      </table>
      <div class="text-gray-500 text-sm mb-2">
        Pinned panels start closed: open and close them with their hotkey. Clicks going through means you can't
        press that panel's buttons while you play (Shift+Space makes them clickable).
      </div>
      <template v-if="pob.hud.trades">
        <ui-toggle v-model="pob.hud.autoHideTrades" class="mb-1">Trade companion opens on a trade whisper and closes when no trades are left</ui-toggle>
      </template>
      <!-- Deathloom fork (17 Nov): always shown, so it can be found before pinning anything -->
      <ui-toggle :modelValue="pob.hud.sharedWindow === true" @update:modelValue="v => { pob.hud.sharedWindow = v }" class="mb-1">
        One window for all pinned panels <span class="bg-gray-200 text-gray-900 rounded px-1 text-sm">test</span></ui-toggle>
      <div class="text-gray-500 text-sm mb-2">
        Uses less memory with several panels pinned. Clicks outside a panel go to the game; panels set to let clicks
        through still do. Always see-through. If clicks stop reaching the game or a panel, turn this off.
        <template v-if="!HUD_PANELS.some(p => pob.hud[p.key])">Pin a panel in the table above to use it.</template>
      </div>
      <template v-if="HUD_PANELS.some(p => pob.hud[p.key])">
        <ui-toggle v-if="!pob.hud.sharedWindow" v-model="pob.hud.opaque" class="mb-1">Solid background (no see-through window)</ui-toggle>
        <div class="flex items-center gap-2 mb-1">
          <span class="shrink-0">Opacity</span>
          <input v-model.number="pob.hud.opacity" type="range" min="30" max="100" step="5" class="flex-1">
          <span class="w-10 text-right">{{ pob.hud.opacity }}%</span>
        </div>
        <div class="flex items-center gap-2">
          <span class="flex-1">Drag a panel's top bar to move it, its bottom-right corner to resize it.</span>
          <button type="button" class="ui-btn" @click="resetHudPositions">Reset positions and sizes</button>
        </div>
      </template>
    </div>
    <!-- Deathloom fork (N19): layout presets -->
    <div class="mt-6 mb-2">
      <div class="mb-1">Layout presets</div>
      <div class="text-gray-500 text-sm mb-1">
        Save where the panels over the game and the overlay widgets are (and their sizes), for example one per monitor or
        resolution, and put them back in one click. This screen: {{ screen }}. Applied when Settings closes, like every setting.
      </div>
      <div class="flex items-center gap-2 mb-1">
        <input v-model="presetName" maxlength="40" class="rounded bg-gray-900 px-1 flex-1" :placeholder="`Name (e.g. ${screen} or Laptop)`" @keydown.enter="savePresetNow">
        <button type="button" class="ui-btn" @click="savePresetNow">Save current layout</button>
      </div>
      <div v-for="p of presets" :key="p.name" class="flex items-center gap-2 py-0.5">
        <span class="flex-1 truncate">{{ p.name }}
          <span class="text-gray-500 text-sm">{{ p.screen }}<template v-if="p.screen === screen"> (this screen)</template></span></span>
        <span v-if="applied === p.name" class="text-green-400 text-sm">put back</span>
        <button type="button" class="ui-btn" @click="applyPresetNow(p)">Use</button>
        <button type="button" class="ui-btn" title="Delete this preset" @click="deletePreset(p.name)"><i class="fas fa-trash-alt" /></button>
      </div>
    </div>

    <div class="mt-6 mb-2">
      <div class="mb-1">Chat buttons (trade companion)</div>
      <select v-model="pob.chatButtons" class="rounded bg-gray-900 px-1">
        <option value="copy">Copy the command (paste it in chat yourself)</option>
        <option value="send">Send it to game chat</option>
      </select>
      <div class="text-gray-500 text-sm mt-1">
        Send: each click focuses the game and sends exactly one chat command (e.g. <code>/invite name</code>),
        the same as a chat hotkey. Nothing is ever sent without a click.
      </div>
    </div>

    <div class="mt-6 mb-2">
      <ui-toggle :modelValue="pob.tradeLinksInWindow !== false" @update:modelValue="v => pob.tradeLinksInWindow = v">
        Open Trade buttons in the Orbhoarder window (Trade site tab)</ui-toggle>
      <div class="text-gray-500 text-sm mt-1">
        The official trade site in its own tab, signed in separately from your browser (sign in on GGG's own page;
        Orbhoarder never sees your login). Off: Trade buttons open your browser as before.
      </div>
    </div>

  </div>
</template>

<script lang="ts">
import { defineComponent, computed, ref } from 'vue'
import { capturePreset, applyPreset, readPresets, savePreset, sortForScreen, screenLabel, type LayoutPreset, type LayoutConfig } from './layout-presets'
import UiToggle from '@/web/ui/UiToggle.vue'
import { configProp } from './utils'
import { defaultHudConfig } from '@/web/Config'
import { PANELS } from '@/web/desktop/panels'
import type { PanelKey, PanelPlacement } from '@ipc/types'
import { usePobConfig, HUD_PANELS, type PanelHotkeyField } from './pob-config'
import type { HudPanel } from '@ipc/types'

export default defineComponent({
  name: 'Panels',
  components: { UiToggle },
  props: configProp(),
  setup (props) {
    const pob = usePobConfig(() => props.config)
    // N19: layout presets
    const screen = screenLabel(window.screen.width, window.screen.height)
    const presetName = ref('')
    const applied = ref('')
    const presets = computed(() => sortForScreen(readPresets(pob.value.layoutPresets), screen))
    const layoutConfig = () => props.config as unknown as LayoutConfig
    return {
      pob,
      screen,
      presetName,
      applied,
      presets,
      savePresetNow () {
        const p = capturePreset(layoutConfig(), presetName.value || screen, screen)
        pob.value.layoutPresets = savePreset(readPresets(pob.value.layoutPresets), p)
        presetName.value = ''
        applied.value = ''
      },
      applyPresetNow (p: LayoutPreset) {
        applyPreset(layoutConfig(), p)
        applied.value = p.name
      },
      deletePreset (name: string) {
        pob.value.layoutPresets = readPresets(pob.value.layoutPresets).filter(p => p.name !== name)
      },
      PANELS,
      HUD_PANELS,
      placement (key: PanelKey): PanelPlacement {
        return pob.value.panels?.[key] ?? {}
      },
      setPlacement (key: PanelKey, where: 'overlay' | 'window', on: boolean) {
        pob.value.panels ??= {}
        pob.value.panels[key] = { ...pob.value.panels[key], [where]: on }
      },
      hotkeyOf (p: { key: HudPanel, hotkey: PanelHotkeyField }) {
        return p.hotkey ? pob.value[p.hotkey] : pob.value.panelKeys?.[p.key]
      },
      // applied when the settings window is closed, like every other setting
      resetHudPositions () {
        pob.value.hud.pos = defaultHudConfig().pos
        pob.value.hud.dims = {}
      }
    }
  }
})
</script>
