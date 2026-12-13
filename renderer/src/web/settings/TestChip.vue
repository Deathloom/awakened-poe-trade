<template>
  <!-- Deathloom fork (UI review 13 Dec 2026): the one chip for settings that are still
       being tried out (beta: a whole game mode; test: one setting) -->
  <span class="inline-flex items-center shrink-0 rounded px-1 text-xs font-medium leading-4 align-middle border border-yellow-700 text-yellow-300 bg-yellow-900/30"
    :title="kind === 'beta' ? 'Still in beta: works, but expect rough edges' : 'Being tested: turn it off if something goes wrong'">{{ kind }}</span>
</template>

<script setup lang="ts">
defineProps<{ kind: 'beta' | 'test' }>()
</script>
