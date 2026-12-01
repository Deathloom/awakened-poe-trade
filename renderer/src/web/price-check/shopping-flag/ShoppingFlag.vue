<template>
  <!-- Deathloom fork (N11): the checked item is on your Shopping list or buy list -->
  <div v-if="flag" class="mx-4 mt-2 px-2 py-1 rounded bg-gray-900 text-yellow-300"
    :title="flag.list === 'shopping'
      ? 'Your build still needs this (Market → Shopping, as last opened). Tick it there once you have it.'
      : 'On your own buy list (Market → Shopping).'">
    <i class="fas fa-shopping-cart mr-1" />{{ flag.list === 'shopping' ? 'You need this: on your Shopping list' : 'On your buy list' }}
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { shoppingFlagFor } from './shopping-flag'

const props = defineProps<{ names: Array<string | undefined> }>()
const flag = computed(() => shoppingFlagFor(props.names))
</script>
