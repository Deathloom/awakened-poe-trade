<template>
  <!-- Deathloom fork (UI review 13 Dec 2026): one card per part, each marked with its game -->
  <div class="max-w-2xl p-2 flex flex-col gap-4">
    <SettingsCard title="Game" game="both" icon="fa-gamepad">
      <!-- Deathloom fork (wave 6): Auto follows the game that has focus; PoE1 / PoE2 pin one -->
      <div>
        <div class="flex gap-x-4">
          <ui-radio v-model="gameMode" value="auto">Automatic</ui-radio>
          <ui-radio v-model="gameMode" value="poe1">Path of Exile 1</ui-radio>
          <ui-radio v-model="gameMode" value="poe2">Path of Exile 2 <TestChip kind="beta" /></ui-radio>
        </div>
        <div class="setting-help">
          <template v-if="customTitle">Automatic is off while a custom window title is set (Overlay, below).</template>
          <template v-else-if="gameMode === 'auto'">Follows whichever game window has focus (now: {{ game === 'poe2' ? 'Path of Exile 2' : 'Path of Exile 1' }}).</template>
          <template v-else>Stays on this game even when the other one is open.</template>
          <template v-if="game === 'poe2'">
            PoE2: price check uses the PoE2 trade site with quick poe.ninja prices (English game client only); PoE1-only tabs and settings pages are hidden.
          </template>
        </div>
      </div>
      <LeaguePicker :config="config" />
      <div>
        <div class="mb-1">{{ t(':language') }}</div>
        <select v-model="language" class="p-1 rounded bg-gray-700 w-24">
          <option value="en">English</option>
          <option value="ru">Русский</option>
          <option value="cmn-Hant">正體中文</option>
          <option value="ko">한국어</option>
        </select>
      </div>
      <div v-if="language === 'cmn-Hant'">
        <div class="mb-1">{{ t('realm') }}</div>
        <div class="flex gap-x-4">
          <ui-radio v-model="realm" value="pc-ggg">{{ t('realm_intl') }}</ui-radio>
          <ui-radio v-model="realm" value="pc-garena">{{ t('Hotcool') }}</ui-radio>
        </div>
      </div>
      <ui-toggle v-if="language !== 'en' && realm === 'pc-ggg'"
        :modelValue="useIntlSite" :class="{ 'text-gray-500': forcedIntlSite }"
        @update:modelValue="v => { if (!forcedIntlSite) useIntlSite = v }">{{ t(':use_intl_site') }} <code>www.pathofexile.com</code></ui-toggle>
    </SettingsCard>

    <!-- UI review 13 Dec 2026: both games' files, each marked (was only the game being played) -->
    <SettingsCard title="Game files" game="both" icon="fa-file-alt">
      <div class="setting-help mt-0">Leave a box empty and Orbhoarder finds the file by itself (default folders, else next to the running game).</div>
      <div>
        <div class="mb-1 flex items-center gap-2">{{ t(':poe_log_file') }} <GameTag game="poe1" /></div>
        <input v-model.trim="clientLog"
          class="rounded bg-gray-800 px-1 block w-full font-sans placeholder:text-gray-600" placeholder="...?/Grinding Gear Games/Path of Exile/logs/Client.txt (empty = find it)">
      </div>
      <div>
        <div class="mb-1 flex items-center gap-2">{{ t(':poe_cfg_file') }} <GameTag game="poe1" /></div>
        <input v-model.trim="gameConfig"
          class="rounded bg-gray-800 px-1 block w-full font-sans placeholder:text-gray-600" placeholder="...?/My Games/Path of Exile/production_Config.ini (empty = find it)">
      </div>
      <div>
        <div class="mb-1 flex items-center gap-2">{{ t(':poe_log_file') }} <GameTag game="poe2" /></div>
        <input v-model.trim="clientLogPoe2"
          class="rounded bg-gray-800 px-1 block w-full font-sans placeholder:text-gray-600" placeholder="...?/Path of Exile 2/logs/Client.txt (empty = find it)">
      </div>
      <div>
        <div class="mb-1 flex items-center gap-2">{{ t(':poe_cfg_file') }} <GameTag game="poe2" /></div>
        <input v-model.trim="gameConfigPoe2"
          class="rounded bg-gray-800 px-1 block w-full font-sans placeholder:text-gray-600" placeholder="...?/My Games/Path of Exile 2/poe2_production_Config.ini (empty = find it)">
        <div class="setting-help">Each game only ever reads its own log and config.</div>
      </div>
    </SettingsCard>

    <SettingsCard title="Overlay" game="both" icon="fa-layer-group">
      <div>
        <div class="mb-1">{{ t(':overlay_bg') }}</div>
        <div class="flex gap-4 items-baseline">
          <input v-model="overlayBackground" class="rounded bg-gray-800 px-1 block w-48 font-poe text-center" />
          <ui-radio v-model="overlayBackground" value="rgba(255, 255, 255, 0)">{{ t(':overlay_bg_none') }}</ui-radio>
        </div>
      </div>
      <ui-toggle v-if="overlayBackground !== 'rgba(255, 255, 255, 0)'"
        v-model="overlayBackgroundClose">{{ t(':overlay_bg_focus_game') }}</ui-toggle>
      <ui-toggle v-model="showAttachNotification">{{ t(':show_overlay_ready') }}</ui-toggle>
      <ui-toggle v-model="restoreClipboard">{{ t(':restore_clipboard') }}</ui-toggle>
      <div>
        <div class="mb-1">{{ t(':window_title') }}</div>
        <input v-model="windowTitle" class="rounded bg-gray-800 px-1 block w-full font-poe" />
        <div class="setting-help">Only if you renamed the game's window. Orbhoarder restarts by itself after a change.</div>
      </div>
      <!-- UI review 13 Dec 2026: font size was here and in Appearance; Appearance keeps it -->
      <div class="setting-help mt-0">Font size is in <button class="text-blue-400 hover:underline" @click="openPage('appearance')">Appearance</button>.</div>
    </SettingsCard>

    <!-- Deathloom fork: startup, windows, updates and problem reports -->
    <SettingsCard title="Start and windows" game="both" icon="fa-window-restore">
      <div>
        <ui-toggle :modelValue="pob.startWithWindows !== false" @update:modelValue="pob.startWithWindows = $event">Start Orbhoarder with Windows</ui-toggle>
        <div class="setting-help">
          Starts in the tray when you sign in to Windows, so hotkeys, the HUD and updates are ready before the game.
        </div>
      </div>
      <div>
        <ui-toggle :modelValue="pob.desktopAtStart === true" @update:modelValue="pob.desktopAtStart = $event">Open the Orbhoarder window when the game starts</ui-toggle>
        <div class="setting-help">
          A normal window with all panels (build, guide, trades, market) for a second screen. Also from the tray:
          double-click the icon or "Open Orbhoarder window". It remembers its screen, position and size.
        </div>
      </div>
      <div>
        <ui-toggle :modelValue="pob.window2?.enabled === true" @update:modelValue="pob.window2 = { ...pob.window2, enabled: $event }">Second Orbhoarder window (for a third screen)</ui-toggle>
        <div class="setting-help">
          Its own tabs, All-tab layout and look (Settings → Appearance in that window), and its own screen and position.
          Open it from the tray: "Open second Orbhoarder window". Trade pages, panel hotkeys and the Lab button (PoE1) still go to the main window.
        </div>
        <ui-toggle v-if="pob.window2?.enabled" class="mt-2" :modelValue="pob.window2.atStart === true" @update:modelValue="pob.window2 = { ...pob.window2, atStart: $event }">Open it when the game starts too</ui-toggle>
      </div>
    </SettingsCard>

    <!-- 1 Jan 2027 (idea H7): settings sync, off by default -->
    <SettingsCard title="Settings sync" game="both" icon="fa-cloud">
      <div>
        <ui-toggle :modelValue="pob.settingsSync === true" @update:modelValue="pob.settingsSync = $event">Save my settings to my Discord sign-in when I press Save</ui-toggle>
        <div class="setting-help">
          Off unless you turn it on. Your settings are encrypted on this PC with your build sharing keys before they leave, so the login
          service and friends you share builds with can't read them. This PC's game folders, window title and where your panels sit are left out.
          Needs the Discord sign-in and build sharing set up once (Build → Build sync).
        </div>
        <div class="flex flex-wrap gap-2 mt-1">
          <button class="ui-btn" :disabled="syncBusy" :title="syncBusy ? 'Busy…' : undefined" @click="saveNow"><i class="fas fa-cloud-upload-alt mr-1" />Save now</button>
          <button class="ui-btn" :disabled="syncBusy" :title="syncBusy ? 'Busy…' : undefined" @click="loadNow"><i class="fas fa-cloud-download-alt mr-1" />Load from my account</button>
          <button class="ui-btn" :disabled="syncBusy" :title="syncBusy ? 'Busy…' : undefined" @click="removeSettingsFromAccount"><i class="fas fa-trash-alt mr-1" />Remove from my account</button>
        </div>
        <div v-if="syncText" class="setting-help" role="status">{{ syncText }}</div>
      </div>
    </SettingsCard>
    <SettingsCard title="Updates and problem reports" game="both" icon="fa-sync-alt">
      <div>
        <div class="mb-1">Updates</div>
        <select :value="pob.updateChannel ?? (/-beta\.\d+$/.test(appVersion) ? 'testing' : 'stable')" class="rounded bg-gray-800 px-1"
          @change="pob.updateChannel = (($event.target as HTMLSelectElement).value as 'stable' | 'testing')">
          <option value="stable">Stable releases (everyone)</option>
          <option value="testing">Testing: also test releases (to try changes before friends get them)</option>
        </select>
        <div class="setting-help">
          Testing installs test versions (like 1.0.89-beta.1) as soon as they're out, and the stable release when it comes.
          Switching back to Stable keeps the version you have until a newer stable release.
        </div>
        <!-- 1 Jan 2027 (idea #45): testers can go back one version -->
        <div v-if="(pob.updateChannel ?? (/-beta\.\d+$/.test(appVersion) ? 'testing' : 'stable')) === 'testing'" class="mt-2">
          <button v-if="!confirmRollback" class="ui-btn" @click="confirmRollback = true"><i class="fas fa-undo mr-1" />Go back one version</button>
          <span v-else class="flex flex-wrap items-center gap-2">
            <span>Install the version before {{ appVersion }}? Your settings stay.</span>
            <button class="ui-btn ui-btn-primary" @click="confirmRollback = false; rollBack()">Go back</button>
            <button class="ui-btn" @click="confirmRollback = false">Cancel</button>
          </span>
          <div v-if="rollbackText" class="setting-help" role="status">{{ rollbackText }}</div>
        </div>
      </div>
      <div>
        <ui-toggle :modelValue="pob.errorReports === true" @update:modelValue="pob.errorReports = $event">Send problem reports automatically</ui-toggle>
        <div class="setting-help">
          Off unless you turn it on. When Orbhoarder or its Path of Building hits an error, it sends a report to
          Orbhoarder's build sync service with your build sync sign-in: the version and the error only, with your
          Windows user folder, names, codes and IDs taken out, and nothing that says who you are. Reports are kept
          30 days. Not sent when you're not signed in to build sync.
          Tray → Report a problem… for anything else.
        </div>
      </div>
      <!-- UI review 13 Dec 2026: the patch notes check had a switch here and one in Turn tools
           on/off; that one is kept -->
      <div class="setting-help mt-0">
        New patch notes alert (each game reads its own forum):
        <button class="text-blue-400 hover:underline" @click="openPage('switchboard')">Turn tools on/off → Patch notes check</button>.
      </div>
    </SettingsCard>

    <!-- UI review 13 Dec 2026: first-time tips (onboarding/hints.ts) -->
    <SettingsCard title="Tips" game="both" icon="fa-lightbulb">
      <div class="flex items-center gap-2">
        <button type="button" class="ui-btn" @click="showTipsAgain">Show tips again</button>
        <span v-if="tipsReset" class="text-green-400 text-sm" role="status">Tips will show again.</span>
      </div>
      <div class="setting-help mt-0">The short first-time tips you closed come back, in every window. Saved straight away.</div>
      <div>
        <ui-toggle :modelValue="coach" @update:modelValue="setCoach">Coaching cards over the game</ui-toggle>
        <div class="setting-help">A short card the first time something new happens in game: your first passive point, support gems, the resistance drop, a Labyrinth trial, your first map or waystone, your first death, your first trade whisper. Each shows once per game. Saved straight away.</div>
      </div>
      <!-- 100 ideas #25, #31 -->
      <div>
        <ui-toggle :modelValue="mapCheck" @update:modelValue="setMapCheck">First map checklist over the game</ui-toggle>
        <div class="setting-help">The first map or waystone of each play session shows a short card: flasks (charms in PoE2), the map device and the map's mods, and once per league a reminder to use a stricter loot filter. Off until you turn it on; saved straight away.</div>
      </div>
    </SettingsCard>
  </div>
</template>

<script lang="ts">
import { coachOn, setCoachOn, mapCheckOn, setMapCheckOn } from '@/web/learn/coach-store'
import { defineComponent, computed, ref, onUnmounted } from 'vue'
import { useI18nNs } from '@/web/i18n'
import UiRadio from '@/web/ui/UiRadio.vue'
import UiToggle from '@/web/ui/UiToggle.vue'
import GameTag from '@/web/ui/GameTag.vue'
import LeaguePicker from './LeaguePicker.vue'
import SettingsCard from './SettingsCard.vue'
import TestChip from './TestChip.vue'
import { settingsPageRequest } from '../help/help-nav'
import { Host } from '@/web/background/IPC'
import { usePobConfig } from './pob-config'
import { configModelValue, configProp } from './utils'
import { AppConfig } from '@/web/Config'
import { applyGameSwitch, isDefaultWindowTitle, type GameMode } from '@ipc/game'
import { resetHints } from '@/web/onboarding/hints'
import { saveSettingsToAccount, loadSettingsFromAccount, removeSettingsFromAccount, settingsSyncText, settingsSyncBusy } from './settings-sync-store'
import { rollBack, rollbackText } from './rollback-store'

export default defineComponent({
  name: 'settings.general',
  components: { UiRadio, UiToggle, GameTag, LeaguePicker, SettingsCard, TestChip },
  props: configProp(),
  setup (props) {
    // new-player mode: coaching cards switch (this PC, saved straight away)
    const coachRef = ref(coachOn())
    const mapCheckRef = ref(mapCheckOn())
    const { t } = useI18nNs('settings')

    // UI review 13 Dec 2026: Show tips again (the same reset as Help → Show tips again)
    const tipsReset = ref(false)
    let tipsTimer: ReturnType<typeof setTimeout> | undefined
    onUnmounted(() => { clearTimeout(tipsTimer) })
    function showTipsAgain () {
      resetHints()
      tipsReset.value = true
      clearTimeout(tipsTimer)
      tipsTimer = setTimeout(() => { tipsReset.value = false }, 4000)
    }

    // 1 Jan 2027 (idea H7): settings sync. A load puts the merged settings on screen; Save keeps them.
    async function loadNow () {
      const merged = await loadSettingsFromAccount(props.config)
      if (!merged) return
      const target = props.config as unknown as Record<string, unknown>
      for (const k of Object.keys(merged)) target[k] = merged[k]
    }
    return {
      syncText: settingsSyncText,
      syncBusy: settingsSyncBusy,
      saveNow () { saveSettingsToAccount(props.config).catch(() => {}) },
      loadNow,
      removeSettingsFromAccount,
      confirmRollback: ref(false),
      rollBack,
      rollbackText,
      coach: coachRef,
      setCoach (on: boolean) { setCoachOn(on); coachRef.value = coachOn() },
      mapCheck: mapCheckRef,
      setMapCheck (on: boolean) { setMapCheckOn(on); mapCheckRef.value = mapCheckOn() },
      t,
      tipsReset,
      showTipsAgain,
      openPage (id: string) { settingsPageRequest.value = id },
      pob: usePobConfig(() => props.config),
      appVersion: Host.version,
      overlayBackgroundClose: configModelValue(() => props.config, 'overlayBackgroundClose'),
      overlayBackground: configModelValue(() => props.config, 'overlayBackground'),
      clientLog: configModelValue(() => props.config, 'clientLog'),
      gameConfig: configModelValue(() => props.config, 'gameConfig'),
      clientLogPoe2: configModelValue(() => props.config, 'clientLogPoe2'),
      gameConfigPoe2: configModelValue(() => props.config, 'gameConfigPoe2'),
      language: computed<typeof props.config.language>({
        get () { return props.config.language },
        set (value) {
          props.config.language = value
          AppConfig().language = value
          if (value !== 'cmn-Hant') {
            props.config.realm = 'pc-ggg'
          }
          props.config.useIntlSite = (props.config.realm === 'pc-ggg' && value === 'cmn-Hant')
        }
      }),
      realm: computed<typeof props.config.realm>({
        get () { return props.config.realm },
        set (value) {
          props.config.realm = value
          props.config.useIntlSite = (value === 'pc-ggg' && props.config.language === 'cmn-Hant')
        }
      }),
      useIntlSite: configModelValue(() => props.config, 'useIntlSite'),
      forcedIntlSite: computed(() => props.config.realm === 'pc-ggg' && props.config.language === 'cmn-Hant'),
      restoreClipboard: configModelValue(() => props.config, 'restoreClipboard'),
      showAttachNotification: configModelValue(() => props.config, 'showAttachNotification'),
      windowTitle: configModelValue(() => props.config, 'windowTitle'),
      game: computed(() => props.config.game),
      customTitle: computed(() => !isDefaultWindowTitle(props.config.windowTitle)),
      gameMode: computed<GameMode>({
        get () { return props.config.gameMode },
        set (value) {
          props.config.gameMode = value
          // a pinned game switches now; Automatic waits for the next game window
          if (value !== 'auto') applyGameSwitch(props.config, value)
        }
      })
    }
  }
})
</script>
