<template>
  <!-- Deathloom fork (UI review 13 Dec 2026): one card per part of a settings page, the
       same on every page: a title, which game it is for, then its rows -->
  <section class="rounded bg-gray-900 p-2 flex flex-col gap-3" :aria-label="title">
    <header v-if="title" class="flex items-center gap-2">
      <i v-if="icon" class="fas" :class="icon" />
      <span class="font-medium">{{ title }}</span>
      <GameTag v-if="game" :game="game" />
      <slot name="header" />
    </header>
    <slot />
  </section>
</template>

<script setup lang="ts">
import GameTag from '@/web/ui/GameTag.vue'

defineProps<{
  title?: string
  game?: 'poe1' | 'poe2' | 'both'
  icon?: string
}>()
</script>
