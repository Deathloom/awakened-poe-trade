<template>
  <!-- Deathloom fork (UI review 13 Dec 2026): the one way settings pages say that a part
       is saved as soon as it changes (most settings wait for Save) -->
  <div class="rounded border border-gray-700 bg-gray-900 px-2 py-1 text-sm text-gray-300">
    <i class="fas fa-bolt mr-1 text-yellow-400" />{{ text || 'Saved straight away: no need to press Save.' }}
  </div>
</template>

<script setup lang="ts">
defineProps<{ text?: string }>()
</script>
