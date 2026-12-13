<template>
  <!-- Deathloom fork: the overlay's settings in the Orbhoarder window. Same
       pages as Shift+Space → Settings; Save writes the same config file and
       every window (overlay, HUD panels) picks it up straight away. -->
  <div class="flex h-full min-h-0 rounded overflow-hidden border border-gray-700">
    <div class="pl-2 pt-2 bg-gray-900 flex flex-col shrink-0 min-h-0">
      <SettingsMenu :selected="selected" @select="c => { selected = c }" />
    </div>
    <div class="text-gray-100 grow flex flex-col min-w-0 bg-gray-900">
      <div class="grow overflow-y-auto bg-gray-800 rounded-tl">
        <component :is="selected" v-if="configClone" :config="configClone" />
      </div>
      <div class="border-t bg-gray-900 border-gray-600 p-2 flex items-center justify-end gap-x-2">
        <!-- Help, What's new, Take the tour and Setup guide are in About (layout review step 6) -->
        <button class="px-3 rounded bg-gray-800 text-gray-300" title="Help, What's new, Take the tour, Setup guide"
          @click="selected = SettingsAbout"><i class="fas fa-question-circle mr-1" />Help and tour</button>
        <PatchNotesLink class="mr-auto" />
        <span v-if="note" class="text-xs" :class="note.warn ? 'text-yellow-500' : 'text-green-500'">{{ note.text }}</span>
        <button class="px-3 rounded" :class="dirty ? 'bg-gray-600 text-gray-100' : 'bg-gray-800'" @click="save">{{ t('Save') }}</button>
        <button class="px-3" :title="'Undo changes not saved yet'" @click="reset">{{ t('Cancel') }}</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, reactive, ref, shallowRef, watch, type Component } from 'vue'
import { useI18n } from 'vue-i18n'
import { AppConfig, updateConfig, saveConfig, pushHostConfig, type Config } from '@/web/Config'
import SettingsGeneral from '../settings/general.vue'
import SettingsAbout from '../settings/about.vue'
import SettingsMenu from '../settings/SettingsMenu.vue'
import PatchNotesLink from '../patch-notes/PatchNotesLink.vue'
import { SETTINGS_PAGES, findSettingsPage, settingsPageShown } from '../settings/settings-groups'
import { settingsPageRequest } from '../help/help-nav'

const { t } = useI18n()

// same pages and groups as the overlay's settings window (settings-groups.ts; no Quit here: the tray has it)
// UI review 13 Dec 2026: opens on General (game, league, paths), like the overlay's Settings
const selected = shallowRef<Component>(SettingsGeneral)
// Jump to anything: open a settings page by id (a page for the other game opens General)
watch(settingsPageRequest, (id) => {
  if (!id) return
  settingsPageRequest.value = null
  const page = findSettingsPage(id)
  if (page) selected.value = settingsPageShown(page, AppConfig().game) ? page.component : SettingsGeneral
}, { immediate: true })
// the game switched (saved here or elsewhere): leave a page the menu now hides
watch(() => AppConfig().game, (game) => {
  const page = SETTINGS_PAGES.find(p => p.component === selected.value)
  if (page && !settingsPageShown(page, game)) selected.value = SettingsGeneral
})
const clone = () => reactive(JSON.parse(JSON.stringify(AppConfig()))) as Config
const configClone = shallowRef<Config>(clone())
const baseline = ref(JSON.stringify(AppConfig()))

const dirty = computed(() => JSON.stringify(configClone.value) !== baseline.value)
const note = shallowRef<{ text: string, warn?: boolean } | null>(null)
let noteTimer: ReturnType<typeof setTimeout> | undefined
function showNote (text: string, warn = false) {
  note.value = { text, warn }
  clearTimeout(noteTimer)
  noteTimer = setTimeout(() => { note.value = null }, 4000)
}

// saved somewhere else (overlay settings, setup guide, build panel): take it
// over unless there are unsaved edits here
watch(() => JSON.stringify(AppConfig()), (now) => {
  if (now === baseline.value) return
  if (!dirty.value) {
    configClone.value = clone()
  } else {
    showNote('Settings were changed in another window. Save overwrites them; Cancel loads them.', true)
  }
  baseline.value = now
})

function save () {
  updateConfig(configClone.value)
  saveConfig()
  pushHostConfig()
  baseline.value = JSON.stringify(AppConfig())
  configClone.value = clone()
  showNote('Saved')
}
function reset () {
  configClone.value = clone()
  baseline.value = JSON.stringify(AppConfig())
}
onUnmounted(() => clearTimeout(noteTimer))
</script>
