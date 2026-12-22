<template>
  <!-- Deathloom fork: campaign guide body (used by the overlay widget and the HUD window) -->
  <div class="widget-default-style text-gray-200 leading-tight text-sm flex flex-col"
    :style="tall ? { width: 'var(--hud-w, 20rem)', height: 'var(--hud-h)' } : { width: 'var(--hud-w, 20rem)' }">
    <div class="flex items-center gap-x-2 px-2 py-1 bg-gray-900 rounded-t">
      <span v-if="hideRoute" class="text-gray-500"><i class="fas fa-flag-checkered mr-1" />Campaign done</span>
      <span v-else class="text-gray-500"><i class="fas fa-route mr-1" />Act {{ step.act }}</span>
      <span v-if="areaLevel && !hideRoute" class="text-gray-500 text-xs" title="Level of the campaign zone you're in">area level {{ areaLevel }}</span>
      <span v-if="!hideRoute && step.act === 2" class="text-xs px-1 rounded bg-gray-800 text-yellow-300"
        :title="'Bandit choice from your Path of Building build (Configuration tab). Kill all three if the build says Kill all.'">Bandits: {{ BANDIT_LABEL[bandit] }}</span>
      <!-- Deathloom fork (19 Nov, calmer UI): step arrows + one ⋯ menu instead of five loose icons -->
      <div v-if="!hideRoute" class="ml-auto flex items-center gap-x-1 shrink-0">
        <button class="ui-btn ui-btn-quiet" title="Previous step" aria-label="Previous step" @click="move(-1)"><i class="fas fa-chevron-left" /></button>
        <button class="ui-btn ui-btn-quiet" title="Next step" aria-label="Next step" @click="move(1)"><i class="fas fa-chevron-right" /></button>
        <ui-menu :items="guideMenu" align-right title="More: whole act, optional quests, start over" />
      </div>
    </div>
    <!-- Labyrinth: shown while in the lab, closes after Izaro or on leaving -->
    <div v-if="lab" class="mx-1 mt-1 px-2 py-1 rounded bg-yellow-900 bg-opacity-40 border border-yellow-800 text-xs flex items-center gap-x-2">
      <i class="fas fa-dungeon text-yellow-400" />
      <span class="text-yellow-200 font-bold">{{ lab.done ? 'Labyrinth done' : `${LAB_LABEL[lab.lab]} Labyrinth` }}</span>
      <span v-if="!lab.done && lab.level != null" class="text-gray-400">area level {{ lab.level }}</span>
      <span v-if="!lab.done && labAsc.length" class="text-blue-300 truncate"
        :title="'Ascendancy notables your Path of Building levelling tree adds (not taken yet). PoB sets no order: pick which first.'">tree adds: {{ labAsc.join(', ') }}</span>
      <button class="ml-auto px-2 rounded bg-gray-700 hover:bg-gray-600 text-gray-100" title="Today's layout and the best route, on poelab.com (opens Levelling → Lab layouts in the Orbhoarder window)"
        @click="openPoelab"><i class="fas fa-map mr-1" />Today's layout on poelab.com</button>
      <button class="ui-btn ui-btn-quiet" title="Hide" aria-label="Hide" @click="lab = null"><i class="fas fa-times" /></button>
    </div>
    <!-- Campaign finished for this character (Kitava in act 10, or it has been in a map) -->
    <div v-if="hideRoute" class="p-2 text-xs text-gray-400 leading-snug">
      <div class="text-gray-200"><span class="font-bold">{{ charName }}</span><template v-if="charLevel"> (level {{ charLevel }})</template> has finished the campaign.</div>
      <div class="mt-1">The guide starts again on its own when you make a new character (it keeps a step per character).</div>
      <button class="mt-2 px-2 py-0.5 rounded bg-gray-700 hover:bg-gray-600 text-gray-100" @click="showRouteAnyway = true">
        <i class="fas fa-list mr-1" />Show the route anyway</button>
    </div>
    <div v-else ref="listEl" class="p-1 min-h-0 space-y-0.5" :class="{ 'overflow-y-auto flex-1': tall }">
      <button v-if="doneHidden && (tall || showAll)" class="ui-btn ui-btn-quiet text-xs" title="Show the finished steps of this act"
        @click="showDone = true"><i class="fas fa-check" />{{ doneHidden }} step{{ doneHidden > 1 ? 's' : '' }} done in act {{ step.act }}</button>
      <div v-for="s of visible" :key="s.i" class="flex gap-x-2 px-1 py-0.5 rounded" :data-current="s.i === index ? '1' : undefined"
        :class="s.i === index ? 'bg-gray-800' : (s.i < index ? 'opacity-50' : '')">
        <span class="w-4 shrink-0 text-center">
          <i v-if="s.i === index" class="fas fa-map-marker-alt text-green-400" />
          <i v-else-if="s.via === 'waypoint'" class="fas fa-dungeon text-blue-400 text-xs" title="Waypoint" />
          <i v-else-if="s.via === 'logout'" class="fas fa-sign-out-alt text-gray-500 text-xs" title="Log out (back to town)" />
        </span>
        <div class="min-w-0 flex-1">
          <div :class="s.i === index ? 'text-gray-50 font-bold' : 'text-gray-400'">
            <span v-if="s.via === 'waypoint'" class="text-xs text-blue-400">Waypoint → </span>
            <span v-else-if="s.via === 'logout'" class="text-xs text-gray-500">Log out → </span>{{ s.zone }}
            <span v-if="s.tasks.length && !showTasks(s.i)" class="text-xs text-gray-600"> · {{ s.tasks.length }} to do</span>
          </div>
          <template v-if="showTasks(s.i)">
            <div v-for="(t, ti) of s.tasks.filter(t => onlyActive(t.only, bandit, optional))" :key="ti" class="guide-task text-xs" :class="s.i === index ? 'text-gray-300' : 'text-gray-500'">
              <span v-if="t.only === 'OPTIONAL' || s.only === 'OPTIONAL'" class="mr-1 px-1 rounded bg-indigo-900 text-indigo-200"
                title="Optional quest: not needed to go on. Switch optional quests off with the button at the top.">optional</span>
              <template v-for="(p, pi) of t.parts" :key="pi">
                <LearnText v-if="typeof p === 'string'" :text="p" />
                <template v-else-if="p.k === 'quest'">
                  <span class="g-quest" :class="{ 'line-through opacity-60': doneQuests.has(String(p.v)) }"><i class="fas fa-scroll" />{{ p.v }}</span>
                  <i v-if="doneQuests.has(String(p.v))" class="fas fa-check text-green-500 ml-1" title="Reward received (game log)" />
                  <span v-if="p.passive" class="ml-1 px-1 rounded bg-yellow-900 text-yellow-300"
                    :title="`${p.v}: ${p.passive} passive skill point${p.passive > 1 ? 's' : ''}${p.respec ? ` + ${p.respec} respec points` : ''}`">+{{ p.passive }} passive</span>
                  <span v-else-if="p.respec" class="ml-1 px-1 rounded bg-gray-700 text-gray-400"
                    :title="`${p.v}: ${p.respec} respec points only. Skippable (Orbs of Regret do the same).`">respec · skippable</span>
                  <span v-else-if="questTag(p) === 'skip'" class="ml-1 px-1 rounded bg-gray-800 text-gray-500"
                    title="Nothing your build needs: only gems you don't use. Skip the hand-in unless you want the gems.">skippable</span>
                  <span v-else-if="questTag(p) === 'items'" class="ml-1 px-1 rounded bg-gray-800 text-gray-400"
                    title="The reward is an item (pick one). Worth it if it fills a slot or gives resistances.">item reward</span>
                  <span v-else-if="questTag(p) === 'gems'" class="ml-1 px-1 rounded bg-gray-800 text-gray-500"
                    title="Gem reward. Which gem your build takes shows in the Orbhoarder window, Levelling → Levelling guide, once your Path of Building build is loaded there.">gems</span>
                  <template v-for="g of gemsFor(p)" :key="g.id">
                    <span v-if="g.take" class="ml-1 px-1 rounded bg-gray-700 text-green-300"
                      :title="`Quest reward for your build: pick ${g.take.name}${g.npc ? ` (from ${g.npc})` : ''}`"><i class="fas fa-gem mr-1" />take {{ g.take.name }}</span>
                    <span v-if="g.buy.length" class="ml-1 px-1 rounded bg-gray-700 text-gray-300"
                      :title="`Then buy from ${g.buy[0].vendor}`"><i class="fas fa-coins mr-1" />buy {{ g.buy.map(b => b.name).join(', ') }}</span>
                  </template>
                </template>
                <span v-else-if="p.k === 'kill'" class="g-kill" :class="{ 'line-through opacity-60': doneBosses.has(String(p.v)) }"><i class="fas fa-skull" />{{ p.v }}<i
                  v-if="doneBosses.has(String(p.v))" class="fas fa-check text-green-500 ml-1" title="Boss met (game log)" /></span>
                <span v-else-if="p.k === 'arena'" class="g-area"><i class="fas fa-dungeon" />{{ p.v }}</span>
                <span v-else-if="p.k === 'area'" class="g-area"><i class="fas fa-map-marker-alt" />{{ p.v }}</span>
                <span v-else-if="p.k === 'waypoint'" class="text-blue-300"><i class="fas fa-dungeon" /> {{ p.v ?? 'waypoint' }}</span>
                <span v-else-if="p.k === 'waypoint_get'" class="text-blue-300">waypoint</span>
                <span v-else-if="p.k === 'trial'" class="text-yellow-500" :class="{ 'line-through opacity-60': trialIsDone(s.areaId) }"><i class="fas fa-dungeon" /> the Labyrinth trial<i
                  v-if="trialIsDone(s.areaId)" class="fas fa-check text-green-500 ml-1" title="Trial done (game log or ticked in the levelling planner)" /></span>
                <span v-else-if="p.k === 'logout'" class="text-gray-400">log out</span>
                <i v-else-if="p.k === 'dir'" class="fas fa-arrow-up text-gray-300 mx-px" :style="{ transform: `rotate(${Number(p.v)}deg)` }" :title="`direction ${p.v}°`" />
                <span v-else-if="p.k === 'portal'" class="text-purple-300">{{ p.v === 'set' ? 'a portal' : 'the portal' }}</span>
                <span v-else-if="p.k === 'ascend'" class="text-yellow-400">Ascend ({{ p.v }} Labyrinth)</span>
                <span v-else-if="p.k === 'crafting'" class="text-gray-400" :title="p.recipes?.length ? 'Bench recipe found here' : ''">crafting recipe<template v-if="p.recipes?.length">: <template v-for="(r, ri) of p.recipes" :key="r"><template v-if="ri">, </template><button type="button"
                  class="text-gray-200 hover:underline" :class="{ 'line-through opacity-60': benchTicks.has(r) }"
                  :title="benchTicks.has(r) ? 'Ticked in Reference → Recipes → Bench recipes (click to untick)' : 'Bench recipe here. Click when you have it (ticks Reference → Recipes → Bench recipes)'"
                  @click="benchTicks = toggleBenchTick(r)">{{ r }}</button><i v-if="benchTicks.has(r)" class="fas fa-check text-green-500 ml-1" title="Ticked: you have this recipe" /></template></template></span>
                <span v-else-if="p.k === 'quest_text'" class="g-item"><i class="fas fa-box" />{{ p.v }}</span>
                <span v-else class="g-item">{{ p.v }}</span>
              </template>
              <div v-for="(sub, si) of (s.i === index ? t.subs ?? [] : [])" :key="si" class="pl-3 text-gray-500">
                <template v-for="(p, pi) of sub" :key="pi">
                  <LearnText v-if="typeof p === 'string'" :text="p" />
                  <i v-else-if="p.k === 'dir'" class="fas fa-arrow-up mx-px" :style="{ transform: `rotate(${Number(p.v)}deg)` }" />
                  <span v-else class="text-gray-300">{{ p.v ?? p.k }}</span>
                </template>
              </div>
            </div>
          </template>
        </div>
      </div>
      <div v-if="legendOpen" class="px-1 pt-1 text-xs text-gray-500 flex flex-wrap gap-x-3">
        <span class="g-quest"><i class="fas fa-scroll" />quest</span>
        <span class="g-kill"><i class="fas fa-skull" />boss</span>
        <span class="g-item"><i class="fas fa-box" />item / object</span>
        <span class="g-area"><i class="fas fa-map-marker-alt" />place</span>
        <span>plain text = what to do</span>
      </div>
      <div class="px-1 pt-1 text-xs text-gray-600" :title="'Quest passive points on the route: ' + passivesTotal + (bandit === 'BANDIT_KILL' ? ' (one of them for killing all three bandits)' : '') + '. In game, /passives lists the ones you have.'">
        <span class="px-1 rounded bg-yellow-900 text-yellow-300">+1 passive</span> quest skill point:
        {{ passivesSoFar }} so far, {{ passivesTotal - passivesSoFar }} to go
      </div>
      <div v-if="!lastZone" class="px-1 pt-1 text-xs text-gray-600">
        Follows you on each zone change (from Client.txt). If it doesn't move after you change zones,
        set the Client.txt path in Settings → General.
      </div>
      <div v-if="lastZone && !matched" class="px-1 pt-1 text-xs text-gray-600">
        In "{{ lastZone }}" (not on the route)
      </div>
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
import { type RoutePart, type BanditFlag, BANDIT_KEY, OPTIONAL_KEY, showOptional, BANDIT_LABEL, loadBandit, onlyActive, questPassivesTotal, STEPS, findStep, isOnRoute, actFromAreaCode, CAMPAIGN_STEP_KEY as KEY, loadCampaignStep as loadIndex, questPassivesBefore, loadStepByChar, saveStepForChar, firstStepOfAct, campaignDone } from './campaign-route'
import { loadQuestGemData, planQuestGems, type QuestGemData, type QuestGemStep } from './quest-gems'
import { currentPlan } from '../pob/plan-store'
import { CHAR_LEVELS_KEY, currentChar, loadCharLevels, progressOf } from './char-level'
import { gameKey } from '@/web/game-storage'
import { LAB_LABEL, isIzaroDefeat, labBannerAscendancy, labBannerOnArea, labsDone, trialDone, type LabBanner } from './lab-helper'
import { labManualAll } from './lab-store'
import { treeLayout } from '../pob/plan-store'

import { BENCH_KEY, loadBenchTicks, toggleBenchTick } from './bench-recipes'

const index = ref(loadIndex())
// Deathloom fork: overlay, HUD and desktop window each show the guide; keep them on the same step
const onStorage = (e: StorageEvent) => { if (e.key === KEY) index.value = loadIndex() }
window.addEventListener('storage', onStorage)
onUnmounted(() => { window.removeEventListener('storage', onStorage) })
const showAll = ref(false)
const lastZone = ref('')
const matched = ref(true)
const areaLevel = ref<number | null>(null)
// act of the zone being entered, from its area id (null = unknown)
let areaAct: number | null = null

function setIndex (i: number) {
  index.value = Math.min(STEPS.length - 1, Math.max(0, i))
  try { localStorage.setItem(KEY, String(index.value)) } catch {}
  saveStepForChar(charName.value, index.value)
}

const step = computed(() => STEPS[index.value])

// tall: resized in the HUD; shows the whole act and scrolls to the current step
const props = defineProps<{ tall?: boolean }>()
const listEl = ref<HTMLElement>()

// quest passive points from the steps already passed (the guide doesn't know
// which side quests you actually did; it's a reminder, /passives in game is exact)
const bandit = ref<BanditFlag>(loadBandit())
const onBandit = (e: StorageEvent) => { if (e.key === BANDIT_KEY) bandit.value = loadBandit() }
window.addEventListener('storage', onBandit)
onUnmounted(() => { window.removeEventListener('storage', onBandit) })
const passivesSoFar = computed(() => questPassivesBefore(index.value, bandit.value))
const passivesTotal = computed(() => questPassivesTotal(bandit.value))

// quests whose reward arrived and bosses met (game log, recorded by the overlay)
const levels = ref(loadCharLevels())
const onLevels = (e: StorageEvent) => { if (e.key === gameKey(CHAR_LEVELS_KEY)) levels.value = loadCharLevels() }
window.addEventListener('storage', onLevels)
onUnmounted(() => { window.removeEventListener('storage', onLevels) })
const progress = computed(() => progressOf(levels.value, currentChar(levels.value)?.name ?? ''))
const doneQuests = computed(() => new Set(progress.value?.quests ?? []))
const doneBosses = computed(() => new Set(progress.value?.bosses ?? []))
// Labyrinth trials done (game log or ticked by hand in the levelling planner) (Q7)
function trialIsDone (areaId: string) {
  return trialDone(areaId, progress.value, labManualAll.value[currentChar(levels.value)?.name ?? ''])
}

// Deathloom fork (Q9): bench recipes ticked by hand (Reference → Recipes → Bench recipes, or a click here)
const benchTicks = ref(loadBenchTicks())
const onBench = (e: StorageEvent) => { if (e.key === BENCH_KEY) benchTicks.value = loadBenchTicks() }
window.addEventListener('storage', onBench)
onUnmounted(() => { window.removeEventListener('storage', onBench) })

// Deathloom fork (Gerhard, 16 Nov 2026): follow the character. Each one keeps its
// own step; one seen for the first time starts at the act it was last in
// (act 1 for a new character). Campaign done (Kitava in act 10 or a map) hides the route.
const charName = computed(() => currentChar(levels.value)?.name ?? '')
const charLevel = computed(() => currentChar(levels.value)?.level ?? 0)
const showRouteAnyway = ref(false)
const hideRoute = computed(() => !showRouteAnyway.value && !!charName.value && campaignDone(progress.value))
watch(charName, (name, old) => {
  if (!name) return
  showRouteAnyway.value = false
  const saved = loadStepByChar()[name]
  if (saved != null) {
    if (saved !== index.value) setIndex(saved)
    return
  }
  const p = progress.value
  if (p && p.firstLevel <= 2 && old) {
    setIndex(0) // a new character, followed from level 1
  } else if (p?.lastAct && p.lastAct !== step.value.act) {
    const i = firstStepOfAct(p.lastAct)
    if (i >= 0) setIndex(i)
  } else {
    saveStepForChar(name, index.value)
  }
}, { immediate: true })

// tasks of the current and the next two steps (all with "show the whole act")
function showTasks (i: number) {
  return showAll.value || (i >= index.value && i <= index.value + 2)
}

// which quest reward / vendor gems the build wants (Orbhoarder window, where the
// levelling planner has the build's gems)
// (the reward data is loaded on first use, F4)
const questData = shallowRef<QuestGemData | null>(null)
loadQuestGemData().then(d => { questData.value = d }, () => {})
const questGems = computed(() => {
  const p = currentPlan.value
  if (!p || !questData.value) return new Map<string, QuestGemStep>()
  const plan = planQuestGems(questData.value, p.className, [...(p.previousGems ?? []), ...p.gems, ...(p.nextGems ?? [])])
  return new Map((plan?.steps ?? []).map(st => [st.id, st]))
})
// what a hand-in is worth: 'skip' (only gems the build doesn't use), 'items', 'gems' (build unknown here)
function questTag (p: Exclude<RoutePart, string>): 'skip' | 'items' | 'gems' | null {
  if (p.passive || p.respec) return null
  const r = p.rewards ?? []
  if (r.includes('questItem')) return null // keys / quest items: needed to go on
  if (r.includes('items')) return 'items'
  if (!r.length) return null
  if (!currentPlan.value) return 'gems'
  // no tag for the moment the reward data is still loading
  if (!questData.value) return null
  return gemsFor(p).some(g => g.take || g.buy.length) ? null : 'skip'
}
// optional quests on/off (remembered; shared with the other windows)
const optional = ref(showOptional())
function toggleOptional () {
  optional.value = !optional.value
  try { localStorage.setItem(OPTIONAL_KEY, optional.value ? '1' : '0') } catch {}
}
const onOptional = (e: StorageEvent) => { if (e.key === OPTIONAL_KEY) optional.value = showOptional() }
window.addEventListener('storage', onOptional)
onUnmounted(() => { window.removeEventListener('storage', onOptional) })

function gemFor (offer: string | undefined) {
  return offer ? questGems.value.get(offer) : undefined
}
// every reward offer of a hand-in (some quests give two picks)
function gemsFor (p: Exclude<RoutePart, string>) {
  return [p.offer, ...(p.more ?? [])].map(o => gemFor(o)).filter((g): g is NonNullable<typeof g> => g != null)
}

// Deathloom fork (20 Nov, readability): in the tall view the act's finished steps fold
// into one "N steps done" line (the last one stays visible); click to show them
const showDone = ref(false)
watch(() => step.value.act, () => { showDone.value = false })
const actSteps = computed(() => STEPS.map((s, i) => ({ ...s, i }))
  .filter(s => onlyActive(s.only, bandit.value, optional.value) && s.act === step.value.act))
const doneHidden = computed(() => (showAll.value || showDone.value) ? 0
  : Math.max(0, actSteps.value.filter(s => s.i < index.value).length - 1))
const visible = computed(() => {
  if (showAll.value || props.tall) return actSteps.value.slice(doneHidden.value)
  const all = STEPS.map((s, i) => ({ ...s, i })).filter(s => onlyActive(s.only, bandit.value, optional.value))
  return all.slice(Math.max(0, index.value - 1), index.value + 5)
})

watch([index, () => props.tall], () => {
  if (!props.tall) return
  nextTick(() => {
    listEl.value?.querySelector('[data-current]')?.scrollIntoView({ block: 'center' })
  }).catch(() => {})
}, { immediate: true })

// Labyrinth panel (difficulty from the first room's area level; in the plaza: the next lab not done)
const lab = ref<LabBanner | null>(null)
// ascendancy notables this levelling tree adds, not taken yet (only where the
// levelling planner has the build: the Orbhoarder window)
const labAsc = computed(() => lab.value
  ? labBannerAscendancy(currentPlan.value?.ascendancy, undefined, treeLayout.value, currentPlan.value?.ascendancyClass)
  : [])
// the Orbhoarder window's Levelling → Lab layouts (opens the window without taking focus from the game)
function openPoelab () {
  Host.sendEvent({ name: 'CLIENT->MAIN::user-action', payload: { action: 'open-window-view', view: 'lab' } })
}

function move (d: number) {
  // skip the other bandit choices' steps
  let i = index.value + d
  while (i > 0 && i < STEPS.length - 1 && !onlyActive(STEPS[i].only, bandit.value, optional.value)) i += d
  setIndex(i)
}
const legendOpen = ref(false)
const guideMenu = computed<UiMenuItem[]>(() => [
  { label: 'Show the whole act', icon: 'fas fa-list', checked: showAll.value, action: () => { showAll.value = !showAll.value } },
  { label: 'Show optional quests', icon: 'fas fa-plus-square', checked: optional.value, hint: 'A Fixture of Fate, A Dirty Job, Bestel\'s Epic …', action: toggleOptional },
  { label: 'What the colours mean', icon: 'fas fa-question-circle', checked: legendOpen.value, action: () => { legendOpen.value = !legendOpen.value } },
  { divider: true },
  { label: 'Start over (new character)', icon: 'fas fa-undo', action: reset }
])
function reset () { setIndex(0); lastZone.value = ''; matched.value = true; showRouteAnyway.value = true }

const listener = Host.onEvent('MAIN->CLIENT::game-log', (e) => {
  const lang = AppConfig().language
  for (const line of e.lines) {
    const ev = parseLogLine(line, lang)
    if (!ev) continue
    if (ev.type === 'area') {
      areaAct = actFromAreaCode(ev.code)
      // only campaign zones: a map's level next to "Act 1" read as the guide's
      areaLevel.value = areaAct != null ? ev.level : null
      // Labyrinth areas: "Labyrinth_Airlock" (plaza), "1_Labyrinth_…" (lab-helper.ts)
      const done = labsDone(progress.value, labManualAll.value[charName.value])
      lab.value = labBannerOnArea(lab.value, ev.code, ev.level, done)
    }
    if (ev.type === 'speech' && isIzaroDefeat(ev.speaker, ev.text) && lab.value) {
      lab.value = { ...lab.value, done: true }
    }
    if (ev.type === 'zone') {
      lastZone.value = ev.name
      // forward only: back in town or an earlier zone keeps the current step
      const i = findStep(ev.name, index.value, areaAct)
      matched.value = isOnRoute(ev.name)
      if (i >= 0) setIndex(i)
    }
  }
})
onUnmounted(() => { listener.abort() })
</script>

<style>
/* Deathloom fork: what's what in the guide (quest / boss / item / place; plain text = the action) */
.guide-task { position: relative; padding-left: 0.75rem; }
.guide-task::before { content: '•'; position: absolute; left: 0.2rem; color: #6b7280; }
.g-quest { color: #fde68a; font-weight: 600; }
.g-kill { color: #fca5a5; font-weight: 600; }
.g-item { color: #86efac; }
.g-area { color: #93c5fd; }
.g-quest > i, .g-kill > i, .g-item > i, .g-area > i { font-size: 0.65rem; margin-right: 0.2rem; opacity: 0.8; }
</style>
