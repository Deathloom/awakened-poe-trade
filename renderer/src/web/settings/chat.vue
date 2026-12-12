<template>
  <div class="max-w-2xl p-2">
    <div class="flex flex-col gap-y-4 mb-4">
      <div class="flex flex-col gap-y-1" v-for="(command, idx) in commands" :key="idx">
        <input v-model.trim="command.text" class="rounded bg-gray-900 px-1 block w-full font-poe" />
        <div class="flex gap-x-2">
          <ui-toggle v-model="command.send" class="ml-1">{{ t('settings.chat_cmd_send') }}</ui-toggle>
          <button @click="removeCommand(idx)" class="ml-auto text-gray-500">{{ t('Remove') }}</button>
          <hotkey-input v-model="command.hotkey" class="w-48" />
        </div>
      </div>
    </div>
    <button @click="addComand" class="bg-gray-900 rounded flex items-baseline px-2 py-1 leading-none"><i class="fas fa-plus mr-1"></i> {{ t('settings.chat_cmd_add') }}</button>
    <!-- Deathloom fork (review 12 Dec 2026): moved here from Settings → Panels -->
    <div class="mt-6 mb-2">
      <div class="mb-1">Chat buttons (trade companion, market search, friends' board)</div>
      <select v-model="pob.chatButtons" class="rounded bg-gray-900 px-1">
        <option value="copy">Copy the command (paste it in chat yourself)</option>
        <option value="send">Send it to game chat</option>
      </select>
      <div class="text-gray-500 text-sm mt-1">
        Send: each click focuses the game and sends exactly one chat command (e.g. <code>/invite name</code>),
        the same as a chat hotkey. Nothing is ever sent without a click.
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import UiToggle from '@/web/ui/UiToggle.vue'
import { configProp } from './utils'
import HotkeyInput from './HotkeyInput.vue'
import { usePobConfig } from './pob-config'

export default defineComponent({
  name: 'settings.chat',
  components: { HotkeyInput, UiToggle },
  props: configProp(),
  setup (props) {
    const { t } = useI18n()

    return {
      t,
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
