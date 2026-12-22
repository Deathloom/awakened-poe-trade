<template>
  <!-- Deathloom fork (idea 8): cheat sheets on a hotkey (overlay, in game, window) -->
  <div class="flex flex-col h-full min-h-0 rounded bg-gray-800 text-sm leading-snug">
    <div class="flex flex-wrap items-center gap-1 px-2 py-1 border-b border-gray-700 shrink-0">
      <span v-if="!only" class="lg-head mr-1"><i class="fas fa-book mr-1 text-gray-500" />Cheat sheets</span>
      <!-- Deathloom fork: the sheets come per game, so the bar says which; tabs in groups -->
      <GameTag :game="poe2 ? 'poe2' : 'poe1'" class="mr-1" />
      <template v-for="g of groupedTabs" :key="g.label">
        <span v-if="groupedTabs.length > 1" class="text-xs text-gray-500 ml-1">{{ g.label }}:</span>
        <button v-for="s of g.tabs" :key="s.id" class="ui-tab"
          :class="{ 'ui-tab-on': curTab === s.id }" @click="setTab(s.id)">{{ s.label }}</button>
      </template>
      <PatchNotesLink class="ml-auto" show-title />
    </div>
    <div class="flex-1 min-h-0 overflow-y-auto px-3 py-2 space-y-3">
      <ThreadPlanner v-if="curTab === 'threads'" />
      <LeaguePlanner v-else-if="curTab === 'viscera' || curTab === 'temple-plan' || curTab === 'wombgifts'" :which="curTab === 'temple-plan' ? 'temple' : curTab" class="-mx-3 -my-2" />
      <ChallengeTracker v-else-if="curTab === 'challenges'" @open-tab="setTab" />
      <BenchRecipes v-else-if="curTab === 'bench'" />
      <LeagueRecap v-else-if="curTab === 'recap'" />
      <ConquerorsHelper v-else-if="curTab === 'conquerors'" />
      <template v-else-if="curTab === 'progress'">
        <div class="text-gray-400">League start, then endgame: tick what you've done this league ({{ league || 'no league picked' }}). Saved on this PC.</div>
        <div v-for="g of PROGRESS" :key="g.title">
          <div class="text-gray-100 font-semibold mb-0.5">{{ g.title }} <span class="text-gray-500">{{ g.items.filter(i => ticks.has(i.id)).length }}/{{ g.items.length }}</span></div>
          <label v-for="i of g.items" :key="i.id" class="flex items-baseline gap-x-1.5 cursor-pointer" :class="ticks.has(i.id) ? 'text-gray-500 line-through' : 'text-gray-300'">
            <input type="checkbox" :checked="ticks.has(i.id)" @change="toggle(i.id)">
            <span>{{ i.label }}</span><span v-if="i.hint" class="text-gray-600 no-underline">· {{ i.hint }}</span>
          </label>
        </div>
      </template>
      <template v-else-if="sheet">
        <div class="text-gray-300"><LearnText :text="sheet.intro" /></div>
        <div v-if="sheet.focuses?.length" class="flex flex-wrap gap-1">
          <button v-for="f of sheet.focuses" :key="f.id" class="px-2 rounded border border-gray-600"
            :class="curFocus === f.id ? 'bg-gray-600 text-gray-100' : 'text-gray-400 hover:bg-gray-700'" @click="setFocus(f.id)">{{ f.label }}</button>
        </div>
        <div v-for="sec of shownSections" :key="sec.title">
          <div class="text-gray-100 font-semibold mb-0.5">{{ sec.title }}</div>
          <ul class="list-disc pl-4 text-gray-300 space-y-1">
            <li v-for="l of sec.lines" :key="l"><LearnText :text="l" /></li>
          </ul>
        </div>
        <template v-if="sheet.id === 'covens'">
          <FateValue v-if="fateOpen" />
          <button class="ui-btn ui-btn-quiet" @click="toggleFate">{{ fateOpen ? 'Hide Fate reward values' : 'Fate reward values (poe.ninja)' }}</button>
        </template>
        <div class="text-gray-500"><i class="fas fa-info-circle mr-1" />{{ sheet.check }} GGG changes mechanics now and then.</div>
        <!-- 100 ideas #83: print it, or save it as a PDF -->
        <button v-if="canPrint" class="ui-btn ui-btn-quiet" title="Open this sheet as a clean page in the print dialog (pick Microsoft Print to PDF to save a PDF)" @click="printSheet"><i class="fas fa-print mr-1" />Print or save as PDF</button>
        <!-- N2: card over the game on zone entry (WidgetZoneSheet.vue) -->
        <label class="flex items-baseline gap-x-1.5 cursor-pointer text-gray-400">
          <input type="checkbox" :checked="zoneCard" @change="toggleZoneCard">
          <span>Show the matching sheet over the game when I enter {{ poe2 ? 'an ascendancy trial' : 'Delve, Heist, the Temple, the Lab or the Sanctum' }}</span>
        </label>
        <div class="flex items-baseline gap-x-2 text-gray-500">
          <button class="ui-btn ui-btn-quiet" @click="previewZoneCard" title="Shows this sheet as the card over the game until your next zone change">Preview card</button>
          <span v-if="previewAsked">Sent: look over the game (top right). It goes at your next zone change, or Shift+Space, then Hide.</span>
        </div>
      </template>
      <template v-else>
        <div class="text-gray-300">Sell these together to any vendor. <span class="text-yellow-300"><i class="fas fa-trophy" /></span> = counts for a challenge this league.</div>
        <div v-for="r of VENDOR_RECIPES" :key="r.name" class="border-t border-gray-700 pt-1">
          <div class="text-gray-100">{{ r.name }} <span class="text-gray-500">· from act {{ r.fromAct }}</span></div>
          <div v-if="r.challenge" class="text-yellow-300" title="Counts for this league's vendor-recipe challenge">
            <i class="fas fa-trophy mr-1" />{{ r.challenge.name }} challenge: {{ r.challenge.items }}</div>
          <div class="text-gray-400">{{ r.give }}</div>
          <div class="text-green-300">→ {{ r.get }}</div>
          <div v-if="r.note" class="text-gray-500">{{ r.note }}</div>
        </div>
        <div class="text-gray-500"><i class="fas fa-info-circle mr-1" />Recipes change now and then; re-check at league start.</div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import PatchNotesLink from '../patch-notes/PatchNotesLink.vue'
import GameTag from '../ui/GameTag.vue'
import LearnText from '../learn/LearnText.vue'
import { useLeagues } from '@/web/background/Leagues'
import { AppConfig } from '@/web/Config'
import { PROGRESS, loadProgress, saveProgress } from './progress'
import { SHEETS, OWN_TABS, POE2_OWN_TABS, POE2_ONLY_TABS, sectionsFor, printableSheet } from './sheets'
import { IS_DESKTOP } from '@/web/hud/is-hud'
import { POE2_SHEETS } from './sheets-poe2'
import { gameKey } from '../game-storage'
import ChallengeTracker from './ChallengeTracker.vue'
import { viewRequest } from '../help/help-nav'
import { VENDOR_RECIPES } from '../companion/vendor-recipes'
import { zoneCardOn, setZoneCardOn, requestZoneCardPreview } from './zone-sheet'

// Thread planner brings the atlas tree data (~170 kB): loaded when its tab opens
const ThreadPlanner = defineAsyncComponent(() => import('./ThreadPlanner.vue'))
// Fate value helper (Covens sheet): closed by default, so prices only load when opened
const FateValue = defineAsyncComponent(() => import('./FateValue.vue'))
// Bench recipes (Q9) needs the campaign route (~57 kB): loaded when its tab opens
const BenchRecipes = defineAsyncComponent(() => import('./BenchRecipes.vue'))
// Q29 league recap: reads the farming runs, ledger and pace log when its tab opens
const LeagueRecap = defineAsyncComponent(() => import('./LeagueRecap.vue'))
// PoE2 Conquerors of Wraeclast helper: its data file (~85 kB) loads when the tab opens
const ConquerorsHelper = defineAsyncComponent(() => import('./ConquerorsHelper.vue'))
// wave R: Viscera, Temple and Wombgifts planners (were Profit sub-tabs)
const LeaguePlanner = defineAsyncComponent(() => import('../money/LeaguePlanner.vue'))
const FATE_KEY = 'deathloom.cheats.fateValue.v1'
const fateOpen = ref((() => { try { return localStorage.getItem(FATE_KEY) === '1' } catch { return false } })())
function toggleFate () {
  fateOpen.value = !fateOpen.value
  try { localStorage.setItem(FATE_KEY, fateOpen.value ? '1' : '0') } catch {}
}

// Deathloom fork (layout review): the Orbhoarder window's Reference tab shows one
// group at a time (sheets, recipes, tracking = the League sub-tab); the panel shows them all
// Layout review 22 Dec 2026 (step 2): the League tab shows league (This league: PoE1's
// Covens of Umbra sheet and planners, PoE2's Conquerors helper), sheets (Mechanics: every
// other sheet) and recap; Reference keeps recipes. 'tracking' stays for older callers.
const props = defineProps<{ only?: 'sheets' | 'recipes' | 'tracking' | 'league' | 'recap' | 'trials' }>()
const GROUP_TABS: Record<string, string[]> = {
  recipes: ['recipes', 'bench'],
  tracking: ['threads', 'viscera', 'temple-plan', 'wombgifts', 'challenges', 'progress', 'recap', 'conquerors'],
  league: ['covens', 'threads', 'viscera', 'temple-plan', 'wombgifts', 'challenges', 'progress', 'conquerors'],
  recap: ['recap'],
  // layout review 22 Dec 2026 (step 3): PoE2's ascendancy trials sheet is Levelling → Trials
  trials: ['p2-ascend']
}
// sheets with their own home (This league; Levelling → Trials), left out of Mechanics.
// Cut list 22 Dec 2026: Levelling → Recipes went, so the vendor and bench recipes (PoE1) are in Mechanics
const LEAGUE_SHEETS = new Set(['covens', 'p2-ascend'])
// where each group is in the window (a link to a tab of another group opens there)
const GROUP_PLACE: Record<string, [string, string]> = { sheets: ['league', 'mechanics'], recipes: ['league', 'mechanics'], trials: ['levelling', 'trials'], tracking: ['league', 'this'], league: ['league', 'this'], recap: ['league', 'recap'] }
// Deathloom fork (PoE2 parity P2/P3): PoE2 has its own sheets (sheets-poe2.ts) and,
// of the own tabs, the Conquerors helper and the league recap only (Thread planner,
// Challenges, the checklist and the recipes are PoE1 content). Follows a game switch without a remount.
const poe2 = computed(() => AppConfig().game === 'poe2')
const sheetList = computed(() => poe2.value ? POE2_SHEETS : SHEETS)
const allTabs = computed(() => [...sheetList.value.map(s => ({ id: s.id, label: s.label })), ...(poe2.value ? OWN_TABS.filter(t => POE2_OWN_TABS.includes(t.id)) : OWN_TABS.filter(t => !POE2_ONLY_TABS.includes(t.id)))])
const tabs = computed(() => props.only == null
  ? allTabs.value
  : props.only === 'sheets'
    ? allTabs.value.filter(t => (sheetList.value.some(s => s.id === t.id) || GROUP_TABS.recipes.includes(t.id)) && !LEAGUE_SHEETS.has(t.id))
    : (poe2.value && props.only === 'tracking' ? POE2_OWN_TABS : GROUP_TABS[props.only]).map(id => allTabs.value.find(t => t.id === id)).filter(t => t != null))
// PoE1 keeps its key; PoE2 remembers its own tab ("<key>.poe2")
const KEY = computed(() => gameKey(props.only ? `deathloom.cheats.tab.${props.only}.v1` : 'deathloom.cheats.tab.v1', poe2.value ? 'poe2' : 'poe1'))
function savedTab () { try { return localStorage.getItem(KEY.value) } catch { return null } }
const tab = ref(savedTab())
watch(KEY, () => { tab.value = savedTab() })
const curTab = computed(() => tabs.value.some(t => t.id === tab.value) ? tab.value! : (tabs.value[0]?.id ?? ''))
function setTab (id: string) {
  // a challenge's cheat sheet link in Reference → Tracking: open it under Reference → Cheat sheets
  if (props.only && !tabs.value.some(t => t.id === id)) {
    const group = ['league', 'recap', 'recipes', 'trials'].find(g => GROUP_TABS[g].includes(id)) ?? 'sheets'
    // the recipes are shown in Mechanics (the 'sheets' group) since the cut list
    try { localStorage.setItem(`deathloom.cheats.tab.${group === 'recipes' ? 'sheets' : group}.v1`, id) } catch {}
    const [view, sub] = GROUP_PLACE[group]
    viewRequest.value = `${view}/${sub}`
    return
  }
  tab.value = id
  try { localStorage.setItem(KEY.value, id) } catch {}
}
// Deathloom fork: the tab bar in groups (league mechanics, Lab and trials, bosses, atlas;
// in the panel also the league planners and the recipes). An id not listed goes to "Other".
const TAB_GROUP: Record<string, string> = {
  'covens': 'League mechanics',
  'betrayal': 'League mechanics',
  'heist': 'League mechanics',
  'delve': 'League mechanics',
  'sanctum': 'League mechanics',
  'temple': 'League mechanics',
  'p2-ritual': 'League mechanics',
  'p2-breach': 'League mechanics',
  'p2-delirium': 'League mechanics',
  'p2-expedition': 'League mechanics',
  'p2-abyss': 'League mechanics',
  'lab': 'Lab and trials',
  'p2-ascend': 'Lab and trials',
  'bosses': 'Bosses',
  'leagues': 'Atlas and maps',
  'p2-atlas': 'Atlas and maps',
  'threads': 'League',
  'viscera': 'League',
  'temple-plan': 'League',
  'wombgifts': 'League',
  'challenges': 'League',
  'progress': 'League',
  'recap': 'League',
  'conquerors': 'League',
  'recipes': 'Recipes',
  'bench': 'Recipes'
}
const groupedTabs = computed(() => {
  const out: Array<{ label: string, tabs: Array<{ id: string, label: string }> }> = []
  for (const t of tabs.value) {
    const label = TAB_GROUP[t.id] ?? 'Other'
    let g = out.find(x => x.label === label)
    if (!g) { g = { label, tabs: [] }; out.push(g) }
    g.tabs.push(t)
  }
  return out
})
const sheet = computed(() => sheetList.value.find(s => s.id === curTab.value) ?? (OWN_TABS.some(t => t.id === curTab.value) ? null : sheetList.value[0]))

// per-sheet focus switch (Covens: levelling / mapping profit / bosses)
const FOCUS_KEY = 'deathloom.cheats.focus.v1'
const focusBySheet = ref<Record<string, string>>((() => { try { return JSON.parse(localStorage.getItem(FOCUS_KEY) ?? '{}') ?? {} } catch { return {} } })())
const curFocus = computed(() => {
  const s = sheet.value
  if (!s?.focuses?.length) return null
  const f = focusBySheet.value[s.id]
  return s.focuses.some(x => x.id === f) ? f : s.focuses[0].id
})
const shownSections = computed(() => sheet.value ? sectionsFor(sheet.value, curFocus.value) : [])
// 100 ideas #83: printed from a hidden frame (the Orbhoarder window only, not over the game)
const canPrint = IS_DESKTOP
function printSheet () {
  const s = sheet.value
  if (!s) return
  const frame = document.createElement('iframe')
  frame.setAttribute('sandbox', 'allow-modals allow-same-origin')
  frame.style.position = 'fixed'
  frame.style.width = '0'
  frame.style.height = '0'
  frame.style.border = '0'
  frame.srcdoc = printableSheet(`${s.label} (${poe2.value ? 'PoE2' : 'PoE1'})`, s.intro, shownSections.value, `${s.check} From Orbhoarder's cheat sheets, ${new Date().toLocaleDateString()}.`)
  frame.onload = () => {
    try { frame.contentWindow?.print() } catch {}
    setTimeout(() => { frame.remove() }, 60_000)
  }
  document.body.appendChild(frame)
}
function setFocus (id: string) {
  if (!sheet.value) return
  focusBySheet.value = { ...focusBySheet.value, [sheet.value.id]: id }
  try { localStorage.setItem(FOCUS_KEY, JSON.stringify(focusBySheet.value)) } catch {}
}

const zoneCard = ref(zoneCardOn())
const previewAsked = ref(false)
function previewZoneCard () {
  if (!sheet.value) return
  requestZoneCardPreview(sheet.value.id)
  previewAsked.value = true
}
function toggleZoneCard () {
  zoneCard.value = !zoneCard.value
  setZoneCardOn(zoneCard.value)
}

// Endgame progress (ticks per league)
const leagues = useLeagues()
const league = computed(() => leagues.selectedId.value ?? '')
const ticks = ref(loadProgress(league.value))
watch(league, (l) => { ticks.value = loadProgress(l) })
function toggle (id: string) {
  const t = loadProgress(league.value)
  if (t.has(id)) t.delete(id)
  else t.add(id)
  saveProgress(league.value, t)
  ticks.value = t
}
</script>
