<template>
  <!-- Deathloom fork (4 Dec 2026): every credit and licence in one place (list in credits.ts,
       mirrored in CREDITS.md). Same page in PoE1 and PoE2. -->
  <div class="p-3 text-sm max-w-3xl">
    <p class="text-gray-300 mb-1">Everything Orbhoarder uses that needs or deserves credit, with its licence. Orbhoarder is free, for friends; nothing is sold.</p>
    <p class="text-gray-400 mb-3">{{ notice }} Path of Exile is a trademark of Grinding Gear Games.</p>
    <div v-for="g of groups" :key="g.title" class="mb-4">
      <div class="text-xs uppercase tracking-wide text-gray-500 mb-1">{{ g.title }}</div>
      <div v-for="c of g.items" :key="c.name" class="py-1 border-b border-gray-700">
        <div class="flex flex-wrap items-baseline gap-x-2">
          <a class="text-gray-100 border-b border-gray-500" :href="c.url" target="_blank">{{ c.name }}</a>
          <a v-if="c.licenceUrl" class="text-xs px-1 rounded bg-gray-700 text-gray-300" :href="c.licenceUrl" target="_blank">{{ c.licence }}</a>
          <span v-else class="text-xs px-1 rounded bg-gray-700 text-gray-300">{{ c.licence }}</span>
          <span v-if="c.game !== 'both'" class="text-xs text-gray-500">{{ c.game === 'poe1' ? 'PoE1' : 'PoE2' }}</span>
        </div>
        <div class="text-gray-400">{{ c.what }}<span v-if="c.by" class="text-gray-500"> © {{ c.by }}.</span></div>
      </div>
    </div>
    <p class="text-gray-500">The same list is in CREDITS.md on
      <a class="border-b" href="https://github.com/Deathloom/awakened-poe-trade/blob/dev/CREDITS.md" target="_blank">GitHub</a>.</p>
  </div>
</template>

<script lang="ts">
import { defineComponent } from 'vue'
import { CREDIT_GROUPS, GGG_NOTICE } from './credits'

export default defineComponent({
  name: 'Credits and licences',
  inheritAttrs: false,
  setup () {
    return { groups: CREDIT_GROUPS, notice: GGG_NOTICE }
  }
})
</script>
