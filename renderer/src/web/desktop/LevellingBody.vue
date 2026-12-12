<template>
  <!-- Deathloom fork: campaign guide + levelling planner in one pane (Orbhoarder
       window): where to go, which quest gem to take, gem swaps and the next passives.
       Drag the line between them to resize. -->
  <!-- PoE2 (parity P3): the guide alone (the planner needs a PoB-PoE2 build, wave P4) -->
  <div v-if="poe2" class="levelling-guide h-full min-h-0 overflow-hidden"><LazyCampaignGuide tall /></div>
  <div v-else ref="box" class="flex flex-col h-full min-h-0">
    <div class="levelling-guide min-h-0 overflow-hidden" :style="{ flex: `${sizes[0]} 1 0` }"><LazyCampaignGuide tall /></div>
    <SplitGutter dir="y" @drag="d => drag(0, d, box?.clientHeight ?? 0)" @end="save" @reset="reset" />
    <div class="min-h-0" :style="{ flex: `${sizes[1]} 1 0` }"><LazyPobNext /></div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { AppConfig } from '@/web/Config'
import { LazyCampaignGuide, LazyPobNext } from '../companion/LazyLevelling'
import SplitGutter from './SplitGutter.vue'
import { guideRunsPlanner } from './all-panels'
import { useSplit } from './split'

const box = ref<HTMLElement>()
// the All tab runs the planner hidden when this pane has none (all-panels.ts)
const poe2 = computed(() => !guideRunsPlanner(AppConfig().game === 'poe2' ? 'poe2' : 'poe1'))
// the guide only needs the current zone and a few steps: smaller by default
const { sizes, drag, save, reset } = useSplit('levelling', [0.3, 0.7])
</script>

<style>
.levelling-guide {
  --hud-w: 100%;
  --hud-h: 100%;
}
</style>
