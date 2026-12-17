<template>
  <!-- Deathloom fork (idea 28): a line of text with its league terms explained on hover -->
  <span><template v-for="(p, i) of parts" :key="i"><span v-if="p.meaning" class="glossary-term" :title="`${p.term}: ${p.meaning}`">{{ p.text }}</span><template v-else>{{ p.text }}</template></template></span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { glossaryParts } from './glossary'

const props = defineProps<{ text: string }>()
const parts = computed(() => glossaryParts(props.text))
</script>

<style>
.glossary-term { text-decoration: underline dotted; text-underline-offset: 3px; cursor: help; }
</style>
