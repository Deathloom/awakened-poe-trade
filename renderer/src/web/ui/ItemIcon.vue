<template>
  <!-- Deathloom fork (item icons, 4 Dec 2026): GGG icon loaded at runtime from
       web.poecdn.com only (never bundled); empty box of the same size when missing -->
  <img v-if="src && !failed" :src="src" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"
    draggable="false" class="inline-block object-contain shrink-0 align-middle" :class="size" @error="failed = true">
  <span v-else class="inline-block shrink-0 align-middle" :class="size" aria-hidden="true" />
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Game } from '@ipc/game'
import { itemIcon, safeIconUrl, type IconNs } from './item-icon'

const props = withDefaults(defineProps<{
  name?: string | null
  // a URL the caller already has (trade API / poe.ninja); still host-checked
  icon?: string | null
  ns?: IconNs
  game?: Game
  // free item text from a trade whisper ("Mageblood Heavy Belt"): tries shorter names too
  whisper?: boolean
  size?: string
}>(), { name: null, icon: null, ns: undefined, game: undefined, whisper: false, size: 'w-5 h-5' })

const failed = ref(false)
const src = computed(() => safeIconUrl(props.icon) ?? itemIcon(props.name, { ns: props.ns, game: props.game, whisper: props.whisper }))
watch(src, () => { failed.value = false })
</script>
