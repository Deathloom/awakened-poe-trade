<template>
  <!-- Deathloom fork (30 Dec 2026, idea D8): weapon DPS in one line, with Copy -->
  <div v-if="text" class="mx-4 mt-2 px-2 py-1 rounded bg-gray-900 text-gray-300 flex items-center gap-2"
    title="Damage per second from the item text, as the weapon is now (not at 20% quality)">
    <i class="fas fa-crosshairs text-gray-500" /><span class="flex-1 min-w-0 truncate">{{ text }}</span>
    <button class="ui-btn ui-btn-quiet text-xs" @click="copy(text, 'dps')">{{ copiedKey === 'dps' ? 'Copied' : 'Copy' }}</button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useCopyFeedback } from '@/web/pob/market'
import { weaponDps, weaponDpsText, type WeaponNumbers } from './weapon-dps'

const props = defineProps<{ name: string, weapon: WeaponNumbers }>()
const { copiedKey, copy } = useCopyFeedback()
const text = computed(() => {
  const d = weaponDps(props.weapon)
  return d ? weaponDpsText(props.name, d) : ''
})
</script>
