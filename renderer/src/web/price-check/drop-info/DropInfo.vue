<template>
  <!-- Deathloom fork (W4): where this unique drops / the base's drop level, from the
       community wiki (CC BY-NC-SA 3.0, credited in the hover and the link). -->
  <div v-if="line" class="mx-4 mt-2 px-2 py-1 rounded bg-gray-900 flex items-baseline gap-2"
    :class="line.tone === 'restricted' ? 'text-yellow-300' : line.tone === 'gone' ? 'text-red-300' : 'text-gray-400'"
    :title="hover">
    <i class="fas fa-map-marker-alt shrink-0" />
    <span class="grow truncate">{{ line.text }}</span>
    <a :href="line.wiki" target="_blank" class="shrink-0 text-xs text-gray-500 hover:underline">wiki</a>
  </div>
</template>

<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { dropLine, loadWikiDrops, type Game, type WikiDrops } from './drop-info'

const props = defineProps<{ game: Game, unique: boolean, name?: string, base?: string }>()

const data = shallowRef<WikiDrops | null>(null)
watch(() => props.game, async (game) => {
  data.value = null
  const d = await loadWikiDrops(game)
  if (props.game === game) data.value = d
}, { immediate: true })

const line = computed(() => dropLine(data.value, props.game, props))
const hover = computed(() => {
  const credit = `From the ${props.game === 'poe2' ? 'PoE2' : 'PoE'} community wiki (CC BY-NC-SA 3.0), shortened. Click "wiki" for the page. All credits: Settings → Credits and licences.`
  return line.value?.detail ? `${line.value.detail}\n\n${credit}` : credit
})
</script>
