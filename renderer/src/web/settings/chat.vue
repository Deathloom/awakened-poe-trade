<template>
  <!-- Deathloom fork (UI review 13 Dec 2026): "Chat commands" (was Chat), in cards -->
  <div class="max-w-2xl p-2 flex flex-col gap-4">
    <SettingsCard title="Chat commands" game="both" icon="fa-comment-dots">
      <div class="setting-help mt-0">
        A key types the command into game chat, for example <code>/hideout</code> or <code>/exit</code>.
        With "{{ t('settings.chat_cmd_send') }}" on it is sent straight away; off, it waits in chat for you.
      </div>
      <div class="flex flex-col gap-y-1" v-for="(command, idx) in commands" :key="idx">
        <input v-model.trim="command.text" class="rounded bg-gray-800 px-1 block w-full font-poe" aria-label="Chat command" />
        <div class="flex items-center gap-x-2">
          <ui-toggle v-model="command.send" class="ml-1">{{ t('settings.chat_cmd_send') }}</ui-toggle>
          <button @click="removeCommand(idx)" class="ml-auto text-gray-500 hover:text-red-400">{{ t('Remove') }}</button>
          <hotkey-input :game="config.game" v-model="command.hotkey" class="w-48" />
        </div>
      </div>
      <div>
        <button @click="addComand" class="ui-btn"><i class="fas fa-plus mr-1"></i> {{ t('settings.chat_cmd_add') }}</button>
      </div>
    </SettingsCard>
    <!-- Deathloom fork (review 12 Dec 2026): moved here from Settings → Panels -->
    <SettingsCard title="Chat buttons" game="both" icon="fa-paper-plane">
      <div>
        <div class="mb-1">Buttons in {{ PANEL_NAMES.trades }}, {{ PANEL_NAMES.search }} and {{ PANEL_NAMES.board }}</div>
        <select v-model="pob.chatButtons" class="rounded bg-gray-800 px-1">
          <option value="copy">Copy the command (paste it in chat yourself)</option>
          <option value="send">Send it to game chat</option>
        </select>
        <div class="setting-help">
          Send: each click focuses the game and sends exactly one chat command (e.g. <code>/invite name</code>),
          the same as a chat command key. Nothing is ever sent without a click.
        </div>
      </div>
    </SettingsCard>

    <!-- layout review 22 Dec 2026 (step 5): your stash and vendor searches (were in Build → Notes) -->
    <SettingsCard title="Stash and vendor searches" game="both" icon="fa-bookmark">
      <div class="setting-help mt-0">Search strings to paste in your stash or a vendor's window (Ctrl+F in game): your saved ones and the vendor search maker. Saved search keys are under Hotkeys.</div>
      <MySearchStrings class="text-sm" />
    </SettingsCard>
  </div>
</template>

<script lang="ts">
import { defineComponent, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import UiToggle from '@/web/ui/UiToggle.vue'
import { configProp } from './utils'
import HotkeyInput from './HotkeyInput.vue'
import SettingsCard from './SettingsCard.vue'
import MySearchStrings from '@/web/pob/MySearchStrings.vue'
import { usePobConfig } from './pob-config'
import { PANEL_NAMES } from '@/web/desktop/panel-names'

export default defineComponent({
  name: 'Chat and search keys',
  components: { HotkeyInput, UiToggle, SettingsCard, MySearchStrings },
  props: configProp(),
  setup (props) {
    const { t } = useI18n()

    return {
      t,
      PANEL_NAMES,
      pob: usePobConfig(() => props.config),
      commands: computed(() => props.config.commands),
      addComand () {
        props.config.commands.push({
          text: '',
          hotkey: null,
          send: true
        })
      },
      removeCommand (idx: number) {
        props.config.commands.splice(idx, 1)
      }
    }
  }
})
</script>
