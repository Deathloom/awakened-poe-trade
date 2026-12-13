<template>
  <input
    @keyup="handleKeyup"
    @keydown.prevent
    :placeholder="modelValue || t('settings.no_key')"
    :class="{ 'hk-unset': !modelValue, 'hk-game': gameUse || takenElsewhere }"
    :title="takenElsewhere ? `Another program already uses ${modelValue}, so this does nothing. Click here and press another key, or change it in the other program.` : gameUse ? `${gameName} uses ${modelValue} for ${gameUse} by default; Orbhoarder would take it first. Pick another key unless you changed it in game.` : undefined"
    class="hk-input rounded bg-gray-900 px-1 text-center font-poe" />
</template>

<script lang="ts">
import { computed, defineComponent, PropType } from 'vue'
import { useI18n } from 'vue-i18n'
import { KeyToCode, hotkeyToString } from '@ipc/KeyToCode'
import { AppConfig, type Config } from '@/web/Config'
import { gameKeyUse } from './game-key-use'
import { useProblems } from '@/web/problems/problems'

export default defineComponent({
  emits: ['update:modelValue'],
  props: {
    modelValue: {
      type: String as PropType<string | null>,
      default: null
    },
    noModKeys: {
      type: Boolean,
      default: false
    },
    required: {
      type: Boolean,
      default: false
    },
    // UI review 13 Dec 2026: the game picked on the settings page (not saved yet); else the saved one
    game: {
      type: String as PropType<string | null>,
      default: null
    }
  },
  setup (props, ctx) {
    const { t } = useI18n()

    // Deathloom fork: warn about keys the game being played uses by default
    // (UI review 13 Dec 2026: PoE2's own keys while PoE2 is played)
    const game = computed(() => (props.game ?? (AppConfig() as Config | null)?.game) === 'poe2' ? 'poe2' : 'poe1')
    const gameUse = computed(() => gameKeyUse(game.value, props.modelValue))
    const gameName = computed(() => game.value === 'poe2' ? 'Path of Exile 2' : 'Path of Exile')
    // 12 Dec 2026: another program holds this key (amber notice in the status dot too)
    const problems = useProblems()
    const takenElsewhere = computed(() => Boolean(props.modelValue &&
      problems.value.find(p => p.key === 'hotkeys')?.keys?.includes(props.modelValue)))

    return {
      t,
      gameUse,
      gameName,
      takenElsewhere,
      handleKeyup (e: KeyboardEvent) {
        e.preventDefault()
        e.stopPropagation()

        if (e.code === 'Backspace') {
          if (!props.required) {
            ctx.emit('update:modelValue', null)
          }
          return
        }

        let { code, ctrlKey, shiftKey, altKey } = e

        if (code.startsWith('Key')) {
          code = code.slice('Key'.length)
        } else if (code.startsWith('Digit')) {
          code = code.slice('Digit'.length)
        } else if (e.key === 'Cancel' && code === 'Pause') {
          code = 'Cancel'
        }

        if ((KeyToCode as Record<string, number>)[code]) {
          code = hotkeyToString([code], ctrlKey, shiftKey, altKey)
          if (code.includes('F12')) return
          if (props.noModKeys && code.includes('+')) return
          ctx.emit('update:modelValue', code)
        }
      }
    }
  }
})
</script>
