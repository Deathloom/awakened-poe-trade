<template>
  <!-- 100 ideas #53: in Learning mode the game words get the glossary underline (LearnText) -->
  <span>
    <span v-for="(part, idx) of parts" :key="idx"
      :class="{
        'text-white font-exo2 font-semibold': part.placeholder,
        'text-gray-200': !part.placeholder
      }"
      ><LearnText v-if="!part.placeholder" :text="part.text" ignore-case /><template v-else>{{ part.text }}</template></span>
  </span>
</template>

<script setup lang="ts">
import { computed, defineProps } from 'vue'
import LearnText from '../learn/LearnText.vue'

const props = defineProps<{
  text: string
  roll?: number
}>()

const parts = computed(() => {
  const res = [] as Array<{ text: string, placeholder?: boolean }>
  props.text.split(/(?<![#])[+-]?[#]/gm).forEach((text, idx, parts) => {
    if (text !== '') {
      res.push({ text })
    }
    if (idx !== (parts.length - 1)) {
      if (props.roll == null) {
        res.push({ text: '#' })
      } else {
        res.push({
          text: String(props.roll),
          placeholder: true
        })
      }
    }
  })
  return res
})
</script>
