<template>
  <!-- Deathloom fork: where the app's panels show (overlay, over the game, Orbhoarder window).
       UI review 13 Dec 2026: "Panels and layouts", cards, PoE1-only panels hidden while PoE2 is
       played, and the cards over the game in one place (the trade site switch is in Price check) -->
  <div class="max-w-2xl p-2 flex flex-col gap-4">
    <div class="setting-help mt-0">
      Panel keys are in <button class="text-blue-400 hover:underline" @click="openPage('hotkeys')">Hotkeys</button>;
      the chat buttons (copy or send) in <button class="text-blue-400 hover:underline" @click="openPage('chat')">Chat commands</button>.
    </div>
    <SettingsCard title="Where panels show" game="both" icon="fa-columns">
      <div class="setting-help mt-0">
        Pick for each panel where you want it: <b>In game</b> (a small window over the game, below),
        the <b>overlay</b> (Shift+Space and its menu) and/or the <b>Orbhoarder window</b>'s Dashboard (arrange it there with Edit layout).
        Every panel also has its own tab in the Orbhoarder window (last column). A panel that's in neither In game nor the overlay opens that tab when you press its key.
        <template v-if="poe2 && hiddenCount">{{ hiddenNames }} {{ hiddenCount === 1 ? 'is' : 'are' }} PoE1 only and hidden while you play PoE2.</template>
      </div>
      <table>
        <tr class="text-gray-500 text-sm">
          <td class="pr-4"></td><td class="pr-4">In game</td><td class="pr-4">Overlay</td><td class="pr-4">Dashboard</td><td>Window tab</td>
        </tr>
        <tr v-for="p of panels" :key="p.key">
          <td class="pr-4 py-0.5" :title="p.hint"><span class="inline-flex items-center gap-1">{{ p.label }}<GameTag v-if="POE1_ONLY_PANELS.has(p.key)" game="poe1" /></span></td>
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
    </SettingsCard>

    <SettingsCard title="Panels over the game" game="both" icon="fa-thumbtack">
      <div class="setting-help mt-0">
        Panels set to <b>In game</b> above are pinned: they stay on screen while the game has focus, in a small window of their own that never
        takes focus from the game. Drag the grip at the top to move it. Unpinned panels only show with
        the overlay open (Shift+Space). If the game crashes with a panel pinned, try "Solid background",
        and make sure the game's Display mode is <b>Windowed Fullscreen</b>.
      </div>
      <!-- review 12 Dec 2026: pinning is the In game column above (it was here too) -->
      <table v-if="pinned.length">
        <tr class="text-gray-500 text-sm">
          <td class="pr-4">Pinned</td><td>Clicks go through while playing</td>
        </tr>
        <tr v-for="p of pinned" :key="p.key">
          <td class="pr-4 py-0.5">{{ p.label }} <span class="text-gray-500 text-sm">({{ hotkeyOf(p) || 'no key' }})</span></td>
          <td><ui-toggle v-model="pob.hud.clickThroughPanels[p.key]" /></td>
        </tr>
      </table>
      <div class="setting-help mt-0">
        Pinned panels start closed: open and close them with their key. Clicks going through means you can't
        press that panel's buttons while you play (Shift+Space makes them clickable).
      </div>
      <ui-toggle v-if="pob.hud.trades" v-model="pob.hud.autoHideTrades">Whispers and ledger opens on a trade whisper and closes when no trades are left</ui-toggle>
      <!-- Deathloom fork (17 Nov): always shown, so it can be found before pinning anything -->
      <div>
        <ui-toggle :modelValue="pob.hud.sharedWindow === true" @update:modelValue="v => { pob.hud.sharedWindow = v }">
          One window for all pinned panels <TestChip kind="test" /></ui-toggle>
        <div class="setting-help">
          Uses less memory with several panels pinned. Clicks outside a panel go to the game; panels set to let clicks
          through still do. Always see-through. If clicks stop reaching the game or a panel, turn this off.
          <template v-if="!pinned.length">Pin a panel (In game, above) to use it.</template>
        </div>
      </div>
      <template v-if="pinned.length">
        <ui-toggle v-if="!pob.hud.sharedWindow" v-model="pob.hud.opaque">Solid background (no see-through window)</ui-toggle>
        <div class="flex items-center gap-2">
          <span class="shrink-0">Opacity</span>
          <input v-model.number="pob.hud.opacity" type="range" min="30" max="100" step="5" class="flex-1" aria-label="Opacity of pinned panels">
          <span class="w-10 text-right">{{ pob.hud.opacity }}%</span>
        </div>
        <div class="flex items-center gap-2">
          <span class="flex-1">Drag a panel's top bar to move it, its bottom-right corner to resize it.</span>
          <button type="button" class="ui-btn" @click="resetHudPositions">Reset positions and sizes</button>
        </div>
      </template>
    </SettingsCard>

    <!-- UI review 13 Dec 2026: the small cards that show over the game by themselves; each
         switch was only on the tab the card belongs to -->
    <SettingsCard title="Cards over the game" game="both" icon="fa-clone">
      <SavedNow text="These switches are saved straight away (no need to press Save) and are the same as the ones on their tabs." />
      <!-- 22 Dec idea 35: snap grid when moving panels and cards over the game -->
      <div>
        <div class="flex items-center gap-2">
          <span>Snap to a grid when you move a panel or card</span>
          <select v-model.number="snap" class="p-1 rounded bg-gray-700 ml-auto" aria-label="Snap grid">
            <option :value="0">Off</option>
            <option :value="2.5">Fine (every 2.5 % of the screen)</option>
            <option :value="5">Coarse (every 5 %)</option>
          </select>
        </div>
        <div class="setting-help">While you drag one (Move, or its drag bar) a faint grid shows and it lines up on it, anywhere on screen; the middle of the screen always counts as a line.</div>
      </div>
      <div>
        <ui-toggle :modelValue="cards.zone" @update:modelValue="v => setCard('zone', v)">Cheat sheet card when you enter {{ poe2 ? 'an ascendancy trial' : 'Delve, Heist, the Temple, the Lab or the Sanctum' }}</ui-toggle>
        <div class="setting-help">The matching cheat sheet, top right. Also on Cheat sheets, at the bottom.</div>
      </div>
      <div>
        <ui-toggle :modelValue="cards.death" @update:modelValue="v => setCard('death', v)">Death recap card</ui-toggle>
        <div class="setting-help">When your character dies: where, deaths this map and session, and the mods of the map you checked that were marked dangerous. Also on This session.</div>
        <ui-toggle :modelValue="cards.hideout" @update:modelValue="v => setCard('hideout', v)">Hideout card</ui-toggle>
        <div class="setting-help">When you enter your hideout: Sell list items whose poe.ninja price dropped 15% or more, and Shopping list items that got 15% cheaper. At most once every 30 minutes, only when something moved. Off unless you turn it on.</div>
      </div>
      <div>
        <ui-toggle :modelValue="cards.level" @update:modelValue="v => setCard('level', v)">Level-up card</ui-toggle>
        <div class="setting-help">When you level up and there is something to do (passive points left, a gem you can use now, a new levelling tree), for 15 seconds. Also on the Levelling tab.</div>
      </div>
      <!-- 1 Jan 2027 (3 Dec #15): the mini bar -->
      <div>
        <ui-toggle :modelValue="cards.mini" @update:modelValue="v => setCard('mini', v)">Mini bar</ui-toggle>
        <div class="setting-help">One line over the game, top middle: the divine ratio, the league and the last price check's answer. For when you'd rather not have panels. Shift+Space to move it. Off unless you turn it on.</div>
      </div>
      <div>
        <ui-toggle :modelValue="cards.coach" @update:modelValue="v => setCard('coach', v)">Coaching cards</ui-toggle>
        <div class="setting-help">A short tip the first time something new happens in game, once per tip and game. Also in Settings → General → Tips.</div>
      </div>
      <!-- layout review 22 Dec 2026 (step 5): the full list of cards (instant price card, break reminder, Conquerors card) -->
      <div v-if="priceCheck">
        <ui-toggle :modelValue="priceCheck.instantCard !== false" @update:modelValue="v => { priceCheck!.instantCard = v }">Instant price card</ui-toggle>
        <div class="setting-help">A small poe.ninja price card the moment you press the Check key, before the trade results. Also in Settings → Price check. Press Save to keep it.</div>
      </div>
      <div>
        <div class="flex items-center gap-2">
          <span>Break reminder card</span>
          <select :value="breakHours" class="p-1 rounded bg-gray-700 ml-auto" aria-label="Break reminder" @change="setBreak(Number(($event.target as HTMLSelectElement).value))">
            <option v-for="h of BREAK_HOURS" :key="h" :value="h">{{ h ? `Every ${h} hour${h === 1 ? '' : 's'} of play` : 'Off' }}</option>
          </select>
        </div>
        <div class="setting-help">A short card (and a Windows notification) after each span of play in one session. Also in Mapping → This session. Saved straight away.</div>
      </div>
      <div class="setting-help mt-0">
        <b>Conquerors card</b> (PoE2): opens with its key in <button class="text-blue-400 hover:underline" @click="openPage('hotkeys')">Hotkeys</button>; nothing opens it by itself.
      </div>
      <!-- idea 30: how see-through each card is (saved with Save, like the rest of Settings) -->
      <div>
        <div class="mb-1">How see-through each card is</div>
        <div v-for="c of CARD_TYPES" :key="c.type" class="flex items-center gap-2 text-sm">
          <span class="w-40 text-gray-400">{{ c.label }}</span>
          <input type="range" :min="CARD_OPACITY_MIN" max="100" step="5" :value="opacityOf(c.type)" class="flex-1" :aria-label="`${c.label}: how solid`"
            @input="e => setOpacity(c.type, Number((e.target as HTMLInputElement).value))">
          <span class="w-10 text-right">{{ opacityOf(c.type) }}%</span>
        </div>
        <div class="setting-help">100% is solid. Lower lets you see the game through the card. Press Save to keep it.</div>
      </div>
      <div class="setting-help mt-0">
        Other cards open with a key: the essence card with Scan, Tree over the game with its key (both in
        <button class="text-blue-400 hover:underline" @click="openPage('hotkeys')">Hotkeys</button>). Hide any card: Shift+Space, then Hide.
      </div>
    </SettingsCard>

    <!-- Deathloom fork (N19): layout presets -->
    <SettingsCard title="Layout presets" game="both" icon="fa-desktop">
      <div class="setting-help mt-0">
        Save where the panels over the game and the overlay widgets are (and their sizes), for example one per monitor or
        resolution, and put them back in one click. This screen: {{ screen }}. Applied when you press Save.
      </div>
      <div class="flex items-center gap-2">
        <input v-model="presetName" maxlength="40" class="rounded bg-gray-800 px-1 flex-1" :placeholder="`Name (e.g. ${screen} or Laptop)`" @keydown.enter="savePresetNow">
        <button type="button" class="ui-btn" @click="savePresetNow">Save current layout</button>
      </div>
      <div v-if="presets.length">
        <div v-for="p of presets" :key="p.name" class="flex items-center gap-2 py-0.5">
          <span class="flex-1 truncate">{{ p.name }}
            <span class="text-gray-500 text-sm">{{ p.screen }}<template v-if="p.screen === screen"> (this screen)</template></span></span>
          <span v-if="applied === p.name" class="text-green-400 text-sm">put back</span>
          <button type="button" class="ui-btn" @click="applyPresetNow(p)">Use</button>
          <button type="button" class="ui-btn" title="Delete this preset" aria-label="Delete this preset" @click="deletePreset(p.name)"><i class="fas fa-trash-alt" /></button>
        </div>
      </div>
    </SettingsCard>
  </div>
</template>

<script lang="ts">
import { loadReminder, saveReminder, REMINDER_HOURS } from '@/web/companion/session-reminder'
import { loadSnap, saveSnap, type SnapStep } from '@/web/overlay/snap-grid'
import { defineComponent, computed, ref } from 'vue'
import { capturePreset, applyPreset, readPresets, savePreset, sortForScreen, screenLabel, type LayoutPreset, type LayoutConfig } from './layout-presets'
import UiToggle from '@/web/ui/UiToggle.vue'
import GameTag from '@/web/ui/GameTag.vue'
import SettingsCard from './SettingsCard.vue'
import { CARD_OPACITY_MIN, cardOpacity } from '../overlay/card-stack'
import SavedNow from './SavedNow.vue'
import TestChip from './TestChip.vue'
import { configProp } from './utils'
import { POE1_ONLY_PANELS } from '@ipc/game'
import { settingsPageRequest } from '../help/help-nav'
import { zoneCardOn, setZoneCardOn } from '../cheats/zone-sheet'
import { deathRecapOn, setDeathRecapOn } from '../companion/death-recap'
import { hideoutCardOn, setHideoutCardOn } from '../companion/hideout-news'
import { levelPingOn, setLevelPingOn } from '../companion/level-ping'
import { miniBarOn, setMiniBarOn } from '../mini-bar/mini-bar'
import { coachOn, setCoachOn } from '../learn/coach-store'
import { defaultHudConfig } from '@/web/Config'
import { PANELS } from '@/web/desktop/panels'
import type { PanelKey, PanelPlacement } from '@ipc/types'
import { usePobConfig, HUD_PANELS, type PanelHotkeyField } from './pob-config'
import type { HudPanel } from '@ipc/types'

export default defineComponent({
  name: 'Panels and layouts',
  components: { UiToggle, GameTag, SettingsCard, SavedNow, TestChip },
  props: configProp(),
  setup (props) {
    const pob = usePobConfig(() => props.config)
    // N19: layout presets
    const screen = screenLabel(window.screen.width, window.screen.height)
    const presetName = ref('')
    const applied = ref('')
    const presets = computed(() => sortForScreen(readPresets(pob.value.layoutPresets), screen))
    const layoutConfig = () => props.config as unknown as LayoutConfig
    // UI review 13 Dec 2026: PoE1-only panels (Atlas tree) are hidden while PoE2 is played
    const poe2 = computed(() => props.config.game === 'poe2')
    const panels = computed(() => PANELS.filter(p => !(poe2.value && POE1_ONLY_PANELS.has(p.key))))
    const hidden = computed(() => PANELS.filter(p => POE1_ONLY_PANELS.has(p.key)).map(p => p.label))
    const pinned = computed(() => HUD_PANELS.filter(p => pob.value.hud[p.key] && !(poe2.value && POE1_ONLY_PANELS.has(p.key))))
    // the cards over the game: their own switches (this PC's storage, saved straight away)
    const cards = ref({ zone: zoneCardOn(), death: deathRecapOn(), level: levelPingOn(), hideout: hideoutCardOn(), coach: coachOn(), mini: miniBarOn() })
    const snapValue = ref<SnapStep>(loadSnap())
    const snap = computed({ get: () => snapValue.value, set: (v: SnapStep) => { snapValue.value = v; saveSnap(v) } })
    function setCard (k: 'zone' | 'death' | 'level' | 'hideout' | 'coach' | 'mini', on: boolean) {
      if (k === 'zone') setZoneCardOn(on)
      else if (k === 'mini') setMiniBarOn(on)
      else if (k === 'coach') setCoachOn(on)
      else if (k === 'death') setDeathRecapOn(on)
      else if (k === 'hideout') setHideoutCardOn(on)
      else setLevelPingOn(on)
      cards.value = { ...cards.value, [k]: on }
    }
    // layout review 22 Dec 2026 (step 5): instant price card (price check widget, saved with Save)
    // and the break reminder (this PC, saved straight away)
    const priceCheck = computed(() => (props.config.widgets as Array<{ wmType: string, instantCard?: boolean }>).find(w => w.wmType === 'price-check'))
    const breakHours = ref(loadReminder().hours)
    function setBreak (h: number) {
      const st = loadReminder()
      saveReminder({ ...st, hours: h, shown: 0 })
      breakHours.value = loadReminder().hours
    }
    // idea 30: per-card see-through
    const CARD_TYPES = [
      { type: 'conquerors-card', label: 'Conquerors card' },
      { type: 'zone-sheet', label: 'Cheat sheet card' },
      { type: 'death-recap', label: 'Death recap card' },
      { type: 'hideout-news', label: 'Hideout card' },
      { type: 'level-ping', label: 'Level-up card' },
      { type: 'coach-card', label: 'Coaching card' },
      { type: 'mini-bar', label: 'Mini bar' }
    ]
    const opacityOf = (type: string) => Math.round(cardOpacity(props.config.cardOpacity?.[type]) * 100)
    function setOpacity (type: string, pct: number) {
      props.config.cardOpacity = { ...(props.config.cardOpacity ?? {}), [type]: Math.round(cardOpacity(pct) * 100) }
    }
    return {
      priceCheck,
      breakHours,
      setBreak,
      BREAK_HOURS: REMINDER_HOURS,
      snap,
      CARD_TYPES,
      CARD_OPACITY_MIN,
      opacityOf,
      setOpacity,
      pob,
      poe2,
      panels,
      pinned,
      hiddenNames: computed(() => hidden.value.join(', ')),
      hiddenCount: computed(() => hidden.value.length),
      POE1_ONLY_PANELS,
      cards,
      setCard,
      openPage (id: string) { settingsPageRequest.value = id },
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
