<template>
  <!-- Deathloom fork (W11): a short recap card over the game when your character dies.
       Read only and click-through while you play; Shift+Space to move or hide it.
       Goes away by itself after a while or when you go back into a map. -->
  <Widget :config="config" move-handles="corners" readonly :removable="false" :inline-edit="false" card>
    <div v-if="recap" class="widget-default-style p-2 text-xs leading-snug overflow-hidden" style="width: 20rem; max-height: 60vh;">
      <div class="text-gray-100 font-semibold mb-1">
        <i class="fas fa-skull mr-1 text-red-400" />Died in {{ recap.where }}<template v-if="recap.level"> (level {{ recap.level }})</template>
      </div>
      <div class="text-gray-400">
        <template v-if="recap.inMap">This map: {{ recap.mapDeaths }} death{{ recap.mapDeaths === 1 ? '' : 's' }}<template v-if="recap.mapMs"> after {{ fmtMinutes(recap.mapMs) }}</template> · </template>
        This session: {{ recap.sessionDeaths }}
      </div>
      <div v-if="recap.checked?.risky.length" class="mt-1">
        <div class="text-gray-200">{{ recap.checked.name }}: mods marked for your build</div>
        <ul class="list-disc pl-4 text-red-300">
          <li v-for="r of recap.checked.risky" :key="r.text" :title="r.reason">{{ r.text }}</li>
        </ul>
      </div>
      <!-- backlog #17: what to fix, from the build's saved PoB stats -->
      <div v-if="fixes.length" class="mt-1">
        <div class="text-gray-200">Likely fixes <span class="text-gray-500">(best guess from {{ buildName || 'your build' }} in Path of Building)</span></div>
        <ol>
          <li v-for="(f, i) of fixes" :key="f.gap" class="flex gap-1 mb-0.5">
            <span class="text-gray-500 w-3 shrink-0">{{ i + 1 }}.</span>
            <div><span :class="f.fromMap ? 'text-red-300' : 'text-gray-100'">{{ f.gap }}</span><span v-if="f.fromMap" class="text-gray-500"> (the map's mods hit this)</span>
            <div class="text-gray-400">{{ f.fix }}</div></div>
          </li>
        </ol>
      </div>
      <ul v-if="recap.tips.length" class="mt-1 list-disc pl-4 text-gray-400">
        <li v-for="t of recap.tips" :key="t">{{ t }}</li>
      </ul>
      <div class="text-gray-600 mt-1">Hide: Shift+Space, then Hide. Off: Mapping → This session, at the bottom.</div>
    </div>
  </Widget>
</template>

<script lang="ts">
import { DEATH_RECAP_SPEC } from '../overlay/widget-specs'
import type { Widget as WidgetT, Anchor } from '../overlay/widgets'

export default {
  widget: DEATH_RECAP_SPEC
}
</script>

<script setup lang="ts">
import { computed, inject, onUnmounted, ref, watch } from 'vue'
import { Host } from '@/web/background/IPC'
import { AppConfig } from '@/web/Config'
import { parseLogLine } from './game-log'
import { currentChar, loadCharLevels } from './char-level'
import { isMapArea, loadPlaySession } from './play-session'
import { loadDeadly, saveDeadly, recordDeath } from './deadly-mods'
import { deathRecap, deathRecapOn, loadMapCheckNote, fmtMinutes, DEATH_RECAP_ON_KEY, type DeathRecap } from './death-recap'
import { deathFixes } from './death-fixes'
import { buildLabel, fetchBuildProfile } from '../pob/build-notes'
import Widget from '../overlay/Widget.vue'
import type { WidgetManager } from '../overlay/interfaces'

const props = defineProps<{ config: WidgetT & { anchor: Anchor } }>()
const wm = inject<WidgetManager>('wm')!

const SHOW_MS = 40_000
const recap = ref<DeathRecap | null>(null)
let applied: 'show' | 'hide' = 'hide'
let hideTimer: ReturnType<typeof setTimeout> | undefined
let buildTimer: ReturnType<typeof setTimeout> | undefined

function set (want: 'show' | 'hide') {
  applied = want
  if (want === 'show' && props.config.wmWants !== 'show') wm.bringToTop(props.config.wmId)
  props.config.wmWants = want
}
props.config.wmWants = 'hide'

watch([() => props.config, () => props.config.wmWants], ([config, wants], [oldConfig]) => {
  // settings saved in another window replace the whole config: keep the state
  if (config !== oldConfig) {
    if (config.wmWants !== applied) config.wmWants = applied
    return
  }
  if (wants === 'hide') applied = 'hide'
})

function hide () {
  clearTimeout(hideTimer)
  if (applied === 'show') set('hide')
}

function showRecap () {
  // Deathloom fork (idea 17): the deadly mods memory counts every death in a
  // checked map, whether or not the card is on
  if (!deathRecapOn()) {
    setTimeout(() => { remember(deathRecap(loadPlaySession(), loadMapCheckNote())) }, 400)
    return
  }
  // the active build's saved stats, for the fix list (asked each time: the build may have changed)
  profile.value = null
  const ask = ++profileAsk
  fetchBuildProfile().then((p) => { if (ask === profileAsk) profile.value = p })
  // the session recorder handles the same lines; give it a moment to save
  clearTimeout(buildTimer)
  buildTimer = setTimeout(() => {
    recap.value = deathRecap(loadPlaySession(), loadMapCheckNote())
    remember(recap.value)
    set('show')
    clearTimeout(hideTimer)
    hideTimer = setTimeout(hide, SHOW_MS)
  }, 400)
}

function remember (r: DeathRecap) {
  if (!r.checked?.mods?.length || r.runStart == null) return
  saveDeadly(recordDeath(loadDeadly(), r.checked.mods, r.runStart))
}

const game = () => AppConfig().game === 'poe2' ? 'poe2' : 'poe1'
// only your own build (not a friend's you are looking at), only in maps (a saved
// endgame build says little about a campaign character)
const profile = ref<Awaited<ReturnType<typeof fetchBuildProfile>>>(null)
let profileAsk = 0
const fixes = computed(() => recap.value?.inMap && profile.value?.own
  ? deathFixes(profile.value.profile?.stats, game(), recap.value.checked?.risky.map(r => r.text) ?? [], true)
  : [])
const buildName = computed(() => profile.value ? buildLabel(profile.value.build) : '')
const sub = Host.onEvent('MAIN->CLIENT::game-log', (e) => {
  const me = currentChar(loadCharLevels())?.name ?? ''
  for (const line of e.lines) {
    const ev = parseLogLine(line, AppConfig().language, game())
    if (ev?.type === 'death' && (!me || ev.char === me)) showRecap()
    // back into a map: done with the recap
    else if (ev?.type === 'area' && isMapArea(ev.code) && applied === 'show') hide()
  }
})

function onStorage (e: StorageEvent) {
  if (e.key?.startsWith(DEATH_RECAP_ON_KEY) && !deathRecapOn()) hide()
}
window.addEventListener('storage', onStorage)
onUnmounted(() => {
  sub.abort()
  clearTimeout(hideTimer)
  clearTimeout(buildTimer)
  window.removeEventListener('storage', onStorage)
})
</script>
