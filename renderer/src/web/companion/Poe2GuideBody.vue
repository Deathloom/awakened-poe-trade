<template>
  <!-- Deathloom fork (PoE2 parity P3): PoE2 campaign guide (overlay widget, HUD window,
       Orbhoarder window). Route text from Exile UI (MIT), see poe2-guide.ts. -->
  <div class="widget-default-style text-gray-200 leading-tight text-sm flex flex-col"
    :style="tall ? { width: 'var(--hud-w, 20rem)', height: 'var(--hud-h)' } : { width: 'var(--hud-w, 20rem)' }">
    <div class="flex items-center gap-x-2 px-2 py-1 bg-gray-900 rounded-t">
      <span class="text-gray-500"><i class="fas fa-route mr-1" />{{ step?.act ?? 'PoE2 campaign' }}</span>
      <span v-if="areaLevel" class="text-gray-500 text-xs" title="Level of the campaign zone you're in">area level {{ areaLevel }}</span>
      <span v-if="opts.mode === 'twink'" class="text-xs px-1 rounded bg-gray-800 text-gray-400" title="Second character: the guide leaves out league-start vendor and town trips">twink run</span>
      <div class="ml-auto flex items-center gap-x-1 shrink-0">
        <button class="ui-btn ui-btn-quiet" title="Previous step" aria-label="Previous step" @click="setIndex(index - 1)"><i class="fas fa-chevron-left" /></button>
        <button class="ui-btn ui-btn-quiet" title="Next step" aria-label="Next step" @click="setIndex(index + 1)"><i class="fas fa-chevron-right" /></button>
        <ui-menu :items="menu" align-right title="More: whole act, optional steps, twink run, start over" />
      </div>
    </div>
    <!-- Deathloom fork: a failed route load says so, with Retry (it used to say Loading for ever) -->
    <div v-if="loadFailed" class="p-2 text-xs text-gray-400">Couldn't load the PoE2 campaign route.
      <button class="ui-btn ml-1" @click="loadRoute">Retry</button></div>
    <div v-else-if="!steps.length" class="p-2 text-xs text-gray-500">Loading the route…</div>
    <div v-else ref="listEl" class="p-1 min-h-0 space-y-0.5" :class="{ 'overflow-y-auto flex-1': tall }">
      <div v-for="s of visible" :key="s.i" class="flex gap-x-2 px-1 py-0.5 rounded" :data-current="s.i === index ? '1' : undefined"
        :class="s.i === index ? 'bg-gray-800' : (s.i < index ? 'opacity-50' : '')">
        <span class="w-4 shrink-0 text-center">
          <i v-if="s.i === index" class="fas fa-map-marker-alt text-green-400" />
        </span>
        <div class="min-w-0 flex-1">
          <div :class="s.i === index ? 'text-gray-50 font-bold' : 'text-gray-400'">
            {{ areaName(s.zone) }}
            <span v-if="s.i === index && levelHint(route?.areas[s.zone])" class="text-xs font-normal text-gray-500"> · {{ levelHint(route?.areas[s.zone]) }}</span>
            <span v-if="!showLines(s.i)" class="text-xs text-gray-600"> · {{ s.lines.length }} to do</span>
          </div>
          <template v-if="showLines(s.i)">
            <div v-for="(l, li) of s.lines" :key="li" class="text-xs" :class="[l.hint ? 'pl-3 text-gray-500' : 'guide-task', s.i === index ? (l.hint ? '' : 'text-gray-300') : 'text-gray-500']">
              <span v-if="l.optional" class="mr-1 px-1 rounded bg-indigo-900 text-indigo-200" title="Optional: not needed to go on. Switch optional steps off in the ⋯ menu.">optional</span>
              <template v-for="(p, pi) of l.parts" :key="pi">
                <LearnText v-if="typeof p === 'string'" :text="p" />
                <span v-else-if="p.k === 'area'" class="g-area"><i class="fas fa-map-marker-alt" />{{ p.v }}</span>
                <span v-else-if="p.k === 'quest'" class="g-quest"><i class="fas fa-scroll" />{{ p.v }}</span>
                <i v-else-if="p.k === 'dir'" class="fas fa-arrow-up text-gray-300 mx-px" :style="{ transform: `rotate(${p.v}deg)` }" :title="DIRS[p.v / 45] ?? ''" />
                <span v-else-if="p.k === 'mark'" :class="MARK_CLASS[p.c] ?? 'text-purple-300'">{{ p.v }}</span>
                <span v-else-if="p.k === 'icon' && ICON[p.v]" :class="ICON[p.v].cls" :title="ICON[p.v].title"><i v-if="ICON[p.v].fa" :class="['fas', ICON[p.v].fa, ICON[p.v].word ? 'mr-0.5' : '']" />{{ ICON[p.v].word }}</span>
                <span v-else-if="p.k === 'icon'" class="g-item">{{ p.v }}</span>
              </template>
            </div>
          </template>
        </div>
      </div>
      <div v-if="legendOpen" class="px-1 pt-1 text-xs text-gray-500 flex flex-wrap gap-x-3">
        <span class="g-quest"><i class="fas fa-scroll" />quest item</span>
        <span class="g-area"><i class="fas fa-map-marker-alt" />zone</span>
        <span class="text-purple-300">landmark</span>
        <span class="text-gray-300"><i class="fas fa-flag" /> checkpoint</span>
        <span class="text-yellow-200"><i class="fas fa-comment-dots" /> talk to</span>
        <span><i class="fas fa-arrow-up" /> direction on the map (up = north)</span>
      </div>
      <div v-if="!lastCode" class="px-1 pt-1 text-xs text-gray-600">
        Follows you on each zone change (from Client.txt). If it doesn't move after you change zones,
        set the Client.txt path in Settings → General, or use the arrows.
      </div>
      <div v-else-if="lastCode && !onRoute" class="px-1 pt-1 text-xs text-gray-600">In "{{ areaName(lastCode) }}" (not on the route)</div>
      <div class="px-1 pt-1 text-xs text-gray-600">Route: Exile UI's PoE2 levelling guide (MIT). Check rewards in game: GGG changes them now and then.</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, shallowRef, watch } from 'vue'
import { Host } from '@/web/background/IPC'
import UiMenu, { type UiMenuItem } from '../ui/UiMenu.vue'
import { AppConfig } from '@/web/Config'
import LearnText from '../learn/LearnText.vue'
import { parseLogLine } from './game-log'
import {
  POE2_OPTS_KEY, POE2_STEP_KEY, actStarts, advance, clampIndex, levelHint, linesFor, loadPoe2Route, parseOpts, stepsFor,
  type Poe2Opts, type Poe2Route
} from './poe2-guide'

const props = defineProps<{ tall?: boolean }>()

const DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']
const MARK_CLASS: Record<string, string> = {
  place: 'text-purple-300', warn: 'text-red-400', follow: 'text-pink-300', info: 'text-cyan-300', item: 'text-yellow-300', good: 'text-green-400'
}
const ICON: Record<string, { fa?: string, word?: string, cls: string, title: string }> = {
  checkpoint: { fa: 'fa-flag', cls: 'text-gray-300', title: 'Checkpoint' },
  npc: { fa: 'fa-comment-dots', cls: 'text-yellow-200', title: 'Talk to' },
  waypoint: { fa: 'fa-dungeon', word: 'waypoint', cls: 'text-blue-300', title: 'Waypoint' },
  portal: { fa: 'fa-circle-notch', word: 'portal', cls: 'text-purple-300', title: 'Portal' },
  arena: { fa: 'fa-skull', cls: 'text-red-300', title: 'Boss arena' },
  ship: { fa: 'fa-ship', word: 'sail', cls: 'text-blue-300', title: 'Sail with the ship' },
  inout: { fa: 'fa-exchange-alt', word: 'in and out of', cls: 'text-gray-300', title: 'Go in, take the waypoint, come back' },
  town: { fa: 'fa-home', cls: 'text-gray-400', title: 'Town' },
  skill: { fa: 'fa-gem', word: 'skill gem', cls: 'text-green-300', title: 'Uncut skill gem' },
  support: { fa: 'fa-gem', word: 'support gem', cls: 'text-cyan-300', title: 'Uncut support gem' },
  spirit: { word: '+Spirit', cls: 'text-yellow-300', title: 'Permanent Spirit' },
  rune: { word: 'rune', cls: 'text-gray-200', title: 'Rune' },
  ring: { word: 'ring', cls: 'text-gray-200', title: 'Ring' },
  flasks: { word: 'flasks', cls: 'text-gray-200', title: 'Flasks' },
  artificer: { word: "Artificer's Orb", cls: 'text-yellow-200', title: 'Currency' },
  jeweller: { word: "Jeweller's Orb", cls: 'text-yellow-200', title: 'Currency' },
  regal: { word: 'Regal Orb', cls: 'text-yellow-200', title: 'Currency' },
  exalted: { word: 'Exalted Orb', cls: 'text-yellow-200', title: 'Currency' },
  trans: { word: 'Orb of Transmutation', cls: 'text-yellow-200', title: 'Currency' },
  alch: { word: 'Orb of Alchemy', cls: 'text-yellow-200', title: 'Currency' },
  gcp: { word: "Gemcutter's Prism", cls: 'text-yellow-200', title: 'Currency' }
}

const route = shallowRef<Poe2Route | null>(null)
const loadFailed = ref(false)
function loadRoute () {
  loadFailed.value = false
  loadPoe2Route().then(r => { route.value = r; index.value = loadIndex() }, (err: unknown) => {
    console.error(err)
    loadFailed.value = true
  })
}
loadRoute()

function get (k: string) { try { return localStorage.getItem(k) } catch { return null } }
const opts = ref<Poe2Opts>(parseOpts(get(POE2_OPTS_KEY)))
function setOpts (o: Partial<Poe2Opts>) {
  opts.value = { ...opts.value, ...o }
  try { localStorage.setItem(POE2_OPTS_KEY, JSON.stringify(opts.value)) } catch {}
}

const allSteps = computed(() => route.value ? stepsFor(route.value, opts.value.mode) : [])
const steps = computed(() => allSteps.value.map((s, i) => ({ ...s, i, lines: linesFor(s, opts.value) })))
function loadIndex () { return clampIndex(get(POE2_STEP_KEY), allSteps.value) }
const index = ref(0)
function setIndex (i: number) {
  index.value = clampIndex(Math.max(0, i), allSteps.value)
  try { localStorage.setItem(POE2_STEP_KEY, String(index.value)) } catch {}
}
// overlay, HUD and Orbhoarder window keep the same step
const onStorage = (e: StorageEvent) => {
  if (e.key === POE2_STEP_KEY) index.value = loadIndex()
  if (e.key === POE2_OPTS_KEY) opts.value = parseOpts(get(POE2_OPTS_KEY))
}
window.addEventListener('storage', onStorage)
onUnmounted(() => { window.removeEventListener('storage', onStorage) })

const step = computed(() => steps.value[index.value])
function areaName (code: string) { return route.value?.areas[code.toLowerCase()]?.name ?? code }

const showAll = ref(false)
const legendOpen = ref(false)
function showLines (i: number) { return showAll.value || (i >= index.value && i <= index.value + 2) }
const listEl = ref<HTMLElement>()
const visible = computed(() => {
  const all = steps.value
  if (showAll.value || props.tall) return all.filter(s => s.act === step.value?.act && s.i >= index.value - (showAll.value ? Infinity : 1))
  return all.slice(Math.max(0, index.value - 1), index.value + 5)
})
watch([index, () => props.tall], () => {
  if (!props.tall) return
  nextTick(() => { listEl.value?.querySelector('[data-current]')?.scrollIntoView({ block: 'center' }) }).catch(() => {})
}, { immediate: true })

const menu = computed<UiMenuItem[]>(() => [
  { label: 'Show the whole act', icon: 'fas fa-list', checked: showAll.value, action: () => { showAll.value = !showAll.value } },
  { label: 'Show optional steps', icon: 'fas fa-plus-square', checked: opts.value.optional, hint: 'Extra gems, currency and league content on the way', action: () => setOpts({ optional: !opts.value.optional }) },
  { label: 'Twink run (not my first character)', icon: 'fas fa-user-friends', checked: opts.value.mode === 'twink', hint: 'Leaves out league-start vendor checks and town trips', action: toggleMode },
  { label: 'What the colours mean', icon: 'fas fa-question-circle', checked: legendOpen.value, action: () => { legendOpen.value = !legendOpen.value } },
  { divider: true },
  // PoE2's own acts, each once (the route can come back to an act)
  ...actStarts(allSteps.value).filter((a, i, all) => all.findIndex(b => b.act === a.act) === i)
    .map(a => ({ label: `Go to ${a.act}`, icon: 'fas fa-share', action: () => setIndex(a.index) })),
  { divider: true },
  { label: 'Start over (new character)', icon: 'fas fa-undo', action: () => { setIndex(0); lastCode.value = '' } }
])
// switching run kind keeps you in the same zone's step
function toggleMode () {
  const zone = allSteps.value[index.value]?.zone
  setOpts({ mode: opts.value.mode === 'twink' ? 'start' : 'twink' })
  const i = allSteps.value.findIndex(s => s.zone === zone)
  setIndex(i >= 0 ? i : index.value)
}

const lastCode = ref('')
const areaLevel = ref<number | null>(null)
const onRoute = computed(() => !!route.value?.areas[lastCode.value.toLowerCase()])
const listener = Host.onEvent('MAIN->CLIENT::game-log', (e) => {
  const lang = AppConfig().language
  for (const line of e.lines) {
    const ev = parseLogLine(line, lang, 'poe2')
    if (ev?.type !== 'area') continue
    lastCode.value = ev.code
    areaLevel.value = onRoute.value ? ev.level : null
    const i = advance(allSteps.value, index.value, ev.code, opts.value.mode)
    if (i >= 0) setIndex(i)
  }
})
onUnmounted(() => { listener.abort() })
</script>

<style>
/* same look as the PoE1 guide (CampaignGuideBody.vue), which may not be loaded in PoE2 */
.guide-task { position: relative; padding-left: 0.75rem; }
.guide-task::before { content: '•'; position: absolute; left: 0.2rem; color: #6b7280; }
.g-quest { color: #fde68a; font-weight: 600; }
.g-item { color: #86efac; }
.g-area { color: #93c5fd; }
.g-quest > i, .g-item > i, .g-area > i { font-size: 0.65rem; margin-right: 0.2rem; opacity: 0.8; }
</style>
