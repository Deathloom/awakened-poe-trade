<template>
  <!-- Deathloom fork (new-player mode, 22 Dec 2026): a line of text whose game words get a
       dotted underline and a one-line meaning (for everyone since 29 Dec 2026, when Learning
       mode was removed). Plain text until the Learn data has loaded. -->
  <span v-if="!parts"><slot>{{ text }}</slot></span>
  <span v-else><template v-for="(p, i) of parts" :key="i"><span v-if="p.meaning" class="glossary-term" :title="`${p.term}: ${p.meaning}`">{{ p.text }}</span><template v-else>{{ p.text }}</template></template></span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { AppConfig } from '@/web/Config'
import { glossaryParts } from '../glossary/glossary'
import { underlineFor, useLearnData } from './learn-store'

// ignoreCase (100 ideas #53): for mod lines on the price card ("Energy Shield")
const props = defineProps<{ text: string, ignoreCase?: boolean }>()
const data = computed(() => useLearnData(AppConfig().game === 'poe2' ? 'poe2' : 'poe1').value)
const terms = computed(() => data.value ? underlineFor(data.value) : [])
const parts = computed(() => terms.value.length ? glossaryParts(props.text, terms.value, { ignoreCase: props.ignoreCase === true }) : null)
</script>

<style>
.glossary-term { text-decoration: underline dotted; text-underline-offset: 3px; cursor: help; }
</style>
